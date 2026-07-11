import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { IssuanceService } from "./issuance.service";
import { CreateIssuanceDto } from "./dto/create-issuance.dto";
import { CreateInvestorIssuanceDto } from "./dto/create-investor-issuance.dto";
import { UpdateIssuanceStatusDto } from "./dto/update-issuance-status.dto";
import { MarkIssuanceMintedDto } from "./dto/mark-issuance-minted.dto";

@Controller("issuance-requests")
export class IssuanceController {
  constructor(private issuanceService: IssuanceService) {}

  @Get()
  findAll(
    @Query("tokenContract") tokenContract?: string,
    @Query("status") status?: string
  ) {
    return this.issuanceService.findAll({ tokenContract, status });
  }

  @Post()
  create(@Body() dto: CreateIssuanceDto) {
    return this.issuanceService.create(dto);
  }

  @Post("investor")
  createInvestorRequest(@Body() dto: CreateInvestorIssuanceDto) {
    return this.issuanceService.createInvestorRequest(dto);
  }

  @Patch(":id/status")
  updateStatus(@Param("id") id: string, @Body() dto: UpdateIssuanceStatusDto) {
    return this.issuanceService.updateStatus(id, dto);
  }

  @Patch(":id/mint")
  markMinted(@Param("id") id: string, @Body() dto: MarkIssuanceMintedDto) {
    return this.issuanceService.markMinted(id, dto.txHash);
  }
}
