import { IsIn, IsOptional, IsString } from "class-validator";

export class UpdateIssuanceStatusDto {
  @IsIn(["PENDING", "APPROVED", "REJECTED"])
  @IsString()
  status!: string;

  @IsOptional()
  @IsString()
  txHash?: string;

  @IsOptional()
  @IsString()
  actorWallet?: string;

  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
