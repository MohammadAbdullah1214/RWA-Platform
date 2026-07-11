/**
 * Complete Contract Client
 * Implements ALL queries and executes for every deployed contract
 * Based on successful deployment: Jan 7, 2026
 */

import { SigningCosmWasmClient, CosmWasmClient } from '@cosmjs/cosmwasm-stargate';
import { GasPrice } from '@cosmjs/stargate';
import { DEPLOYED_CONTRACTS, NETWORK_CONFIG, CODE_IDS } from '@/config/contracts';
import type * as T from '@/types/contracts';

export class ContractClient {
  private client: CosmWasmClient | SigningCosmWasmClient;
  private walletAddress?: string;

  constructor(client: CosmWasmClient | SigningCosmWasmClient, walletAddress?: string) {
    this.client = client;
    this.walletAddress = walletAddress;
  }

  static async connectReadOnly(): Promise<ContractClient> {
    const client = await CosmWasmClient.connect(NETWORK_CONFIG.rpcEndpoint);
    return new ContractClient(client);
  }

  static async connectWithSigner(signer: any, walletAddress: string): Promise<ContractClient> {
    const client = await SigningCosmWasmClient.connectWithSigner(
      NETWORK_CONFIG.rpcEndpoint,
      signer,
      { gasPrice: GasPrice.fromString(NETWORK_CONFIG.gasPrice) }
    );
    return new ContractClient(client, walletAddress);
  }

  async execute(contractAddress: string, msg: any, funds?: T.Coin[]): Promise<T.ExecuteResult> {
    if (!this.walletAddress || !(this.client instanceof SigningCosmWasmClient)) {
      throw new Error('Wallet not connected for execution');
    }
    const result = await this.client.execute(
      this.walletAddress,
      contractAddress,
      msg,
      'auto',
      undefined,
      funds
    );
    return {
      transactionHash: result.transactionHash,
      events: result.events,
    };
  }

  private async query<T>(contractAddress: string, msg: any): Promise<T> {
    return await this.client.queryContractSmart(contractAddress, msg);
  }

  // ==================== TOKEN CONTRACT ====================

