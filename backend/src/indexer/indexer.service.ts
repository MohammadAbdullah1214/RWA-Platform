import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ChainClient } from "./chain-client";
import { getIndexerConfig } from "./indexer.config";
import type {
  ComplianceModulesResponse,
  FactoryTokenInfo,
  TokenAssetInfo,
  TokenInfoResponse,
  RolesResponse,
  RedemptionRequestResponse,
  TrustedIssuersResponse,
} from "./types";

@Injectable()
export class IndexerService {
  private config = getIndexerConfig();
  private client = new ChainClient(
    this.config.restEndpoint,
    this.config.requestTimeoutMs
  );

  constructor(private prisma: PrismaService) {}

  async syncOnce() {
    console.log(`[Indexer] Sync start ${new Date().toISOString()}`);
    await this.updateState("RUNNING");
    try {
      const factoryTokens = await this.fetchAllFactoryTokens();
      await this.upsertAssets(factoryTokens);

      const tokenContracts = [
        ...new Set([
          ...this.config.tokenContracts,
          ...factoryTokens.map((token) => token.contract_address),
        ]),
      ];
      console.log(
        `[Indexer] Factory tokens: ${factoryTokens.length}; token contracts: ${tokenContracts.length}`
      );

      for (const [index, contract] of tokenContracts.entries()) {
        await this.syncToken(contract, index + 1, tokenContracts.length);
      }

      await this.updateState("IDLE", null);
      console.log(`[Indexer] Sync complete ${new Date().toISOString()}`);
    } catch (error: any) {
      const message =
        error instanceof Error
          ? `${error.message}\n${error.stack || ""}`.trim()
          : String(error);
      console.error("Indexer error:", message);
      await this.updateState("ERROR", message || "Indexer failed");
      console.log(`[Indexer] Sync failed ${new Date().toISOString()}`);
      throw error;
    }
  }

  private async fetchAllFactoryTokens(): Promise<FactoryTokenInfo[]> {
    const tokens: FactoryTokenInfo[] = [];
    let startAfter: number | undefined;
    const limit = 50;

    while (true) {
      const query = {
        all_tokens: { start_after: startAfter, limit },
      };

      const response = await this.client.querySmart<{
        tokens: FactoryTokenInfo[];
      }>(this.config.factoryContract, query);

      if (!response.tokens || response.tokens.length === 0) {
        break;
      }

      tokens.push(...response.tokens);
      startAfter = response.tokens[response.tokens.length - 1].asset_id;
      if (response.tokens.length < limit) {
        break;
      }
    }

    return tokens;
  }

  private async upsertAssets(tokens: FactoryTokenInfo[]) {
    for (const token of tokens) {
      const metadata = token.metadata
        ? this.safeParseJson(token.metadata)
        : null;
      const complianceModules = await this.fetchComplianceModules(
        token.compliance
      );
      const trustedIssuers = await this.fetchTrustedIssuers(
        token.trusted_issuers_registry
      );
      const registryContext = {
        identityRegistry: token.identity_registry || null,
        trustedIssuersRegistry: token.trusted_issuers_registry || null,
        claimTopicsRegistry: token.claim_topics_registry || null,
        complianceContract: token.compliance || null,
        complianceModules: complianceModules as unknown as Prisma.InputJsonValue,
      };
      await this.prisma.asset.upsert({
        where: { tokenContract: token.contract_address },
        update: {
          factoryAssetId: token.asset_id,
          referenceId: token.reference_id,
          name: token.name,
          symbol: token.symbol,
          description: token.description,
          legalOwner: token.legal_owner,
          ...registryContext,
          metadata,
          deployedAt: new Date(token.deployed_at * 1000),
        },
        create: {
          factoryAssetId: token.asset_id,
          tokenContract: token.contract_address,
          referenceId: token.reference_id,
          name: token.name,
          symbol: token.symbol,
          description: token.description,
          legalOwner: token.legal_owner,
          ...registryContext,
          metadata,
          deployedAt: new Date(token.deployed_at * 1000),
        },
      });
      await this.updateAssetTrustedIssuers(token.contract_address, trustedIssuers);
    }
  }

