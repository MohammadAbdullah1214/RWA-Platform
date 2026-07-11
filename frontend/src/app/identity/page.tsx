"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Shield,
  Wallet,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ClaimsCard } from "@/components/identity/claims-card";
import { OnchainIdAction } from "@/components/identity/onchain-id-action";
import { useIdentity } from "@/hooks/use-identity";
import { useWallet } from "@/hooks/use-wallet";
import {
  getKycApplicationByWallet,
  type KycApplication,
} from "@/lib/kyc-api";

export default function IdentityPage() {
  const { address, trexClient, connectKeplr, isConnected } = useWallet();
  const {
    identity,
    loading,
    error,
    loadIdentity,
    hasOnchainId,
    isVerified,
    claims,
  } = useIdentity();
  const [application, setApplication] = useState<KycApplication | null>(null);

  useEffect(() => {
    if (!address) {
      setApplication(null);
      return;
    }

    getKycApplicationByWallet(address).then(setApplication).catch(() => {
      setApplication(null);
    });
  }, [address]);

  if (!isConnected) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="text-center py-12">
          <Shield className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
          <h1 className="text-2xl font-bold mb-2">Identity Vault</h1>
          <p className="text-muted-foreground mb-6">
            Connect your wallet to view your OnChainID and verification claims.
          </p>
          <Button
            onClick={connectKeplr}
            size="lg"
            className="bg-linear-to-tr from-[#172E7F] to-[#2A5FA6]"
          >
            Connect Wallet
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 glass-panel rounded-[22px]">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-linear-to-tr from-[#172E7F] to-[#2A5FA6]">
            <Shield className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Identity Vault</h1>
            <p className="text-sm text-gray-600">
              Your OnChainID, registry status, and trusted claims.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <OnchainIdAction walletAddress={address || ""} trexClient={trexClient} />
          <Button variant="outline" onClick={loadIdentity} disabled={loading}>
            <RefreshCw
              className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      <Alert className="mb-6 border-blue-200 bg-blue-50">
        <Wallet className="h-4 w-4 text-blue-600" />
        <AlertTitle className="text-blue-900">
          KYC starts from a token request
        </AlertTitle>
        <AlertDescription className="text-blue-700">
          Select an asset and click Request Tokens. The platform will check that
          token&apos;s required topics and route only missing claims to a trusted
          issuer.
        </AlertDescription>
      </Alert>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-3 mb-6">
        <StatusCard
          title="OnChainID"
          value={hasOnchainId ? "Created" : "Not created"}
          tone={hasOnchainId ? "success" : "muted"}
          description={
            hasOnchainId
              ? identity?.onchainIdAddress || "Identity contract found"
              : "Create one before or during a token verification flow."
          }
        />
        <StatusCard
          title="Registry Verification"
          value={isVerified ? "Verified" : "Not verified"}
          tone={isVerified ? "success" : "warning"}
          description={
            identity?.verificationReason ||
            "Verification depends on the selected token rules."
          }
        />
        <StatusCard
          title="Latest KYC Request"
          value={application ? formatStatus(application.status) : "None"}
          tone={application?.status === "APPROVED" ? "success" : "muted"}
          description={
            application
              ? `${application.assetSymbol || "Token"} request submitted ${new Date(
                  application.submittedAt,
                ).toLocaleDateString()}`
              : "Start from an asset to create a token-scoped request."
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.25fr]">
        <Card className="bg-white rounded-2xl">
          <CardHeader>
            <CardTitle>Wallet Identity</CardTitle>
            <CardDescription>
              Current wallet and identity contract details.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <InfoRow label="Wallet" value={address || "-"} mono />
            <InfoRow
              label="OnChainID"
              value={identity?.onchainIdAddress || "Not found"}
              mono={!!identity?.onchainIdAddress}
            />
            <InfoRow label="Country" value={identity?.country || "Unknown"} />

            {identity?.onchainIdAddress && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  window.open(
                    `https://testnet.zigscan.org/smart-contracts/contract/${identity.onchainIdAddress}`,
                    "_blank",
                    "noopener,noreferrer",
                  )
                }
              >
                View on explorer
                <ExternalLink className="h-3 w-3 ml-2" />
              </Button>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              Generic KYC submissions have been removed from this page. Claims
              are requested only when a token needs them.
            </div>

            <Link href="/assets" className="text-xs text-blue-700 underline">
              Browse assets to request tokens
            </Link>
          </CardContent>
        </Card>

        {hasOnchainId && identity?.onchainIdAddress ? (
          <ClaimsCard
            claims={claims}
            loading={loading}
            onAddClaim={async () => ""}
            canAddClaims={false}
          />
        ) : (
          <Card className="bg-white rounded-2xl">
            <CardHeader>
              <CardTitle>Verification Claims</CardTitle>
              <CardDescription>
                Trusted issuer claims will appear after token-scoped KYC.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="py-12 text-center text-sm text-muted-foreground">
                No OnChainID claims found for this wallet.
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function StatusCard({
  title,
  value,
  description,
  tone,
}: {
  title: string;
  value: string;
  description: string;
  tone: "success" | "warning" | "muted";
}) {
  return (
    <Card className="bg-white rounded-2xl">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="mb-2 flex items-center gap-2">
          {tone === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          ) : tone === "warning" ? (
            <AlertCircle className="h-4 w-4 text-yellow-600" />
          ) : null}
          <span className="text-xl font-semibold">{value}</span>
        </div>
        <p className="text-xs text-muted-foreground break-all">{description}</p>
      </CardContent>
    </Card>
  );
}

function InfoRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={`text-right ${
          mono ? "font-mono text-xs break-all" : "font-medium"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function formatStatus(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