  async tokenInfo(assetId: 1 | 2): Promise<T.TokenInfo> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.query(address, { token_info: {} });
  }

  async balance(address: string, assetId: 1 | 2): Promise<string> {
    const tokenAddress = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.query(tokenAddress, { balance: { address } });
  }

  async roles(assetId: 1 | 2): Promise<T.RolesResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.query(address, { roles: {} });
  }

  async isPaused(assetId: 1 | 2): Promise<boolean> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.query(address, { paused: {} });
  }

  async isFrozen(walletAddress: string, assetId: 1 | 2): Promise<boolean> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.query(address, { frozen: { address: walletAddress } });
  }

  async getMintingCap(assetId: 1 | 2): Promise<T.MintingCapResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.query(address, { minting_cap: {} });
  }

  async transfer(recipient: string, amount: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { transfer: { recipient, amount } });
  }

  async mint(recipient: string, amount: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { mint: { recipient, amount } });
  }

  async burn(amount: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { burn: { amount } });
  }

  async freeze(targetAddress: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { freeze: { address: targetAddress } });
  }

  async unfreeze(targetAddress: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { unfreeze: { address: targetAddress } });
  }

  async pause(assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { pause: {} });
  }

  async unpause(assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { unpause: {} });
  }

  async forceTransfer(from: string, to: string, amount: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { force_transfer: { from, to, amount } });
  }

  async updateOwner(owner: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { update_owner: { owner } });
  }

  async updateIssuer(issuer: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { update_issuer: { issuer } });
  }

  async updateController(controller: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { update_controller: { controller } });
  }

  async addAgent(agentAddress: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { add_agent: { address: agentAddress } });
  }

  async removeAgent(agentAddress: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.token : DEPLOYED_CONTRACTS.ASSET_GOLD.token;
    return this.execute(address, { remove_agent: { address: agentAddress } });
  }

  // ==================== FACTORY CONTRACT ====================

  async factoryConfig(): Promise<T.FactoryConfig> {
    return this.query(DEPLOYED_CONTRACTS.FACTORY.address, { config: {} });
  }

  async getToken(assetId: number): Promise<T.TokenInfoResponse> {
    return this.query(DEPLOYED_CONTRACTS.FACTORY.address, { token: { asset_id: assetId } });
  }

  async allTokens(startAfter?: number, limit?: number): Promise<T.AllTokensResponse> {
    return this.query(DEPLOYED_CONTRACTS.FACTORY.address, {
      all_tokens: { start_after: startAfter, limit },
    });
  }

  async assetIdByContract(contract: string): Promise<T.AssetIdResponse> {
    return this.query(DEPLOYED_CONTRACTS.FACTORY.address, { asset_id_by_contract: { contract } });
  }

  async createToken(params: {
    referenceId: string;
    name: string;
    symbol: string;
    decimals: number;
    description: string;
    legalOwner: string;
    metadata?: string;
    initialSupply?: string;
    initialHolder?: string;
    mintingCap?: string;
    claimDetails: T.ClaimDetails;
  }): Promise<T.ExecuteResult> {
    return this.execute(DEPLOYED_CONTRACTS.FACTORY.address, {
      create_token: {
        reference_id: params.referenceId,
        name: params.name,
        symbol: params.symbol,
        decimals: params.decimals,
        description: params.description,
        legal_owner: params.legalOwner,
        metadata: params.metadata,
        initial_supply: params.initialSupply,
        initial_holder: params.initialHolder,
        minting_cap: params.mintingCap,
        claim_details: params.claimDetails,
      },
    });
  }

  // ==================== IDENTITY REGISTRY (IR) ====================

  async isVerified(wallet: string, assetId: 1 | 2, toWallet?: string): Promise<T.IsVerifiedResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.ir : DEPLOYED_CONTRACTS.ASSET_GOLD.ir;
    return this.query(address, { is_verified: { wallet, to_wallet: toWallet } });
  }

  async getIdentity(wallet: string, assetId: 1 | 2): Promise<T.IdentityResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.ir : DEPLOYED_CONTRACTS.ASSET_GOLD.ir;
    return this.query(address, { identity: { wallet } });
  }

  async irConfig(assetId: 1 | 2): Promise<T.IRConfigResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.ir : DEPLOYED_CONTRACTS.ASSET_GOLD.ir;
    return this.query(address, { config: {} });
  }

  async registerIdentity(
    wallet: string,
    identity: string,
    country: number,
    assetId: 1 | 2
  ): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.ir : DEPLOYED_CONTRACTS.ASSET_GOLD.ir;
    return this.execute(address, { register_identity: { wallet, identity, country } });
  }

  async deleteIdentity(wallet: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.ir : DEPLOYED_CONTRACTS.ASSET_GOLD.ir;
    return this.execute(address, { delete_identity: { wallet } });
  }

  // ==================== IDENTITY REGISTRY STORAGE (IRS) ====================

  async storedIdentity(wallet: string): Promise<T.StoredIdentityResponse> {
    return this.query(DEPLOYED_CONTRACTS.IRS.address, { stored_identity: { wallet } });
  }

  async storedCountry(wallet: string): Promise<{ country: number }> {
    return this.query(DEPLOYED_CONTRACTS.IRS.address, { stored_country: { wallet } });
  }

  async linkedRegistries(): Promise<T.LinkedRegistriesResponse> {
    return this.query(DEPLOYED_CONTRACTS.IRS.address, { linked_registries: {} });
  }

  async irsOwner(): Promise<T.OwnerResponse> {
    return this.query(DEPLOYED_CONTRACTS.IRS.address, { owner: {} });
  }

  async addIdentity(wallet: string, identity: string, country: number): Promise<T.ExecuteResult> {
    return this.execute(DEPLOYED_CONTRACTS.IRS.address, { add_identity: { wallet, identity, country } });
  }

  async removeIdentity(wallet: string): Promise<T.ExecuteResult> {
    return this.execute(DEPLOYED_CONTRACTS.IRS.address, { remove_identity: { wallet } });
  }

  // ==================== TRUSTED ISSUERS REGISTRY (TIR) ====================

  async issuerTopics(issuer: string, assetId: 1 | 2): Promise<T.IssuerTopicsResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.tir : DEPLOYED_CONTRACTS.ASSET_GOLD.tir;
    return this.query(address, { issuer_topics: { issuer } });
  }

  async isIssuerForTopic(issuer: string, topic: number, assetId: 1 | 2): Promise<T.IsIssuerForTopicResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.tir : DEPLOYED_CONTRACTS.ASSET_GOLD.tir;
    return this.query(address, { is_issuer_for_topic: { issuer, topic } });
  }

  async allIssuers(assetId: 1 | 2): Promise<T.AllIssuersResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.tir : DEPLOYED_CONTRACTS.ASSET_GOLD.tir;
    return this.query(address, { all_issuers: {} });
  }

  async trustedIssuersForTopic(topic: number, assetId: 1 | 2): Promise<T.TrustedIssuersForTopicResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.tir : DEPLOYED_CONTRACTS.ASSET_GOLD.tir;
    return this.query(address, { trusted_issuers_for_topic: { topic } });
  }

  async addIssuer(issuer: string, topics: number[], assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.tir : DEPLOYED_CONTRACTS.ASSET_GOLD.tir;
    return this.execute(address, { add_issuer: { issuer, topics } });
  }

  async removeIssuer(issuer: string, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.tir : DEPLOYED_CONTRACTS.ASSET_GOLD.tir;
    return this.execute(address, { remove_issuer: { issuer } });
  }

  // ==================== CLAIM TOPICS REGISTRY (CTR) ====================

  async requiredTopics(assetId: 1 | 2): Promise<T.RequiredTopicsResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.ctr : DEPLOYED_CONTRACTS.ASSET_GOLD.ctr;
    return this.query(address, { required_topics: {} });
  }

  async isTopicRequired(topic: number, assetId: 1 | 2): Promise<T.IsTopicRequiredResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.ctr : DEPLOYED_CONTRACTS.ASSET_GOLD.ctr;
    return this.query(address, { is_topic_required: { topic } });
  }

  async addTopic(topic: number, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.ctr : DEPLOYED_CONTRACTS.ASSET_GOLD.ctr;
    return this.execute(address, { add_topic: { topic } });
  }

  async removeTopic(topic: number, assetId: 1 | 2): Promise<T.ExecuteResult> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.ctr : DEPLOYED_CONTRACTS.ASSET_GOLD.ctr;
    return this.execute(address, { remove_topic: { topic } });
  }

  // ==================== COMPLIANCE ====================

  async canTransfer(from: string, to: string, amount: string, assetId: 1 | 2): Promise<T.CanTransferResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.compliance : DEPLOYED_CONTRACTS.ASSET_GOLD.compliance;
    return this.query(address, { can_transfer: { from, to, amount } });
  }

  async complianceConfig(assetId: 1 | 2): Promise<T.ComplianceConfigResponse> {
    const address = assetId === 1 ? DEPLOYED_CONTRACTS.ASSET_MPRE.compliance : DEPLOYED_CONTRACTS.ASSET_GOLD.compliance;
    return this.query(address, { config: {} });
  }

  // ==================== ONCHAINID ====================

  async onchainIdOwner(onchainIdAddress: string): Promise<T.OwnerResponse> {
    return this.query(onchainIdAddress, { owner: {} });
  }

  async getClaim(onchainIdAddress: string, issuer: string, topic: number): Promise<T.ClaimResponse> {
    return this.query(onchainIdAddress, { get_claim: { issuer, topic } });
  }

  async getClaimsByTopic(onchainIdAddress: string, topic: number): Promise<T.ClaimsByTopicResponse> {
    return this.query(onchainIdAddress, { get_claims_by_topic: { topic } });
  }

  async hasClaim(onchainIdAddress: string, issuer: string, topic: number): Promise<T.HasClaimResponse> {
    return this.query(onchainIdAddress, { has_claim: { issuer, topic } });
  }

  async hasValidClaim(
    onchainIdAddress: string, 
    topic: number, 
    issuerWhitelist?: string[]
  ): Promise<{ valid: boolean }> {
    return this.query(onchainIdAddress, { 
      has_valid_claim: { 
        topic, 
        issuer_whitelist: issuerWhitelist,
        at_time: null 
      } 
    });
  }

  async addClaim(
    onchainIdAddress: string,
    topic: number,
    scheme: number,
    issuer: string,
    signature: string,
    data: string,
    uri: string
  ): Promise<T.ExecuteResult> {
    return this.execute(onchainIdAddress, {
      add_claim: { topic, scheme, issuer, signature, data, uri },
    });
  }

  async removeClaim(onchainIdAddress: string, claimId: string): Promise<T.ExecuteResult> {
    return this.execute(onchainIdAddress, { remove_claim: { claim_id: claimId } });
  }

  // ==================== IDENTITY REGISTRY STORAGE (IRS) ====================

  /**
   * Add identity to IRS (register investor in shared storage)
   * Message format: { add_identity: { wallet: string, identity: string, country: number } }
   */
  async addIdentityToIRS(wallet: string, identity: string, country: number): Promise<T.ExecuteResult> {
    return this.execute(DEPLOYED_CONTRACTS.IRS.address, {
      add_identity: {
        wallet,
        identity,
        country
      }
    });
  }

  /**
   * Query identity from IRS
   * Message format: { stored_identity: { wallet: string } }
   */
  async getIdentityFromIRS(wallet: string): Promise<{ identity_addr: string | null; country: number }> {
    return this.query(DEPLOYED_CONTRACTS.IRS.address, {
      stored_identity: { wallet }
    });
  }

  /**
   * Modify identity in IRS
   * Message format: { modify_identity: { wallet: string, identity: string } }
   */
  async modifyIdentityInIRS(wallet: string, identity: string): Promise<T.ExecuteResult> {
    return this.execute(DEPLOYED_CONTRACTS.IRS.address, {
      modify_identity: {
        wallet,
        identity
      }
    });
  }

  /**
   * Remove identity from IRS
   * Message format: { remove_identity: { wallet: string } }
   */
  async removeIdentityFromIRS(wallet: string): Promise<T.ExecuteResult> {
    return this.execute(DEPLOYED_CONTRACTS.IRS.address, {
      remove_identity: {
        wallet
      }
    });
  }

  // ==================== INSTANTIATE ====================

  async instantiateOnChainId(owner: string, label?: string): Promise<T.ExecuteResult> {
    if (!this.walletAddress || !(this.client instanceof SigningCosmWasmClient)) {
      throw new Error('Wallet not connected');
    }
    const result = await this.client.instantiate(
      this.walletAddress,
      CODE_IDS.ONCHAINID,
      { owner },
      label || `OnChainID-${Date.now()}`,
      'auto',
      { admin: owner }
    );
    return {
      transactionHash: result.transactionHash,
      events: result.events,
      contractAddress: result.contractAddress,
    };
  }
}
