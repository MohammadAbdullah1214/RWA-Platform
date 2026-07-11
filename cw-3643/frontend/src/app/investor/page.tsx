'use client';

import { useEffect, useState } from 'react';
import { useWallet } from '@/hooks/use-wallet';
import { RoleNav } from '@/components/layout/role-nav';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { ContractClient } from '@/lib/contract-client';
import { DEPLOYED_CONTRACTS } from '@/config/contracts';
import {
  submitApplication,
  getApplicationsByWallet,
  type InvestorApplication,
} from '@/lib/application-storage';
import type { AllTokensResponse, TokenInfoResponse } from '@/types/contracts';
import { CheckCircle2, AlertCircle, Clock, FileText, Shield, Building2, User } from 'lucide-react';

export default function InvestorPage() {
  const { address, isConnected, connectKeplr, disconnect } = useWallet();
  const [client, setClient] = useState<ContractClient | null>(null);
  const [signingClient, setSigningClient] = useState<ContractClient | null>(null);
  const [applications, setApplications] = useState<InvestorApplication[]>([]);
  const [availableAssets, setAvailableAssets] = useState<TokenInfoResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [showApplicationDialog, setShowApplicationDialog] = useState(false);
  const [myOnChainId, setMyOnChainId] = useState<string>('');
  const [creatingOnChainId, setCreatingOnChainId] = useState(false);
  const [checkingOnChainId, setCheckingOnChainId] = useState(false);
  
  // Verification status
  const [verificationStatus, setVerificationStatus] = useState<{
    hasKYC: boolean;
    hasAML: boolean;
    isVerifiedAsset1: boolean;
    isVerifiedAsset2: boolean;
  }>({
    hasKYC: false,
    hasAML: false,
    isVerifiedAsset1: false,
    isVerifiedAsset2: false,
  });

  // Application form state
  const [selectedAsset, setSelectedAsset] = useState<string>('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [entityType, setEntityType] = useState<'individual' | 'entity'>('individual');
  const [country, setCountry] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [documentType, setDocumentType] = useState<string>('passport');
  const [documentNumber, setDocumentNumber] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [incorporationDate, setIncorporationDate] = useState('');
  const [isAccredited, setIsAccredited] = useState(false);
  const [accreditationType, setAccreditationType] = useState<string>('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (address && isConnected) {
      loadClient();
      loadApplications();
    }
  }, [address, isConnected]);

  useEffect(() => {
    if (client) {
      loadAvailableAssets();
    }
  }, [client]);

  const loadClient = async () => {
    if (!address) return;
    try {
      // Read-only client for queries
      const newClient = await ContractClient.connectReadOnly();
      setClient(newClient);

      // Signing client for OnChainID creation
      if (window.keplr) {
        const offlineSigner = window.keplr.getOfflineSigner('zig-test-2');
        const signClient = await ContractClient.connectWithSigner(offlineSigner, address);
        setSigningClient(signClient);
      }
    } catch (error) {
      console.error('Failed to connect client:', error);
      toast.error('Failed to connect to blockchain');
    }
  };

  const loadApplications = () => {
    if (!address) return;
    const apps = getApplicationsByWallet(address);
    setApplications(apps);
    
    // Check if investor already has OnChainID in any application
    const existingOnChainId = apps.find(app => app.onchainIdAddress && app.onchainIdCreatedByInvestor)?.onchainIdAddress;
    if (existingOnChainId) {
      setMyOnChainId(existingOnChainId);
      checkVerificationStatus(existingOnChainId);
    }
  };

  const checkVerificationStatus = async (onchainIdAddress: string) => {
    if (!client || !address) return;
    
    try {
      // Check if OnChainID has KYC claim (topic 1)
      const kycCheck = await client.hasValidClaim(onchainIdAddress, 1);
      
      // Check if OnChainID has AML claim (topic 2)
      const amlCheck = await client.hasValidClaim(onchainIdAddress, 2);
      
      // Check if verified for Asset 1 (MPRE)
      let verified1 = false;
      try {
        const result1 = await client.isVerified(address, 1);
        verified1 = result1.verified;
      } catch (e) {
        console.log('Not verified for Asset 1:', e);
      }
      
      // Check if verified for Asset 2 (GOLD)
      let verified2 = false;
      try {
        const result2 = await client.isVerified(address, 2);
        verified2 = result2.verified;
      } catch (e) {
        console.log('Not verified for Asset 2:', e);
      }
      
      setVerificationStatus({
        hasKYC: kycCheck.valid,
        hasAML: amlCheck.valid,
        isVerifiedAsset1: verified1,
        isVerifiedAsset2: verified2,
      });
    } catch (error) {
      console.error('Failed to check verification status:', error);
    }
  };

  const handleCreateOnChainId = async () => {
    if (!address || !signingClient) {
      toast.error('Please connect your wallet first');
      return;
    }

    if (myOnChainId) {
      toast.info('You already have an OnChainID');
      return;
    }

    setCreatingOnChainId(true);
    try {
      toast.info('Creating your OnChainID...');
      
      // Instantiate OnChainID with investor as owner
      // Message format: { "owner": "zig1..." }
      // Reference: contracts/onchainid/src/msg.rs InstantiateMsg
      const result = await signingClient.instantiateOnChainId(
        address, // Investor is the owner
        `OnChainID-${address.slice(0, 10)}`
      );

      if (!result.contractAddress) {
        throw new Error('No contract address returned');
      }

      setMyOnChainId(result.contractAddress);
      
      toast.success('OnChainID Created Successfully!', {
        description: `Address: ${result.contractAddress.slice(0, 20)}...`,
      });
      
      console.log('[OnChainID Created]', {
        address: result.contractAddress,
        owner: address,
        txHash: result.transactionHash,
      });
    } catch (error: any) {
      console.error('OnChainID creation failed:', error);
      toast.error('Failed to create OnChainID', {
        description: error.message || 'Transaction failed',
      });
    } finally {
      setCreatingOnChainId(false);
    }
  };

  const loadAvailableAssets = async () => {
    if (!client) return;
    setLoading(true);
    try {
      const tokens = await client.allTokens(undefined, 100);
      if (tokens && tokens.tokens) {
        setAvailableAssets(tokens.tokens);
      }
    } catch (error) {
      console.error('Failed to load assets:', error);
      toast.error('Failed to load available assets');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitApplication = async () => {
    if (!address) {
      toast.error('Please connect your wallet');
      return;
    }
    // Check OnChainID first
    if (!myOnChainId) {
      toast.error('Please create your OnChainID first', {
        description: 'Click "Create My OnChainID" button before submitting application',
      });
      return;
    }
    // Validation
    if (!selectedAsset || !fullName || !email || !country || !jurisdiction || !documentNumber) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (!termsAccepted) {
      toast.error('You must accept the terms and conditions');
      return;
    }

    if (entityType === 'individual' && !dateOfBirth) {
      toast.error('Date of birth is required for individuals');
      return;
    }

    if (entityType === 'entity' && !incorporationDate) {
      toast.error('Incorporation date is required for entities');
      return;
    }

    try {
      const asset = availableAssets.find(a => a.asset_id.toString() === selectedAsset);
      if (!asset) {
        toast.error('Invalid asset selected');
        return;
      }

      const application = submitApplication({
        walletAddress: address,
        assetId: asset.asset_id,
        assetName: asset.name,
        assetIssuer: asset.legal_owner,
        fullName,
        email,
        entityType,
        country,
        jurisdiction,
        documentType: documentType as any,
        documentNumber,
        dateOfBirth: entityType === 'individual' ? dateOfBirth : undefined,
        incorporationDate: entityType === 'entity' ? incorporationDate : undefined,
        isAccredited,
        accreditationType: isAccredited ? (accreditationType as any) : undefined,
        termsAccepted: true,
        notes,
        onchainIdAddress: myOnChainId, // Investor's self-created OnChainID
        onchainIdCreatedByInvestor: true, // Flag to indicate self-creation
      });

      toast.success('Application submitted successfully!', {
        description: `Your application for ${asset.name} has been submitted for review.`,
      });

      // Reset form
      setShowApplicationDialog(false);
      resetForm();
      loadApplications();
    } catch (error: any) {
      console.error('Application submission error:', error);
      toast.error('Failed to submit application', {
        description: error.message || 'Please try again',
      });
    }
  };

  const resetForm = () => {
    setSelectedAsset('');
    setFullName('');
    setEmail('');
    setEntityType('individual');
    setCountry('');
    setJurisdiction('');
    setDocumentType('passport');
    setDocumentNumber('');
    setDateOfBirth('');
    setIncorporationDate('');
    setIsAccredited(false);
    setAccreditationType('');
    setTermsAccepted(false);
    setNotes('');
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="bg-yellow-50"><Clock className="h-3 w-3 mr-1" />Pending Review</Badge>;
      case 'approved':
        return <Badge variant="default" className="bg-green-50 text-green-700"><CheckCircle2 className="h-3 w-3 mr-1" />Approved</Badge>;
      case 'rejected':
        return <Badge variant="destructive"><AlertCircle className="h-3 w-3 mr-1" />Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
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
          <Shield className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
          <h1 className="text-3xl font-bold mb-6">Investor Onboarding</h1>
          <p className="text-muted-foreground mb-6">
            Apply for access to security tokens and manage your applications
          </p>
          <Button onClick={connectKeplr} size="lg">
            Connect Wallet to Get Started
          </Button>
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
            <h1 className="text-3xl font-bold">Investor Onboarding</h1>
            <p className="text-muted-foreground">
              Apply for access to security tokens - Connected: {address?.slice(0, 12)}...
            </p>
          </div>
          <div className="flex gap-2">
            {!myOnChainId ? (
              <Button 
                onClick={handleCreateOnChainId} 
                size="lg" 
                variant="default"
                disabled={creatingOnChainId}
              >
                <Shield className="h-4 w-4 mr-2" />
                {creatingOnChainId ? 'Creating...' : 'Create My OnChainID'}
              </Button>
            ) : (
              <Badge variant="default" className="px-4 py-2">
                <CheckCircle2 className="h-4 w-4 mr-2" />
                OnChainID Created
              </Badge>
            )}
            <Button 
              onClick={() => setShowApplicationDialog(true)} 
              size="lg"
              disabled={!myOnChainId}
            >
              <FileText className="h-4 w-4 mr-2" />
              New Application
            </Button>
          </div>
        </div>

        {/* OnChainID Status Card */}
        {myOnChainId && (
          <>
            <Alert className="mb-4 bg-green-50 border-green-200">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertTitle className="text-green-800">Your OnChainID is Ready</AlertTitle>
              <AlertDescription className="text-green-700">
                <p className="font-mono text-xs break-all mb-2">{myOnChainId}</p>
                <p className="text-xs">You can now submit applications to asset issuers. They will add compliance claims to your OnChainID after reviewing your documents.</p>
              </AlertDescription>
            </Alert>

            {/* ERC-3643 Verification Status */}
            <Card className="mb-6 border-blue-200 bg-blue-50/50 dark:bg-blue-900/10">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Shield className="h-5 w-5 text-blue-600" />
                      ERC-3643 Compliance Status
                    </CardTitle>
                    <CardDescription>
                      Your identity verification status for trading
                    </CardDescription>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => myOnChainId && checkVerificationStatus(myOnChainId)}
                  >
                    Refresh Status
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {/* Claims Status */}
                  <div className="bg-white dark:bg-gray-800 rounded-lg p-3 border">
                    <p className="text-sm font-medium mb-2">Compliance Claims</p>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2">
                          {verificationStatus.hasKYC ? (
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                          ) : (
                            <Clock className="h-4 w-4 text-gray-400" />
                          )}
                          <span>KYC Claim (Topic 1)</span>
                        </span>
                        <Badge variant={verificationStatus.hasKYC ? "default" : "outline"}>
                          {verificationStatus.hasKYC ? "Valid" : "Pending"}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2">
                          {verificationStatus.hasAML ? (
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                          ) : (
                            <Clock className="h-4 w-4 text-gray-400" />
                          )}
                          <span>AML Claim (Topic 2)</span>
                        </span>
                        <Badge variant={verificationStatus.hasAML ? "default" : "outline"}>
                          {verificationStatus.hasAML ? "Valid" : "Pending"}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  {/* Verification Status per Asset */}
                  <div className="bg-white dark:bg-gray-800 rounded-lg p-3 border">
                    <p className="text-sm font-medium mb-2">Asset Eligibility</p>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2">
                          {verificationStatus.isVerifiedAsset1 ? (
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                          ) : (
                            <AlertCircle className="h-4 w-4 text-gray-400" />
                          )}
                          <span>MPRE Real Estate</span>
                        </span>
                        <Badge variant={verificationStatus.isVerifiedAsset1 ? "default" : "secondary"}>
                          {verificationStatus.isVerifiedAsset1 ? "Verified ✓" : "Not Eligible"}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2">
                          {verificationStatus.isVerifiedAsset2 ? (
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                          ) : (
                            <AlertCircle className="h-4 w-4 text-gray-400" />
                          )}
                          <span>GOLD Commodity</span>
                        </span>
                        <Badge variant={verificationStatus.isVerifiedAsset2 ? "default" : "secondary"}>
                          {verificationStatus.isVerifiedAsset2 ? "Verified ✓" : "Not Eligible"}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  {/* Info Note */}
                  {!verificationStatus.hasKYC || !verificationStatus.hasAML ? (
                    <div className="text-xs text-muted-foreground bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded border border-yellow-200 dark:border-yellow-800">
                      ℹ️ After your application is approved, claim providers (KYC/AML) will add compliance claims to your OnChainID. Once claims are added and you're registered in IRS, you'll be verified to trade.
                    </div>
                  ) : (
                    <div className="text-xs text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 p-2 rounded border border-green-200 dark:border-green-800">
                      ✓ All required claims present! You can trade once registered in Identity Registry Storage (IRS).
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {!myOnChainId && (
          <Alert className="mb-6">
            <Shield className="h-4 w-4" />
            <AlertTitle>Create Your OnChainID First</AlertTitle>
            <AlertDescription>
              Before applying for assets, you need to create your OnChainID. This is your decentralized identity that will hold all your compliance claims. Click the &quot;Create My OnChainID&quot; button above to get started.
            </AlertDescription>
          </Alert>
        )}

        {/* Onboarding Process Info */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Onboarding Process</CardTitle>
            <CardDescription>
              Complete these steps to gain access to security tokens
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-4 gap-4">
              <div className="flex flex-col items-center text-center p-4 border rounded-lg">
                <div className="h-12 w-12 rounded-full bg-blue-100 flex items-center justify-center mb-3">
                  <Shield className="h-6 w-6 text-blue-600" />
                </div>
                <h3 className="font-semibold mb-1">1. Create OnChainID</h3>
                <p className="text-xs text-muted-foreground">Create your self-sovereign identity (you own it!)</p>
              </div>
              <div className="flex flex-col items-center text-center p-4 border rounded-lg">
                <div className="h-12 w-12 rounded-full bg-purple-100 flex items-center justify-center mb-3">
                  <FileText className="h-6 w-6 text-purple-600" />
                </div>
                <h3 className="font-semibold mb-1">2. Submit Application</h3>
                <p className="text-xs text-muted-foreground">Provide information and documentation for review</p>
              </div>
              <div className="flex flex-col items-center text-center p-4 border rounded-lg">
                <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center mb-3">
                  <CheckCircle2 className="h-6 w-6 text-green-600" />
                </div>
                <h3 className="font-semibold mb-1">3. Receive Claims</h3>
                <p className="text-xs text-muted-foreground">KYC/AML providers add compliance claims to your ID</p>
              </div>
              <div className="flex flex-col items-center text-center p-4 border rounded-lg">
                <div className="h-12 w-12 rounded-full bg-orange-100 flex items-center justify-center mb-3">
                  <Building2 className="h-6 w-6 text-orange-600" />
                </div>
                <h3 className="font-semibold mb-1">4. Start Trading</h3>
                <p className="text-xs text-muted-foreground">Access granted across all compliant assets</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Applications */}
        <Tabs defaultValue="all" className="space-y-4">
          <TabsList>
            <TabsTrigger value="all">
              All Applications ({applications.length})
            </TabsTrigger>
            <TabsTrigger value="pending">
              Pending ({applications.filter(a => a.status === 'pending').length})
            </TabsTrigger>
            <TabsTrigger value="approved">
              Approved ({applications.filter(a => a.status === 'approved').length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-4">
            {applications.length === 0 ? (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>No Applications Yet</AlertTitle>
                <AlertDescription>
                  Submit your first application to get started with security token investing.
                </AlertDescription>
              </Alert>
            ) : (
              applications.map((app) => (
                <Card key={app.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h3 className="font-semibold text-lg">{app.assetName}</h3>
                        <p className="text-sm text-muted-foreground">Asset ID: {app.assetId}</p>
                      </div>
                      {getStatusBadge(app.status)}
                    </div>

                    <div className="grid md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-semibold">Full Name:</span> {app.fullName}
                      </div>
                      <div>
                        <span className="font-semibold">Email:</span> {app.email}
                      </div>
                      <div>
                        <span className="font-semibold">Type:</span> {app.entityType === 'individual' ? 'Individual' : 'Entity'}
                      </div>
                      <div>
                        <span className="font-semibold">Country:</span> {app.country}
                      </div>
                      <div>
                        <span className="font-semibold">Submitted:</span> {new Date(app.submittedAt).toLocaleDateString()}
                      </div>
                      {app.reviewedAt && (
                        <div>
                          <span className="font-semibold">Reviewed:</span> {new Date(app.reviewedAt).toLocaleDateString()}
                        </div>
                      )}
                    </div>

                    {app.onchainIdAddress && (
                      <Alert className="mt-4 bg-blue-50 border-blue-200">
                        <Shield className="h-4 w-4 text-blue-600" />
                        <AlertTitle className="text-blue-800">
                          Your OnChainID {app.onchainIdCreatedByInvestor && '(Self-Created)'}
                        </AlertTitle>
                        <AlertDescription className="text-blue-700">
                          <p className="font-mono text-xs break-all">{app.onchainIdAddress}</p>
                          {app.status === 'pending' && (
                            <p className="mt-2 text-xs">⏳ Waiting for issuer approval...</p>
                          )}
                          {app.status === 'approved' && !app.registeredInIRS && (
                            <p className="mt-2 text-xs">⏳ Approved! Waiting for compliance claims from providers...</p>
                          )}
                          {app.status === 'approved' && app.registeredInIRS && (
                            <p className="mt-2 text-xs">✅ Registered in Identity Registry - Ready to trade!</p>
                          )}
                        </AlertDescription>
                      </Alert>
                    )}

                    {app.status === 'rejected' && app.rejectionReason && (
                      <Alert variant="destructive" className="mt-4">
                        <AlertCircle className="h-4 w-4" />
                        <AlertTitle>Rejection Reason</AlertTitle>
                        <AlertDescription>{app.rejectionReason}</AlertDescription>
                      </Alert>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="pending" className="space-y-4">
            {applications.filter(a => a.status === 'pending').map((app) => (
              <Card key={app.id}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="font-semibold text-lg">{app.assetName}</h3>
                      <p className="text-sm text-muted-foreground">
                        Submitted {new Date(app.submittedAt).toLocaleDateString()}
                      </p>
                    </div>
                    {getStatusBadge(app.status)}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Your application is being reviewed by the asset issuer. You'll be notified once a decision is made.
                  </p>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="approved" className="space-y-4">
            {applications.filter(a => a.status === 'approved').map((app) => (
              <Card key={app.id}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="font-semibold text-lg">{app.assetName}</h3>
                      <p className="text-sm text-muted-foreground">Asset ID: {app.assetId}</p>
                    </div>
                    {getStatusBadge(app.status)}
                  </div>
                  {app.onchainIdAddress && (
                    <div className="space-y-2 text-sm">
                      <div>
                        <span className="font-semibold">OnChainID:</span>
                        <p className="font-mono text-xs break-all">{app.onchainIdAddress}</p>
                      </div>
                      <div>
                        {app.registeredInIRS ? (
                          <Badge variant="default" className="bg-green-100 text-green-800">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Fully Verified - Ready to Trade
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-yellow-50">
                            <Clock className="h-3 w-3 mr-1" />
                            Awaiting Compliance Claims
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </div>

      {/* Application Dialog */}
      <Dialog open={showApplicationDialog} onOpenChange={setShowApplicationDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Submit Investor Application</DialogTitle>
            <DialogDescription>
              Complete this form to apply for access to security tokens. All information will be reviewed by the asset issuer.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Asset Selection */}
            <div>
              <Label htmlFor="asset">Select Asset *</Label>
              <Select value={selectedAsset} onValueChange={setSelectedAsset}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose an asset to apply for" />
                </SelectTrigger>
                <SelectContent>
                  {availableAssets.map((asset) => (
                    <SelectItem key={asset.asset_id} value={asset.asset_id.toString()}>
                      {asset.name} ({asset.symbol}) - Asset ID: {asset.asset_id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Entity Type */}
            <div>
              <Label>Applicant Type *</Label>
              <div className="flex gap-4 mt-2">
                <div className="flex items-center space-x-2">
                  <input
                    type="radio"
                    id="individual"
                    checked={entityType === 'individual'}
                    onChange={() => setEntityType('individual')}
                    className="cursor-pointer"
                  />
                  <Label htmlFor="individual" className="cursor-pointer flex items-center">
                    <User className="h-4 w-4 mr-1" />
                    Individual
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="radio"
                    id="entity"
                    checked={entityType === 'entity'}
                    onChange={() => setEntityType('entity')}
                    className="cursor-pointer"
                  />
                  <Label htmlFor="entity" className="cursor-pointer flex items-center">
                    <Building2 className="h-4 w-4 mr-1" />
                    Entity/Company
                  </Label>
                </div>
              </div>
            </div>

            {/* Personal Information */}
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="fullName">Full Legal Name *</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={entityType === 'individual' ? 'John Doe' : 'Acme Corporation'}
                />
              </div>
              <div>
                <Label htmlFor="email">Email Address *</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="investor@example.com"
                />
              </div>
            </div>

            {/* Location */}
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="country">Country *</Label>
                <Input
                  id="country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="USA"
                />
              </div>
              <div>
                <Label htmlFor="jurisdiction">Jurisdiction *</Label>
                <Input
                  id="jurisdiction"
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  placeholder="New York, USA"
                />
              </div>
            </div>

            {/* Document Information */}
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="documentType">ID Document Type *</Label>
                <Select value={documentType} onValueChange={setDocumentType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="passport">Passport</SelectItem>
                    <SelectItem value="drivers_license">Driver's License</SelectItem>
                    <SelectItem value="national_id">National ID</SelectItem>
                    <SelectItem value="ein">EIN (for entities)</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="documentNumber">Document Number *</Label>
                <Input
                  id="documentNumber"
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  placeholder="ABC123456"
                />
              </div>
            </div>

            {/* Date Fields */}
            {entityType === 'individual' ? (
              <div>
                <Label htmlFor="dateOfBirth">Date of Birth *</Label>
                <Input
                  id="dateOfBirth"
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                />
              </div>
            ) : (
              <div>
                <Label htmlFor="incorporationDate">Incorporation Date *</Label>
                <Input
                  id="incorporationDate"
                  type="date"
                  value={incorporationDate}
                  onChange={(e) => setIncorporationDate(e.target.value)}
                />
              </div>
            )}

            {/* Accreditation */}
            <div className="space-y-3 border rounded-lg p-4">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="accredited"
                  checked={isAccredited}
                  onCheckedChange={(checked) => setIsAccredited(checked as boolean)}
                />
                <Label htmlFor="accredited" className="cursor-pointer">
                  I am an accredited investor
                </Label>
              </div>
              {isAccredited && (
                <div>
                  <Label htmlFor="accreditationType">Accreditation Type *</Label>
                  <Select value={accreditationType} onValueChange={setAccreditationType}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select accreditation basis" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="income">Income ($200k+ individual, $300k+ joint)</SelectItem>
                      <SelectItem value="net_worth">Net Worth ($1M+ excluding primary residence)</SelectItem>
                      <SelectItem value="entity">Qualified Entity ($5M+ in assets)</SelectItem>
                      <SelectItem value="professional">Licensed Professional</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {/* Notes */}
            <div>
              <Label htmlFor="notes">Additional Notes (Optional)</Label>
              <Input
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any additional information for the issuer"
              />
            </div>

            {/* Terms */}
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="ml-2">
                <div className="flex items-start space-x-2">
                  <Checkbox
                    id="terms"
                    checked={termsAccepted}
                    onCheckedChange={(checked) => setTermsAccepted(checked as boolean)}
                  />
                  <Label htmlFor="terms" className="cursor-pointer text-xs">
                    I confirm that all information provided is accurate and complete. I understand that my application will be reviewed and I may be required to provide additional documentation. I accept the terms and conditions of the platform. *
                  </Label>
                </div>
              </AlertDescription>
            </Alert>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApplicationDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmitApplication} disabled={!termsAccepted}>
              Submit Application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
