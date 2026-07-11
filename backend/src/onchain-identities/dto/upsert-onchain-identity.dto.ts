import { IsOptional, IsString, MinLength } from "class-validator";

export class UpsertOnchainIdentityDto {
  @IsString()
  @MinLength(8)
  walletAddress!: string;

  @IsString()
  @MinLength(8)
  onchainIdAddress!: string;

  @IsString()
  @IsOptional()
  createTxHash?: string;
}
