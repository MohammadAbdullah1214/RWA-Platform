/**
 * Public Asset Portal
 * Browse all available assets and apply for investment access
 */

'use client';

import { useState, useEffect } from 'react';
import { useWallet } from '@/hooks/use-wallet';
import { useAssets } from '@/hooks/use-assets-dynamic';
import { ApplicationFormDialog } from '@/components/identity/application-form-dialog';
import { TransferDialog } from '@/components/token/transfer-dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Globe, 
  Building2, 
  Shield, 
  CheckCircle2, 
  AlertCircle,
  RefreshCw,
  TrendingUp,
  Users,
  FileCheck,
  ArrowRight,
} from 'lucide-react';
import { DEPLOYED_CONTRACTS } from '@/config/contracts';
import { getApplicationsByWallet, getInvestorStatus, type InvestorApplication } from '@/lib/application-storage';
import { formatBalance } from '@/lib/utils';

export default function PublicPortalPage() {
  const { address, isConnected, connectKeplr, trexClient } = useWallet();
  const { assets, loading, error, refreshAssets } = useAssets({
    trexClient,
    walletAddress: address || undefined,
    autoRefresh: true,
    refreshInterval: 30000,
  });

  const [selectedAsset, setSelectedAsset] = useState<{ id: number; name: string; issuer: string } | null>(null);
  const [applicationDialogOpen, setApplicationDialogOpen] = useState(false);
  const [userApplications, setUserApplications] = useState<InvestorApplication[]>([]);
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [selectedTransferAsset, setSelectedTransferAsset] = useState<{
    assetId: number;
    symbol: string;
    name: string;
    balance: string;
    decimals: number;
    tokenContract: string;
  } | null>(null);

  // Load user's applications
  useEffect(() => {
    if (address) {
      const apps = getApplicationsByWallet(address);
      setUserApplications(apps);
    } else {
      setUserApplications([]);
    }
  }, [address, applicationDialogOpen]); // Refresh when dialog closes
  const handleApplyClick = (assetId: number, assetName: string, assetIssuer: string) => {
    if (!isConnected) {
      connectKeplr();
      return;
    }

    setSelectedAsset({ id: assetId, name: assetName, issuer: assetIssuer });
    setApplicationDialogOpen(true);
  };

  const handleTransferClick = (asset: typeof assets[0]) => {
    if (!isConnected) {
      connectKeplr();
      return;
    }

    setSelectedTransferAsset({
      assetId: asset.asset_id,
      symbol: asset.symbol,
      name: asset.name,
      balance: asset.balance!,
      decimals: asset.decimals,
      tokenContract: asset.contract_address,
    });
    setTransferDialogOpen(true);
  };

  const getApplicationStatus = (assetId: number): InvestorApplication | null => {
    return userApplications.find(app => app.assetId === assetId) || null;
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Globe className="h-8 w-8" />
              Asset Marketplace
            </h1>
            <p className="text-muted-foreground mt-1">
              Browse compliant security tokens and apply for investment access
            </p>
          </div>
          <Button
            variant="outline"
            onClick={refreshAssets}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {!isConnected && (
          <Alert>
            <Shield className="h-4 w-4" />
            <AlertTitle>Connect Wallet to Apply</AlertTitle>
            <AlertDescription>
              Connect your wallet to submit investment applications and view your status.
            </AlertDescription>
          </Alert>
        )}
      </div>

      {/* Error State */}
      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error Loading Assets</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Loading State */}
      {loading && assets.length === 0 && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-3/4 mb-2" />
                <Skeleton className="h-4 w-full" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Assets Grid */}
      {assets.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {assets.map((asset) => {
            const application = getApplicationStatus(asset.asset_id);
            const hasBalance = asset.balance && parseInt(asset.balance) > 0;

            return (
              <Card key={asset.asset_id} className="flex flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="flex items-center gap-2">
                        <Building2 className="h-5 w-5 text-primary" />
                        {asset.name}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        <code className="text-xs">{asset.symbol}</code>
                      </CardDescription>
                    </div>
                    {asset.isVerified && (
                      <Badge variant="default" className="bg-green-500">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        Verified
                      </Badge>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="flex-1 flex flex-col">
                  {/* Asset Info */}
                  <div className="space-y-3 mb-4 flex-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Total Supply:</span>
                      <span className="font-mono">
                        {formatBalance(asset.total_supply, asset.decimals)}
                      </span>
                    </div>

                    {hasBalance && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Your Balance:</span>
                        <span className="font-mono font-semibold text-primary">
                          {formatBalance(asset.balance!, asset.decimals)}
                        </span>
                      </div>
                    )}

                    {/* Required Claims */}
                    <div>
                      <p className="text-sm text-muted-foreground mb-2">Required Compliance:</p>
                      <div className="flex flex-wrap gap-1">
                        {asset.requiredTopicNames.map((topic, idx) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            <FileCheck className="h-3 w-3 mr-1" />
                            {topic}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {/* Legal Owner */}
                    <div className="text-xs">
                      <span className="text-muted-foreground">Issuer: </span>
                      <code className="text-xs">{asset.legal_owner.slice(0, 20)}...</code>
                    </div>
                  </div>

                  {/* Application Status & Actions */}
                  {application && (
                    <Alert className="mb-4">
                      {application.status === 'pending' && (
                        <>
                          <AlertCircle className="h-4 w-4" />
                          <AlertTitle className="text-sm">Application Pending</AlertTitle>
                          <AlertDescription className="text-xs">
                            Awaiting issuer review
                          </AlertDescription>
                        </>
                      )}
                      {application.status === 'approved' && (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-green-500" />
                          <AlertTitle className="text-sm">Application Approved</AlertTitle>
                          <AlertDescription className="text-xs">
                            OnChainID created - awaiting claims
                          </AlertDescription>
                        </>
                      )}
                      {application.status === 'rejected' && (
                        <>
                          <AlertCircle className="h-4 w-4 text-destructive" />
                          <AlertTitle className="text-sm">Application Rejected</AlertTitle>
                          <AlertDescription className="text-xs">
                            {application.rejectionReason || 'Contact issuer for details'}
                          </AlertDescription>
                        </>
                      )}
                    </Alert>
                  )}

                  {/* Action Buttons */}
                  {!application && (
                    <Button
                      className="w-full"
                      onClick={() => handleApplyClick(asset.asset_id, asset.name, asset.legal_owner)}
                    >
                      Apply for Access
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  )}

                  {asset.isVerified && hasBalance && (
                    <Button 
                      className="w-full" 
                      variant="outline"
                      onClick={() => handleTransferClick(asset)}
                    >
                      <TrendingUp className="h-4 w-4 mr-2" />
                      Transfer Tokens
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {!loading && assets.length === 0 && !error && (
        <Card className="text-center py-12">
          <CardContent>
            <Building2 className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-xl font-bold mb-2">No Assets Available</h2>
            <p className="text-muted-foreground">
              No security tokens have been deployed yet. Check back soon!
            </p>
          </CardContent>
        </Card>
      )}

      {/* Platform Info Footer */}
      <Card className="mt-8">
        <CardHeader>
          <CardTitle className="text-lg">Platform Infrastructure</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3 text-sm">
            <div>
              <span className="font-semibold block mb-1">Factory Contract</span>
              <code className="text-xs break-all block">
                {DEPLOYED_CONTRACTS.FACTORY.address}
              </code>
            </div>
            <div>
              <span className="font-semibold block mb-1">Identity Registry Storage</span>
              <code className="text-xs break-all block">
                {DEPLOYED_CONTRACTS.IRS.address}
              </code>
              <p className="text-xs text-muted-foreground mt-1">
                Shared identity storage for all assets
              </p>
            </div>
            <div>
              <span className="font-semibold block mb-1">Network</span>
              <p className="text-xs">ZigChain Testnet</p>
              <code className="text-xs">zig-test-2</code>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Application Dialog */}
      {selectedAsset && address && (
        <ApplicationFormDialog
          open={applicationDialogOpen}
          onOpenChange={setApplicationDialogOpen}
          assetId={selectedAsset.id}
          assetName={selectedAsset.name}
          assetIssuer={selectedAsset.issuer}
          walletAddress={address}
        />
      )}

      {/* Transfer Dialog */}
      {selectedTransferAsset && trexClient && address && (
        <TransferDialog
          open={transferDialogOpen}
          onOpenChange={setTransferDialogOpen}
          trexClient={trexClient}
          tokenContract={selectedTransferAsset.tokenContract}
          assetId={selectedTransferAsset.assetId}
          assetName={selectedTransferAsset.name}
          assetSymbol={selectedTransferAsset.symbol}
          userBalance={selectedTransferAsset.balance}
          decimals={selectedTransferAsset.decimals}
          onSuccess={() => {
            setTransferDialogOpen(false);
            refreshAssets();
          }}
        />
      )}
    </div>
  );
}
