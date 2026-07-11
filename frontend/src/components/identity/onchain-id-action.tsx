"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { ExternalLink, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useOnchainIdentity } from "@/hooks/use-onchain-identity";
import type { TrexClient } from "@/lib/trex-client";

interface OnchainIdActionProps {
  walletAddress: string;
  trexClient?: TrexClient | null;
  canCreate?: boolean;
  refreshKey?: number;
  variant?: ComponentProps<typeof Button>["variant"];
  size?: ComponentProps<typeof Button>["size"];
  className?: string;
}

function getExplorerUrl(onchainIdAddress: string) {
  return `https://testnet.zigscan.org/smart-contracts/contract/${onchainIdAddress}`;
}

export function OnchainIdAction({
  walletAddress,
  trexClient,
  canCreate = true,
  refreshKey,
  variant = "outline",
  size,
  className,
}: OnchainIdActionProps) {
  const {
    onchainIdAddress,
    loading,
    creating,
    create,
    refresh,
  } = useOnchainIdentity(walletAddress, trexClient);

  const openOnchainId = () => {
    if (!onchainIdAddress) return;
    window.open(
      getExplorerUrl(onchainIdAddress),
      "_blank",
      "noopener,noreferrer",
    );
  };

  const createOnchainId = async () => {
    const loadingToast = toast.loading("Creating OnChainID...");

    try {
      const address = await create();
      toast.success("OnChainID created", {
        id: loadingToast,
        description: `${address.slice(0, 18)}...`,
      });
    } catch (error: any) {
      const message = error.message || "Transaction failed";
      toast.error(
        message.includes("backend")
          ? "OnChainID created, storage failed"
          : "Failed to create OnChainID",
        {
        id: loadingToast,
        description: message,
        },
      );
    }
  };

  useOnchainIdentityRefresh(refreshKey, refresh);

  if (onchainIdAddress) {
    return (
      <Button
        variant={variant}
        size={size}
        className={className}
        onClick={openOnchainId}
      >
        <ExternalLink className="h-4 w-4 mr-2" />
        View OnChainID
      </Button>
    );
  }

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      onClick={createOnchainId}
      disabled={
        !canCreate || loading || creating || !trexClient || !walletAddress
      }
      title={
        canCreate
          ? undefined
          : "Connect this investor wallet to create its OnChainID"
      }
    >
      <UserCheck
        className={`h-4 w-4 mr-2 ${creating ? "animate-pulse" : ""}`}
      />
      {loading ? "Checking..." : creating ? "Creating..." : "Create OnChainID"}
    </Button>
  );
}

function useOnchainIdentityRefresh(
  refreshKey: number | undefined,
  refresh: () => Promise<unknown>,
) {
  const previousKeyRef = useRef(refreshKey);

  useEffect(() => {
    if (refreshKey === undefined || previousKeyRef.current === refreshKey) {
      previousKeyRef.current = refreshKey;
      return;
    }

    previousKeyRef.current = refreshKey;
    refresh().catch(() => null);
  }, [refresh, refreshKey]);
}
