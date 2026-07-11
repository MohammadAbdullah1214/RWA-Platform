'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { DEPLOYED_CONTRACTS, getUserRole } from '@/config/contracts';
import { useWallet } from '@/hooks/use-wallet';
import { toast } from 'sonner';
import { RoleNav } from '@/components/layout/role-nav';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  UserCheck, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertCircle,
  FileText,
  Shield
} from 'lucide-react';
import type { TokenInfo, RolesResponse, AllIssuersResponse, RequiredTopicsResponse, MintingCapResponse } from '@/types/contracts';
import type { ComplianceConfigResponse, ComplianceModulesResponse, TokenInfoFromFactory } from '@/types/trex-contracts';
import {
  getApplicationsByAsset,
  getPendingApplicationsByIssuer,
  approveApplication,
  rejectApplication,
  type InvestorApplication,
} from '@/lib/application-storage';
import { ComplianceModulesPanel } from '@/components/trex/compliance-modules-panel';
import { TrexClient } from '@/lib/trex-client';

export default function IssuerPage() {
  const params = useParams();
  const assetId = parseInt(params.assetId as string) as 1 | 2;
  const { address, isConnected, connectKeplr, disconnect, trexClient } = useWallet();
  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null);
  const [tokenDetails, setTokenDetails] = useState<TokenInfoFromFactory | null>(null);
  const [mintingCap, setMintingCap] = useState<MintingCapResponse | null>(null);
  const [roles, setRoles] = useState<RolesResponse | null>(null);
  const [issuers, setIssuers] = useState<AllIssuersResponse | null>(null);
  const [topics, setTopics] = useState<RequiredTopicsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [complianceConfig, setComplianceConfig] = useState<ComplianceConfigResponse | null>(null);
  const [complianceModules, setComplianceModules] = useState<ComplianceModulesResponse | null>(null);

  const [mintAddress, setMintAddress] = useState('');
  const [mintAmount, setMintAmount] = useState('');
  const [burnAmount, setBurnAmount] = useState('');
  const [applications, setApplications] = useState<InvestorApplication[]>([]);
  const [selectedApp, setSelectedApp] = useState<InvestorApplication | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  
  // Add Claim Dialog State
  const [addClaimDialogOpen, setAddClaimDialogOpen] = useState(false);
  const [selectedInvestor, setSelectedInvestor] = useState<{ wallet: string; onchainId: string; name: string } | null>(null);
  const [claimTopic, setClaimTopic] = useState('5');
  const [claimData, setClaimData] = useState('');
  const [claimUri, setClaimUri] = useState('https://verify.zamant.io');

  const userRole = address ? getUserRole(address) : null;
  const staticCanManage = userRole === `asset${assetId}_issuer`;
  const dynamicCanManage = tokenDetails && address && tokenDetails.legal_owner.toLowerCase() === address.toLowerCase();
  const canManageAsset = staticCanManage || dynamicCanManage;

  useEffect(() => {
    const checkAuthorization = async () => {
      if (!address || !isConnected) {
        setCheckingAuth(false);
        return;
      }
      
      setCheckingAuth(true);
      try {
        const client = await TrexClient.connectReadOnly();
        const token = await client.getTokenByAssetId(assetId);
        setTokenDetails(token);
      } catch (error) {
        console.error('Failed to load token details:', error);
      } finally {
        setCheckingAuth(false);
      }
    };
    
    checkAuthorization();
  }, [address, isConnected, assetId]);

  useEffect(() => {
    if (trexClient && tokenDetails) {
      loadData();
    }
  }, [trexClient, tokenDetails, assetId]);

  useEffect(() => {
    if (address) {
      loadApplications();
    }
  }, [address, assetId]);

  const loadApplications = () => {
    if (!address) return;
    const apps = getApplicationsByAsset(assetId);
    setApplications(apps);
  };



  const loadData = async () => {
    if (!trexClient || !tokenDetails) return;
    setLoading(true);
    try {
      const tokenData = await trexClient.getTokenByAssetId(assetId);
      
      // Query actual token contract for supply and decimals
      const tokenInfoFromContract = await trexClient.getTokenInfoForContract(tokenDetails.contract_address);
      
      const [rolesData, issuersData, topicsData, mintingCapData, complianceConfigData, complianceModulesData] = await Promise.all([
        trexClient.getRolesForAsset(assetId),
        trexClient.getTrustedIssuersForAsset(assetId),
        trexClient.getRequiredTopicsForAsset(assetId),
        trexClient.getMintingCap(assetId).catch(() => null), // SECURITY: Query minting cap
        trexClient.getComplianceConfigForAsset(assetId).catch(() => null),
        trexClient.getComplianceModulesForAsset(assetId).catch(() => null),
      ]);

      // Merge Factory data with token contract data
      const info: TokenInfo = {
        name: tokenData.name,
        symbol: tokenData.symbol,
        decimals: tokenInfoFromContract.decimals,
        total_supply: tokenInfoFromContract.total_supply,
      };
      setTokenInfo(info);
      setRoles(rolesData);
      setIssuers(issuersData);
      setTopics(topicsData);
      setMintingCap(mintingCapData);
      setComplianceConfig(complianceConfigData);
      setComplianceModules(complianceModulesData);
    } catch (error) {
      toast.error('Failed to load asset data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleMint = async () => {
    if (!trexClient || !address || !mintAddress || !mintAmount) {
      toast.error('Missing required fields');
      return;
    }
    
    if (!tokenDetails) {
      toast.error('Token details not loaded');
      return;
    }
    
    // SECURITY: Warn if minting to self
    if (mintAddress.toLowerCase() === address.toLowerCase()) {
      const confirmed = confirm(
        `⚠️ WARNING: You are about to mint tokens to YOUR OWN ADDRESS!\n\n` +
        `Recipient: ${mintAddress}\n` +
        `Your Address: ${address}\n\n` +
        `This is unusual. Are you sure you want to continue?`
      );
      
      if (!confirmed) {
        toast.info('Minting cancelled');
        return;
      }
    }
    
    // SECURITY: Validate address format
    if (!mintAddress.startsWith('zig1') || mintAddress.length < 40) {
      toast.error('Invalid ZigChain address', {
        description: 'Address must start with zig1 and be at least 40 characters'
      });
      return;
    }
    
    // SECURITY: Check minting cap before attempting to mint
    if (mintingCap) {
      const requestedAmount = BigInt(mintAmount);
      const available = BigInt(mintingCap.available_to_mint);
      
      if (requestedAmount > available) {
        toast.error('Minting Cap Exceeded', {
          description: `Cannot mint ${mintAmount}. Only ${mintingCap.available_to_mint} tokens available (Cap: ${mintingCap.minting_cap}, Current: ${mintingCap.current_supply})`
        });
        return;
      }
    }
    
    console.log('Minting with:', {
      assetId,
      mintAddress,
      mintAmount,
      tokenContract: tokenDetails.contract_address,
      connectedWallet: address,
      legalOwner: tokenDetails.legal_owner,
      isMintingToSelf: mintAddress.toLowerCase() === address.toLowerCase()
    });
    
    try {
      // Check if recipient is verified first
      const loadingToast = toast.loading('Checking recipient verification...');
      
      try {
        const isVerified = await trexClient.isVerifiedForAsset(assetId, mintAddress);
        
        if (!isVerified.verified) {
          const realReason = typeof isVerified.reason === 'string' ? isVerified.reason.trim() : '';
          let errorMsg = realReason;

          if (!errorMsg) {
            // Fall back to the older UX guidance only when the chain does not
            // give us a concrete verification reason.
            const irsIdentity = await trexClient.getIdentityFromIRS(mintAddress);
            const requiredTopics = topics?.topics || [];

            if (!irsIdentity.identity_addr) {
              errorMsg = 'Recipient not verified for this asset. Investor has no OnChainID. Please approve their application first.';
            } else {
              errorMsg = requiredTopics.length > 0
                ? `Recipient not verified for this asset. Required claims: ${requiredTopics.join(', ')}. Investor needs claims from authorized providers.`
                : 'Recipient not verified for this asset.';
            }
          }
          
          toast.error('Recipient Not Verified', {
            id: loadingToast,
            description: errorMsg
          });
          return;
        }
      } catch (verifyError) {
        console.log('Verification check error (continuing):', verifyError);
        // Don't fail - continue to mint attempt
      }
      
      // CRITICAL: Verify wallet address before minting
      console.log('🔍 Pre-mint verification:');
      console.log('  Connected Wallet:', address);
      console.log('  TrexClient Wallet:', trexClient.getWalletAddress());
      console.log('  Mint Recipient:', mintAddress);
      console.log('  Token Contract:', tokenDetails.contract_address);
      
      if (trexClient.getWalletAddress() !== address) {
        toast.error('Wallet Mismatch!', {
          id: loadingToast,
          description: `Client wallet (${trexClient.getWalletAddress()?.slice(0, 10)}...) doesn't match connected wallet (${address.slice(0, 10)}...). Please reconnect your wallet.`
        });
        return;
      }
      
      toast.loading('Minting tokens...', { id: loadingToast });
      const txHash = await trexClient.mintTokens(assetId, mintAddress, mintAmount);
      
      toast.success('Tokens Minted Successfully!', {
        id: loadingToast,
        description: `Minted ${mintAmount} to ${mintAddress.slice(0, 10)}... | TX: ${txHash.slice(0, 10)}...`
      });
      
      setMintAddress('');
      setMintAmount('');
      await loadData();
    } catch (error: any) {
      console.error('❌ Mint error:', error);
      const errorMsg = error.message || error.toString();
      
      let userMsg = 'Failed to mint tokens';
      let description = errorMsg;
      
      if (errorMsg.includes('does not exist on chain')) {
        userMsg = 'Wallet Not Funded';
        description = `The connected wallet needs ZIG tokens for gas fees. Please fund your wallet first.`;
      } else if (errorMsg.includes('Unauthorized')) {
        userMsg = 'Unauthorized';
        description = 'You need AGENT role on the token contract to mint';
      } else if (errorMsg.includes('not found') || errorMsg.includes('not registered')) {
        userMsg = 'Recipient Not Registered';
        description = 'Recipient not registered in Identity Registry';
      }
      
      toast.error(userMsg, { description });
    }
  };

  const handleBurn = async () => {
    if (!trexClient || !address || !burnAmount) {
      toast.error('Missing required fields');
      return;
    }
    try {
      toast.loading('Burning tokens...');
      await trexClient.burnTokens(assetId, burnAmount);
      toast.success(`Burned ${burnAmount} tokens`);
      setBurnAmount('');
      await loadData();
    } catch (error) {
      toast.error('Failed to burn tokens');
      console.error(error);
    }
  };

  const handleApproveApplication = async (app: InvestorApplication) => {
    if (!trexClient || !address) return;

    const loadingToast = toast.loading('Processing application...');
    
    try {
      let onchainIdAddress: string;

      // NEW: Check if investor already created their own OnChainID
      if (app.onchainIdAddress && app.onchainIdCreatedByInvestor) {
        onchainIdAddress = app.onchainIdAddress;
        console.log('[Issuer Approval] ✅ Investor provided OnChainID:', onchainIdAddress);
        
        toast.success('Using Investor\'s OnChainID!', {
          id: loadingToast,
          description: `Address: ${onchainIdAddress.slice(0, 20)}...`,
        });
      } else {
        // FALLBACK: Check if investor already has OnChainID (in IRS or local IR)
        console.log('[Issuer Approval] Checking IRS for wallet:', app.walletAddress);
        const irsIdentity = await trexClient.getIdentityFromIRS(app.walletAddress);
        console.log('[Issuer Approval] IRS Identity:', irsIdentity);
        
        if (irsIdentity.identity_addr) {
          // Investor already has OnChainID in IRS - reuse it
          onchainIdAddress = irsIdentity.identity_addr;
          console.log('[Issuer Approval] ✅ Found in IRS:', onchainIdAddress);
          
          toast.success('Existing OnChainID Found in IRS!', {
            id: loadingToast,
            description: `Reusing: ${onchainIdAddress.slice(0, 20)}...`,
          });
        } else {
          // Check local IR for this asset
          console.log('[Issuer Approval] Checking local IR for asset:', assetId);
          const localIdentity = await trexClient.getIdentityForAsset(assetId, app.walletAddress);
          console.log('[Issuer Approval] Local IR Identity:', localIdentity);
          
          if (localIdentity.identity_addr) {
            // Has OnChainID in local IR
            onchainIdAddress = localIdentity.identity_addr;
            console.log('[Issuer Approval] ✅ Found in Local IR:', onchainIdAddress);
            
            toast.success('Existing OnChainID Found in Local IR!', {
              id: loadingToast,
              description: `Reusing: ${onchainIdAddress.slice(0, 20)}...`,
            });
          } else {
            // No OnChainID exists - create new one (ONLY if investor didn't create)
            console.log('[Issuer Approval] ❌ No existing OnChainID found - creating new');
            toast.loading('Creating new OnChainID for investor...', { id: loadingToast });
            
            // Instantiate OnChainID FOR investor (issuer instantiates, investor owns)
            // Message: { "owner": "<investor_wallet>" }
            // Reference: contracts/onchainid/src/msg.rs InstantiateMsg
            onchainIdAddress = await trexClient.createOnChainIdForInvestor(
              app.walletAddress, // Investor is owner
              `OnChainID-${app.fullName.replace(/\s+/g, '')}`
            );
            console.log('[Issuer Approval] ✅ Created new OnChainID:', onchainIdAddress);
            
            toast.success('OnChainID Created!', {
              id: loadingToast,
              description: `New OnChainID: ${onchainIdAddress.slice(0, 20)}...`,
            });
          }
        }
      }

      // Approve application with OnChainID
      // The onchainIdCreatedByInvestor flag was already set when investor applied
      approveApplication(app.id, onchainIdAddress, address);

      toast.success('Application Approved!', {
        description: `Investor can now receive claims for Asset ${assetId}`,
      });

      loadApplications();
    } catch (error: any) {
      console.error('Approval error:', error);
      toast.error('Approval Failed', {
        id: loadingToast,
        description: error.message || 'Failed to process application',
      });
    }
  };

  const handleRejectApplication = (app: InvestorApplication) => {
    if (!address || !rejectionReason.trim()) {
      toast.error('Please provide a rejection reason');
      return;
    }

    try {
      rejectApplication(app.id, rejectionReason, address);
      toast.success('Application Rejected');
      setSelectedApp(null);
      setRejectionReason('');
      loadApplications();
    } catch (error: any) {
      toast.error('Rejection Failed', {
        description: error.message,
      });
    }
  };

  const handleAddClaim = async () => {
    if (!trexClient || !selectedInvestor) return;

    const loadingToast = toast.loading(`Adding claim topic ${claimTopic}...`);
    
    try {
      // Default expiration: 1 year from now
      const oneYearFromNow = Math.floor(Date.now() / 1000) + (365 * 24 * 60 * 60);
      
      await trexClient.addClaim(
        selectedInvestor.onchainId,
        parseInt(claimTopic),
        claimData || `Claim ${claimTopic} for ${selectedInvestor.name}`,
        claimUri,
        oneYearFromNow
      );

      toast.success('Claim Added Successfully!', {
        id: loadingToast,
        description: `Topic ${claimTopic} added to ${selectedInvestor.name}`,
      });

      setAddClaimDialogOpen(false);
      setSelectedInvestor(null);
      setClaimTopic('5');
      setClaimData('');
    } catch (error: any) {
      console.error('Add claim error:', error);
      toast.error('Failed to Add Claim', {
        id: loadingToast,
        description: error.message || 'Transaction failed',
      });
    }
  };

  const handleRegisterToIRS = async (app: InvestorApplication) => {
    if (!app.onchainIdAddress) {
      toast.error('No OnChainID found');
      return;
    }

    // AUTHORITY CHECK: Only IRS owner or linked IR can register to IRS
    // Per contract: identity_registry_storage/src/contract.rs line 81
    // Must be: IRS owner (platform owner) OR linked registry agent
    // 
    // TODO: This should be called by PLATFORM OWNER, not asset issuer!
    // Asset issuer doesn't have permission to register to IRS directly.
    // 
    // Options:
    // 1. Platform owner dashboard registers after issuer approval
    // 2. Bind IR as agent and call via IR contract
    // 3. Grant asset issuer IRS agent role (security consideration)
    
    toast.warning('IRS Registration Permission Issue', {
      description: 'Only platform owner can register to IRS. Contact administrator.',
    });
    
    return; // Disabled until authority model is resolved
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
          <h1 className="text-3xl font-bold mb-6">Asset Issuer Dashboard</h1>
          <p className="text-muted-foreground mb-6">Connect your wallet to manage this asset</p>
          <Button onClick={connectKeplr}>Connect Wallet</Button>
        </div>
      </div>
    );
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex flex-col">
        <RoleNav
          address={address}
          isConnected={isConnected}
          onConnect={connectKeplr}
          onDisconnect={disconnect}
        />
        <div className="flex-1 container mx-auto py-8 text-center">
          <h1 className="text-3xl font-bold mb-6">Checking Authorization...</h1>
          <p className="text-muted-foreground">Please wait</p>
        </div>
      </div>
    );
  }

  if (!canManageAsset) {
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
            You do not have permission to manage Asset {assetId}.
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
      <div className="flex-1 container mx-auto py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">
            {tokenInfo?.name || `Asset ${assetId}`} Issuer Dashboard
          </h1>
          <p className="text-muted-foreground">
            {tokenInfo?.symbol} - Connected: {address?.slice(0, 12)}...
          </p>
          {trexClient?.getWalletAddress() && address && trexClient.getWalletAddress() !== address && (
            <Alert variant="destructive" className="mt-2">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs">
                <strong>⚠️ Wallet Mismatch Detected!</strong>
                <p className="mt-1">Client: {trexClient.getWalletAddress()!.slice(0, 10)}...{trexClient.getWalletAddress()!.slice(-6)}</p>
                <p>Connected: {address.slice(0, 10)}...{address.slice(-6)}</p>
                <p className="mt-1 text-red-700">Please disconnect and reconnect your wallet.</p>
              </AlertDescription>
            </Alert>
          )}
        </div>
        <Badge variant="default">Issuer</Badge>
      </div>

      {/* Role Warning - Removed invalid is_agent check */}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Token Information</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : tokenInfo && tokenDetails ? (
              <div className="space-y-2 text-sm">
                <div>
                  <span className="font-semibold">Name:</span> {tokenInfo.name}
                </div>
                <div>
                  <span className="font-semibold">Symbol:</span> {tokenInfo.symbol}
                </div>
                <div>
                  <span className="font-semibold">Decimals:</span> {tokenInfo.decimals}
                </div>
                <div>
                  <span className="font-semibold">Total Supply:</span> {tokenInfo.total_supply}
                </div>
                {mintingCap && (
                  <>
                    <div className="pt-2 border-t">
                      <span className="font-semibold">Minting Cap:</span> {mintingCap.minting_cap}
                    </div>
                    <div>
                      <span className="font-semibold">Available to Mint:</span>{' '}
                      <span className="text-green-600 font-bold">{mintingCap.available_to_mint}</span>
                    </div>
                  </>
                )}
                <div>
                  <span className="font-semibold">Token Address:</span>
                  <p className="text-xs break-all">{tokenDetails.contract_address}</p>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground">No data</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Asset Roles</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : roles ? (
              <div className="space-y-2 text-sm">
                <div>
                  <span className="font-semibold">Owner:</span>
                  <p className="text-xs break-all">{roles.owner}</p>
                </div>
                <div>
                  <span className="font-semibold">Issuer:</span>
                  <p className="text-xs break-all">{roles.issuer}</p>
                </div>
                <div>
                  <span className="font-semibold">Controller:</span>
                  <p className="text-xs break-all">{roles.controller || 'Not set'}</p>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground">No data</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Mint Tokens</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <Label htmlFor="mint-address">Recipient Address</Label>
                <div className="flex gap-2">
                  <Input
                    id="mint-address"
                    placeholder="zig1..."
                    value={mintAddress}
                    onChange={(e) => setMintAddress(e.target.value)}
                    autoComplete="off"
                    className="flex-1"
                  />
                  {mintAddress && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setMintAddress('')}
                      title="Clear address"
                    >
                      ✕
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Enter the investor's wallet address (must be verified with OnChainID and required claims)
                </p>
              </div>
              <div>
                <Label htmlFor="mint-amount">Amount (in base units)</Label>
                <Input
                  id="mint-amount"
                  type="number"
                  placeholder="1000000 (= 1 token with 6 decimals)"
                  value={mintAmount}
                  onChange={(e) => setMintAmount(e.target.value)}
                  autoComplete="off"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Enter amount in base units. E.g., 1000000 = 1 token (with 6 decimals)
                </p>
              </div>
              
              {/* Show warning if trying to mint to self */}
              {address && mintAddress && mintAddress.toLowerCase() === address.toLowerCase() && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Warning:</strong> You are minting to your own address ({address.slice(0, 12)}...). 
                    Make sure this is intentional!
                  </AlertDescription>
                </Alert>
              )}
              
              <Button onClick={handleMint} className="w-full" disabled={!mintAddress || !mintAmount}>
                Mint Tokens
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Burn Tokens</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <Label htmlFor="burn-amount">Amount</Label>
                <Input
                  id="burn-amount"
                  type="number"
                  placeholder="1000"
                  value={burnAmount}
                  onChange={(e) => setBurnAmount(e.target.value)}
                />
              </div>
              <Button onClick={handleBurn} variant="destructive" className="w-full">
                Burn Tokens
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Trusted Issuers</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : issuers && issuers.issuers.length > 0 ? (
              <div className="space-y-2">
                {issuers.issuers.map((issuer, idx) => (
                  <div key={idx} className="p-3 border rounded-lg">
                    <p className="text-xs break-all mb-2">{issuer.issuer}</p>
                    <div className="flex gap-2">
                      {issuer.topics.map((topic) => (
                        <Badge key={topic} variant="secondary">
                          Topic {topic}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">No trusted issuers</p>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Required Claim Topics</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : topics && topics.topics.length > 0 ? (
              <div className="flex gap-2">
                {topics.topics.map((topic) => (
                  <Badge key={topic} variant="default">
                    Topic {topic}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">No required topics</p>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Contract Addresses</CardTitle>
          </CardHeader>
          <CardContent>
            {tokenDetails ? (
              <div className="grid gap-2 text-xs">
                <div>
                  <span className="font-semibold">Token:</span>
                  <p className="break-all">{tokenDetails.contract_address}</p>
                </div>
                <div>
                  <span className="font-semibold">Identity Registry:</span>
                  <p className="break-all">{tokenDetails.identity_registry}</p>
                </div>
                <div>
                  <span className="font-semibold">Trusted Issuers Registry:</span>
                  <p className="break-all">{tokenDetails.trusted_issuers_registry}</p>
                </div>
                <div>
                  <span className="font-semibold">Claim Topics Registry:</span>
                  <p className="break-all">{tokenDetails.claim_topics_registry}</p>
                </div>
                <div>
                  <span className="font-semibold">Compliance:</span>
                  <p className="break-all">{tokenDetails.compliance}</p>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground">Loading...</p>
            )}
          </CardContent>
        </Card>

        {tokenDetails && (
          <ComplianceModulesPanel
            assetId={assetId}
            complianceAddress={tokenDetails.compliance}
            tokenAddress={tokenDetails.contract_address}
            complianceConfig={complianceConfig}
            complianceModules={complianceModules}
            trexClient={trexClient}
            onReload={loadData}
          />
        )}

        {/* Investor Applications Section */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="h-5 w-5" />
              Investor Applications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="pending" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="pending">
                  Pending ({applications.filter(a => a.status === 'pending').length})
                </TabsTrigger>
                <TabsTrigger value="approved">
                  Approved ({applications.filter(a => a.status === 'approved').length})
                </TabsTrigger>
                <TabsTrigger value="rejected">
                  Rejected ({applications.filter(a => a.status === 'rejected').length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="pending" className="space-y-4 mt-4">
                {applications.filter(a => a.status === 'pending').length === 0 ? (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>No pending applications</AlertDescription>
                  </Alert>
                ) : (
                  applications.filter(a => a.status === 'pending').map((app) => (
                    <Card key={app.id}>
                      <CardContent className="pt-6">
                        <div className="space-y-4">
                          <div className="flex items-start justify-between">
                            <div className="space-y-1">
                              <p className="font-semibold text-lg">{app.fullName}</p>
                              <p className="text-sm text-muted-foreground">{app.email}</p>
                              <p className="text-xs text-muted-foreground">
                                Applied: {new Date(app.submittedAt).toLocaleDateString()}
                              </p>
                            </div>
                            <Badge variant="outline">{app.entityType}</Badge>
                          </div>

                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="text-muted-foreground">Wallet:</span>
                              <p className="font-mono text-xs break-all">{app.walletAddress}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Jurisdiction:</span>
                              <p>{app.jurisdiction}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Document Type:</span>
                              <p className="capitalize">{app.documentType.replace('_', ' ')}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Document #:</span>
                              <p className="font-mono text-xs">{app.documentNumber}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Accreditation:</span>
                              <p>{app.isAccredited ? 'Yes' : 'No'}</p>
                            </div>
                            {app.isAccredited && app.accreditationType && (
                              <div>
                                <span className="text-muted-foreground">Type:</span>
                                <p className="capitalize">{app.accreditationType.replace('_', ' ')}</p>
                              </div>
                            )}
                          </div>

                          {app.onchainIdAddress && app.onchainIdCreatedByInvestor && (
                            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md p-3">
                              <p className="text-sm font-medium text-green-900 dark:text-green-100 mb-1">
                                ✅ Investor Created Their OnChainID
                              </p>
                              <p className="text-xs font-mono text-green-700 dark:text-green-300 break-all">
                                {app.onchainIdAddress}
                              </p>
                            </div>
                          )}

                          <div className="flex gap-2 pt-2">
                            <Button
                              onClick={() => handleApproveApplication(app)}
                              className="flex-1"
                            >
                              <CheckCircle2 className="h-4 w-4 mr-2" />
                              {app.onchainIdAddress && app.onchainIdCreatedByInvestor 
                                ? 'Approve (Use Investor OnChainID)' 
                                : 'Approve & Create OnChainID'}
                            </Button>
                            <Button
                              onClick={() => setSelectedApp(app)}
                              variant="destructive"
                              className="flex-1"
                            >
                              <XCircle className="h-4 w-4 mr-2" />
                              Reject
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </TabsContent>

              <TabsContent value="approved" className="space-y-4 mt-4">
                {applications.filter(a => a.status === 'approved').length === 0 ? (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>No approved applications</AlertDescription>
                  </Alert>
                ) : (
                  applications.filter(a => a.status === 'approved').map((app) => (
                    <Card key={app.id}>
                      <CardContent className="pt-6">
                        <div className="space-y-3">
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="font-semibold text-lg">{app.fullName}</p>
                              <p className="text-sm text-muted-foreground">{app.email}</p>
                            </div>
                            <Badge variant="default">Approved</Badge>
                          </div>
                          
                          <div className="space-y-2 text-sm">
                            <div>
                              <span className="text-muted-foreground">Wallet:</span>
                              <p className="font-mono text-xs break-all">{app.walletAddress}</p>
                            </div>
                            {app.onchainIdAddress && (
                              <div>
                                <span className="text-muted-foreground">OnChainID:</span>
                                <p className="font-mono text-xs break-all">{app.onchainIdAddress}</p>
                                {app.onchainIdCreatedByInvestor && (
                                  <Badge variant="outline" className="mt-1">Self-Created</Badge>
                                )}
                              </div>
                            )}
                            {app.reviewedAt && (
                              <div>
                                <span className="text-muted-foreground">Approved:</span>
                                <p>{new Date(app.reviewedAt).toLocaleDateString()}</p>
                              </div>
                            )}
                          </div>

                          {/* ERC-3643 Workflow Status */}
                          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-md p-3 mt-3">
                            <p className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
                              📋 ERC-3643 Onboarding Progress
                            </p>
                            <div className="space-y-1 text-xs">
                              <div className="flex items-center gap-2">
                                <span className="text-green-600">✓</span>
                                <span>Step 1: OnChainID Created</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-yellow-600">→</span>
                                <span>Step 2: Add Claims (KYC/AML)</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={app.registeredInIRS ? "text-green-600" : "text-gray-400"}>
                                  {app.registeredInIRS ? "✓" : "○"}
                                </span>
                                <span>Step 3: Register to IRS</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex gap-2 mt-3">
                            {app.onchainIdAddress && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="flex-1"
                                onClick={() => {
                                  setSelectedInvestor({
                                    wallet: app.walletAddress,
                                    onchainId: app.onchainIdAddress!,
                                    name: app.fullName,
                                  });
                                  setAddClaimDialogOpen(true);
                                }}
                              >
                                <Shield className="h-4 w-4 mr-2" />
                                Add Claims
                              </Button>
                            )}
                            
                            {app.onchainIdAddress && !app.registeredInIRS && (
                              <div className="flex-1">
                                <Button
                                  size="sm"
                                  className="w-full"
                                  disabled
                                  title="Only platform owner can register to IRS"
                                >
                                  <AlertCircle className="h-4 w-4 mr-2" />
                                  IRS Registration (Owner Only)
                                </Button>
                                <p className="text-xs text-muted-foreground mt-1 text-center">
                                  Contact platform owner
                                </p>
                              </div>
                            )}

                            {app.registeredInIRS && (
                              <div className="flex-1 flex items-center justify-center text-sm text-green-600 dark:text-green-400">
                                <CheckCircle2 className="h-4 w-4 mr-2" />
                                Registered in IRS
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </TabsContent>

              <TabsContent value="rejected" className="space-y-4 mt-4">
                {applications.filter(a => a.status === 'rejected').length === 0 ? (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>No rejected applications</AlertDescription>
                  </Alert>
                ) : (
                  applications.filter(a => a.status === 'rejected').map((app) => (
                    <Card key={app.id}>
                      <CardContent className="pt-6">
                        <div className="space-y-3">
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="font-semibold text-lg">{app.fullName}</p>
                              <p className="text-sm text-muted-foreground">{app.email}</p>
                            </div>
                            <Badge variant="destructive">Rejected</Badge>
                          </div>
                          
                          <div className="space-y-2 text-sm">
                            <div>
                              <span className="text-muted-foreground">Wallet:</span>
                              <p className="font-mono text-xs break-all">{app.walletAddress}</p>
                            </div>
                            {app.rejectionReason && (
                              <div>
                                <span className="text-muted-foreground">Reason:</span>
                                <p className="text-destructive">{app.rejectionReason}</p>
                              </div>
                            )}
                            {app.reviewedAt && (
                              <div>
                                <span className="text-muted-foreground">Rejected:</span>
                                <p>{new Date(app.reviewedAt).toLocaleDateString()}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      {/* Rejection Dialog */}
      {selectedApp && (
        <Dialog open={!!selectedApp} onOpenChange={() => setSelectedApp(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reject Application</DialogTitle>
              <DialogDescription>
                Please provide a reason for rejecting {selectedApp.fullName}&apos;s application.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="rejection-reason">Rejection Reason</Label>
                <Input
                  id="rejection-reason"
                  placeholder="Enter reason..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => handleRejectApplication(selectedApp)}
                  variant="destructive"
                  className="flex-1"
                >
                  Confirm Rejection
                </Button>
                <Button
                  onClick={() => {
                    setSelectedApp(null);
                    setRejectionReason('');
                  }}
                  variant="outline"
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Add Claim Dialog */}
      {selectedInvestor && (
        <Dialog open={addClaimDialogOpen} onOpenChange={setAddClaimDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Claim to Investor</DialogTitle>
              <DialogDescription>
                Add a compliance claim to {selectedInvestor.name}&apos;s OnChainID
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  <strong>OnChainID:</strong>
                  <p className="font-mono text-xs break-all mt-1">{selectedInvestor.onchainId}</p>
                </AlertDescription>
              </Alert>

              <div>
                <Label htmlFor="claim-topic">Claim Topic *</Label>
                <Input
                  id="claim-topic"
                  type="number"
                  placeholder="5"
                  value={claimTopic}
                  onChange={(e) => setClaimTopic(e.target.value)}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Common topics: 1=KYC, 2=AML, 3=Accredited, 4=ABL, 5=Custom
                </p>
              </div>

              <div>
                <Label htmlFor="claim-data">Claim Data (Optional)</Label>
                <Input
                  id="claim-data"
                  placeholder="Verification data..."
                  value={claimData}
                  onChange={(e) => setClaimData(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="claim-uri">Claim URI</Label>
                <Input
                  id="claim-uri"
                  placeholder="https://verify.zamant.io"
                  value={claimUri}
                  onChange={(e) => setClaimUri(e.target.value)}
                />
              </div>

              <Alert>
                <Shield className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  Claim will be valid for 1 year and signed by your wallet as the issuer.
                </AlertDescription>
              </Alert>

              <div className="flex gap-2">
                <Button
                  onClick={handleAddClaim}
                  className="flex-1"
                >
                  Add Claim
                </Button>
                <Button
                  onClick={() => {
                    setAddClaimDialogOpen(false);
                    setSelectedInvestor(null);
                    setClaimTopic('5');
                    setClaimData('');
                  }}
                  variant="outline"
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
    </div>
  );
}
