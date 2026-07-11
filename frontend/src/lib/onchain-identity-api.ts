"use client";

import { apiFetch } from "@/lib/backend";

export type StoredOnchainIdentityStatus =
  | "PENDING_REGISTRATION"
  | "REGISTERED";

export interface StoredOnchainIdentity {
  id: string;
  walletAddress: string;
  onchainIdAddress: string;
  status: StoredOnchainIdentityStatus;
  createTxHash?: string | null;
  registeredAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SaveOnchainIdentityInput {
  walletAddress: string;
  onchainIdAddress: string;
  createTxHash?: string;
}

export function getStoredOnchainIdentity(walletAddress: string) {
  return apiFetch<StoredOnchainIdentity | null>(
    `/onchain-identities/${encodeURIComponent(walletAddress)}`,
  );
}

export function saveStoredOnchainIdentity(input: SaveOnchainIdentityInput) {
  return apiFetch<StoredOnchainIdentity>("/onchain-identities", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
