import { Module } from "@nestjs/common";
import { OnchainIdentitiesController } from "./onchain-identities.controller";
import { OnchainIdentitiesService } from "./onchain-identities.service";

@Module({
  controllers: [OnchainIdentitiesController],
  providers: [OnchainIdentitiesService],
  exports: [OnchainIdentitiesService],
})
export class OnchainIdentitiesModule {}
