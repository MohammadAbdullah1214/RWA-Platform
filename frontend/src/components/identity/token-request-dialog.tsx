"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, FileText, Send } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createKycApplication } from "@/lib/kyc-api";
import { createInvestorIssuanceRequest } from "@/lib/issuance-api";
import {
  checkTokenCompliance,
  getTopicLabel,
  type TokenComplianceCheck,
} from "@/lib/token-compliance";
import type { TrexClient } from "@/lib/trex-client";
import type { RWAAsset } from "@/types/rwa";

interface TokenRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: RWAAsset | null;
  walletAddress?: string;
  trexClient?: TrexClient | null;
  onSubmitted?: () => void;
}

const countryOptions = [
  ["US", "United States"],
  ["GB", "United Kingdom"],
  ["CA", "Canada"],
  ["AU", "Australia"],
  ["DE", "Germany"],
  ["FR", "France"],
  ["JP", "Japan"],
  ["SG", "Singapore"],
  ["AE", "UAE"],
  ["PK", "Pakistan"],
];

export function TokenRequestDialog({
  open,
  onOpenChange,
  asset,
  walletAddress,
  trexClient,
  onSubmitted,
}: TokenRequestDialogProps) {
  const [amount, setAmount] = useState("");
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [compliance, setCompliance] = useState<TokenComplianceCheck | null>(null);
  const [complianceError, setComplianceError] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    nationality: "",
    country: "",
    dateOfBirth: "",
    phoneNumber: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    postalCode: "",
    idDocumentUrl: "",
    proofOfAddressUrl: "",
    selfieUrl: "",
  });

  const needsKyc = !!compliance && !compliance.eligible;
  const canSubmit =
    !!asset &&
    !!walletAddress &&
    !!trexClient &&
    !!amount &&
    Number(amount) > 0 &&
    !!compliance &&
    (!needsKyc || isKycFormValid(form));

  useEffect(() => {
    if (!open || !asset || !walletAddress || !trexClient) {
      setCompliance(null);
      return;
    }

    let active = true;
    setChecking(true);
    setComplianceError(null);
    checkTokenCompliance(trexClient, asset.tokenContractAddress, walletAddress)
      .then((result) => {
        if (active) setCompliance(result);
      })
      .catch((error) => {
        console.error("Token compliance check failed:", error);
        if (active) setCompliance(null);
        if (active) {
          setComplianceError(
            error.message || "Could not load token compliance rules.",
          );
        }
        toast.error("Could not load token compliance rules");
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [asset, open, trexClient, walletAddress]);

  useEffect(() => {
    if (!open) {
      setAmount("");
      setCompliance(null);
      setComplianceError(null);
    }
  }, [open]);

  const missingTopicText = useMemo(
    () =>
      compliance?.missingTopics.map(getTopicLabel).join(", ") ||
      "No missing claims",
    [compliance],
  );

  const submit = async () => {
    if (!asset || !walletAddress || !compliance) return;

    setSubmitting(true);
    const loadingToast = toast.loading(
      compliance.eligible ? "Submitting token request..." : "Submitting KYC...",
    );

    try {
      if (compliance.eligible) {
        await createInvestorIssuanceRequest({
          tokenContract: asset.tokenContractAddress,
          assetId: Number.parseInt(asset.id, 10) || 0,
          recipient: walletAddress,
          requester: walletAddress,
          amount,
        });

        toast.success("Token request submitted", {
          id: loadingToast,
          description: "The issuer can now review it for minting.",
        });
      } else {
        await createKycApplication({
          walletAddress,
          tokenContract: asset.tokenContractAddress,
          assetId: asset.id,
          assetSymbol: asset.symbol,
          requestedAmount: amount,
          requiredTopics: compliance.requiredTopics,
          missingTopics: compliance.missingTopics,
          trustedIssuers: compliance.trustedIssuers.map((issuer) => issuer.issuer),
          assignedIssuerWallet: compliance.assignedIssuerWallet,
          ...buildKycPayload(form),
        });

        toast.success("KYC request submitted", {
          id: loadingToast,
          description: compliance.assignedIssuerWallet
            ? "The matching trusted issuer can now review it."
            : "A trusted issuer must be assigned before review.",
        });
      }

      onSubmitted?.();
      onOpenChange(false);
    } catch (error: any) {
      toast.error("Request failed", {
        id: loadingToast,
        description: error.message || "Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Request {asset?.symbol || "Tokens"}</DialogTitle>
          <DialogDescription>
            The platform checks this token&apos;s compliance rules before routing
            your request.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="requestAmount">Token amount</Label>
              <Input
                id="requestAmount"
                type="number"
                min="0"
                step="0.000001"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="rounded-lg border bg-slate-50 p-3 text-sm">
              <div className="text-xs text-muted-foreground">Asset</div>
              <div className="font-semibold">{asset?.name || "Select token"}</div>
              <div className="text-xs text-muted-foreground">{asset?.symbol}</div>
            </div>
          </div>

          {checking ? (
            <Alert>
              <AlertDescription>Checking token compliance rules...</AlertDescription>
            </Alert>
          ) : complianceError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {complianceError} Please refresh the token context and try
                again.
              </AlertDescription>
            </Alert>
          ) : compliance?.eligible ? (
            <Alert className="border-green-200 bg-green-50">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800">
                Your wallet already has the required trusted claims. This will
                go directly to the issuer for minting approval.
              </AlertDescription>
            </Alert>
          ) : compliance ? (
            <Alert className="border-yellow-200 bg-yellow-50">
              <AlertCircle className="h-4 w-4 text-yellow-600" />
              <AlertDescription className="text-yellow-800">
                Missing claims: {missingTopicText}. This request will be routed
                to a trusted issuer for this token.
              </AlertDescription>
            </Alert>
          ) : (
            <Alert>
              <AlertDescription>
                Open the request form to check this token&apos;s compliance
                rules.
              </AlertDescription>
            </Alert>
          )}

          {needsKyc && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-base font-semibold">
                <FileText className="h-5 w-5" />
                KYC details
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <TextInput
                  id="fullName"
                  label="Full legal name"
                  value={form.fullName}
                  onChange={(value) => setForm({ ...form, fullName: value })}
                  required
                />
                <TextInput
                  id="email"
                  label="Email"
                  type="email"
                  value={form.email}
                  onChange={(value) => setForm({ ...form, email: value })}
                  required
                />
                <CountrySelect
                  id="nationality"
                  label="Nationality"
                  value={form.nationality}
                  onChange={(value) => setForm({ ...form, nationality: value })}
                />
                <CountrySelect
                  id="country"
                  label="Country of residence"
                  value={form.country}
                  onChange={(value) => setForm({ ...form, country: value })}
                />
                <TextInput
                  id="dateOfBirth"
                  label="Date of birth"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(value) => setForm({ ...form, dateOfBirth: value })}
                  required
                />
                <TextInput
                  id="phoneNumber"
                  label="Phone"
                  value={form.phoneNumber}
                  onChange={(value) => setForm({ ...form, phoneNumber: value })}
                />
                <TextInput
                  id="addressLine1"
                  label="Address line 1"
                  value={form.addressLine1}
                  onChange={(value) => setForm({ ...form, addressLine1: value })}
                  required
                  className="md:col-span-2"
                />
                <TextInput
                  id="addressLine2"
                  label="Address line 2"
                  value={form.addressLine2}
                  onChange={(value) => setForm({ ...form, addressLine2: value })}
                  className="md:col-span-2"
                />
                <TextInput
                  id="city"
                  label="City"
                  value={form.city}
                  onChange={(value) => setForm({ ...form, city: value })}
                  required
                />
                <TextInput
                  id="state"
                  label="State or province"
                  value={form.state}
                  onChange={(value) => setForm({ ...form, state: value })}
                />
                <TextInput
                  id="postalCode"
                  label="Postal code"
                  value={form.postalCode}
                  onChange={(value) => setForm({ ...form, postalCode: value })}
                  required
                />
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <TextInput
                  id="idDocumentUrl"
                  label="ID document URL"
                  value={form.idDocumentUrl}
                  onChange={(value) => setForm({ ...form, idDocumentUrl: value })}
                />
                <TextInput
                  id="proofOfAddressUrl"
                  label="Proof of address URL"
                  value={form.proofOfAddressUrl}
                  onChange={(value) =>
                    setForm({ ...form, proofOfAddressUrl: value })
                  }
                />
                <TextInput
                  id="selfieUrl"
                  label="Selfie URL"
                  value={form.selfieUrl}
                  onChange={(value) => setForm({ ...form, selfieUrl: value })}
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={!canSubmit || checking || submitting}
            className="bg-linear-to-tr from-[#172E7F] to-[#2A5FA6]"
          >
            <Send className="h-4 w-4 mr-2" />
            {submitting
              ? "Submitting..."
              : needsKyc
                ? "Submit KYC Request"
                : "Submit Token Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TextInput({
  id,
  label,
  value,
  onChange,
  required,
  type = "text",
  className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
  className?: string;
}) {
  return (
    <div className={`space-y-2 ${className || ""}`}>
      <Label htmlFor={id}>
        {label}
        {required ? " *" : ""}
      </Label>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
      />
    </div>
  );
}

function CountrySelect({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label} *</Label>
      <Select value={value} onValueChange={onChange} required>
        <SelectTrigger id={id}>
          <SelectValue placeholder={`Select ${label.toLowerCase()}`} />
        </SelectTrigger>
        <SelectContent>
          {countryOptions.map(([code, name]) => (
            <SelectItem key={code} value={code}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function isKycFormValid(form: Record<string, string>) {
  return [
    "fullName",
    "email",
    "nationality",
    "country",
    "dateOfBirth",
    "addressLine1",
    "city",
    "postalCode",
  ].every((key) => form[key]?.trim());
}

function buildKycPayload(value: Record<string, string>) {
  return {
    fullName: value.fullName.trim(),
    email: value.email.trim(),
    nationality: value.nationality.trim(),
    country: value.country.trim(),
    dateOfBirth: value.dateOfBirth.trim(),
    addressLine1: value.addressLine1.trim(),
    city: value.city.trim(),
    postalCode: value.postalCode.trim(),
    phoneNumber: value.phoneNumber.trim() || undefined,
    addressLine2: value.addressLine2.trim() || undefined,
    state: value.state.trim() || undefined,
    idDocumentUrl: value.idDocumentUrl.trim() || undefined,
    proofOfAddressUrl: value.proofOfAddressUrl.trim() || undefined,
    selfieUrl: value.selfieUrl.trim() || undefined,
  };
}
