/**
 * Claims Provider Dashboard
 * For trusted issuers (KYC, AML, ABL) to add claims to investor OnChainIDs
 */

'use client';

import { useState } from 'react';
import { useWallet } from '@/hooks/use-wallet';
import { toast } from 'sonner';
import { RoleNav } from '@/components/layout/role-nav';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Shield, AlertCircle, CheckCircle2 } from 'lucide-react';
import { PLATFORM_ROLES, getUserRole } from '@/config/contracts';

const CLAIM_TOPICS = {
  1: 'KYC - Know Your Customer',
  2: 'AML - Anti-Money Laundering',
  3: 'Accredited Investor',
  4: 'ABL - Anti-Bitcoin Laundering',
  5: 'ABL - Custom Compliance',
  6: 'Geographic Restriction',
  7: 'Transfer Limit',
  8: 'Lock Period',
  9: 'Custom Claim 1',
  10: 'Custom Claim 2',
};

export default function ClaimsProviderPage() {
  const { address, isConnected, connectKeplr, disconnect, trexClient } = useWallet();
  const [investorWallet, setInvestorWallet] = useState('');
  const [onchainId, setOnchainId] = useState('');
  const [manualOnchainId, setManualOnchainId] = useState(''); // For direct OnChainID entry
  const [claimTopic, setClaimTopic] = useState('');
  const [claimData, setClaimData] = useState('');
  const [claimUri, setClaimUri] = useState('https://verify.zamant.io');
  const [loading, setLoading] = useState(false);
  const [existingClaims, setExistingClaims] = useState<Array<{ topic: number; issuer: string; data: string }>>([]);
  const [lookupMode, setLookupMode] = useState<'wallet' | 'onchainid'>('wallet'); // Toggle between lookup modes

  const userRole = address ? getUserRole(address) : null;
  const isProvider = userRole === 'kyc_provider' || userRole === 'aml_provider' || userRole === 'abl_provider';
  
  // Get provider info
  const getProviderInfo = () => {
    if (!address) return null;
    
    if (address === PLATFORM_ROLES.KYC_PROVIDER.address) {
      return { name: 'KYC Provider', allowedTopics: [1], color: 'bg-blue-500' };
    } else if (address === PLATFORM_ROLES.AML_PROVIDER.address) {
      return { name: 'AML Provider', allowedTopics: [2], color: 'bg-purple-500' };
    } else if (address === PLATFORM_ROLES.ABL_PROVIDER.address) {
      return { name: 'ABL Provider', allowedTopics: [5], color: 'bg-green-500' };
    }
    return null;
  };

  const providerInfo = getProviderInfo();

  const handleLookupIdentity = async () => {
    if (!trexClient) {
      toast.error('Client not initialized');
      return;
    }

    // Validate based on lookup mode
    if (lookupMode === 'wallet' && !investorWallet) {
      toast.error('Please enter an investor wallet address');
      return;
    }
    
    if (lookupMode === 'onchainid' && !manualOnchainId) {
      toast.error('Please enter an OnChainID address');
      return;
    }

    setLoading(true);
    setExistingClaims([]);
    setOnchainId('');
    
    try {
      let targetOnchainId = '';
      
      if (lookupMode === 'wallet') {
        // Try to get identity from IRS first
        const identity = await trexClient.getIdentityFromIRS(investorWallet);
        
        if (identity.identity_addr) {
          targetOnchainId = identity.identity_addr;
          toast.success('OnChainID Found in IRS!', {
            description: 'This investor is already registered',
          });
        } else {
          toast.warning('Not in IRS Yet', {
            description: 'Wallet not registered. Use "Direct OnChainID" tab if investor created OnChainID.',
          });
          setLoading(false);
          return;
        }
      } else {
        // Direct OnChainID lookup
        targetOnchainId = manualOnchainId;
        toast.info('Looking up OnChainID...');
      }
      
      // Fetch existing claims for all common topics
      const topics = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const claimsPromises = topics.map(topic =>
        trexClient.getClaimsByTopic(targetOnchainId, topic).catch(() => [])
      );
      const claimsResults = await Promise.all(claimsPromises);
      
      // Flatten and format claims
      const allClaims = claimsResults.flatMap((claims, idx) =>
        claims.map(claim => ({
          topic: topics[idx],
          issuer: claim.issuer,
          data: claim.data,
        }))
      );
      
      setOnchainId(targetOnchainId);
      setExistingClaims(allClaims);
      
      toast.success('OnChainID Loaded!', {
        description: `Found ${allClaims.length} existing claim(s)`,
      });
    } catch (error: any) {
      console.error('Lookup error:', error);
      toast.error('Lookup Failed', {
        description: error.message || 'Failed to query identity. Check if OnChainID address is correct.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddClaim = async () => {
    if (!trexClient || !onchainId || !claimTopic) {
      toast.error('Please fill in all required fields');
      return;
    }

    const topic = parseInt(claimTopic);
    
    // Validate topic is allowed for this provider
    // if (providerInfo && !providerInfo.allowedTopics.includes(topic)) {
    //   toast.error('Unauthorized', {
    //     description: `You can only add claims for topics: ${providerInfo.allowedTopics.join(', ')}`,
    //   });
    //   return;
    // }

    const loadingToast = toast.loading(`Adding claim topic ${topic}...`);
    
    try {
      // Default expiration: 1 year from now
      const oneYearFromNow = Math.floor(Date.now() / 1000) + (365 * 24 * 60 * 60);
      
      await trexClient.addClaim(
        onchainId,
        topic,
        claimData || `Claim ${topic} verified by ${providerInfo?.name}`,
        claimUri,
        oneYearFromNow
      );

      toast.success('Claim Added Successfully!', {
        id: loadingToast,
        description: `Topic ${topic} (${CLAIM_TOPICS[topic as keyof typeof CLAIM_TOPICS]}) added`,
      });

      // Reset form
      setClaimTopic('');
      setClaimData('');
      
      // Refresh claims list
      handleLookupIdentity();
    } catch (error: any) {
      console.error('Add claim error:', error);
      toast.error('Failed to Add Claim', {
        id: loadingToast,
        description: error.message || 'Transaction failed',
      });
    }
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen flex flex-col">
        <RoleNav
          address={address}
          isConnected={isConnected}
          onConnect={connectKeplr}
          onDisconnect={disconnect}
        />
        <div className="flex-1 container mx-auto py-8 text-center">
          <h1 className="text-3xl font-bold mb-6">Claims Provider Dashboard</h1>
          <p className="text-muted-foreground mb-6">Connect your wallet to manage claims</p>
          <Button onClick={connectKeplr}>Connect Wallet</Button>
        </div>
      </div>
    );
  }

  if (!isProvider || !providerInfo) {
    return (
      <div className="min-h-screen flex flex-col">
        <RoleNav
          address={address}
          isConnected={isConnected}
          onConnect={connectKeplr}
          onDisconnect={disconnect}
        />
        <div className="flex-1 container mx-auto py-8 text-center">
          <h1 className="text-3xl font-bold mb-6">Access Denied</h1>
          <p className="text-muted-foreground mb-4">
            You are not authorized as a claims provider.
          </p>
          <p className="text-sm text-muted-foreground">Connected: {address}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <RoleNav
        address={address}
        isConnected={isConnected}
        onConnect={connectKeplr}
        onDisconnect={disconnect}
      />
      <div className="flex-1 container mx-auto py-8 max-w-4xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Shield className="h-8 w-8" />
              Claims Provider Dashboard
            </h1>
            <p className="text-muted-foreground mt-1">
              Add compliance claims to investor OnChainIDs
            </p>
          </div>
          <Badge className={providerInfo.color}>{providerInfo.name}</Badge>
        </div>

        {/* Provider Info */}
        <Alert className="mb-6">
          <CheckCircle2 className="h-4 w-4" />
          <AlertDescription>
            <strong>Your Authority:</strong> You can add claims for topic(s): {' '}
            {providerInfo.allowedTopics.map(t => `${t} (${CLAIM_TOPICS[t as keyof typeof CLAIM_TOPICS]})`).join(', ')}
          </AlertDescription>
        </Alert>

        <div className="grid gap-6">
          {/* Step 1: Lookup Investor */}
          <Card>
            <CardHeader>
              <CardTitle>Step 1: Lookup Investor Identity</CardTitle>
              <CardDescription>
                Find the investor's OnChainID to add compliance claims
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Lookup Mode Toggle */}
              <div className="flex gap-2 p-1 bg-muted rounded-lg">
                <Button
                  variant={lookupMode === 'wallet' ? 'default' : 'ghost'}
                  className="flex-1"
                  onClick={() => {
                    setLookupMode('wallet');
                    setOnchainId('');
                    setExistingClaims([]);
                  }}
                >
                  By Wallet (IRS)
                </Button>
                <Button
                  variant={lookupMode === 'onchainid' ? 'default' : 'ghost'}
                  className="flex-1"
                  onClick={() => {
                    setLookupMode('onchainid');
                    setOnchainId('');
                    setExistingClaims([]);
                  }}
                >
                  Direct OnChainID
                </Button>
              </div>

              {lookupMode === 'wallet' ? (
                <div>
                  <Label htmlFor="investor-wallet">Investor Wallet Address *</Label>
                  <div className="flex gap-2">
                    <Input
                      id="investor-wallet"
                      placeholder="zig1..."
                      value={investorWallet}
                      onChange={(e) => setInvestorWallet(e.target.value)}
                      className="flex-1"
                    />
                    <Button onClick={handleLookupIdentity} disabled={loading || !investorWallet}>
                      {loading ? 'Looking up...' : 'Lookup in IRS'}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Search for already registered investors in the IRS
                  </p>
                </div>
              ) : (
                <div>
                  <Label htmlFor="manual-onchainid">OnChainID Address *</Label>
                  <div className="flex gap-2">
                    <Input
                      id="manual-onchainid"
                      placeholder="zig1... (OnChainID contract address)"
                      value={manualOnchainId}
                      onChange={(e) => setManualOnchainId(e.target.value)}
                      className="flex-1"
                    />
                    <Button onClick={handleLookupIdentity} disabled={loading || !manualOnchainId}>
                      {loading ? 'Looking up...' : 'Load OnChainID'}
                    </Button>
                  </div>
                  <Alert className="mt-2">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>For NEW investors:</strong> Enter their OnChainID contract address directly. 
                      After adding claims, the platform owner can register them in IRS.
                    </AlertDescription>
                  </Alert>
                </div>
              )}

              {onchainId && (
                <div className="space-y-3">
                  <Alert>
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <AlertDescription>
                      <strong>OnChainID Found:</strong>
                      <p className="font-mono text-xs break-all mt-1">{onchainId}</p>
                    </AlertDescription>
                  </Alert>

                  {existingClaims.length > 0 && (
                    <Alert>
                      <Shield className="h-4 w-4" />
                      <AlertDescription>
                        <strong className="block mb-2">Existing Claims ({existingClaims.length}):</strong>
                        <div className="space-y-2">
                          {existingClaims.map((claim, idx) => (
                            <div key={idx} className="flex items-center justify-between text-xs border-t pt-2 first:border-0 first:pt-0">
                              <div className="flex-1">
                                <Badge variant="secondary" className="mr-2">
                                  Topic {claim.topic}
                                </Badge>
                                <span className="text-muted-foreground">
                                  {CLAIM_TOPICS[claim.topic as keyof typeof CLAIM_TOPICS]}
                                </span>
                              </div>
                              <div className="text-right">
                                <p className="text-muted-foreground">Issuer:</p>
                                <code className="text-xs">{claim.issuer.slice(0, 12)}...</code>
                              </div>
                            </div>
                          ))}
                        </div>
                      </AlertDescription>
                    </Alert>
                  )}

                  {existingClaims.length === 0 && (
                    <Alert variant="default">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription className="text-xs">
                        No claims found. This investor needs claims to be added.
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Step 2: Add Claim */}
          {onchainId && (
            <Card>
              <CardHeader>
                <CardTitle>Step 2: Add Compliance Claim</CardTitle>
                <CardDescription>
                  Add a claim to verify the investor meets compliance requirements
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="claim-topic">Claim Topic *</Label>
                  <Input
                    id="claim-topic"
                    type="number"
                    placeholder={providerInfo.allowedTopics[0].toString()}
                    value={claimTopic}
                    onChange={(e) => setClaimTopic(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Allowed topics: {providerInfo.allowedTopics.join(', ')}
                  </p>
                </div>

                <div>
                  <Label htmlFor="claim-data">Claim Data (Optional)</Label>
                  <Input
                    id="claim-data"
                    placeholder="Verification details..."
                    value={claimData}
                    onChange={(e) => setClaimData(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="claim-uri">Claim URI</Label>
                  <Input
                    id="claim-uri"
                    value={claimUri}
                    onChange={(e) => setClaimUri(e.target.value)}
                  />
                </div>

                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    Claim will be valid for 1 year and signed by your wallet. The investor will be able to 
                    trade tokens that require this claim topic.
                  </AlertDescription>
                </Alert>

                <Button onClick={handleAddClaim} className="w-full" size="lg">
                  <Shield className="h-4 w-4 mr-2" />
                  Add Claim
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
