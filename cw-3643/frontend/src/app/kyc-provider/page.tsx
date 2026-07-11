'use client';

import { useState, useEffect } from 'react';
import { useWallet } from '@/hooks/use-wallet';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Shield, UserCheck, XCircle, Eye, CheckCircle2, AlertTriangle, RefreshCw, FileText } from 'lucide-react';
import { getPendingApplications, approveApplication, rejectApplication, type KycApplication } from '@/lib/kyc-storage';
import { toast } from 'sonner';

export default function KycProviderPage() {
  const { address, trexClient, connectKeplr, isConnected } = useWallet();
  const [applications, setApplications] = useState<KycApplication[]>([]);
  const [selectedApp, setSelectedApp] = useState<KycApplication | null>(null);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const loadApplications = () => {
    const apps = getPendingApplications();
    setApplications(apps);
  };

  useEffect(() => {
    loadApplications();
  }, []);

  const handleReviewClick = (app: KycApplication) => {
    setSelectedApp(app);
    setReviewDialogOpen(true);
    setRejectionReason('');
  };

  const handleApprove = async () => {
    if (!selectedApp || !trexClient || !address) return;

    setProcessing(true);
    const loadingToast = toast.loading('Creating OnchainID for investor...');

    try {
      // Step 1: Create OnchainID FOR the investor
      const onchainIdAddress = await trexClient.createOnChainIdForInvestor(
        selectedApp.wallet,
        `OnChainID-${selectedApp.fullName.replace(/\s+/g, '')}`
      );

      toast.loading('Adding initial KYC claim...', { id: loadingToast });

      // Step 2: Add initial KYC claim (topic 1)
      await trexClient.addClaim(
        onchainIdAddress,
        1, // KYC topic
        `KYC_APPROVED_${Date.now()}`,
        '', // uri
        Math.floor(Date.now() / 1000) + (365 * 24 * 60 * 60) // Expires in 1 year
      );

      toast.loading('Adding AML claim...', { id: loadingToast });

      // Step 3: Add AML claim (topic 2)
      await trexClient.addClaim(
        onchainIdAddress,
        2, // AML topic
        `AML_CHECKED_${Date.now()}`,
        '', // uri
        Math.floor(Date.now() / 1000) + (365 * 24 * 60 * 60)
      );

      toast.loading('Registering in Identity Registry...', { id: loadingToast });

      // Step 4: Register identity in Identity Registry (CRITICAL!)
      // This maps wallet → OnchainID so token contract can verify identity
      await trexClient.registerIdentity(
        selectedApp.wallet,
        onchainIdAddress,
        selectedApp.country
      );

      // Step 5: Update application status
      approveApplication(selectedApp.id, onchainIdAddress, address);

      toast.success('KYC Approved & Whitelisted!', {
        id: loadingToast,
        description: `Investor can now trade tokens. OnchainID: ${onchainIdAddress.slice(0, 20)}...`,
      });

      setReviewDialogOpen(false);
      loadApplications();
    } catch (error: any) {
      console.error('Approval error:', error);
      toast.error('Approval Failed', {
        id: loadingToast,
        description: error.message || 'Failed to create OnchainID',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = () => {
    if (!selectedApp || !address) return;

    if (!rejectionReason.trim()) {
      toast.error('Please provide a rejection reason');
      return;
    }

    try {
      rejectApplication(selectedApp.id, rejectionReason, address);
      toast.success('Application Rejected', {
        description: 'Investor has been notified',
      });
      setReviewDialogOpen(false);
      loadApplications();
    } catch (error: any) {
      toast.error('Rejection Failed', {
        description: error.message,
      });
    }
  };

  if (!isConnected) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="text-center py-12">
          <Shield className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
          <h1 className="text-2xl font-bold mb-2">KYC Provider Dashboard</h1>
          <p className="text-muted-foreground mb-6">
            Connect your wallet to review KYC applications
          </p>
          <Button onClick={connectKeplr} size="lg">
            Connect Wallet
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <UserCheck className="h-8 w-8" />
              KYC Provider Dashboard
            </h1>
            <p className="text-muted-foreground mt-1">
              Review and process investor KYC applications
            </p>
          </div>
          <Button variant="outline" onClick={loadApplications}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Info Alert */}
      <Alert className="mb-6 !border-blue-600 ">
        <FileText className="h-4 w-4 !text-blue-600" />
        <AlertTitle className="">Your Role: KYC Provider</AlertTitle>
        <AlertDescription className="">
          As a licensed KYC provider, you review investor applications and create OnchainID contracts for approved investors.
          You also add initial verification claims (KYC, AML) to their identity.
        </AlertDescription>
      </Alert>

      {/* Applications Table */}
      <Card>
        <CardHeader>
          <CardTitle>Pending Applications</CardTitle>
          <CardDescription>
            {applications.length} application{applications.length !== 1 ? 's' : ''} awaiting review
          </CardDescription>
        </CardHeader>
        <CardContent>
          {applications.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <UserCheck className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p>No pending applications</p>
              <p className="text-xs mt-1">
                New applications will appear here
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Applicant</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Country</TableHead>
                    <TableHead>Document</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {applications.map((app) => (
                    <TableRow key={app.id}>
                      <TableCell className="font-medium">
                        {app.fullName}
                        <div className="text-xs text-muted-foreground font-mono">
                          {app.wallet.slice(0, 15)}...
                        </div>
                      </TableCell>
                      <TableCell>{app.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{app.country}</Badge>
                      </TableCell>
                      <TableCell>
                        {app.documentType.replace('_', ' ').toUpperCase()}
                      </TableCell>
                      <TableCell>
                        {new Date(app.submittedAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleReviewClick(app)}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          Review
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Review Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Review KYC Application</DialogTitle>
            <DialogDescription>
              Verify the information and approve or reject this application
            </DialogDescription>
          </DialogHeader>

          {selectedApp && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <Label className="text-muted-foreground">Full Name</Label>
                  <p className="font-medium">{selectedApp.fullName}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Email</Label>
                  <p className="font-medium">{selectedApp.email}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Country</Label>
                  <p className="font-medium">{selectedApp.country}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Date of Birth</Label>
                  <p className="font-medium">{new Date(selectedApp.dateOfBirth).toLocaleDateString()}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Document Type</Label>
                  <p className="font-medium capitalize">{selectedApp.documentType.replace('_', ' ')}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Document Number</Label>
                  <p className="font-medium">{selectedApp.documentNumber}</p>
                </div>
              </div>

              <div>
                <Label className="text-muted-foreground">Address</Label>
                <p className="font-medium">{selectedApp.address}</p>
              </div>

              <div>
                <Label className="text-muted-foreground">Wallet Address</Label>
                <p className="font-mono text-xs">{selectedApp.wallet}</p>
              </div>

              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="text-sm">
                  <strong>Approval creates:</strong> OnchainID contract for investor + KYC & AML claims
                </AlertDescription>
              </Alert>

              {/* Rejection Reason (only show if rejecting) */}
              <div className="space-y-2">
                <Label htmlFor="rejectionReason">Rejection Reason (optional)</Label>
                <Textarea
                  id="rejectionReason"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g., Invalid document, missing information, etc."
                  rows={3}
                />
              </div>
            </div>
          )}

          <DialogFooter className='mt-2'>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={processing}
            >
              <XCircle className="h-4 w-4 mr-2" />
              Reject
            </Button>
            <Button
              onClick={handleApprove}
              disabled={processing}
              className="bg-green-600 hover:bg-green-700"
            >
              <CheckCircle2 className="h-4 w-4 mr-2" />
              {processing ? 'Processing...' : 'Approve & Create OnchainID'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
