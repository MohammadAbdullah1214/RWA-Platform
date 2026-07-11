/**
 * Transfer Token Dialog
 * Allows verified investors to transfer tokens to other verified investors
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
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { TrexClient } from '@/lib/trex-client';
import { toast } from 'sonner';

interface TransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trexClient: TrexClient | null;
  tokenContract: string;
  assetId: number;
  assetName: string;
  assetSymbol: string;
  userBalance: string;
  decimals: number;
  onSuccess?: () => void;
}

export function TransferDialog({
  open,
  onOpenChange,
  trexClient,
  tokenContract,
  assetId,
  assetName,
  assetSymbol,
  userBalance,
  decimals,
  onSuccess,
}: TransferDialogProps) {
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [checking, setChecking] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [canTransfer, setCanTransfer] = useState<{ allowed: boolean; reason?: string | null } | null>(null);

  const handleCheckEligibility = async () => {
    if (!trexClient || !recipient || !amount) {
      toast.error('Please fill in all fields');
      return;
    }

    const amountInBaseUnits = Math.floor(parseFloat(amount) * Math.pow(10, decimals)).toString();

    setChecking(true);
    try {
      // Check if transfer is allowed
      const result = await trexClient.canTransferForAsset(
        assetId,
        (trexClient as any).walletAddress,
        recipient,
        amountInBaseUnits
      );
      setCanTransfer(result);

      if (result.allowed) {
        toast.success('Transfer eligible! You can proceed.');
      } else {
        toast.error('Transfer not allowed', {
          description: result.reason || 'Recipient may not be verified or compliance rules prevent transfer',
        });
      }
    } catch (error: any) {
      console.error('Failed to check eligibility:', error);
      toast.error('Failed to check transfer eligibility');
      setCanTransfer({ allowed: false, reason: 'Failed to query compliance' });
    } finally {
      setChecking(false);
    }
  };

  const handleTransfer = async () => {
    if (!trexClient || !recipient || !amount || !tokenContract) {
      toast.error('Missing required information');
      return;
    }

    const amountInBaseUnits = Math.floor(parseFloat(amount) * Math.pow(10, decimals)).toString();

    setTransferring(true);
    try {
      console.log('[Transfer] Token Contract:', tokenContract);
      console.log('[Transfer] Recipient:', recipient);
      console.log('[Transfer] Amount:', amountInBaseUnits);
      
      const txHash = await trexClient.transferFromToken(tokenContract, recipient, amountInBaseUnits);
      
      toast.success('Transfer Successful!', {
        description: `Transferred ${amount} ${assetSymbol} to ${recipient.slice(0, 12)}...`,
      });

      // Reset form
      setRecipient('');
      setAmount('');
      setCanTransfer(null);
      
      // Call onSuccess callback if provided
      if (onSuccess) {
        onSuccess();
      }
      
      setTimeout(() => onOpenChange(false), 2000);
    } catch (error: any) {
      console.error('Transfer failed:', error);
      toast.error('Transfer Failed', {
        description: error.message || 'The transfer was rejected. Ensure recipient is verified with required claims.',
      });
    } finally {
      setTransferring(false);
    }
  };

  const balanceDisplay = (parseFloat(userBalance) / Math.pow(10, decimals)).toFixed(2);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Transfer {assetSymbol}</DialogTitle>
          <DialogDescription>
            Transfer tokens to another verified investor
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Current Balance */}
          <Alert>
            <AlertDescription className="text-sm">
              <strong>Your Balance:</strong> {balanceDisplay} {assetSymbol}
            </AlertDescription>
          </Alert>

          {/* Recipient Address */}
          <div className="space-y-2">
            <Label htmlFor="recipient">Recipient Address *</Label>
            <Input
              id="recipient"
              placeholder="zig1..."
              value={recipient}
              onChange={(e) => {
                setRecipient(e.target.value);
                setCanTransfer(null); // Reset eligibility check
              }}
            />
          </div>

          {/* Amount */}
          <div className="space-y-2">
            <Label htmlFor="amount">Amount *</Label>
            <Input
              id="amount"
              type="number"
              step="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setCanTransfer(null); // Reset eligibility check
              }}
            />
            <p className="text-xs text-muted-foreground">
              Max: {balanceDisplay} {assetSymbol}
            </p>
          </div>

          {/* Check Eligibility (Optional) */}
          <Button
            onClick={handleCheckEligibility}
            disabled={!recipient || !amount || checking}
            className="w-full"
            variant="outline"
          >
            {checking ? 'Checking...' : 'Check Compliance (Optional)'}
          </Button>

          {/* Eligibility Result */}
          {canTransfer && (
            <Alert variant={canTransfer.allowed ? 'default' : 'destructive'}>
              {canTransfer.allowed ? (
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
              <AlertDescription className="text-sm">
                {canTransfer.allowed ? (
                  <span className="text-green-600 dark:text-green-400">
                    ✓ Transfer eligible - Compliance check passed
                  </span>
                ) : (
                  <>
                    <strong>⚠ Compliance Warning</strong>
                    <p className="mt-1">{canTransfer.reason || 'Recipient may not be verified or compliance rules may prevent transfer'}</p>
                  </>
                )}
              </AlertDescription>
            </Alert>
          )}

          {/* Important Notes */}
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="text-xs">
              <strong>Compliance Enforcement:</strong> The blockchain automatically validates that the recipient 
              is verified with required claims (KYC/AML). Transfers to non-compliant addresses will be rejected on-chain.
            </AlertDescription>
          </Alert>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleTransfer}
            disabled={!recipient || !amount || transferring}
          >
            {transferring ? 'Transferring...' : (
              <>
                Transfer
                <ArrowRight className="h-4 w-4 ml-2" />
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
