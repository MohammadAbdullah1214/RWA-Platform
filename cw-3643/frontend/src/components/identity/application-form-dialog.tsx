/**
 * Application Form Dialog
 * Investor submits application to access a specific asset
 */

'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, CheckCircle } from 'lucide-react';
import { submitApplication, type InvestorApplication } from '@/lib/application-storage';
import { toast } from 'sonner';

interface ApplicationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assetId: number;
  assetName: string;
  assetIssuer: string;
  walletAddress: string;
}

export function ApplicationFormDialog({
  open,
  onOpenChange,
  assetId,
  assetName,
  assetIssuer,
  walletAddress,
}: ApplicationFormDialogProps) {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    entityType: 'individual' as 'individual' | 'entity',
    country: '',
    jurisdiction: '',
    documentType: 'passport' as InvestorApplication['documentType'],
    documentNumber: '',
    dateOfBirth: '',
    incorporationDate: '',
    isAccredited: false,
    accreditationType: undefined as 'income' | 'net_worth' | 'entity' | 'professional' | undefined,
    termsAccepted: false,
    notes: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.termsAccepted) {
      toast.error('You must accept the terms and conditions');
      return;
    }

    setSubmitting(true);

    try {
      const application = submitApplication({
        walletAddress,
        assetId,
        assetName,
        assetIssuer,
        fullName: formData.fullName,
        email: formData.email,
        entityType: formData.entityType,
        country: formData.country,
        jurisdiction: formData.jurisdiction,
        documentType: formData.documentType,
        documentNumber: formData.documentNumber,
        dateOfBirth: formData.entityType === 'individual' ? formData.dateOfBirth : undefined,
        incorporationDate: formData.entityType === 'entity' ? formData.incorporationDate : undefined,
        isAccredited: formData.isAccredited,
        accreditationType: formData.isAccredited ? formData.accreditationType : undefined,
        termsAccepted: formData.termsAccepted,
        notes: formData.notes || undefined,
      });

      setSuccess(true);
      toast.success('Application Submitted!', {
        description: `Your application for ${assetName} has been sent to the issuer for review.`,
      });

      setTimeout(() => {
        onOpenChange(false);
        setSuccess(false);
        // Reset form
        setFormData({
          fullName: '',
          email: '',
          entityType: 'individual',
          country: '',
          jurisdiction: '',
          documentType: 'passport',
          documentNumber: '',
          dateOfBirth: '',
          incorporationDate: '',
          isAccredited: false,
          accreditationType: undefined,
          termsAccepted: false,
          notes: '',
        });
      }, 2000);
    } catch (error: any) {
      toast.error('Submission Failed', {
        description: error.message || 'Failed to submit application',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Investment Application - {assetName}</DialogTitle>
          <DialogDescription>
            Complete this application to request access to trade {assetName} tokens.
            The asset issuer will review your application.
          </DialogDescription>
        </DialogHeader>

        {success ? (
          <Alert className="my-4">
            <CheckCircle className="h-4 w-4 text-green-500" />
            <AlertDescription>
              Application submitted successfully! You will be notified when reviewed.
            </AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6 py-4">
            {/* Entity Type */}
            <div className="space-y-2">
              <Label htmlFor="entityType">Entity Type *</Label>
              <Select
                value={formData.entityType}
                onValueChange={(value: 'individual' | 'entity') =>
                  setFormData({ ...formData, entityType: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select entity type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="individual">Individual</SelectItem>
                  <SelectItem value="entity">Entity/Corporation</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Full Name */}
            <div className="space-y-2">
              <Label htmlFor="fullName">
                {formData.entityType === 'individual' ? 'Full Legal Name' : 'Entity Legal Name'} *
              </Label>
              <Input
                id="fullName"
                required
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                placeholder={formData.entityType === 'individual' ? 'John Smith' : 'Example Corp LLC'}
              />
            </div>

            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="email">Email Address *</Label>
              <Input
                id="email"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="investor@example.com"
              />
            </div>

            {/* Country and Jurisdiction */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="country">Country *</Label>
                <Input
                  id="country"
                  required
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  placeholder="US"
                  maxLength={2}
                />
                <p className="text-xs text-muted-foreground">ISO 2-letter code</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="jurisdiction">Jurisdiction *</Label>
                <Input
                  id="jurisdiction"
                  required
                  value={formData.jurisdiction}
                  onChange={(e) => setFormData({ ...formData, jurisdiction: e.target.value })}
                  placeholder="New York, NY"
                />
              </div>
            </div>

            {/* Document Type and Number */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="documentType">ID Document Type *</Label>
                <Select
                  value={formData.documentType}
                  onValueChange={(value: typeof formData.documentType) =>
                    setFormData({ ...formData, documentType: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="passport">Passport</SelectItem>
                    <SelectItem value="drivers_license">Driver's License</SelectItem>
                    <SelectItem value="national_id">National ID</SelectItem>
                    <SelectItem value="ein">EIN (Entity)</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="documentNumber">Document Number *</Label>
                <Input
                  id="documentNumber"
                  required
                  value={formData.documentNumber}
                  onChange={(e) => setFormData({ ...formData, documentNumber: e.target.value })}
                  placeholder="ABC123456"
                />
              </div>
            </div>

            {/* Date of Birth (Individual) or Incorporation Date (Entity) */}
            <div className="space-y-2">
              {formData.entityType === 'individual' ? (
                <>
                  <Label htmlFor="dateOfBirth">Date of Birth *</Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    required
                    value={formData.dateOfBirth}
                    onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                  />
                </>
              ) : (
                <>
                  <Label htmlFor="incorporationDate">Incorporation Date *</Label>
                  <Input
                    id="incorporationDate"
                    type="date"
                    required
                    value={formData.incorporationDate}
                    onChange={(e) => setFormData({ ...formData, incorporationDate: e.target.value })}
                  />
                </>
              )}
            </div>

            {/* Accredited Investor Status */}
            <div className="space-y-3 border rounded-lg p-4 bg-muted/30">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="isAccredited"
                  checked={formData.isAccredited}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, isAccredited: checked as boolean })
                  }
                />
                <Label htmlFor="isAccredited" className="cursor-pointer">
                  I am an accredited investor
                </Label>
              </div>

              {formData.isAccredited && (
                <div className="space-y-2 ml-6">
                  <Label htmlFor="accreditationType">Accreditation Type *</Label>
                  <Select
                    value={formData.accreditationType}
                    onValueChange={(value: string) =>
                      setFormData({ ...formData, accreditationType: value as typeof formData.accreditationType })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select accreditation basis" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="income">Income ($200k+ annually)</SelectItem>
                      <SelectItem value="net_worth">Net Worth ($1M+)</SelectItem>
                      <SelectItem value="entity">Entity ($5M+ assets)</SelectItem>
                      <SelectItem value="professional">Professional Certifications</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {/* Wallet Address */}
            <div className="space-y-2">
              <Label>Connected Wallet</Label>
              <Input value={walletAddress} disabled className="font-mono text-sm" />
              <p className="text-xs text-muted-foreground">
                This wallet will be linked to your investor identity
              </p>
            </div>

            {/* Additional Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Additional Notes (Optional)</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Any additional information for the issuer..."
                rows={3}
              />
            </div>

            {/* Terms and Conditions */}
            <div className="space-y-3 border rounded-lg p-4 bg-muted/30">
              <div className="flex items-start space-x-2">
                <Checkbox
                  id="termsAccepted"
                  checked={formData.termsAccepted}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, termsAccepted: checked as boolean })
                  }
                />
                <div className="space-y-1">
                  <Label htmlFor="termsAccepted" className="cursor-pointer font-medium">
                    I accept the terms and conditions *
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    I understand that my information will be reviewed by the asset issuer and claim
                    issuers (KYC/AML providers) for compliance verification. I consent to the
                    creation of an OnChainID and the addition of compliance claims to verify my
                    eligibility to trade this security token.
                  </p>
                </div>
              </div>
            </div>

            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs">
                <strong>Next Steps:</strong> After submission, the asset issuer will review your
                application. If approved, they will create an OnChainID for you and request
                verification claims from KYC/AML providers. Once all required claims are added and
                you're registered in the Identity Registry Storage, you'll be able to trade tokens.
              </AlertDescription>
            </Alert>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || !formData.termsAccepted}>
                {submitting ? 'Submitting...' : 'Submit Application'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
