import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { CreateIssuanceDto } from "./dto/create-issuance.dto";
import { CreateInvestorIssuanceDto } from "./dto/create-investor-issuance.dto";
import { UpdateIssuanceStatusDto } from "./dto/update-issuance-status.dto";

@Injectable()
export class IssuanceService {
  constructor(private prisma: PrismaService) {}

  findAll(filters?: { tokenContract?: string; status?: string }) {
    const { tokenContract, status } = filters || {};

    return this.prisma.issuanceRequest.findMany({
      where: {
        ...(tokenContract ? { tokenContract } : {}),
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
  }

  create(dto: CreateIssuanceDto) {
    return this.prisma.issuanceRequest.create({ data: dto });
  }

  createInvestorRequest(dto: CreateInvestorIssuanceDto) {
    return this.prisma.issuanceRequest.create({
      data: {
        ...dto,
        requestId: this.createRequestId(),
        status: "PENDING",
      },
    });
  }

  async updateStatus(id: string, dto: UpdateIssuanceStatusDto) {
    const existing = await this.prisma.issuanceRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException("Issuance request not found");
    }

    const normalizedStatus = dto.status.toUpperCase();
    if (!["PENDING", "APPROVED", "REJECTED"].includes(normalizedStatus)) {
      throw new BadRequestException("Invalid issuance request status");
    }

    return this.prisma.issuanceRequest.update({
      where: { id },
      data: {
        status: normalizedStatus,
        txHash: dto.txHash,
        ...(normalizedStatus === "APPROVED"
          ? {
              approvedAt: new Date(),
              approvedBy: dto.actorWallet,
              rejectedAt: null,
              rejectedBy: null,
              rejectionReason: null,
            }
          : {}),
        ...(normalizedStatus === "REJECTED"
          ? {
              rejectedAt: new Date(),
              rejectedBy: dto.actorWallet,
              rejectionReason: dto.rejectionReason,
            }
          : {}),
      },
    });
  }

  async markMinted(id: string, txHash: string) {
    const existing = await this.prisma.issuanceRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException("Issuance request not found");
    }

    return this.prisma.issuanceRequest.update({
      where: { id },
      data: { status: "MINTED", txHash },
    });
  }

  private createRequestId() {
    return Math.floor(Date.now() % 1_000_000_000);
  }
}
