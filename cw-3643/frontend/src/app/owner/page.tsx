'use client';

import { useEffect, useState } from 'react';
import { ContractClient } from '@/lib/contract-client';
import { DEPLOYED_CONTRACTS, PLATFORM_ROLES, getUserRole } from '@/config/contracts';
import { getZigChainConfig } from '@/lib/zigchain-config';
import { useWallet } from '@/hooks/use-wallet';
import { toast } from 'sonner';
import { RoleNav } from '@/components/layout/role-nav';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { FactoryConfig, AllTokensResponse, LinkedRegistriesResponse } from '@/types/contracts';
import type { ComplianceModuleType } from '@/types/trex-contracts';
import {
  MODULE_TYPE_OPTIONS,
  getAutoModuleName,
  toOptionalNonNegativeInteger,
  toOptionalString,
} from '@/lib/compliance-module-options';

interface NewAssetModuleConfig {
  type: ComplianceModuleType;
  maxBalance: string;
  maxHolders: string;
  unlockTime: string;
  open: boolean;
}

function createEmptyNewAssetModuleConfig(): NewAssetModuleConfig {
  return { type: 'time_lock_module', maxBalance: '', maxHolders: '', unlockTime: '', open: false };
}

export default function OwnerPage() {
  const { address, isConnected, connectKeplr, disconnect, trexClient } = useWallet();
  const [client, setClient] = useState<ContractClient | null>(null);
  const [factoryConfig, setFactoryConfig] = useState<FactoryConfig | null>(null);
  const [allTokens, setAllTokens] = useState<AllTokensResponse | null>(null);
  const [linkedRegistries, setLinkedRegistries] = useState<LinkedRegistriesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [showCreateTokenDialog, setShowCreateTokenDialog] = useState(false);
  const [showRegisterInvestorDialog, setShowRegisterInvestorDialog] = useState(false);
  const [showBulkTIRDialog, setShowBulkTIRDialog] = useState(false);
  const [showBulkCTRDialog, setShowBulkCTRDialog] = useState(false);
  const [creating, setCreating] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [bulkProcessing, setBulkProcessing] = useState(false);

  // Investor registration form
  const [investorWallet, setInvestorWallet] = useState('');
  const [investorOnchainId, setInvestorOnchainId] = useState('');
  const [investorCountry, setInvestorCountry] = useState('840'); // Default USA

  // Token creation form
  const [tokenName, setTokenName] = useState('');
  const [tokenSymbol, setTokenSymbol] = useState('');
  const [tokenDecimals, setTokenDecimals] = useState('6');
  const [referenceId, setReferenceId] = useState('');
  const [description, setDescription] = useState('');
  const [metadata, setMetadata] = useState('');
  const [legalOwner, setLegalOwner] = useState('');
  const [requiredTopics, setRequiredTopics] = useState('1,2'); // KYC+AML default
  const [initialSupply, setInitialSupply] = useState('');
  const [initialHolder, setInitialHolder] = useState('');
  const [mintingCap, setMintingCap] = useState(''); // Maximum supply cap
  
  // Dynamic issuer configuration
  const [claimIssuers, setClaimIssuers] = useState<Array<{ address: string; claimTopic: string }>>([
    { address: '', claimTopic: '1' }, // Default KYC provider
    { address: '', claimTopic: '2' }, // Default AML provider
  ]);

  // Compliance modules to deploy + register once the new asset's hub exists
  // (optional -- same deploy/register calls as the per-asset Compliance
  // Modules panel, just run automatically right after token creation).
  const [newAssetModules, setNewAssetModules] = useState<NewAssetModuleConfig[]>([]);

  // Bulk TIR management
  const [selectedAssets, setSelectedAssets] = useState<number[]>([]);
  const [bulkIssuerAddress, setBulkIssuerAddress] = useState('');
  const [bulkIssuerTopics, setBulkIssuerTopics] = useState('3'); // Default: Accredited

  // Bulk CTR management
  const [selectedAssetsForCTR, setSelectedAssetsForCTR] = useState<number[]>([]);
  const [bulkClaimTopic, setBulkClaimTopic] = useState('3'); // Default: Accredited

  const userRole = address ? getUserRole(address) : null;
  const isOwner = userRole === 'owner';

  useEffect(() => {
    if (address && isConnected) {
      loadClient();
    } else {
      setClient(null);
    }
  }, [address, isConnected]);

  useEffect(() => {
    if (client && isOwner) {
      loadData();
    }
  }, [client, isOwner]);

  const loadClient = async () => {
    if (!address) return;
    try {
      console.log('Connecting signing client for address:', address);
      
      // Get Keplr offline signer
      if (!window.keplr) {
        throw new Error('Keplr not installed');
      }
      
      const config = getZigChainConfig();
      const offlineSigner = window.keplr.getOfflineSigner(config.chainId);
      const newClient = await ContractClient.connectWithSigner(offlineSigner, address);
      
      console.log('Signing client connected:', newClient);
      setClient(newClient);
      toast.success('Wallet connected for transactions');
    } catch (error) {
      toast.error('Failed to connect to blockchain');
      console.error('Client connection error:', error);
    }
  };

  const loadData = async () => {
    if (!client) return;
    setLoading(true);
    try {
      const [config, tokens, registries] = await Promise.all([
        client.factoryConfig(),
        client.allTokens(),
        client.linkedRegistries(),
      ]);
      setFactoryConfig(config);
      setAllTokens(tokens);
      setLinkedRegistries(registries);
    } catch (error) {
      toast.error('Failed to load platform data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateToken = async () => {
    if (!address || !isConnected) {
      toast.error('Please connect your wallet first');
      return;
    }

    if (!client) {
      toast.error('Client not initialized. Reconnecting...');
      await loadClient();
      return;
    }

    console.log('Creating token with client:', client);
    console.log('Wallet address:', address);

    // Validation
    if (!tokenName || !tokenSymbol || !referenceId || !legalOwner) {
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      setCreating(true);

      // Parse required topics from comma-separated string
      const claimTopics = requiredTopics
        .split(',')
        .map((t) => parseInt(t.trim()))
        .filter((t) => !isNaN(t));

      if (claimTopics.length === 0) {
        toast.error('Please provide at least one required claim topic');
        return;
      }

      // Parse claim issuers from dynamic form
      const issuers = claimIssuers
        .map((issuer) => issuer.address.trim())
        .filter((addr) => addr.length > 0);

      if (issuers.length === 0) {
        toast.error('Please provide at least one trusted issuer');
        return;
      }

      // Build issuer claims array - each issuer gets their single claim topic
      const issuerClaimsArray = claimIssuers
        .filter((issuer) => issuer.address.trim().length > 0)
        .map((issuer) => {
          const topic = parseInt(issuer.claimTopic);
          return isNaN(topic) ? [] : [topic];
        });

      if (issuerClaimsArray.some((claims) => claims.length === 0)) {
        toast.error('All issuers must have a valid claim topic number');
        return;
      }

      toast.info('Creating asset token via Factory...');
      
      const result = await client.createToken({
        referenceId,
        name: tokenName,
        symbol: tokenSymbol,
        decimals: parseInt(tokenDecimals),
        description,
        legalOwner,
        metadata: metadata || undefined,
        initialSupply: initialSupply || undefined,
        initialHolder: initialHolder || legalOwner,
        mintingCap: mintingCap || undefined,
        claimDetails: {
          claim_topics: claimTopics,
          issuers: issuers,
          issuer_claims: issuerClaimsArray,
        },
      });

      toast.success(`Token created! TX: ${result.transactionHash}`);

      // Wait for blockchain to finalize
      await new Promise(resolve => setTimeout(resolve, 6000));

      // Step 2: Get all tokens and find the most recent one
      toast.info('Fetching new token details...');
      const allTokensResponse = await client.allTokens(undefined, 100);
      
      if (!allTokensResponse.tokens || allTokensResponse.tokens.length === 0) {
        toast.error('Failed to fetch token details. Please add issuers manually.');
        return;
      }

      // Get the token with highest asset_id (most recent)
      const newToken = allTokensResponse.tokens.reduce((prev, current) => 
        (current.asset_id > prev.asset_id) ? current : prev
      );

      console.log('[Token Creation] New token:', newToken);

      // Step 3: Configure trusted issuers in TIR (SEQUENTIALLY, NOT PARALLEL)
      toast.info('Configuring trusted issuers...');
      
      try {
        const validIssuers = claimIssuers.filter(issuer => {
          const addr = issuer.address.trim();
          const topic = parseInt(issuer.claimTopic);
          return addr.length > 0 && !isNaN(topic);
        });

        for (let i = 0; i < validIssuers.length; i++) {
          const issuer = validIssuers[i];
          const claimTopic = parseInt(issuer.claimTopic);
          
          console.log(`[TIR Config] Adding issuer ${i + 1}/${validIssuers.length}: ${issuer.address} for topic ${claimTopic}`);
          toast.info(`Adding issuer ${i + 1}/${validIssuers.length}...`);
          
          await client.execute(newToken.trusted_issuers_registry, {
            add_issuer: {
              issuer: issuer.address.trim(),
              topics: [claimTopic]
            }
          });

          // Wait 6 seconds between transactions (as per COMPLETE_DEPLOYMENT_QUERIES.md)
          if (i < validIssuers.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 6000));
          }
        }
        
        console.log('[TIR Config] ✅ All issuers added successfully');

        // Wait before next transaction
        await new Promise(resolve => setTimeout(resolve, 6000));

        // Step 4: Bind IR to IRS (CRITICAL for linked_registries)
        toast.info('Binding Identity Registry to IRS...');
        try {
          const irsAddress = DEPLOYED_CONTRACTS.IRS.address;
          const newIrAddress = newToken.identity_registry;
          
          console.log(`[IRS Binding] Binding IR ${newIrAddress} to IRS ${irsAddress}`);
          
          await client.execute(irsAddress, {
            bind_identity_registry: {
              registry: newIrAddress
            }
          });
          
          console.log('[IRS Binding] ✅ IR successfully bound to IRS');
          toast.success('✅ IR bound to IRS - token visible in platform registry');
          
          // Wait for IRS binding to finalize
          await new Promise(resolve => setTimeout(resolve, 6000));
        } catch (irsError: any) {
          console.error('[IRS Binding] Failed:', irsError);
          toast.warning(`Token created but IRS binding failed: ${irsError.message}. Token may not appear in marketplace until manually bound.`);
        }

        // Step 5: Transfer issuer role to legal_owner (CRITICAL)
        toast.info('Transferring issuer role to legal owner...');
        try {
          await client.execute(newToken.contract_address, {
            update_issuer: {
              issuer: legalOwner
            }
          });
          console.log(`[Issuer Transfer] ✅ Issuer role transferred to ${legalOwner}`);
          toast.success('✅ Token fully configured! Legal owner can now mint tokens.');
        } catch (roleError: any) {
          console.error('[Issuer Transfer] Failed:', roleError);
          toast.warning(`Issuers configured but role transfer failed: ${roleError.message}. Legal owner may not be able to mint yet.`);
        }

        // Step 6: Deploy + register any compliance modules configured for this asset.
        // Same deploy-then-AddModule calls as the per-asset Compliance Modules panel,
        // just run automatically right after the hub exists (it doesn't exist until
        // the token creation reply chain above finishes, so this can't happen earlier).
        if (newAssetModules.length > 0) {
          if (!trexClient) {
            toast.warning('Compliance modules were configured but the signing client is not ready. Add them manually from the asset\'s Compliance Modules panel.');
          } else {
            toast.info(`Deploying ${newAssetModules.length} compliance module(s)...`);
            // Track names assigned within this loop so two modules of the same
            // type (e.g. two time_lock_module entries) don't collide -- the hub
            // has zero modules registered at the start, so getAutoModuleName's
            // "existing modules" list has to be built up here as we go.
            const registeredSoFar: Array<{ address: string; name: string }> = [];
            for (let i = 0; i < newAssetModules.length; i++) {
              const cfg = newAssetModules[i];
              try {
                let deployedAddress = '';
                switch (cfg.type) {
                  case 'max_balance_module':
                    deployedAddress = await trexClient.deployMaxBalanceModule(newToken.compliance, {
                      max_balance: toOptionalString(cfg.maxBalance) ?? undefined,
                    });
                    break;
                  case 'max_holders_module':
                    deployedAddress = await trexClient.deployMaxHoldersModule(newToken.compliance, {
                      max_holders: toOptionalNonNegativeInteger(cfg.maxHolders),
                    });
                    break;
                  case 'time_lock_module':
                    deployedAddress = await trexClient.deployTimeLockModule(newToken.compliance, {
                      unlock_time: toOptionalNonNegativeInteger(cfg.unlockTime),
                    });
                    break;
                  case 'transfer_window_module':
                    deployedAddress = await trexClient.deployTransferWindowModule(newToken.compliance, {
                      open: cfg.open,
                    });
                    break;
                  case 'conditional_transfer_module':
                    deployedAddress = await trexClient.deployConditionalTransferModule(newToken.compliance, {});
                    break;
                }

                const moduleName = getAutoModuleName(cfg.type, registeredSoFar);
                await trexClient.addComplianceModuleForAsset(newToken.asset_id, deployedAddress, moduleName);
                registeredSoFar.push({ address: deployedAddress, name: moduleName });
                console.log(`[Compliance Modules] ✅ Deployed + registered ${moduleName} at ${deployedAddress}`);
                toast.success(`Module ${i + 1}/${newAssetModules.length} (${moduleName}) deployed and registered.`);
              } catch (moduleError: any) {
                console.error('[Compliance Modules] Failed:', moduleError);
                toast.warning(`Module ${i + 1}/${newAssetModules.length} failed: ${moduleError.message || 'Unknown error'}. Add it manually from the Compliance Modules panel.`);
              }

              if (i < newAssetModules.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 6000));
              }
            }
          }
        }
      } catch (issuerError: any) {
        console.error('[TIR Config] Failed:', issuerError);
        toast.warning(`Token created but issuer configuration failed: ${issuerError.message}. Please add them manually via TIR.`);
      }

      // Reset form
      setTokenName('');
      setTokenSymbol('');
      setTokenDecimals('6');
      setReferenceId('');
      setDescription('');
      setMetadata('');
      setLegalOwner('');
      setRequiredTopics('1,2');
      setInitialSupply('');
      setInitialHolder('');
      setClaimIssuers([
        { address: '', claimTopic: '1' },
        { address: '', claimTopic: '2' },
      ]);
      setNewAssetModules([]);
      setShowCreateTokenDialog(false);

      // Reload data
      await loadData();
    } catch (error: any) {
      console.error('Token creation failed:', error);
      toast.error(`Failed to create token: ${error.message || 'Unknown error'}`);
    } finally {
      setCreating(false);
    }
  };

  const handleRegisterInvestor = async () => {
    if (!address || !isConnected) {
      toast.error('Please connect your wallet first');
      return;
    }

    if (!client) {
      toast.error('Client not initialized. Reconnecting...');
      await loadClient();
      return;
    }

    if (!investorWallet || !investorOnchainId || !investorCountry) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (!investorWallet.startsWith('zig1') || investorWallet.length < 40) {
      toast.error('Invalid investor wallet address');
      return;
    }

    if (!investorOnchainId.startsWith('zig1') || investorOnchainId.length < 40) {
      toast.error('Invalid OnChainID address');
      return;
    }

    const country = parseInt(investorCountry);
    if (isNaN(country) || country <= 0) {
      toast.error('Invalid country code');
      return;
    }

    try {
      setRegistering(true);
      toast.info('Registering investor in IRS...');

      const result = await client.addIdentityToIRS(investorWallet, investorOnchainId, country);

      toast.success('Investor Registered Successfully!', {
        description: `Investor can now trade tokens. TX: ${result.transactionHash}`,
      });

      setInvestorWallet('');
      setInvestorOnchainId('');
      setInvestorCountry('840');
      setShowRegisterInvestorDialog(false);

      await loadData();
    } catch (error: any) {
      console.error('Registration error:', error);
      toast.error(`Failed to register investor: ${error.message || 'Unknown error'}`);
    } finally {
      setRegistering(false);
    }
  };

  const handleBulkAddTrustedIssuer = async () => {
    if (!client || !address) {
      toast.error('Client not initialized');
      return;
    }

    if (!bulkIssuerAddress || !bulkIssuerAddress.startsWith('zig1')) {
      toast.error('Invalid issuer address');
      return;
    }

    if (selectedAssets.length === 0) {
      toast.error('Please select at least one asset');
      return;
    }

    const topics = bulkIssuerTopics
      .split(',')
      .map((t) => parseInt(t.trim()))
      .filter((t) => !isNaN(t));

    if (topics.length === 0) {
      toast.error('Invalid claim topics');
      return;
    }

    try {
      setBulkProcessing(true);
      const loadingToast = toast.loading('Processing bulk TIR update...');

      let successCount = 0;
      let failCount = 0;
      const errors: string[] = [];

      for (let i = 0; i < selectedAssets.length; i++) {
        const assetId = selectedAssets[i];
        const token = allTokens?.tokens.find((t) => t.asset_id === assetId);
        
        if (!token) {
          failCount++;
          errors.push(`Asset ${assetId}: Not found`);
          continue;
        }

        try {
          toast.loading(`Processing Asset ${assetId} (${i + 1}/${selectedAssets.length})...`, {
            id: loadingToast,
          });

          await client.execute(token.trusted_issuers_registry, {
            add_issuer: {
              issuer: bulkIssuerAddress,
              topics: topics,
            },
          });

          successCount++;
          
          // Wait between transactions to avoid nonce issues
          if (i < selectedAssets.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 3000));
          }
        } catch (error: any) {
          failCount++;
          errors.push(`Asset ${assetId}: ${error.message || 'Failed'}`);
          console.error(`Failed to add issuer to asset ${assetId}:`, error);
        }
      }

      toast.success(`Bulk TIR Update Complete`, {
        id: loadingToast,
        description: `✅ ${successCount} succeeded, ❌ ${failCount} failed`,
      });

      if (errors.length > 0) {
        console.error('Bulk TIR errors:', errors);
      }

      // Reset form
      setSelectedAssets([]);
      setBulkIssuerAddress('');
      setBulkIssuerTopics('3');
      setShowBulkTIRDialog(false);

      await loadData();
    } catch (error: any) {
      console.error('Bulk TIR update failed:', error);
      toast.error(`Bulk operation failed: ${error.message}`);
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleBulkAddClaimTopic = async () => {
    if (!client || !address) {
      toast.error('Client not initialized');
      return;
    }

    if (selectedAssetsForCTR.length === 0) {
      toast.error('Please select at least one asset');
      return;
    }

    const topic = parseInt(bulkClaimTopic);
    if (isNaN(topic) || topic <= 0) {
      toast.error('Invalid claim topic');
      return;
    }

    try {
      setBulkProcessing(true);
      const loadingToast = toast.loading('Processing bulk CTR update...');

      let successCount = 0;
      let failCount = 0;
      const errors: string[] = [];

      for (let i = 0; i < selectedAssetsForCTR.length; i++) {
        const assetId = selectedAssetsForCTR[i];
        const token = allTokens?.tokens.find((t) => t.asset_id === assetId);
        
        if (!token) {
          failCount++;
          errors.push(`Asset ${assetId}: Not found`);
          continue;
        }

        try {
          toast.loading(`Processing Asset ${assetId} (${i + 1}/${selectedAssetsForCTR.length})...`, {
            id: loadingToast,
          });

          // Get current required topics using raw CosmWasm client
          const currentTopics: { topics: number[] } = await (client as any).client.queryContractSmart(
            token.claim_topics_registry,
            { required_topics: {} }
          );

          // Add new topic to existing ones (avoid duplicates)
          const updatedTopics = Array.from(
            new Set([...(currentTopics.topics || []), topic])
          ).sort((a, b) => a - b);

          // Update with merged topics
          await client.execute(token.claim_topics_registry, {
            set_required_topics: {
              topics: updatedTopics,
            },
          });

          successCount++;
          
          // Wait between transactions to avoid nonce issues
          if (i < selectedAssetsForCTR.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 3000));
          }
        } catch (error: any) {
          failCount++;
          errors.push(`Asset ${assetId}: ${error.message || 'Failed'}`);
          console.error(`Failed to add topic to asset ${assetId}:`, error);
        }
      }

      toast.success(`Bulk CTR Update Complete`, {
        id: loadingToast,
        description: `✅ ${successCount} succeeded, ❌ ${failCount} failed`,
      });

      if (errors.length > 0) {
        console.error('Bulk CTR errors:', errors);
      }

      // Reset form
      setSelectedAssetsForCTR([]);
      setBulkClaimTopic('3');
      setShowBulkCTRDialog(false);

      await loadData();
    } catch (error: any) {
      console.error('Bulk CTR update failed:', error);
      toast.error(`Bulk operation failed: ${error.message}`);
    } finally {
      setBulkProcessing(false);
    }
  };

  if (!isConnected || !address) {
    return (
      <div className="min-h-screen flex flex-col">
        <RoleNav
          address={address}
          isConnected={isConnected}
          onConnect={connectKeplr}
          onDisconnect={disconnect}
        />
        <div className="flex-1 container mx-auto py-8 text-center">
          <h1 className="text-3xl font-bold mb-6">Platform Owner Dashboard</h1>
          <p className="text-muted-foreground mb-6">Connect your wallet to access owner functions</p>
          <Button onClick={connectKeplr}>Connect Wallet</Button>
        </div>
      </div>
    );
  }

  if (!isOwner) {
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
            This page is only accessible to the platform owner.
          </p>
          <p className="text-sm text-muted-foreground mb-6">
            Connected: {address}
            <br />
            Expected: {PLATFORM_ROLES.OWNER.address}
          </p>
          <Button variant="outline" onClick={disconnect}>
            Disconnect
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
          <h1 className="text-3xl font-bold">Platform Owner Dashboard</h1>
          <p className="text-muted-foreground">
            Connected: {address}
          </p>
        </div>
        <div className="flex gap-2 items-center">
          <Button onClick={() => setShowCreateTokenDialog(true)}>
            Create New Asset
          </Button>
          <Badge variant="default">Owner</Badge>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Factory Configuration</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : factoryConfig ? (
              <div className="space-y-2 text-sm">
                <div>
                  <span className="font-semibold">Factory Address:</span>
                  <p className="text-xs break-all">{DEPLOYED_CONTRACTS.FACTORY.address}</p>
                </div>
                <div>
                  <span className="font-semibold">Admin:</span>
                  <p className="text-xs break-all">{factoryConfig.admin}</p>
                </div>
                <div>
                  <span className="font-semibold">IRS Address:</span>
                  <p className="text-xs break-all">{factoryConfig.identity_registry_storage}</p>
                </div>
                <div>
                  <span className="font-semibold">Token Code ID:</span> {factoryConfig.token_code_id}
                </div>
                <div>
                  <span className="font-semibold">IR Code ID:</span> {factoryConfig.ir_code_id}
                </div>
                <div>
                  <span className="font-semibold">TIR Code ID:</span> {factoryConfig.tir_code_id}
                </div>
                <div>
                  <span className="font-semibold">CTR Code ID:</span> {factoryConfig.ctr_code_id}
                </div>
                <div>
                  <span className="font-semibold">Compliance Code ID:</span> {factoryConfig.compliance_code_id}
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground">No data</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Identity Registry Storage (IRS)</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : linkedRegistries ? (
              <div className="space-y-2 text-sm">
                <div>
                  <span className="font-semibold">IRS Address:</span>
                  <p className="text-xs break-all">{DEPLOYED_CONTRACTS.IRS.address}</p>
                </div>
                <div>
                  <span className="font-semibold">Linked Registries:</span> {linkedRegistries.registries.length}
                </div>
                {linkedRegistries.registries.length > 0 && (
                  <div className="mt-4">
                    {linkedRegistries.registries.map((reg, idx) => (
                      <div key={idx} className="p-2 bg-muted rounded mt-2">
                        <p className="text-xs break-all">{reg}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-muted-foreground">No data</p>
            )}
          </CardContent>
        </Card>

        {/* Register Investor Card */}
        <Card>
          <CardHeader>
            <CardTitle>Register New Investor</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              After claim issuers add compliance claims to an investor's OnChainID, register them in the IRS to enable token trading.
            </p>
            <Button onClick={() => setShowRegisterInvestorDialog(true)} className="w-full">
              Register Investor in IRS
            </Button>
          </CardContent>
        </Card>

        {/* Bulk TIR Management Card */}
        <Card className="md:col-span-2 border-blue-200 dark:border-blue-800">
          <CardHeader className="bg-blue-50 dark:bg-blue-950/20">
            <CardTitle className="flex items-center gap-2">
              <span className="text-blue-600 dark:text-blue-400">🔐</span>
              Bulk Trusted Issuer Management
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground mb-4">
              Add a new trusted claim issuer (e.g., Accreditation Provider) to multiple assets at once. Each asset maintains its own TIR contract.
            </p>
            <Button onClick={() => setShowBulkTIRDialog(true)} className="w-full" variant="outline">
              Add Trusted Issuer to Multiple Assets
            </Button>
          </CardContent>
        </Card>

        {/* Bulk CTR Management Card */}
        <Card className="md:col-span-2 border-green-200 dark:border-green-800">
          <CardHeader className="bg-green-50 dark:bg-green-950/20">
            <CardTitle className="flex items-center gap-2">
              <span className="text-green-600 dark:text-green-400">📋</span>
              Bulk Claim Topics Management
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground mb-4">
              Add a new required claim topic (e.g., Accredited Investor) to multiple assets. Investors will need this claim to trade.
            </p>
            <Button onClick={() => setShowBulkCTRDialog(true)} className="w-full" variant="outline">
              Add Claim Topic to Multiple Assets
            </Button>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>All Deployed Assets</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : allTokens && allTokens.tokens.length > 0 ? (
              <div className="space-y-4">
                {allTokens.tokens.map((token) => (
                  <div key={token.asset_id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <h3 className="font-semibold">{token.name}</h3>
                        <p className="text-sm text-muted-foreground">{token.symbol}</p>
                      </div>
                      <Badge variant="outline">Asset ID: {token.asset_id}</Badge>
                    </div>
                    <div className="grid gap-2 text-xs">
                      <div>
                        <span className="font-semibold">Token:</span>
                        <p className="break-all">{token.contract_address}</p>
                      </div>
                      <div>
                        <span className="font-semibold">IR:</span>
                        <p className="break-all">{token.identity_registry}</p>
                      </div>
                      <div>
                        <span className="font-semibold">TIR:</span>
                        <p className="break-all">{token.trusted_issuers_registry}</p>
                      </div>
                      <div>
                        <span className="font-semibold">CTR:</span>
                        <p className="break-all">{token.claim_topics_registry}</p>
                      </div>
                      <div>
                        <span className="font-semibold">Compliance:</span>
                        <p className="break-all">{token.compliance}</p>
                      </div>
                      <div className="flex gap-4 mt-2">
                        <Badge variant="secondary">Decimals: {token.decimals}</Badge>
                        <Badge variant="secondary">Ref ID: {token.reference_id}</Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">No assets deployed</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>

    {/* Register Investor Dialog */}
    <Dialog open={showRegisterInvestorDialog} onOpenChange={setShowRegisterInvestorDialog}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Register Investor in IRS</DialogTitle>
          <DialogDescription>
            Register an investor who has received compliance claims from trusted issuers.
            This enables them to trade security tokens.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div>
            <Label htmlFor="investor-wallet">Investor Wallet Address *</Label>
            <Input
              id="investor-wallet"
              placeholder="zig1..."
              value={investorWallet}
              onChange={(e) => setInvestorWallet(e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              The investor's wallet address
            </p>
          </div>

          <div>
            <Label htmlFor="investor-onchainid">OnChainID Address *</Label>
            <Input
              id="investor-onchainid"
              placeholder="zig1... (OnChainID contract address)"
              value={investorOnchainId}
              onChange={(e) => setInvestorOnchainId(e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              The investor's OnChainID contract address (must have required claims)
            </p>
          </div>

          <div>
            <Label htmlFor="investor-country">Country Code *</Label>
            <Input
              id="investor-country"
              type="number"
              placeholder="840 (USA)"
              value={investorCountry}
              onChange={(e) => setInvestorCountry(e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              ISO 3166-1 numeric country code (e.g., 840 = USA, 826 = UK, 124 = Canada)
            </p>
          </div>

          <div className="bg-muted p-3 rounded text-xs space-y-1">
            <p className="font-semibold">⚠️ Important:</p>
            <p>• Investor must have created their OnChainID first</p>
            <p>• Claim issuers must have added required claims (KYC, AML, etc.)</p>
            <p>• Once registered, investor can trade tokens requiring those claims</p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setShowRegisterInvestorDialog(false)}
            disabled={registering}
          >
            Cancel
          </Button>
          <Button onClick={handleRegisterInvestor} disabled={registering}>
            {registering ? 'Registering...' : 'Register Investor'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Create Token Dialog */}
    <Dialog open={showCreateTokenDialog} onOpenChange={setShowCreateTokenDialog}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create New Asset Token</DialogTitle>
          <DialogDescription>
            Deploy a new security token with its own Identity Registry, automatically bound to the shared IRS.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Basic Information */}
          <div className="space-y-2">
            <h3 className="font-semibold text-sm">Basic Information</h3>
            <div className="grid gap-4">
              <div>
                <Label htmlFor="tokenName">Token Name *</Label>
                <Input
                  id="tokenName"
                  placeholder="Manhattan Prime Real Estate"
                  value={tokenName}
                  onChange={(e) => setTokenName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="tokenSymbol">Symbol *</Label>
                <Input
                  id="tokenSymbol"
                  placeholder="MPRE"
                  value={tokenSymbol}
                  onChange={(e) => setTokenSymbol(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="decimals">Decimals *</Label>
                <Input
                  id="decimals"
                  type="number"
                  placeholder="6"
                  value={tokenDecimals}
                  onChange={(e) => setTokenDecimals(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="referenceId">Reference ID *</Label>
                <Input
                  id="referenceId"
                  placeholder="RE-001"
                  value={referenceId}
                  onChange={(e) => setReferenceId(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Ownership */}
          <div className="space-y-2">
            <h3 className="font-semibold text-sm">Ownership & Initial Supply</h3>
            <div className="grid gap-4">
              <div>
                <Label htmlFor="legalOwner">Legal Owner Address *</Label>
                <Input
                  id="legalOwner"
                  placeholder="zig1..."
                  value={legalOwner}
                  onChange={(e) => setLegalOwner(e.target.value)}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Asset issuer who will manage this token (minting, compliance, etc.)
                </p>
              </div>
              <div>
                <Label htmlFor="initialSupply">Initial Supply (Optional)</Label>
                <Input
                  id="initialSupply"
                  type="number"
                  placeholder="1000000000000 (1M tokens with 6 decimals)"
                  value={initialSupply}
                  onChange={(e) => setInitialSupply(e.target.value)}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Amount in micro units (e.g., 1000000 = 1 token with 6 decimals). Leave empty to mint 0 initially.
                </p>
              </div>
              <div>
                <Label htmlFor="initialHolder">Initial Holder Address (Optional)</Label>
                <Input
                  id="initialHolder"
                  placeholder="zig1... (defaults to legal owner)"
                  value={initialHolder}
                  onChange={(e) => setInitialHolder(e.target.value)}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Wallet to receive initial supply. Defaults to legal owner if not specified.
                </p>
              </div>
              <div>
                <Label htmlFor="mintingCap">Minting Cap*</Label>
                <Input
                  id="mintingCap"
                  type="number"
                  placeholder="75000000000000 (75M tokens with 6 decimals)"
                  value={mintingCap}
                  onChange={(e) => setMintingCap(e.target.value)}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Maximum total supply allowed. In micro units (e.g., 75000000 = 75M tokens with 6 decimals). Leave empty for unlimited.
                </p>
              </div>
            </div>
          </div>

          {/* Description & Metadata */}
          <div className="space-y-2">
            <h3 className="font-semibold text-sm">Description & Metadata</h3>
            <div className="grid gap-4">
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Tokenized ownership of premium Manhattan commercial property"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </div>
              <div>
                <Label htmlFor="metadata">Metadata (JSON)</Label>
                <Textarea
                  id="metadata"
                  placeholder='{"property_address": "123 Park Ave", "valuation": "$75M"}'
                  value={metadata}
                  onChange={(e) => setMetadata(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
          </div>

          {/* Compliance Configuration */}
          <div className="space-y-2">
            <h3 className="font-semibold text-sm">Compliance Configuration</h3>
            <div className="grid gap-4">
              <div>
                <Label htmlFor="requiredTopics">Required Claim Topics *</Label>
                <Input
                  id="requiredTopics"
                  placeholder="1,2 (KYC+AML) or 1,2,5 (KYC+AML+ABL)"
                  value={requiredTopics}
                  onChange={(e) => setRequiredTopics(e.target.value)}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Comma-separated topic IDs: 1=KYC, 2=AML, 3=Accredited, 5=ABL
                </p>
              </div>
              
              {/* Dynamic Claim Issuers */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>Trusted Claim Issuers *</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setClaimIssuers([...claimIssuers, { address: '', claimTopic: '1' }])}
                  >
                    + Add Claim Issuer
                  </Button>
                </div>
                <div className="space-y-3">
                  {claimIssuers.map((issuer, index) => (
                    <div key={index} className="flex gap-2 items-start">
                      <div className="flex-1">
                        <Label className="text-xs text-muted-foreground">Issuer Address</Label>
                        <Input
                          placeholder="zig1..."
                          value={issuer.address}
                          onChange={(e) => {
                            const updated = [...claimIssuers];
                            updated[index].address = e.target.value;
                            setClaimIssuers(updated);
                          }}
                        />
                      </div>
                      <div className="w-32">
                        <Label className="text-xs text-muted-foreground">Claim Topic</Label>
                        <Input
                          type="number"
                          placeholder="1"
                          value={issuer.claimTopic}
                          onChange={(e) => {
                            const updated = [...claimIssuers];
                            updated[index].claimTopic = e.target.value;
                            setClaimIssuers(updated);
                          }}
                        />
                      </div>
                      {claimIssuers.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="mt-5"
                          onClick={() => setClaimIssuers(claimIssuers.filter((_, i) => i !== index))}
                        >
                          ✕
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Each issuer can add claims for their specified topic: 1=KYC, 2=AML, 3=Accredited, 5=ABL
                </p>
              </div>
            </div>
          </div>

          {/* Compliance Modules (optional) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">Compliance Modules (optional)</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setNewAssetModules([...newAssetModules, createEmptyNewAssetModuleConfig()])}
              >
                + Add Module
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Deployed and registered on this asset's compliance hub right after creation, same as the
              per-asset Compliance Modules panel. You can also add these later from the issuer page.
            </p>
            <div className="space-y-3">
              {newAssetModules.map((mod, index) => (
                <div key={index} className="flex gap-2 items-start border rounded-md p-3">
                  <div className="flex-1 space-y-2">
                    <Label className="text-xs text-muted-foreground">Module type</Label>
                    <Select
                      value={mod.type}
                      onValueChange={(value) => {
                        const updated = [...newAssetModules];
                        updated[index] = { ...updated[index], type: value as ComplianceModuleType };
                        setNewAssetModules(updated);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MODULE_TYPE_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {mod.type === 'max_balance_module' && (
                      <Input
                        type="number"
                        min="0"
                        placeholder="Max balance (leave blank for unlimited)"
                        value={mod.maxBalance}
                        onChange={(e) => {
                          const updated = [...newAssetModules];
                          updated[index] = { ...updated[index], maxBalance: e.target.value };
                          setNewAssetModules(updated);
                        }}
                      />
                    )}
                    {mod.type === 'max_holders_module' && (
                      <Input
                        type="number"
                        min="0"
                        placeholder="Max holders (leave blank for unlimited)"
                        value={mod.maxHolders}
                        onChange={(e) => {
                          const updated = [...newAssetModules];
                          updated[index] = { ...updated[index], maxHolders: e.target.value };
                          setNewAssetModules(updated);
                        }}
                      />
                    )}
                    {mod.type === 'time_lock_module' && (
                      <Input
                        type="number"
                        min="0"
                        placeholder="Unlock time, unix seconds (leave blank for no lock)"
                        value={mod.unlockTime}
                        onChange={(e) => {
                          const updated = [...newAssetModules];
                          updated[index] = { ...updated[index], unlockTime: e.target.value };
                          setNewAssetModules(updated);
                        }}
                      />
                    )}
                    {mod.type === 'transfer_window_module' && (
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id={`newAssetModuleOpen-${index}`}
                          checked={mod.open}
                          onChange={(e) => {
                            const updated = [...newAssetModules];
                            updated[index] = { ...updated[index], open: e.target.checked };
                            setNewAssetModules(updated);
                          }}
                        />
                        <Label htmlFor={`newAssetModuleOpen-${index}`} className="text-xs font-normal">
                          Start with the trading window open
                        </Label>
                      </div>
                    )}
                    {mod.type === 'conditional_transfer_module' && (
                      <p className="text-xs text-muted-foreground">
                        No config needed -- approve individual transfers after creation.
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="mt-5"
                    onClick={() => setNewAssetModules(newAssetModules.filter((_, i) => i !== index))}
                  >
                    ✕
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setShowCreateTokenDialog(false)}
            disabled={creating}
          >
            Cancel
          </Button>
          <Button onClick={handleCreateToken} disabled={creating}>
            {creating ? 'Creating...' : 'Create Asset'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Bulk TIR Dialog */}
    <Dialog open={showBulkTIRDialog} onOpenChange={setShowBulkTIRDialog}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Trusted Issuer to Multiple Assets</DialogTitle>
          <DialogDescription>
            Select assets and configure the trusted issuer that will be added to each asset's TIR contract.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Issuer Configuration */}
          <div className="space-y-4 p-4 border rounded-lg">
            <h3 className="font-semibold">Issuer Configuration</h3>
            
            <div>
              <Label htmlFor="bulk-issuer-address">Issuer Wallet Address *</Label>
              <Input
                id="bulk-issuer-address"
                placeholder="zig1..."
                value={bulkIssuerAddress}
                onChange={(e) => setBulkIssuerAddress(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">
                The wallet address of the claim issuer (e.g., Accreditation Provider)
              </p>
            </div>

            <div>
              <Label htmlFor="bulk-issuer-topics">Claim Topics *</Label>
              <Input
                id="bulk-issuer-topics"
                placeholder="3"
                value={bulkIssuerTopics}
                onChange={(e) => setBulkIssuerTopics(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Comma-separated topic IDs: 1=KYC, 2=AML, 3=Accredited, 4=Reserved, 5=ABL
              </p>
            </div>
          </div>

          {/* Asset Selection */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Select Assets</h3>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const allAssetIds = allTokens?.tokens.map((t) => t.asset_id) || [];
                    setSelectedAssets(allAssetIds);
                  }}
                >
                  Select All
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedAssets([])}
                >
                  Clear
                </Button>
              </div>
            </div>

            <div className="border rounded-lg p-4 max-h-64 overflow-y-auto space-y-2">
              {allTokens && allTokens.tokens.length > 0 ? (
                allTokens.tokens.map((token) => (
                  <label
                    key={token.asset_id}
                    className="flex items-start gap-3 p-3 hover:bg-muted rounded cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedAssets.includes(token.asset_id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedAssets([...selectedAssets, token.asset_id]);
                        } else {
                          setSelectedAssets(selectedAssets.filter((id) => id !== token.asset_id));
                        }
                      }}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{token.name}</span>
                        <Badge variant="outline" className="text-xs">
                          ID: {token.asset_id}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{token.symbol}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        TIR: {token.trusted_issuers_registry.slice(0, 20)}...
                      </p>
                    </div>
                  </label>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No assets available
                </p>
              )}
            </div>

            <p className="text-sm text-muted-foreground">
              Selected: <strong>{selectedAssets.length}</strong> asset{selectedAssets.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              setShowBulkTIRDialog(false);
              setSelectedAssets([]);
              setBulkIssuerAddress('');
              setBulkIssuerTopics('3');
            }}
            disabled={bulkProcessing}
          >
            Cancel
          </Button>
          <Button onClick={handleBulkAddTrustedIssuer} disabled={bulkProcessing || selectedAssets.length === 0}>
            {bulkProcessing ? 'Processing...' : `Add to ${selectedAssets.length} Asset${selectedAssets.length !== 1 ? 's' : ''}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Bulk CTR Dialog */}
    <Dialog open={showBulkCTRDialog} onOpenChange={setShowBulkCTRDialog}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Required Claim Topic to Multiple Assets</DialogTitle>
          <DialogDescription>
            Select assets and configure the new required claim topic. Investors will need this claim to trade these tokens.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Topic Configuration */}
          <div className="space-y-4 p-4 border rounded-lg bg-yellow-50 dark:bg-yellow-950/20">
            <h3 className="font-semibold flex items-center gap-2">
              <span className="text-yellow-600 dark:text-yellow-400">⚠️</span>
              New Claim Topic Requirement
            </h3>
            
            <div>
              <Label htmlFor="bulk-claim-topic">Claim Topic ID *</Label>
              <Input
                id="bulk-claim-topic"
                type="number"
                placeholder="3"
                value={bulkClaimTopic}
                onChange={(e) => setBulkClaimTopic(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Topic IDs: 1=KYC, 2=AML, 3=Accredited Investor, 4=Reserved, 5=ABL
              </p>
            </div>

            <div className="bg-yellow-100 dark:bg-yellow-900/30 p-3 rounded text-sm">
              <p className="font-semibold text-yellow-800 dark:text-yellow-200">Important:</p>
              <ul className="list-disc list-inside text-yellow-700 dark:text-yellow-300 space-y-1 mt-2">
                <li>This topic will be <strong>added</strong> to existing required topics (not replaced)</li>
                <li>All current investors must get this claim to continue trading</li>
                <li>New investors must have this claim before trading</li>
              </ul>
            </div>
          </div>

          {/* Asset Selection */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Select Assets</h3>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const allAssetIds = allTokens?.tokens.map((t) => t.asset_id) || [];
                    setSelectedAssetsForCTR(allAssetIds);
                  }}
                >
                  Select All
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedAssetsForCTR([])}
                >
                  Clear
                </Button>
              </div>
            </div>

            <div className="border rounded-lg p-4 max-h-64 overflow-y-auto space-y-2">
              {allTokens && allTokens.tokens.length > 0 ? (
                allTokens.tokens.map((token) => (
                  <label
                    key={token.asset_id}
                    className="flex items-start gap-3 p-3 hover:bg-muted rounded cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedAssetsForCTR.includes(token.asset_id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedAssetsForCTR([...selectedAssetsForCTR, token.asset_id]);
                        } else {
                          setSelectedAssetsForCTR(selectedAssetsForCTR.filter((id) => id !== token.asset_id));
                        }
                      }}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{token.name}</span>
                        <Badge variant="outline" className="text-xs">
                          ID: {token.asset_id}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{token.symbol}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        CTR: {token.claim_topics_registry.slice(0, 20)}...
                      </p>
                    </div>
                  </label>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No assets available
                </p>
              )}
            </div>

            <p className="text-sm text-muted-foreground">
              Selected: <strong>{selectedAssetsForCTR.length}</strong> asset{selectedAssetsForCTR.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              setShowBulkCTRDialog(false);
              setSelectedAssetsForCTR([]);
              setBulkClaimTopic('3');
            }}
            disabled={bulkProcessing}
          >
            Cancel
          </Button>
          <Button onClick={handleBulkAddClaimTopic} disabled={bulkProcessing || selectedAssetsForCTR.length === 0}>
            {bulkProcessing ? 'Processing...' : `Add to ${selectedAssetsForCTR.length} Asset${selectedAssetsForCTR.length !== 1 ? 's' : ''}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </div>
  );
}
