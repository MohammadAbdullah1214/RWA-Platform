import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { UpsertOnchainIdentityDto } from "./dto/upsert-onchain-identity.dto";

const PENDING_REGISTRATION = "PENDING_REGISTRATION";
const REGISTERED = "REGISTERED";

@Injectable()
export class OnchainIdentitiesService {
  constructor(private readonly prisma: PrismaService) {}

  async findByWallet(walletAddress: string) {
    const wallet = this.normalizeWallet(walletAddress);
    const storedIdentity = await this.prisma.onchainIdentity.findUnique({
      where: { walletAddress: wallet },
    });

    if (storedIdentity) return storedIdentity;

    const [historicalIdentity] = await this.prisma.$queryRaw<
      Array<{ onchainIdAddress: string | null }>
    >`
      SELECT "onchainIdAddress"
      FROM "KycApplication"
      WHERE LOWER("walletAddress") = ${wallet}
      AND "onchainIdAddress" IS NOT NULL
      AND "onchainIdAddress" <> ''
      ORDER BY COALESCE("reviewedAt", "updatedAt", "createdAt") DESC
      LIMIT 1
    `;

    if (!historicalIdentity?.onchainIdAddress) return null;

    return this.upsert({
      walletAddress: wallet,
      onchainIdAddress: historicalIdentity.onchainIdAddress,
    });
  }

  upsert(dto: UpsertOnchainIdentityDto) {
    const walletAddress = this.normalizeWallet(dto.walletAddress);

    return this.prisma.onchainIdentity.upsert({
      where: { walletAddress },
      create: {
        walletAddress,
        onchainIdAddress: dto.onchainIdAddress,
        createTxHash: dto.createTxHash,
        status: PENDING_REGISTRATION,
      },
      update: {
        onchainIdAddress: dto.onchainIdAddress,
        createTxHash: dto.createTxHash,
        status: PENDING_REGISTRATION,
        registeredAt: null,
      },
    });
  }

  markRegistered(walletAddress: string) {
    return this.prisma.onchainIdentity.update({
      where: { walletAddress: this.normalizeWallet(walletAddress) },
      data: {
        status: REGISTERED,
        registeredAt: new Date(),
      },
    });
  }

  private normalizeWallet(walletAddress: string) {
    return walletAddress.trim().toLowerCase();
  }
}
