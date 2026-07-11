"use client";

import { apiFetch } from "@/lib/backend";

export interface InvestorIssuanceRequestInput {
  tokenContract: string;
  assetId: number;
  recipient: string;
  requester: string;
  amount: string;
}

export function createInvestorIssuanceRequest(
  input: InvestorIssuanceRequestInput,
) {
  return apiFetch("/issuance-requests/investor", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