  private async fetchComplianceModules(compliance?: string | null) {
    if (!compliance) return [];

    const response = await this.client
      .querySmart<ComplianceModulesResponse>(compliance, { modules: {} })
      .catch((error) => {
        console.warn(
          `[Indexer] Failed to fetch compliance modules for ${compliance}: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
        return null;
      });

    return response?.modules || [];
  }

  private async fetchTrustedIssuers(tir?: string | null) {
    if (!tir) return [];

    const response = await this.client
      .querySmart<TrustedIssuersResponse>(tir, { all_issuers: {} })
      .catch((error) => {
        console.warn(
          `[Indexer] Failed to fetch trusted issuers for ${tir}: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
        return null;
      });

    return response?.issuers || [];
  }

  private async updateAssetTrustedIssuers(
    tokenContract: string,
    trustedIssuers: unknown
  ) {
    await this.prisma.$executeRaw`
      UPDATE "Asset"
      SET "trustedIssuers" = ${JSON.stringify(trustedIssuers)}::jsonb
      WHERE "tokenContract" = ${tokenContract}
    `;
  }

  private async syncToken(tokenContract: string, position: number, total: number) {
    console.log(`[Indexer] Token ${position}/${total}: ${tokenContract}`);

    const tokenInfo = await this.client
      .querySmart<TokenInfoResponse>(tokenContract, { token_info: {} })
      .catch(() => null);

    if (tokenInfo) {
      await this.prisma.tokenState.upsert({
        where: { tokenContract },
        update: {
          name: tokenInfo.name,
          symbol: tokenInfo.symbol,
          decimals: tokenInfo.decimals,
          totalSupply: tokenInfo.total_supply,
        },
        create: {
          tokenContract,
          name: tokenInfo.name,
          symbol: tokenInfo.symbol,
          decimals: tokenInfo.decimals,
          totalSupply: tokenInfo.total_supply,
        },
      });
    }

    const roles = await this.client
      .querySmart<RolesResponse>(tokenContract, { roles: {} })
      .catch(() => null);

    if (roles) {
      await this.updateAssetTokenRoles(tokenContract, roles);
    }

    const assets = await this.scanTokenAssets(tokenContract);
    console.log(
      `[Indexer] Token ${position}/${total}: discovered ${assets.length} assets`
    );
    for (const asset of assets) {
      const metadata = asset.metadata
        ? this.safeParseJson(asset.metadata)
        : null;
      await this.prisma.tokenAsset.upsert({
        where: {
          tokenContract_assetId: {
            tokenContract,
            assetId: asset.asset_id,
          },
        },
        update: {
          referenceId: asset.reference_id,
          description: asset.description,
          legalOwner: asset.legal_owner,
          metadata,
          totalTokenized: asset.total_tokenized,
        },
        create: {
          tokenContract,
          assetId: asset.asset_id,
          referenceId: asset.reference_id,
          description: asset.description,
          legalOwner: asset.legal_owner,
          metadata,
          totalTokenized: asset.total_tokenized,
        },
      });
    }

    const redemptions = await this.client
      .querySmart<RedemptionRequestResponse[]>(tokenContract, {
        redemption_requests: { limit: 50 },
      })
      .catch(() => []);
    console.log(
      `[Indexer] Token ${position}/${total}: discovered ${redemptions.length} redemption requests`
    );

    for (const redemption of redemptions) {
      const existing = await this.prisma.redemptionRequest.findFirst({
        where: {
          tokenContract,
          requestId: redemption.id,
        },
      });

      const status = redemption.approved ? "APPROVED" : "PENDING";
      if (existing) {
        await this.prisma.redemptionRequest.update({
          where: { id: existing.id },
          data: { status },
        });
      } else {
        await this.prisma.redemptionRequest.create({
          data: {
            requestId: redemption.id,
            tokenContract,
            assetId: redemption.asset_id,
            requester: redemption.requester,
            amount: redemption.amount,
            reason: redemption.reason || undefined,
            status,
          },
        });
      }
    }

    const discoveredWallets = await this.discoverWalletsFromTxs(tokenContract);
    if (discoveredWallets.length > 0) {
      await this.prisma.trackedWallet.createMany({
        data: discoveredWallets.map((walletAddress) => ({
          walletAddress,
          label: "tx-scan",
        })),
        skipDuplicates: true,
      });
    }

    const userWallets = await this.prisma.user.findMany({
      where: { walletAddress: { not: null } },
      select: { walletAddress: true },
    });
    const trackedWallets = await this.prisma.trackedWallet.findMany({
      select: { walletAddress: true },
    });

    const walletAddresses = Array.from(
      new Set(
        [
          ...userWallets,
          ...trackedWallets,
          ...discoveredWallets.map((walletAddress) => ({ walletAddress })),
        ]
          .map((entry) => entry.walletAddress)
          .filter((address): address is string => !!address)
      )
    );

    for (const walletAddress of walletAddresses) {
      let balance = "0";
      try {
        const response = await this.client.querySmart<{ balance?: string }>(
          tokenContract,
          {
            balance: { address: walletAddress },
          }
        );
        if (typeof response.balance === "string") {
          balance = response.balance;
        }
      } catch {
        balance = "0";
      }

      const normalizedBalance = typeof balance === "string" ? balance : "0";

      await this.prisma.tokenBalance.upsert({
        where: {
          tokenContract_walletAddress: {
            tokenContract,
            walletAddress,
          },
        },
        update: { balance: normalizedBalance },
        create: {
          tokenContract,
          walletAddress,
          balance: normalizedBalance,
        },
      });
    }

    console.log(
      `[Indexer] Token ${position}/${total}: synced ${walletAddresses.length} wallet balances`
    );
  }

  private async updateAssetTokenRoles(
    tokenContract: string,
    roles: RolesResponse
  ) {
    await this.prisma.$executeRaw`
      UPDATE "Asset"
      SET
        "issuerWallet" = ${roles.issuer},
        "tokenOwner" = ${roles.owner},
        "tokenController" = ${roles.controller}
      WHERE "tokenContract" = ${tokenContract}
    `;
  }

  private async scanTokenAssets(tokenContract: string) {
    const assets: TokenAssetInfo[] = [];
    for (let id = 1; id <= this.config.maxAssetScan; id += 1) {
      try {
        const asset = await this.client.querySmart<TokenAssetInfo>(
          tokenContract,
          { asset_info: { asset_id: id } }
        );
        assets.push(asset);
      } catch {
        break;
      }
    }
    return assets;
  }

  private async updateState(status: string, error?: string | null) {
    const existing = await this.prisma.indexerState.findFirst();
    if (!existing) {
      await this.prisma.indexerState.create({
        data: { status, error: error ?? null, lastRunAt: new Date() },
      });
      return;
    }

    await this.prisma.indexerState.update({
      where: { id: existing.id },
      data: { status, error: error ?? null, lastRunAt: new Date() },
    });
  }

  private safeParseJson(raw: string) {
    try {
      return JSON.parse(raw);
    } catch {
      return { raw };
    }
  }

  private async discoverWalletsFromTxs(
    tokenContract: string
  ): Promise<string[]> {
    const addresses = new Set<string>();
    const walletKeys = new Set([
      "from",
      "to",
      "recipient",
      "owner",
      "spender",
      "address",
      "new",
      "lost",
    ]);

    let pageKey: string | null | undefined;
    const limit = this.config.txScanLimit;
    const maxPages = this.config.txScanPages;

    for (let page = 0; page < maxPages; page += 1) {
      const response = await this.client
        .queryTxsByContract(tokenContract, limit, pageKey)
        .catch(() => null);

      if (!response?.tx_responses?.length) {
        break;
      }

      for (const tx of response.tx_responses) {
        const logs = tx.logs || [];
        for (const log of logs) {
          const events = log.events || [];
          for (const event of events) {
            if (event.type !== "wasm") continue;

            const attrs = event.attributes || [];
            const contractMatch = attrs.some(
              (attr) =>
                attr.key === "_contract_address" && attr.value === tokenContract
            );
            if (!contractMatch) continue;

            for (const attr of attrs) {
              if (!walletKeys.has(attr.key)) continue;
              if (!attr.value.startsWith("zig1")) continue;
              addresses.add(attr.value);
            }
          }
        }
      }

      pageKey = response.pagination?.next_key ?? null;
      if (!pageKey) {
        break;
      }
    }

    return Array.from(addresses);
  }
}
