"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TrexClient } from "@/lib/trex-client";
import {
  getStoredOnchainIdentity,
  saveStoredOnchainIdentity,
  type StoredOnchainIdentity,
} from "@/lib/onchain-identity-api";

type IdentitySource = "identity_registry" | "identity_registry_storage" | "database" | null;

export interface OnchainIdentityState {
  onchainIdAddress: string | null;
  source: IdentitySource;
  storedIdentity: StoredOnchainIdentity | null;
}

const emptyState: OnchainIdentityState = {
  onchainIdAddress: null,
  source: null,
  storedIdentity: null,
};

export function useOnchainIdentity(
  walletAddress: string,
  trexClient?: TrexClient | null,
) {
  const requestRef = useRef(0);
  const [identity, setIdentity] = useState<OnchainIdentityState>(emptyState);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;

    if (!walletAddress || !trexClient) {
      setIdentity(emptyState);
      setLoading(false);
      return emptyState;
    }

    setLoading(true);

    const [chainResult, storedResult] = await Promise.allSettled([
      trexClient.resolveOnchainIdentity(walletAddress),
      getStoredOnchainIdentity(walletAddress),
    ]);

    if (requestId !== requestRef.current) {
      return emptyState;
    }

    const chainIdentity =
      chainResult.status === "fulfilled" ? chainResult.value : null;
    const storedIdentity =
      storedResult.status === "fulfilled" ? storedResult.value : null;

    const nextIdentity: OnchainIdentityState =
      chainIdentity?.onchainIdAddress
        ? {
            onchainIdAddress: chainIdentity.onchainIdAddress,
            source: chainIdentity.source,
            storedIdentity,
          }
        : storedIdentity?.onchainIdAddress
          ? {
              onchainIdAddress: storedIdentity.onchainIdAddress,
              source: "database",
              storedIdentity,
            }
          : emptyState;

    setIdentity(nextIdentity);
    setLoading(false);
    return nextIdentity;
  }, [trexClient, walletAddress]);

  const create = useCallback(async () => {
    if (!walletAddress || !trexClient) {
      throw new Error("Wallet and signing client are required.");
    }

    setCreating(true);
    try {
      const onchainIdAddress = await trexClient.createOnChainIdForInvestor(
        walletAddress,
        `OnChainID-${walletAddress.slice(0, 10)}`,
      );

      let storedIdentity: StoredOnchainIdentity | null = null;
      let saveError: unknown = null;

      try {
        storedIdentity = await saveStoredOnchainIdentity({
          walletAddress,
          onchainIdAddress,
        });
      } catch (error) {
        saveError = error;
      }

      setIdentity({
        onchainIdAddress,
        source: storedIdentity ? "database" : null,
        storedIdentity,
      });

      if (saveError) {
        throw new Error(
          "OnChainID was created, but the backend could not store it.",
        );
      }

      return onchainIdAddress;
    } finally {
      setCreating(false);
    }
  }, [trexClient, walletAddress]);

  useEffect(() => {
    load().catch(() => {
      setIdentity(emptyState);
      setLoading(false);
    });
  }, [load]);

  return {
    ...identity,
    loading,
    creating,
    create,
    refresh: load,
  };
}
