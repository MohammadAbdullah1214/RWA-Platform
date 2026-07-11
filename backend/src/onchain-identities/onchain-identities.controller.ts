import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import { UpsertOnchainIdentityDto } from "./dto/upsert-onchain-identity.dto";
import { OnchainIdentitiesService } from "./onchain-identities.service";

@Controller("onchain-identities")
export class OnchainIdentitiesController {
  constructor(private readonly identities: OnchainIdentitiesService) {}

  @Get(":walletAddress")
  findByWallet(@Param("walletAddress") walletAddress: string) {
    return this.identities.findByWallet(walletAddress);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  upsert(@Body() dto: UpsertOnchainIdentityDto) {
    return this.identities.upsert(dto);
  }

  @Patch(":walletAddress/registered")
  markRegistered(@Param("walletAddress") walletAddress: string) {
    return this.identities.markRegistered(walletAddress);
  }
}
