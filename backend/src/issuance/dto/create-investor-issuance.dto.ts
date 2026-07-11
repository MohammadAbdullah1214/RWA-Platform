import { IsNumber, IsString } from "class-validator";

export class CreateInvestorIssuanceDto {
  @IsString()
  tokenContract!: string;

  @IsNumber()
  assetId!: number;

  @IsString()
  recipient!: string;

  @IsString()
  requester!: string;

  @IsString()
  amount!: string;
}
