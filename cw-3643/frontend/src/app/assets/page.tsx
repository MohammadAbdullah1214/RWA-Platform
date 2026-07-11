'use client';

import { useState } from 'react';
import { useWallet } from '@/hooks/use-wallet';
import { useAssets } from '@/hooks/use-assets-dynamic';
import { TransferDialog } from '@/components/token/transfer-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { 
  Coins, 
  Send, 
  CheckCircle, 
  XCircle, 
  AlertCircle, 
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export default function AssetsPage() {
  const { address, isConnected, connectKeplr, trexClient } = useWallet();
  const { assets, loading, error, refreshAssets } = useAssets({
    trexClient,
    walletAddress: address || undefined,
  });

  const [transferAssetId, setTransferAssetId] = useState<number | null>(null);

  if (!isConnected) {
    return (
      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <div className="text-center">
          <Coins className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
          <h1 className="text-3xl font-bold mb-2">My Assets</h1>
          <p className="text-muted-foreground mb-6">
            Connect your wallet to view your compliant security tokens
          </p>
          <Button onClick={connectKeplr} size="lg">
            Connect Wallet
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Coins className="h-8 w-8" />
              My Assets
            </h1>
            <p className="text-muted-foreground mt-1">
              View and manage your compliant security tokens
            </p>
          </div>
          <Button
            onClick={refreshAssets}
            variant="outline"
            size="sm"
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
        <div className="text-sm text-muted-foreground">
          Connected: <span className="font-mono">{address?.slice(0, 20)}...</span>
        </div>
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
      {loading && (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-32 mb-2" />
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
      {!loading && assets && assets.length > 0 && (
        <>
          {/* My Holdings - Assets with balance */}
          <div className="mb-8">
            <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
              <ShieldCheck className="h-6 w-6" />
              My Holdings
            </h2>
            {assets.filter(asset => asset.balance && parseFloat(asset.balance) > 0).length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center text-muted-foreground">
                  <Coins className="h-12 w-12 mx-auto mb-3 opacity-20" />
                  <p>You don&apos;t own any security tokens yet</p>
                  <p className="text-sm mt-2">
                    Complete verification to receive tokens from issuers
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {assets
                  .filter(asset => asset.balance && parseFloat(asset.balance) > 0)
                  .map((asset) => (
                    <Card key={asset.asset_id} className="relative">
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div>
                            <CardTitle className="flex items-center gap-2">
                              {asset.name}
                              <Badge variant="secondary">{asset.symbol}</Badge>
                            </CardTitle>
                            <CardDescription className="mt-1">
                              Asset ID: {asset.asset_id}
                            </CardDescription>
                          </div>
                          {asset.isVerified ? (
                            <Badge variant="default" className="bg-green-500">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Verified
                            </Badge>
                          ) : (
                            <Badge variant="destructive">
                              <XCircle className="h-3 w-3 mr-1" />
                              Not Verified
                            </Badge>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          <div>
                            <p className="text-sm text-muted-foreground mb-1">Your Balance</p>
                            <p className="text-2xl font-bold font-mono">
                              {asset.balance || '0'} {asset.symbol}
                            </p>
                          </div>

                          {asset.isVerified ? (
                            <div className="flex items-center gap-2 text-sm text-green-600">
                              <CheckCircle className="h-4 w-4" />
                              <span>You can transfer this asset</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-sm text-amber-600">
                              <AlertCircle className="h-4 w-4" />
                              <span>Complete verification to transfer</span>
                            </div>
                          )}

                          <Button
                            onClick={() => setTransferAssetId(asset.asset_id)}
                            disabled={!asset.isVerified}
                            className="w-full"
                          >
                            <Send className="h-4 w-4 mr-2" />
                            Transfer Tokens
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            )}
          </div>

          {/* All Available Assets - For verification status */}
          <div>
            <h2 className="text-2xl font-semibold mb-4">All Available Assets</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {assets.map((asset) => (
                <Card key={asset.asset_id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="flex items-center gap-2">
                          {asset.name}
                          <Badge variant="outline">{asset.symbol}</Badge>
                        </CardTitle>
                        <CardDescription className="mt-1">
                          Asset ID: {asset.asset_id}
                        </CardDescription>
                      </div>
                      {asset.isVerified ? (
                        <Badge variant="default" className="bg-green-500">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Verified
                        </Badge>
                      ) : (
                        <Badge variant="secondary">
                          <XCircle className="h-3 w-3 mr-1" />
                          Not Verified
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Your Balance</p>
                          <p className="font-mono font-medium">
                            {asset.balance || '0'} {asset.symbol}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Total Supply</p>
                          <p className="font-mono text-xs">
                            {parseFloat(asset.total_supply).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Required Claims</p>
                        <div className="flex flex-wrap gap-1">
                          {asset.requiredTopicNames.map((topic, idx) => (
                            <Badge key={idx} variant="secondary" className="text-xs">
                              {topic}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      {!asset.isVerified && asset.verificationReason && (
                        <Alert variant="default" className="py-2">
                          <AlertCircle className="h-3 w-3" />
                          <AlertDescription className="text-xs">
                            {asset.verificationReason}
                          </AlertDescription>
                        </Alert>
                      )}

                      {asset.isVerified && parseFloat(asset.balance || '0') === 0 && (
                        <Alert className="py-2">
                          <AlertDescription className="text-xs">
                            You are verified but don&apos;t own any tokens yet. Contact the issuer to receive tokens.
                          </AlertDescription>
                        </Alert>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Empty State */}
      {!loading && (!assets || assets.length === 0) && (
        <Card>
          <CardContent className="pt-12 pb-12 text-center">
            <Coins className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-20" />
            <h3 className="text-xl font-semibold mb-2">No Assets Available</h3>
            <p className="text-muted-foreground mb-6">
              No security tokens have been deployed yet
            </p>
          </CardContent>
        </Card>
      )}

      {/* Transfer Dialog */}
      {transferAssetId !== null && trexClient && (
        (() => {
          const asset = assets?.find(a => a.asset_id === transferAssetId);
          if (!asset) return null;
          
          return (
            <TransferDialog
              open={transferAssetId !== null}
              onOpenChange={(open) => {
                if (!open) setTransferAssetId(null);
              }}
              trexClient={trexClient}
              tokenContract={asset.contract_address}
              assetId={asset.asset_id}
              assetName={asset.name}
              assetSymbol={asset.symbol}
              userBalance={asset.balance || '0'}
              decimals={asset.decimals}
              onSuccess={() => {
                refreshAssets();
              }}
            />
          );
        })()
      )}
    </div>
  );
}
