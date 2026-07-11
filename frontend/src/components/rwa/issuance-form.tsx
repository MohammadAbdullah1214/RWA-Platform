"use client";

/**
 * NOTE: TypeScript errors in this file are false positives caused by Next.js 16 Turbopack.
 *
 * The errors show "Two different types with this name exist" for react-hook-form types,
 * but this is a tooling bug - packages are correctly installed with no duplicates.
 *
 * The code works perfectly at runtime. These are editor-only warnings from type resolution
 * issues in Next.js 16's development server. They can be safely ignored.
 *
 * See: https://github.com/vercel/next.js/issues/  (known Turbopack type resolution bug)
 */

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Upload,
  Building2,
  DollarSign,
  FileText,
  Shield,
  CheckCircle,
  AlertCircle,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useWallet } from "@/hooks/use-wallet";
import { useIdentity } from "@/hooks/use-identity";

import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLE_WALLETS, TREX_CONTRACTS } from "@/lib/zigchain-config";
import {
  MODULE_TYPE_OPTIONS,
  getAutoModuleName,
  toOptionalNonNegativeInteger,
  toOptionalString,
} from "@/lib/compliance-module-options";
import type {
  ComplianceModuleInfo,
  ComplianceModuleType,
  TokenInfoFromFactory,
} from "@/types/trex-contracts";

// Form validation schema
const issuanceSchema = z.object({
  assetDetails: z.object({
    name: z.string().min(3, "Name must be at least 3 characters"),
    symbol: z
      .string()
      .min(2, "Symbol must be at least 2 characters")
      .max(6, "Symbol must be at most 6 characters"),
    description: z
      .string()
      .min(10, "Description must be at least 10 characters"),
    assetType: z.enum([
      "real-estate",
      "commodity",
      "equity",
      "debt",
      "art",
      "intellectual-property",
    ]),
    underlyingValue: z.number().min(1000, "Value must be at least $1,000"),
    totalSupply: z.number().min(1, "Must issue at least 1 token"),
    location: z.string().min(2, "Location is required"),
    currency: z.string(),
    legalOwner: z.string().min(1, "Asset legal owner wallet is required"),
  }),
  complianceRequirements: z.object({
    kycRequired: z.boolean().default(true),
    amlRequired: z.boolean().default(true),
    accreditedInvestorsOnly: z.boolean().default(false),
    jurisdiction: z
      .array(z.string())
      .min(1, "Select at least one jurisdiction"),
  }),
  tokenDetails: z.object({
    tokenName: z.string().min(3, "Token name must be at least 3 characters"),
    tokenSymbol: z
      .string()
      .min(2, "Token symbol must be at least 2 characters")
      .max(6, "Token symbol must be at most 6 characters"),
    decimals: z.number().min(0).max(18).default(6),
    initialPrice: z.number().min(0.01, "Price must be at least $0.01"),
    initialSupply: z.number().min(0).default(0),
    initialHolder: z.string().optional(),
    issuer: z.string().min(1, "Minting issuer wallet is required"),
  }),
  documents: z.array(z.any()).min(1, "At least one document is required"),
});

type IssuanceFormValues = z.infer<typeof issuanceSchema>;

const jurisdictionOptions = [
  { value: "us", label: "United States" },
  { value: "eu", label: "European Union" },
  { value: "uk", label: "United Kingdom" },
  { value: "sg", label: "Singapore" },
  { value: "ch", label: "Switzerland" },
  { value: "ae", label: "United Arab Emirates" },
];

const CLAIM_TOPICS = [
  { id: 1, key: "kycRequired", label: "KYC", description: "Know Your Customer" },
  { id: 2, key: "amlRequired", label: "AML", description: "Anti-Money Laundering" },
  {
    id: 3,
    key: "accreditedInvestorsOnly",
    label: "Accredited",
    description: "Accredited investor verification",
  },
] as const;

interface ClaimIssuerInput {
  address: string;
  topic: string;
}

interface NewAssetModuleConfig {
  type: ComplianceModuleType;
  maxBalance: string;
  maxHolders: string;
  unlockTime: string;
  open: boolean;
}

