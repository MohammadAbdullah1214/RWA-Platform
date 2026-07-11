import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from "@nestjs/common";
import { randomUUID } from "crypto";
import { PrismaService } from "../../../prisma/prisma.service";
import { KycApplication, Prisma } from "@prisma/client";
import {
  CreateKycApplicationDto,
  ApproveKycApplicationDto,
  RejectKycApplicationDto,
  UpdateKycApplicationDto,
  KycApplicationStatus,
} from "../dto/kyc-application.dto";

type KycApplicationInput = Omit<
  CreateKycApplicationDto,
  "walletAddress" | "tokenContract" | "assignedIssuerWallet"
> & {
  walletAddress: string;
  tokenContract: string | null;
  assignedIssuerWallet: string | null;
};

@Injectable()
export class KycApplicationService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new KYC application
   * Called when investor submits KYC form
   */
  async create(dto: CreateKycApplicationDto): Promise<KycApplication> {
    const walletAddress = this.normalizeWallet(dto.walletAddress);
    const tokenContract = dto.tokenContract?.trim() || null;
    const assignedIssuerWallet = dto.assignedIssuerWallet
      ? this.normalizeWallet(dto.assignedIssuerWallet)
      : null;
    const existing = await this.findExisting(walletAddress, tokenContract);
    const payload: KycApplicationInput = {
      ...dto,
      walletAddress,
      tokenContract,
      assignedIssuerWallet,
    };

    if (existing) {
      if (existing.status === KycApplicationStatus.REJECTED) {
        return this.updateRejectedApplication(existing.id, payload);
      }

      throw new ConflictException(
        `KYC application already exists for this wallet and token with status ${existing.status}`
      );
    }

    return this.insertApplication(payload);
  }

  /**
   * Get all KYC applications with filtering
   */
  async findAll(
    status?: KycApplicationStatus,
    limit: number = 50,
    offset: number = 0,
    filters?: { assignedIssuerWallet?: string; tokenContract?: string }
  ): Promise<KycApplication[]> {
    const conditions: Prisma.Sql[] = [];
    if (status) conditions.push(Prisma.sql`"status" = ${status}`);
    if (filters?.assignedIssuerWallet) {
      conditions.push(
        Prisma.sql`"assignedIssuerWallet" = ${this.normalizeWallet(
          filters.assignedIssuerWallet
        )}`
      );
    }
    if (filters?.tokenContract) {
      conditions.push(Prisma.sql`"tokenContract" = ${filters.tokenContract}`);
    }

    const where = conditions.length
      ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`
      : Prisma.empty;

    return this.prisma.$queryRaw<KycApplication[]>`
      SELECT * FROM "KycApplication"
      ${where}
      ORDER BY "submittedAt" DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;
  }

  /**
   * Get a single KYC application by ID
   */
  async findOne(id: string): Promise<KycApplication> {
    const application = await this.prisma.kycApplication.findUnique({
      where: { id },
    });

    if (!application) {
      throw new NotFoundException(`KYC application ${id} not found`);
    }

    return application;
  }

  /**
   * Get KYC application by wallet address
   */
  async findByWallet(
    walletAddress: string,
    tokenContract?: string
  ): Promise<KycApplication | null> {
    const wallet = this.normalizeWallet(walletAddress);
    const tokenCondition = tokenContract
      ? Prisma.sql`AND "tokenContract" = ${tokenContract}`
      : Prisma.empty;

    const rows = await this.prisma.$queryRaw<KycApplication[]>`
      SELECT * FROM "KycApplication"
      WHERE "walletAddress" = ${wallet}
      ${tokenCondition}
      ORDER BY "submittedAt" DESC
      LIMIT 1
    `;
    return rows[0] || null;
  }

  /**
   * Approve a KYC application
   * Called by KYC provider after review
   */
  async approve(
    id: string,
    dto: ApproveKycApplicationDto
  ): Promise<KycApplication> {
    const application = await this.findOne(id);

    if (
      application.status !== KycApplicationStatus.PENDING &&
      application.status !== KycApplicationStatus.UNDER_REVIEW
    ) {
      throw new BadRequestException(
        `Cannot approve application with status ${application.status}`
      );
    }

    const approvedApplication = await this.prisma.kycApplication.update({
      where: { id },
      data: {
        status: KycApplicationStatus.APPROVED,
        reviewedAt: new Date(),
        reviewedBy: dto.reviewedBy,
        notes: dto.notes,
        onchainIdAddress: dto.onchainIdAddress,
        onchainIdCreated: !!dto.onchainIdAddress,
      },
    });

    await this.createIssuanceRequestForApprovedKyc(approvedApplication);

    return approvedApplication;
  }

  /**
   * Reject a KYC application
   */
  async reject(
    id: string,
    dto: RejectKycApplicationDto
  ): Promise<KycApplication> {
    const application = await this.findOne(id);

    if (application.status === KycApplicationStatus.APPROVED) {
      throw new BadRequestException("Cannot reject an approved application");
    }

    return this.prisma.kycApplication.update({
      where: { id },
      data: {
        status: KycApplicationStatus.REJECTED,
        reviewedAt: new Date(),
        reviewedBy: dto.reviewedBy,
        rejectionReason: dto.rejectionReason,
        notes: dto.notes,
      },
    });
  }

  /**
   * Update application status or notes
   */
  async update(
    id: string,
    dto: UpdateKycApplicationDto
  ): Promise<KycApplication> {
    await this.findOne(id); // Verify exists

    const data = {
      ...dto,
      assignedIssuerWallet:
        dto.assignedIssuerWallet === null
          ? null
          : dto.assignedIssuerWallet
            ? this.normalizeWallet(dto.assignedIssuerWallet)
            : undefined,
    };

    return this.prisma.kycApplication.update({
      where: { id },
      data,
    });
  }

  /**
   * Mark OnchainID as created for an application
   */
  async markOnchainIdCreated(
    id: string,
    onchainIdAddress: string
  ): Promise<KycApplication> {
    return this.prisma.kycApplication.update({
      where: { id },
      data: {
        onchainIdAddress,
        onchainIdCreated: true,
      },
    });
  }

  /**
   * Get pending applications count
   */
  async getPendingCount(): Promise<number> {
    return this.prisma.kycApplication.count({
      where: { status: KycApplicationStatus.PENDING },
    });
  }

  /**
   * Get statistics
   */
  async getStatistics() {
    const [total, pending, approved, rejected, underReview] = await Promise.all(
      [
        this.prisma.kycApplication.count(),
        this.prisma.kycApplication.count({
          where: { status: KycApplicationStatus.PENDING },
        }),
        this.prisma.kycApplication.count({
          where: { status: KycApplicationStatus.APPROVED },
        }),
        this.prisma.kycApplication.count({
          where: { status: KycApplicationStatus.REJECTED },
        }),
        this.prisma.kycApplication.count({
          where: { status: KycApplicationStatus.UNDER_REVIEW },
        }),
      ]
    );

    return {
      total,
      pending,
      approved,
      rejected,
      underReview,
    };
  }

  private normalizeWallet(walletAddress: string) {
    return walletAddress.trim().toLowerCase();
  }

  private async findExisting(walletAddress: string, tokenContract: string | null) {
    const tokenCondition = tokenContract
      ? Prisma.sql`"tokenContract" = ${tokenContract}`
      : Prisma.sql`"tokenContract" IS NULL`;
    const rows = await this.prisma.$queryRaw<KycApplication[]>`
      SELECT * FROM "KycApplication"
      WHERE "walletAddress" = ${walletAddress}
      AND ${tokenCondition}
      LIMIT 1
    `;
    return rows[0] || null;
  }

  private async insertApplication(
    dto: KycApplicationInput
  ) {
    const rows = await this.prisma.$queryRaw<KycApplication[]>`
      INSERT INTO "KycApplication" (
        "id",
        "walletAddress",
        "tokenContract",
        "assetId",
        "assetSymbol",
        "requestedAmount",
        "requiredTopics",
        "missingTopics",
        "trustedIssuers",
        "assignedIssuerWallet",
        "email",
        "fullName",
        "dateOfBirth",
        "nationality",
        "country",
        "addressLine1",
        "addressLine2",
        "city",
        "state",
        "postalCode",
        "phoneNumber",
        "idDocumentUrl",
        "proofOfAddressUrl",
        "selfieUrl",
        "status",
        "submittedAt",
        "createdAt",
        "updatedAt"
      )
      VALUES (
        ${randomUUID()},
        ${dto.walletAddress},
        ${dto.tokenContract},
        ${dto.assetId || null},
        ${dto.assetSymbol || null},
        ${dto.requestedAmount || null},
        ${this.intArray(dto.requiredTopics || [])},
        ${this.intArray(dto.missingTopics || [])},
        ${this.textArray(dto.trustedIssuers || [])},
        ${dto.assignedIssuerWallet},
        ${dto.email || null},
        ${dto.fullName},
        ${dto.dateOfBirth || null},
        ${dto.nationality},
        ${dto.country},
        ${dto.addressLine1},
        ${dto.addressLine2 || null},
        ${dto.city},
        ${dto.state || null},
        ${dto.postalCode},
        ${dto.phoneNumber || null},
        ${dto.idDocumentUrl || null},
        ${dto.proofOfAddressUrl || null},
        ${dto.selfieUrl || null},
        ${KycApplicationStatus.PENDING},
        NOW(),
        NOW(),
        NOW()
      )
      RETURNING *
    `;

    return rows[0];
  }

  private async updateRejectedApplication(
    id: string,
    dto: KycApplicationInput
  ) {
    const rows = await this.prisma.$queryRaw<KycApplication[]>`
      UPDATE "KycApplication"
      SET
        "walletAddress" = ${dto.walletAddress},
        "tokenContract" = ${dto.tokenContract},
        "assetId" = ${dto.assetId || null},
        "assetSymbol" = ${dto.assetSymbol || null},
        "requestedAmount" = ${dto.requestedAmount || null},
        "requiredTopics" = ${this.intArray(dto.requiredTopics || [])},
        "missingTopics" = ${this.intArray(dto.missingTopics || [])},
        "trustedIssuers" = ${this.textArray(dto.trustedIssuers || [])},
        "assignedIssuerWallet" = ${dto.assignedIssuerWallet},
        "email" = ${dto.email || null},
        "fullName" = ${dto.fullName},
        "dateOfBirth" = ${dto.dateOfBirth || null},
        "nationality" = ${dto.nationality},
        "country" = ${dto.country},
        "addressLine1" = ${dto.addressLine1},
        "addressLine2" = ${dto.addressLine2 || null},
        "city" = ${dto.city},
        "state" = ${dto.state || null},
        "postalCode" = ${dto.postalCode},
        "phoneNumber" = ${dto.phoneNumber || null},
        "idDocumentUrl" = ${dto.idDocumentUrl || null},
        "proofOfAddressUrl" = ${dto.proofOfAddressUrl || null},
        "selfieUrl" = ${dto.selfieUrl || null},
        "status" = ${KycApplicationStatus.PENDING},
        "submittedAt" = NOW(),
        "reviewedAt" = NULL,
        "reviewedBy" = NULL,
        "rejectionReason" = NULL,
        "updatedAt" = NOW()
      WHERE "id" = ${id}
      RETURNING *
    `;

    return rows[0];
  }

  private intArray(values: number[]) {
    return values.length
      ? Prisma.sql`ARRAY[${Prisma.join(values)}]::INTEGER[]`
      : Prisma.sql`ARRAY[]::INTEGER[]`;
  }

  private textArray(values: string[]) {
    return values.length
      ? Prisma.sql`ARRAY[${Prisma.join(values)}]::TEXT[]`
      : Prisma.sql`ARRAY[]::TEXT[]`;
  }

  private async createIssuanceRequestForApprovedKyc(
    application: KycApplication
  ) {
    if (
      !application.tokenContract ||
      !application.walletAddress ||
      !application.requestedAmount
    ) {
      return;
    }

    const assetId = await this.resolveIssuanceAssetId(application);
    if (!assetId) return;

    const existing = await this.prisma.issuanceRequest.findFirst({
      where: {
        tokenContract: application.tokenContract,
        recipient: application.walletAddress,
        requester: application.walletAddress,
        amount: application.requestedAmount,
        status: { in: ["PENDING", "APPROVED", "MINTED"] },
      },
    });

    if (existing) return;

    await this.prisma.issuanceRequest.create({
      data: {
        requestId: await this.createIssuanceRequestId(application.tokenContract),
        tokenContract: application.tokenContract,
        assetId,
        recipient: application.walletAddress,
        requester: application.walletAddress,
        amount: application.requestedAmount,
        status: "PENDING",
        reason: "Created after KYC approval",
      },
    });
  }

  private async resolveIssuanceAssetId(application: KycApplication) {
    const parsedAssetId = Number.parseInt(application.assetId || "", 10);
    if (Number.isInteger(parsedAssetId) && parsedAssetId > 0) {
      return parsedAssetId;
    }

    if (!application.tokenContract) return null;

    const asset = await this.prisma.asset.findUnique({
      where: { tokenContract: application.tokenContract },
      select: { factoryAssetId: true },
    });

    return asset?.factoryAssetId || null;
  }

  private async createIssuanceRequestId(tokenContract: string) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const requestId =
        Math.floor(Date.now() % 1_000_000_000) +
        Math.floor(Math.random() * 1_000) +
        attempt;
      const existing = await this.prisma.issuanceRequest.findUnique({
        where: {
          tokenContract_requestId: {
            tokenContract,
            requestId,
          },
        },
      });

      if (!existing) return requestId;
    }

    return Math.floor(Date.now() % 1_000_000_000);
  }
}
