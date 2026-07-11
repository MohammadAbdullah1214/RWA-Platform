'use client';

import { useState, useEffect } from 'react';
import { useWallet } from '@/hooks/use-wallet';
import { useIdentity } from '@/hooks/use-identity';
import { useAssets } from '@/hooks/use-assets-dynamic';
import { KycApplicationForm } from '@/components/identity/kyc-application-form';
import { ClaimsCard } from '@/components/identity/claims-card';
import { TransferDialog } from '@/components/token/transfer-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Shield, CheckCircle, AlertCircle, ExternalLink, RefreshCw, UserCheck, Send, Coins } from 'lucide-react';
import { getApplicationByWallet, type KycApplication } from '@/lib/kyc-storage';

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
  } = useIdentity({ trexClient, walletAddress: address });

  const [kycApplication, setKycApplication] = useState<KycApplication | null>(null);
  const [issuerTopics, setIssuerTopics] = useState<number[] | null>(null);
  const [checkingIssuer, setCheckingIssuer] = useState(false);
  const [transferAssetId, setTransferAssetId] = useState<number | null>(null);

  // Load assets with balances
  const { assets, loading: assetsLoading, error: assetsError, refreshAssets } = useAssets({
    trexClient, 
    walletAddress: address || undefined
  });

  // Load KYC application from localStorage
  useEffect(() => {
    if (address) {
      const app = getApplicationByWallet(address);
      setKycApplication(app);
    }
  }, [address]);

  // Check if user is a trusted issuer
  useEffect(() => {
    const checkIssuerStatus = async () => {
      if (trexClient && address) {
        setCheckingIssuer(true);
        try {
          const topics = await trexClient.getIssuerTopics(address);
          setIssuerTopics(topics);
        } catch (error) {
          console.error('Failed to check issuer status:', error);
        } finally {
          setCheckingIssuer(false);
        }
      }
    };
    checkIssuerStatus();
  }, [trexClient, address]);

  if (!isConnected) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="text-center py-12">
          <Shield className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
          <h1 className="text-2xl font-bold mb-2">Identity Management</h1>
          <p className="text-muted-foreground mb-6">
            Connect your wallet to manage your on-chain identity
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
              <Shield className="h-8 w-8" />
              Identity Management
            </h1>
            <p className="text-muted-foreground mt-1">
              Manage your on-chain identity for compliant security token trading
            </p>
          </div>
          <Button
            variant="outline"
            onClick={loadIdentity}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Verification Status Banner */}
      {kycApplication?.status === 'approved' && !hasOnchainId && (
        <Alert className="mb-6 border-blue-200">
          <UserCheck className="h-4 w-4 text-blue-600" />
          <AlertTitle className="text-blue-800">KYC Approved - Processing Complete</AlertTitle>
          <AlertDescription className="text-blue-700">
            Your KYC has been approved! OnchainID created, claims added, and identity registered. 
            Click "Refresh" above to update your verification status.
          </AlertDescription>
        </Alert>
      )}

      {hasOnchainId && !isVerified && (
        <Alert className="mb-6  border-yellow-200">
          <AlertCircle className="h-4 w-4 text-yellow-600" />
          <AlertTitle className="text-yellow-800">Identity Registered - Verifying Claims</AlertTitle>
          <AlertDescription className="text-yellow-700">
            Your identity is registered in the Identity Registry. System is verifying your claims from trusted issuers.
            If you have valid KYC & AML claims, you should be verified. Click "Refresh" to update status.
          </AlertDescription>
        </Alert>
      )}

      {isVerified && (
        <Alert className="mb-6 !border-green-600">
          <CheckCircle className="h-4 w-4 !text-green-500  " />
          <AlertTitle className="text-green-800">Fully Verified </AlertTitle>
          <AlertDescription className="text-green-700">
            Your identity is fully verified! You can now trade security tokens on this platform.
          </AlertDescription>
        </Alert>
      )}

      {/* Trusted Issuer Status Banner */}
      {issuerTopics && issuerTopics.length > 0 && (
        <Alert className="mb-6 !border-purple-600 bg-purple-50">
          <Shield className="h-4 w-4 !text-purple-600" />
          <AlertTitle className="text-purple-800">Trusted Issuer</AlertTitle>
          <AlertDescription className="text-purple-700">
            You are registered as a Trusted Issuer and can add claims for topics: {issuerTopics.map(t => {
              const topicNames: Record<number, string> = {
                1: 'KYC', 2: 'AML', 3: 'Accredited Investor', 
                4: 'Residency', 5: 'Age Verification'
              };
              return topicNames[t] || `Topic ${t}`;
            }).join(', ')}. 
            Go to <strong>/manage → Identity tab</strong> to add claims to any OnchainID.
          </AlertDescription>
        </Alert>
      )}

      {/* My Assets Section - Show for verified investors with tokens */}
      {hasOnchainId && isVerified && assets && assets.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins className="h-5 w-5" />
              My Assets
            </CardTitle>
            <CardDescription>
              Security tokens you own and can transfer
            </CardDescription>
          </CardHeader>
          <CardContent>
            {assetsLoading ? (
              <p className="text-muted-foreground text-sm">Loading assets...</p>
            ) : (
              <div className="space-y-3">
                {assets
                  .filter(asset => asset.balance && parseFloat(asset.balance) > 0)
                  .map((asset) => (
                    <div 
                      key={asset.asset_id} 
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">{asset.name}</h3>
                          <Badge variant="secondary">{asset.symbol}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Balance: <span className="font-mono font-medium">{asset.balance || '0'}</span>
                        </p>
                        {asset.isVerified && (
                          <div className="flex items-center gap-1 mt-1">
                            <CheckCircle className="h-3 w-3 text-green-500" />
                            <span className="text-xs text-green-600">Verified to trade</span>
                          </div>
                        )}
                      </div>
                      <Button
                        onClick={() => setTransferAssetId(asset.asset_id)}
                        disabled={!asset.isVerified}
                        size="sm"
                      >
                        <Send className="h-4 w-4 mr-2" />
                        Transfer
                      </Button>
                    </div>
                  ))}
                {assets.filter(a => a.balance && parseFloat(a.balance) > 0).length === 0 && (
                  <p className="text-muted-foreground text-sm text-center py-4">
                    You don&apos;t own any security tokens yet
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Main Content Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Left Column: KYC Application or Identity Status */}
        <div className="space-y-6">
          {/* KYC Application Form */}
          {address && (
            <KycApplicationForm 
              walletAddress={address} 
              existingApplication={kycApplication}
            />
          )}

          {/* Info Card - How it works */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">How Verification Works</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
              <p className="text-muted-foreground">
                To trade compliant security tokens, you need to complete a multi-step verification process
                following the T-REX standard.
              </p>
              <div className="pt-2 space-y-1">
                <p className="font-medium">Verification Steps:</p>
                <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                  <li><strong>Submit KYC:</strong> Provide your identity documents and information</li>
                  <li><strong>KYC Review:</strong> Licensed KYC provider reviews and creates your OnchainID</li>
                  <li><strong>Whitelist:</strong> Platform issuer adds you to the Identity Registry</li>
                  <li><strong>Claims Added:</strong> KYC provider adds verification claims (KYC, AML)</li>
                  <li><strong>Trade:</strong> You can now trade security tokens compliantly</li>
                </ol>
              </div>
              <Button
                variant="link"
                className="p-0 h-auto text-xs"
                onClick={() => window.open('https://github.com/TokenySolutions/T-REX', '_blank')}
              >
                Learn more about T-REX Standard <ExternalLink className="h-3 w-3 ml-1" />
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Claims (only show if has OnchainID) */}
        <div>
          {hasOnchainId && identity?.onchainIdAddress ? (
            <ClaimsCard
              claims={claims}
              loading={loading}
              onAddClaim={async (topic: number, data: string, uri: string) => {
                // Investors cannot add claims - return empty promise
                return Promise.resolve('');
              }}
              canAddClaims={false}
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  Verification Claims
                </CardTitle>
                <CardDescription>
                  Your verification status will appear here
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  <Shield className="h-12 w-12 mx-auto mb-3 opacity-20" />
                  <p className="text-sm">
                    Complete KYC verification to see your claims
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Transfer Dialog */}
      {transferAssetId !== null && trexClient && address && (
        (() => {
          const asset = assets.find(a => a.asset_id === transferAssetId);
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