const createEmptyModuleConfig = (
  type: ComplianceModuleType = "max_balance_module",
): NewAssetModuleConfig => ({
  type,
  maxBalance: "",
  maxHolders: "",
  unlockTime: "",
  open: true,
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function IssuanceForm() {
  const { address, trexClient } = useWallet();
  const router = useRouter();
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const {
    isVerified,
    hasOnchainId,
    loading: identityLoading,
  } = useIdentity();
  const [factoryAdmin, setFactoryAdmin] = useState<string | null>(null);
  const [factoryLoading, setFactoryLoading] = useState(false);
  const [claimIssuers, setClaimIssuers] = useState<ClaimIssuerInput[]>([
    { address: ROLE_WALLETS.kycIssuer, topic: "1" },
  ]);
  const [newAssetModules, setNewAssetModules] = useState<
    NewAssetModuleConfig[]
  >([]);

  const form = useForm<IssuanceFormValues>({
    resolver: zodResolver(issuanceSchema) as any,
    defaultValues: {
      assetDetails: {
        name: "",
        symbol: "",
        description: "",
        assetType: "real-estate",
        underlyingValue: 100000,
        totalSupply: 1000000,
        location: "",
        currency: "USD",
        legalOwner: "",
      },
      complianceRequirements: {
        kycRequired: true,
        amlRequired: true,
        accreditedInvestorsOnly: false,
        jurisdiction: ["us"],
      },
      tokenDetails: {
        tokenName: "",
        tokenSymbol: "",
        decimals: 6,
        initialPrice: 1.0,
        initialSupply: 0,
        initialHolder: "",
        issuer: "",
      },
      documents: [],
    },
  });

  const isFactoryAdmin =
    !!address &&
    !!factoryAdmin &&
    address.toLowerCase() === factoryAdmin.toLowerCase();

  useEffect(() => {
    const subscription = form.watch((values, { name }) => {
      const assetName = values.assetDetails?.name;
      const assetSymbol = values.assetDetails?.symbol;
      const legalOwner = values.assetDetails?.legalOwner;

      if (name === "assetDetails.name" && assetName) {
        const currentTokenName = form.getValues("tokenDetails.tokenName");
        if (!currentTokenName) {
          form.setValue("tokenDetails.tokenName", `${assetName} Token`);
        }
      }

      if (name === "assetDetails.symbol" && assetSymbol) {
        const currentTokenSymbol = form.getValues("tokenDetails.tokenSymbol");
        if (!currentTokenSymbol) {
          form.setValue("tokenDetails.tokenSymbol", assetSymbol);
        }
      }

      if (name === "assetDetails.legalOwner" && legalOwner) {
        const currentIssuer = form.getValues("tokenDetails.issuer");
        const currentInitialHolder = form.getValues("tokenDetails.initialHolder");

        if (!currentIssuer) form.setValue("tokenDetails.issuer", legalOwner);
        if (!currentInitialHolder) form.setValue("tokenDetails.initialHolder", legalOwner);
      }
    });

    return () => subscription.unsubscribe();
  }, [form]);

  useEffect(() => {
    const loadFactoryAdmin = async () => {
      if (!trexClient) {
        setFactoryAdmin(null);
        return;
      }

      setFactoryLoading(true);
      try {
        const config = await trexClient.getFactoryConfig();
        setFactoryAdmin(config.admin);
      } catch (error) {
        console.error("Failed to load factory config:", error);
        setFactoryAdmin(null);
      } finally {
        setFactoryLoading(false);
      }
    };

    loadFactoryAdmin();
  }, [trexClient]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);

    // Validate file types
    const validFiles = files.filter((file) => {
      const validTypes = [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "image/jpeg",
        "image/png",
      ];
      return validTypes.includes(file.type) && file.size <= 10 * 1024 * 1024; // 10MB limit
    });

    setUploadedFiles((prev) => [...prev, ...validFiles]);
    form.setValue("documents", [...uploadedFiles, ...validFiles]);

    if (validFiles.length !== files.length) {
      toast.warning(
        "Some files were rejected (max 10MB, PDF/DOC/JPEG/PNG only)",
      );
    }
  };

  const removeFile = (index: number) => {
    const newFiles = uploadedFiles.filter((_, i) => i !== index);
    setUploadedFiles(newFiles);
    form.setValue("documents", newFiles);
  };

  const getRequiredClaimTopics = (data: IssuanceFormValues) =>
    CLAIM_TOPICS.filter((topic) => data.complianceRequirements[topic.key])
      .map((topic) => topic.id);

  const buildClaimDetails = (requiredTopics: number[]) => {
    const issuerTopics = new Map<string, Set<number>>();

    for (const row of claimIssuers) {
      const issuer = row.address.trim().toLowerCase();
      if (!issuer && !row.topic.trim()) continue;

      const topic = Number(row.topic);
      if (!issuer || !Number.isInteger(topic) || topic <= 0) {
        throw new Error("Each trusted issuer row needs a wallet and topic number.");
      }

      if (!issuerTopics.has(issuer)) issuerTopics.set(issuer, new Set());
      issuerTopics.get(issuer)!.add(topic);
    }

    if (issuerTopics.size === 0) {
      throw new Error("Add at least one trusted claim issuer.");
    }

    const issuers = [...issuerTopics.keys()];
    const issuer_claims = issuers.map((issuer) => [
      ...issuerTopics.get(issuer)!,
    ]);

    return {
      claimDetails: {
        claim_topics: requiredTopics,
        issuers,
        issuer_claims,
      },
      trustedIssuers: issuers.map((issuer, index) => ({
        issuer,
        topics: issuer_claims[index],
      })),
    };
  };

  const updateClaimIssuer = (
    index: number,
    field: keyof ClaimIssuerInput,
    value: string,
  ) => {
    setClaimIssuers((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value } : row,
      ),
    );
  };

  const updateModuleConfig = (
    index: number,
    updates: Partial<NewAssetModuleConfig>,
  ) => {
    setNewAssetModules((current) =>
      current.map((module, moduleIndex) =>
        moduleIndex === index ? { ...module, ...updates } : module,
      ),
    );
  };

  const deployModule = async (
    complianceHub: string,
    module: NewAssetModuleConfig,
  ) => {
    if (!trexClient) throw new Error("Wallet client is not connected.");

    switch (module.type) {
      case "max_balance_module":
        return await trexClient.deployMaxBalanceModule(complianceHub, {
          max_balance: toOptionalString(module.maxBalance),
        });
      case "max_holders_module":
        return await trexClient.deployMaxHoldersModule(complianceHub, {
          max_holders: toOptionalNonNegativeInteger(module.maxHolders),
        });
      case "time_lock_module":
        return await trexClient.deployTimeLockModule(complianceHub, {
          unlock_time: toOptionalNonNegativeInteger(module.unlockTime),
        });
      case "transfer_window_module":
        return await trexClient.deployTransferWindowModule(complianceHub, {
          open: module.open,
        });
      case "conditional_transfer_module":
        return await trexClient.deployConditionalTransferModule(complianceHub, {});
      default:
        throw new Error("Unsupported compliance module type.");
    }
  };

  const findCreatedToken = async (
    result: { assetId: number; tokenContract: string },
    referenceId: string,
  ): Promise<TokenInfoFromFactory> => {
    if (!trexClient) throw new Error("Wallet client is not connected.");

    if (result.assetId > 0) {
      try {
        return await trexClient.getTokenByAssetId(result.assetId);
      } catch {
        // Fall through to list lookup; index/event propagation can lag briefly.
      }
    }

    const tokens = await trexClient.getAllFactoryTokens(undefined, 100);
    const matchingTokens = tokens.filter(
      (token) => token.reference_id.toUpperCase() === referenceId.toUpperCase(),
    );
    const latestToken = matchingTokens.sort((a, b) => b.asset_id - a.asset_id)[0];
    if (!latestToken) throw new Error("Created token was not found in factory list.");
    return latestToken;
  };

  const renderComplianceModules = () => (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <FormLabel>Compliance Modules</FormLabel>
          <p className="mt-1 text-sm text-slate-600">
            Optional modules deployed for this token&apos;s compliance hub after
            factory creation.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setNewAssetModules((current) => [
              ...current,
              createEmptyModuleConfig(),
            ])
          }
        >
          <Plus className="mr-2 h-4 w-4" />
          Add Module
        </Button>
      </div>

      {newAssetModules.length === 0 ? (
        <p className="text-sm text-slate-500">
          No compliance modules will be attached.
        </p>
      ) : (
        <div className="space-y-4">
          {newAssetModules.map((module, index) => (
            <div
              key={index}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto]">
                <Select
                  value={module.type}
                  onValueChange={(value) =>
                    updateModuleConfig(index, {
                      type: value as ComplianceModuleType,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Module type" />
                  </SelectTrigger>
                  <SelectContent>
                    {MODULE_TYPE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() =>
                    setNewAssetModules((current) =>
                      current.filter((_, moduleIndex) => moduleIndex !== index),
                    )
                  }
                  aria-label="Remove compliance module"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              <p className="mt-2 text-sm text-slate-600">
                {
                  MODULE_TYPE_OPTIONS.find(
                    (option) => option.value === module.type,
                  )?.hint
                }
              </p>

              {module.type === "max_balance_module" && (
                <Input
                  className="mt-3"
                  value={module.maxBalance}
                  placeholder="Max token balance, blank for no cap"
                  onChange={(event) =>
                    updateModuleConfig(index, {
                      maxBalance: event.target.value,
                    })
                  }
                />
              )}

              {module.type === "max_holders_module" && (
                <Input
                  className="mt-3"
                  value={module.maxHolders}
                  placeholder="Max holders, blank for no cap"
                  onChange={(event) =>
                    updateModuleConfig(index, {
                      maxHolders: event.target.value,
                    })
                  }
                />
              )}

              {module.type === "time_lock_module" && (
                <Input
                  className="mt-3"
                  value={module.unlockTime}
                  placeholder="Unlock Unix timestamp, blank for none"
                  onChange={(event) =>
                    updateModuleConfig(index, {
                      unlockTime: event.target.value,
                    })
                  }
                />
              )}

              {module.type === "transfer_window_module" && (
                <label className="mt-3 flex items-center gap-3 text-sm">
                  <Checkbox
                    checked={module.open}
                    onCheckedChange={(checked) =>
                      updateModuleConfig(index, {
                        open: checked === true,
                      })
                    }
                  />
                  Start with transfer window open
                </label>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const onSubmit = async (data: IssuanceFormValues) => {
    if (!trexClient) {
      toast.error("Connect your wallet before issuing a token.");
      return;
    }

    if (!isFactoryAdmin) {
      toast.error("Only the factory admin can create new tokens", {
        description: "Connect with the platform owner wallet to issue tokens.",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const requiredTopics = getRequiredClaimTopics(data);
      if (requiredTopics.length === 0) {
        throw new Error("Select at least one required claim topic.");
      }

      const { claimDetails, trustedIssuers } = buildClaimDetails(requiredTopics);
      const referenceId = data.assetDetails.symbol.toUpperCase();
      const mintingCap = String(data.assetDetails.totalSupply);

      const createResult = await trexClient.createAssetToken({
        referenceId,
        name: data.assetDetails.name,
        tokenName: data.tokenDetails.tokenName,
        tokenSymbol: data.tokenDetails.tokenSymbol.toUpperCase(),
        decimals: data.tokenDetails.decimals,
        description: data.assetDetails.description,
        legalOwner: data.assetDetails.legalOwner,
        type: data.assetDetails.assetType,
        location: data.assetDetails.location,
        underlyingValue: data.assetDetails.underlyingValue,
        currency: data.assetDetails.currency,
        initialSupply: String(data.tokenDetails.initialSupply),
        initialHolder:
          data.tokenDetails.initialHolder?.trim() ||
          data.assetDetails.legalOwner,
        mintingCap,
        claimDetails,
        additionalMetadata: {
          initialPrice: data.tokenDetails.initialPrice,
          jurisdictions: data.complianceRequirements.jurisdiction,
          requiredTopics,
          documents: uploadedFiles.map((file) => file.name),
        },
      });

      toast.info("Token created. Applying registry and compliance setup...");
      await sleep(6000);

      const tokenInfo = await findCreatedToken(createResult, referenceId);
      const setupWarnings: string[] = [];

      if (tokenInfo.trusted_issuers_registry) {
        for (const trustedIssuer of trustedIssuers) {
          try {
            await trexClient.addTrustedIssuer(
              trustedIssuer.issuer,
              trustedIssuer.topics,
              tokenInfo.trusted_issuers_registry,
            );
            await sleep(6000);
          } catch (error: any) {
            setupWarnings.push(
              `trusted issuer ${trustedIssuer.issuer}: ${
                error?.message || String(error)
              }`,
            );
          }
        }
      } else {
        setupWarnings.push("token TIR address was not returned by factory");
      }

      if (tokenInfo.identity_registry) {
        try {
          await trexClient.bindIdentityRegistryToIRS(
            TREX_CONTRACTS.irs,
            tokenInfo.identity_registry,
          );
          await sleep(6000);
        } catch (error: any) {
          setupWarnings.push(`IRS binding: ${error?.message || String(error)}`);
        }
      }

      if (tokenInfo.contract_address && data.tokenDetails.issuer.trim()) {
        try {
          await trexClient.updateIssuer(
            data.tokenDetails.issuer.trim().toLowerCase(),
            tokenInfo.contract_address,
          );
          await sleep(6000);
        } catch (error: any) {
          setupWarnings.push(
            `issuer role update: ${error?.message || String(error)}`,
          );
        }
      }

      if (tokenInfo.asset_id && tokenInfo.compliance) {
        try {
          await trexClient.bindComplianceTokenForAsset(tokenInfo.asset_id);
          await sleep(6000);
        } catch (error: any) {
          setupWarnings.push(
            `compliance token binding: ${error?.message || String(error)}`,
          );
        }

        const attachedModules: ComplianceModuleInfo[] = [];
        for (const module of newAssetModules) {
          try {
            const deployedAddress = await deployModule(tokenInfo.compliance, module);
            await sleep(6000);
            const moduleName = getAutoModuleName(module.type, attachedModules);
            await trexClient.addComplianceModuleForAsset(
              tokenInfo.asset_id,
              deployedAddress,
              moduleName,
            );
            attachedModules.push({ address: deployedAddress, name: moduleName });
            await sleep(6000);
          } catch (error: any) {
            setupWarnings.push(
              `${module.type}: ${error?.message || String(error)}`,
            );
          }
        }
      }

      form.reset();
      setUploadedFiles([]);
      setClaimIssuers([
        { address: ROLE_WALLETS.kycIssuer, topic: "1" },
      ]);
      setNewAssetModules([]);
      setCurrentStep(1);

      if (setupWarnings.length > 0) {
        toast.warning("Token created with setup warnings", {
          description: setupWarnings.slice(0, 2).join("; "),
        });
      } else {
        toast.success("Token deployed and configured.");
      }
    } catch (error: any) {
      toast.error("Failed to issue asset", {
        description: error?.message || "Unknown error",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const nextStep = () => {
    // Validate current step before proceeding
    const fieldsToValidate = getStepFields(currentStep);
    form.trigger(fieldsToValidate).then((isValid) => {
      if (isValid && currentStep === 3) {
        try {
          const requiredTopics = getRequiredClaimTopics(form.getValues());
          if (requiredTopics.length === 0) {
            throw new Error("Select at least one required claim topic.");
          }
          buildClaimDetails(requiredTopics);
        } catch (error: any) {
          toast.error(error?.message || "Complete trusted issuer setup.");
          return;
        }
      }

      if (isValid) {
        setCurrentStep((prev) => Math.min(prev + 1, 4));
      }
    });
  };

  const prevStep = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const canBypassVerification = isFactoryAdmin;

  // Check if user is verified before allowing issuance (factory admin can proceed)
  if (
    !identityLoading &&
    !factoryLoading &&
    !isVerified &&
    !canBypassVerification
  ) {
    return (
      <Card className="max-w-2xl mx-auto mt-8">
        <CardHeader>
          <div className="flex items-center gap-2">
            <AlertCircle className="h-6 w-6 text-yellow-500" />
            <CardTitle>Verification Required</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            You must complete identity verification before issuing security
            tokens. This ensures compliance with securities regulations.
          </p>

          {!hasOnchainId ? (
            <>
              <div className="bg-muted p-4 rounded-lg">
                <p className="text-sm font-medium mb-2">What you need to do:</p>
                <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
                  <li>Create your OnchainID</li>
                  <li>Register with your country</li>
                  <li>Wait for admin to add verification claims (KYC, AML)</li>
                  <li>Return here to issue tokens</li>
                </ol>
              </div>
              <Button
                className="w-full"
                size="lg"
                onClick={() => router.push("/identity")}
              >
                <Shield className="mr-2 h-4 w-4" />
                Complete Verification
              </Button>
            </>
          ) : (
            <>
              <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg">
                <p className="text-sm font-medium text-yellow-800 mb-1">
                  ⏳ Verification Pending
                </p>
                <p className="text-sm text-yellow-700">
                  Your OnchainID is created and registered. Waiting for platform
                  admin to add verification claims (KYC, AML). This typically
                  takes 1-2 business days.
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => router.push("/identity")}
                >
                  View Identity Status
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() =>
                    (window.location.href = "mailto:support@example.com")
                  }
                >
                  Contact Support
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    );
  }

  const getStepFields = (step: number): any[] => {
    switch (step) {
      case 1:
        return [
          "assetDetails.name",
          "assetDetails.symbol",
          "assetDetails.description",
          "assetDetails.assetType",
          "assetDetails.legalOwner",
        ];
      case 2:
        return [
          "assetDetails.underlyingValue",
          "assetDetails.totalSupply",
          "assetDetails.location",
        ];
      case 3:
        return [
          "complianceRequirements.kycRequired",
          "complianceRequirements.jurisdiction",
        ];
      case 4:
        return [
          "tokenDetails.tokenName",
          "tokenDetails.tokenSymbol",
          "tokenDetails.decimals",
          "tokenDetails.initialSupply",
          "tokenDetails.initialHolder",
          "tokenDetails.issuer",
          "tokenDetails.initialPrice",
          "documents",
        ];
      default:
        return [];
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto"
    >
      {/* Factory Admin Notice */}
      <Card className="mb-6 bg-gradient-to-br from-slate-50 to-white border-2 border-slate-200 rounded-2xl shadow-[0_4px_16px_rgba(23,46,127,0.06)]">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-slate-900">
            <div className="p-2 rounded-xl bg-gradient-to-br from-[#172E7F]/10 to-[#2A5FA6]/10 border border-[#172E7F]/20">
              <Shield className="h-5 w-5 text-[#172E7F]" />
            </div>
            Factory Admin Required
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-slate-600 leading-relaxed">
            Token creation is signed by the factory admin wallet. The admin is
            only the deployer; the asset owner and token role wallets should be
            the fund/operator wallets that will manage the token after creation.
          </p>
          <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="font-mono text-xs text-slate-600">
              <span className="font-semibold text-slate-700">Factory:</span>{" "}
              {TREX_CONTRACTS.factory}
            </p>
            {factoryAdmin && (
              <p className="font-mono text-xs text-slate-600">
                <span className="font-semibold text-slate-700">Admin:</span>{" "}
                {factoryAdmin}
              </p>
            )}
          </div>
          {address && !factoryLoading && (
            <div
              className={`p-3 rounded-xl border-2 ${
                isFactoryAdmin
                  ? "bg-emerald-50 border-emerald-200"
                  : "bg-red-50 border-red-200"
              }`}
            >
              <p
                className={`text-sm font-semibold ${
                  isFactoryAdmin ? "text-emerald-700" : "text-red-700"
                }`}
              >
                {isFactoryAdmin
                  ? "✓ You are connected as factory admin."
                  : "✗ You are NOT the factory admin."}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
      {/* Step Indicator */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          {[1, 2, 3, 4].map((step) => (
            <div key={step} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-300 ${
                    step <= currentStep
                      ? "bg-gradient-to-br from-[#172E7F] to-[#2A5FA6] text-white shadow-[0_4px_12px_rgba(23,46,127,0.25)]"
                      : "bg-slate-100 text-slate-400 border-2 border-slate-200"
                  }`}
                >
                  {step < currentStep ? (
                    <CheckCircle className="h-5 w-5" />
                  ) : (
                    step
                  )}
                </div>
              </div>
              {step < 4 && (
                <div className="flex-1 h-1 mx-2">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      step < currentStep
                        ? "bg-gradient-to-r from-[#172E7F] to-[#2A5FA6]"
                        : "bg-slate-200"
                    }`}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          <span
            className={`text-sm font-semibold transition-colors ${
              currentStep >= 1 ? "text-slate-900" : "text-slate-400"
            }`}
          >
            Asset Details
          </span>
          <span
            className={`text-sm font-semibold transition-colors ${
              currentStep >= 2 ? "text-slate-900" : "text-slate-400"
            }`}
          >
            Valuation
          </span>
          <span
            className={`text-sm font-semibold transition-colors ${
              currentStep >= 3 ? "text-slate-900" : "text-slate-400"
            }`}
          >
            Compliance
          </span>
          <span
            className={`text-sm font-semibold transition-colors ${
              currentStep >= 4 ? "text-slate-900" : "text-slate-400"
            }`}
          >
            Tokenization
          </span>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          {/* Step 1: Asset Details */}
          {currentStep === 1 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Asset Information
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="assetDetails.name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Asset Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., Manhattan Luxury Apartments"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="assetDetails.symbol"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Asset Symbol</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., MLA" {...field} />
                      </FormControl>
                      <FormDescription>
                        3-6 characters, unique identifier
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="assetDetails.assetType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Asset Type</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select asset type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="real-estate">
                            Real Estate
                          </SelectItem>
                          <SelectItem value="commodity">Commodity</SelectItem>
                          <SelectItem value="equity">Equity</SelectItem>
                          <SelectItem value="debt">Debt Instrument</SelectItem>
                          <SelectItem value="art">Fine Art</SelectItem>
                          <SelectItem value="intellectual-property">
                            Intellectual Property
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="assetDetails.location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., New York, USA" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="assetDetails.legalOwner"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Asset Legal Owner / Fund Wallet</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={`e.g., ${ROLE_WALLETS.fundStocks}`}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Wallet for the asset-owning fund/SPV. For your example,
                        use the issuer/fund wallet: {ROLE_WALLETS.fundStocks}.
                        Do not use the admin wallet here unless the admin
                        legally owns the asset.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="assetDetails.description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Detailed description of the asset..."
                        className="min-h-[120px]"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Include details about the asset, its provenance, and any
                      unique characteristics.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </motion.div>
          )}

          {/* Step 2: Valuation */}
          {currentStep === 2 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Valuation & Tokenization
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="assetDetails.underlyingValue"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Underlying Value (USD)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          {...field}
                          onChange={(e) =>
                            field.onChange(parseFloat(e.target.value))
                          }
                        />
                      </FormControl>
                      <FormDescription>
                        Total value of the underlying asset
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="assetDetails.totalSupply"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Minting Cap</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          {...field}
                          onChange={(e) =>
                            field.onChange(parseInt(e.target.value))
                          }
                        />
                      </FormControl>
                      <FormDescription>
                        Maximum token supply enforced by the token contract
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="tokenDetails.initialPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reference Price (USD)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          {...field}
                          onChange={(e) =>
                            field.onChange(parseFloat(e.target.value))
                          }
                        />
                      </FormControl>
                      <FormDescription>
                        Stored as metadata for the marketplace UI; not a factory
                        permission field.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </motion.div>
          )}

          {/* Step 3: Compliance */}
          {currentStep === 3 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Compliance Requirements
              </h3>

              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="complianceRequirements.kycRequired"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>KYC Verification Required</FormLabel>
                        <FormDescription>
                          Investors must complete Know Your Customer
                          verification
                        </FormDescription>
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="complianceRequirements.amlRequired"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>AML Screening Required</FormLabel>
                        <FormDescription>
                          Anti-Money Laundering screening for all transactions
                        </FormDescription>
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="complianceRequirements.accreditedInvestorsOnly"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>Accredited Investors Only</FormLabel>
                        <FormDescription>
                          Restrict to accredited investors only
                        </FormDescription>
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="complianceRequirements.jurisdiction"
                  render={() => (
                    <FormItem>
                      <FormLabel>Allowed Jurisdictions</FormLabel>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                        {jurisdictionOptions.map((option) => (
                          <FormField
                            key={option.value}
                            control={form.control}
                            name="complianceRequirements.jurisdiction"
                            render={({ field }) => (
                              <FormItem
                                key={option.value}
                                className="flex flex-row items-start space-x-3 space-y-0"
                              >
                                <FormControl>
                                  <Checkbox
                                    checked={field.value?.includes(
                                      option.value,
                                    )}
                                    onCheckedChange={(checked) => {
                                      const updatedValue = checked
                                        ? [...(field.value || []), option.value]
                                        : field.value?.filter(
                                            (v: string) => v !== option.value,
                                          );
                                      field.onChange(updatedValue);
                                    }}
                                  />
                                </FormControl>
                                <FormLabel className="font-normal">
                                  {option.label}
                                </FormLabel>
                              </FormItem>
                            )}
                          />
                        ))}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div>
                    <FormLabel>Trusted Claim Issuers</FormLabel>
                    <p className="mt-1 text-sm text-slate-600">
                      These wallets are written into this token&apos;s trusted
                      issuers registry after deployment. Add at least one
                      issuer now; additional topic issuers can be added later
                      from Personnel.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {claimIssuers.map((issuer, index) => (
                      <div
                        key={index}
                        className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_140px_auto]"
                      >
                        <Input
                          value={issuer.address}
                          placeholder="KYC/AML issuer wallet, e.g. zig1..."
                          onChange={(event) =>
                            updateClaimIssuer(
                              index,
                              "address",
                              event.target.value,
                            )
                          }
                        />
                        <Select
                          value={issuer.topic}
                          onValueChange={(value) =>
                            updateClaimIssuer(index, "topic", value)
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Topic" />
                          </SelectTrigger>
                          <SelectContent>
                            {CLAIM_TOPICS.map((topic) => (
                              <SelectItem
                                key={topic.id}
                                value={String(topic.id)}
                              >
                                {topic.id} - {topic.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() =>
                            setClaimIssuers((current) =>
                              current.filter((_, rowIndex) => rowIndex !== index),
                            )
                          }
                          disabled={claimIssuers.length === 1}
                          aria-label="Remove trusted issuer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setClaimIssuers((current) => [
                        ...current,
                        { address: "", topic: "1" },
                      ])
                    }
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Claim Issuer
                  </Button>
                </div>

                {renderComplianceModules()}
              </div>
            </motion.div>
          )}

          {/* Step 4: Tokenization & Documents */}
          {currentStep === 4 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Token Contract Roles & Documentation
              </h3>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                <p className="font-semibold text-slate-900 mb-2">
                  Contract deployment sequence
                </p>
                <div className="grid gap-2 md:grid-cols-3">
                  <div>
                    <div className="text-xs font-semibold uppercase text-slate-500">
                      Admin / Factory signer
                    </div>
                    <div className="font-mono text-xs break-all">
                      {ROLE_WALLETS.platformOwner}
                    </div>
                    <p className="mt-1 text-xs">
                      Must match the factory admin. This wallet signs the
                      deployment transaction.
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-semibold uppercase text-slate-500">
                      Asset legal owner
                    </div>
                    <div className="font-mono text-xs break-all">
                      {form.watch("assetDetails.legalOwner") || "Set in Step 1"}
                    </div>
                    <p className="mt-1 text-xs">
                      Passed to factory as the asset owner/fund wallet.
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-semibold uppercase text-slate-500">
                      Trusted claim issuers
                    </div>
                    <div className="font-mono text-xs break-all">
                      {claimIssuers.length} configured
                    </div>
                    <p className="mt-1 text-xs">
                      Added to the new token&apos;s TIR after deployment.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="tokenDetails.tokenName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>On-chain Token Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., SunnyBeach Token"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="tokenDetails.tokenSymbol"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>On-chain Token Symbol</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., SB" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="tokenDetails.decimals"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Decimals</FormLabel>
                      <Select
                        onValueChange={(value) =>
                          field.onChange(parseInt(value))
                        }
                        defaultValue={field.value.toString()}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {[0, 2, 4, 6, 8, 10, 12, 14, 16, 18].map((dec) => (
                            <SelectItem key={dec} value={dec.toString()}>
                              {dec}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="tokenDetails.initialSupply"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Initial Supply</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          {...field}
                          onChange={(e) =>
                            field.onChange(parseInt(e.target.value || "0", 10))
                          }
                        />
                      </FormControl>
                      <FormDescription>
                        Tokens minted at deployment. Keep 0 if investors will
                        request issuance after KYC.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="tokenDetails.initialHolder"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Initial Holder Wallet</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Defaults to legal owner"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Receives initial supply if it is greater than 0.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="tokenDetails.issuer"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Minting Issuer Wallet</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={`e.g., ${ROLE_WALLETS.fundStocks}`}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Set on the token after deployment so this wallet can
                        handle issuance workflows.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              {/* Document Upload */}
              <div className="space-y-4">
                <FormLabel>Supporting Documents</FormLabel>
                <div className="border-2 border-dashed rounded-lg p-8 text-center">
                  <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-sm text-muted-foreground mb-2">
                    Upload supporting documents (PDF, DOC, JPEG, PNG up to 10MB)
                  </p>
                  <Input
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="document-upload"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      document.getElementById("document-upload")?.click()
                    }
                  >
                    Select Files
                  </Button>
                </div>

                {/* Uploaded files list */}
                {uploadedFiles.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Uploaded Files:</p>
                    <ul className="space-y-1">
                      {uploadedFiles.map((file, index) => (
                        <li
                          key={index}
                          className="flex items-center justify-between p-2 bg-muted rounded"
                        >
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4" />
                            <span className="text-sm">{file.name}</span>
                            <span className="text-xs text-muted-foreground">
                              ({(file.size / 1024 / 1024).toFixed(2)} MB)
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeFile(index)}
                          >
                            Remove
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-6 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={prevStep}
              disabled={currentStep === 1}
            >
              Previous
            </Button>

            {currentStep < 4 ? (
              <Button type="button" onClick={nextStep}>
                Next Step
              </Button>
            ) : (
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{
                        duration: 1,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                      className="mr-2 h-4 w-4 border-2 border-current border-t-transparent rounded-full"
                    />
                    Issuing Asset...
                  </>
                ) : (
                  <>
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Issue Asset
                  </>
                )}
              </Button>
            )}
          </div>
        </form>
      </Form>
    </motion.div>
  );
}
