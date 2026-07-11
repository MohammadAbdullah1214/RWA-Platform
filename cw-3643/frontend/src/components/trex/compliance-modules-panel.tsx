'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, Loader2, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { TrexClient } from '@/lib/trex-client';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type {
  ApprovalResponse,
  ComplianceConfigResponse,
  ComplianceModuleInfo,
  ComplianceModuleType,
  ComplianceModulesResponse,
  MaxBalanceModuleConfigResponse,
  MaxHoldersModuleConfigResponse,
  ModuleInfoResponse,
  TimeLockModuleConfigResponse,
  TransferWindowModuleConfigResponse,
} from '@/types/trex-contracts';
import {
  MODULE_TYPE_OPTIONS,
  getAutoModuleName,
  toOptionalNonNegativeInteger,
  toOptionalString,
} from '@/lib/compliance-module-options';

// 2434: patched hub that also treats `from == token` as a mint sentinel so
// registered modules (e.g. max_balance_module, max_holders_module) are
// consulted on Mint, not just Transfer -- see contracts/compliance_contract
// and contracts/cw3643-token execute_mint. Hubs still on 2394 have module
// consultation on Transfer but NOT on Mint (fixed live on zig-test-2).
const PATCHED_COMPLIANCE_CODE_ID = 2434;

type ModuleConfigData =
  | MaxBalanceModuleConfigResponse
  | MaxHoldersModuleConfigResponse
  | TimeLockModuleConfigResponse
  | TransferWindowModuleConfigResponse
  | null;

interface ModuleSnapshot {
  info?: ModuleInfoResponse;
  config?: ModuleConfigData;
  error?: string;
}

interface ModuleFormState {
  exemptAddress: string;
  maxBalance: string;
  trackedBalanceAddress: string;
  maxHolders: string;
  unlockTime: string;
  closesAt: string;
  bootstrapBalances: string;
  approvalFrom: string;
  approvalTo: string;
  approvalAmount: string;
  approvalLookupFrom: string;
  approvalLookupTo: string;
}

interface ComplianceModulesPanelProps {
  assetId: number;
  complianceAddress: string;
  tokenAddress: string;
  complianceConfig: ComplianceConfigResponse | null;
  complianceModules: ComplianceModulesResponse | null;
  trexClient: TrexClient | null;
  onReload: () => Promise<void>;
}

function createEmptyModuleFormState(): ModuleFormState {
  return {
    exemptAddress: '',
    maxBalance: '',
    trackedBalanceAddress: '',
    maxHolders: '',
    unlockTime: '',
    closesAt: '',
    bootstrapBalances: '',
    approvalFrom: '',
    approvalTo: '',
    approvalAmount: '',
    approvalLookupFrom: '',
    approvalLookupTo: '',
  };
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Unknown error';
}

function parseBootstrapBalances(input: string): Array<[string, string]> {
  const lines = input
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error('Enter at least one "address,amount" line.');
  }

  return lines.map((line) => {
    const parts = line.includes(',') ? line.split(',') : line.split(/\s+/);
    if (parts.length !== 2) {
      throw new Error(`Invalid bootstrap row "${line}". Use "address,amount".`);
    }
    const address = parts[0].trim();
    const amount = parts[1].trim();
    if (!address || !amount) {
      throw new Error(`Invalid bootstrap row "${line}".`);
    }
    if (!/^\d+$/.test(amount)) {
      throw new Error(`Amount must be an integer in "${line}".`);
    }
    return [address, amount] as [string, string];
  });
}

function formatUnixSeconds(value?: number | null): string {
  if (!value) {
    return 'Not set';
  }
  return new Date(value * 1000).toLocaleString();
}

export function ComplianceModulesPanel({
  assetId,
  complianceAddress,
  tokenAddress,
  complianceConfig,
  complianceModules,
  trexClient,
  onReload,
}: ComplianceModulesPanelProps) {
  const [hubCodeId, setHubCodeId] = useState<number | null>(null);
  const [moduleSnapshots, setModuleSnapshots] = useState<Record<string, ModuleSnapshot>>({});
  const [moduleForms, setModuleForms] = useState<Record<string, ModuleFormState>>({});
  const [moduleActionPending, setModuleActionPending] = useState<Record<string, string>>({});
  const [trackedBalanceResults, setTrackedBalanceResults] = useState<Record<string, string>>({});
  const [approvalResults, setApprovalResults] = useState<Record<string, ApprovalResponse>>({});

  const [bindPending, setBindPending] = useState(false);
  const [deployType, setDeployType] = useState<ComplianceModuleType>('time_lock_module');
  const [deployStep, setDeployStep] = useState<'idle' | 'deploying' | 'registering'>('idle');
  const [deployError, setDeployError] = useState<string | null>(null);
  const [deployMaxBalance, setDeployMaxBalance] = useState('');
  const [deployMaxHolders, setDeployMaxHolders] = useState('');
  const [deployUnlockTime, setDeployUnlockTime] = useState('');
  const [deployTransferWindowOpen, setDeployTransferWindowOpen] = useState(false);

  const [existingModuleAddress, setExistingModuleAddress] = useState('');
  const [existingModuleName, setExistingModuleName] = useState('');
  const [registerExistingPending, setRegisterExistingPending] = useState(false);

  const [dryRunFrom, setDryRunFrom] = useState('');
  const [dryRunTo, setDryRunTo] = useState('');
  const [dryRunAmount, setDryRunAmount] = useState('');
  const [dryRunPending, setDryRunPending] = useState(false);
  const [dryRunResult, setDryRunResult] = useState<{ allowed: boolean; reason?: string | null } | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadModuleState = async () => {
      if (!trexClient || !complianceAddress) {
        return;
      }

      const modules = complianceModules?.modules ?? [];

      try {
        const [codeId, loadedSnapshots] = await Promise.all([
          trexClient.getContractCodeId(complianceAddress).catch(() => null),
          Promise.all(
            modules.map(async (module) => {
              try {
                const info = await trexClient.getComplianceModuleInfoAt(module.address);
                let config: ModuleConfigData = null;
                switch (info.name) {
                  case 'max_balance_module':
                    config = await trexClient.getMaxBalanceModuleConfig(module.address);
                    break;
                  case 'max_holders_module':
                    config = await trexClient.getMaxHoldersModuleConfig(module.address);
                    break;
                  case 'time_lock_module':
                    config = await trexClient.getTimeLockModuleConfig(module.address);
                    break;
                  case 'transfer_window_module':
                    config = await trexClient.getTransferWindowModuleConfig(module.address);
                    break;
                  case 'conditional_transfer_module':
                    config = null;
                    break;
                }

                return [module.address, { info, config } satisfies ModuleSnapshot] as const;
              } catch (error) {
                return [module.address, { error: getErrorMessage(error) } satisfies ModuleSnapshot] as const;
              }
            })
          ),
        ]);

        if (cancelled) {
          return;
        }

        setHubCodeId(codeId);
        const nextSnapshots = Object.fromEntries(loadedSnapshots);
        setModuleSnapshots(nextSnapshots);
        setModuleForms((previous) => {
          const next = { ...previous };
          for (const module of modules) {
            const snapshot = nextSnapshots[module.address];
            const current = next[module.address] || createEmptyModuleFormState();
            const merged: ModuleFormState = {
              ...current,
            };

            if (snapshot?.info?.name === 'max_balance_module') {
              const config = snapshot.config as MaxBalanceModuleConfigResponse | undefined;
              merged.maxBalance = config?.max_balance || '';
            }

            if (snapshot?.info?.name === 'max_holders_module') {
              const config = snapshot.config as MaxHoldersModuleConfigResponse | undefined;
              merged.maxHolders = config?.max_holders?.toString() || '';
            }

            if (snapshot?.info?.name === 'time_lock_module') {
              const config = snapshot.config as TimeLockModuleConfigResponse | undefined;
              merged.unlockTime = config?.unlock_time?.toString() || '';
            }

            if (snapshot?.info?.name === 'transfer_window_module') {
              const config = snapshot.config as TransferWindowModuleConfigResponse | undefined;
              merged.closesAt = config?.closes_at?.toString() || '';
            }

            next[module.address] = merged;
          }
          return next;
        });
      } catch (error) {
        if (!cancelled) {
          toast.error('Failed to inspect compliance modules', {
            description: getErrorMessage(error),
          });
        }
      }
    };

    loadModuleState();

    return () => {
      cancelled = true;
    };
  }, [trexClient, complianceAddress, complianceModules]);

  const updateModuleForm = (moduleAddr: string, patch: Partial<ModuleFormState>) => {
    setModuleForms((previous) => ({
      ...previous,
      [moduleAddr]: {
        ...(previous[moduleAddr] || createEmptyModuleFormState()),
        ...patch,
      },
    }));
  };

  const runModuleAction = async (
    moduleAddr: string,
    label: string,
    action: () => Promise<unknown>,
    successMessage: string
  ) => {
    setModuleActionPending((previous) => ({ ...previous, [moduleAddr]: label }));
    try {
      await action();
      toast.success(successMessage);
      await onReload();
    } catch (error) {
      toast.error(`Failed to ${label.toLowerCase()}`, {
        description: getErrorMessage(error),
      });
    } finally {
      setModuleActionPending((previous) => {
        const next = { ...previous };
        delete next[moduleAddr];
        return next;
      });
    }
  };

  const handleBindComplianceToken = async () => {
    if (!trexClient) {
      return;
    }
    setBindPending(true);
    try {
      await trexClient.bindComplianceTokenForAsset(assetId);
      toast.success('Token bound to compliance hub. Settlement callbacks are now authenticated.');
      await onReload();
    } catch (error) {
      toast.error('Failed to bind token to compliance hub', {
        description: getErrorMessage(error),
      });
    } finally {
      setBindPending(false);
    }
  };

  const handleRemoveComplianceModule = async (moduleAddress: string) => {
    if (!trexClient) {
      return;
    }
    await runModuleAction(
      moduleAddress,
      'Remove module',
      () => trexClient.removeComplianceModuleForAsset(assetId, moduleAddress),
      'Module removed from the compliance hub.'
    );
  };

  const handleDeployAndRegister = async () => {
    if (!trexClient) {
      return;
    }

    const existingModules = complianceModules?.modules ?? [];
    let deployedAddress = '';
    setDeployError(null);

    try {
      setDeployStep('deploying');
      switch (deployType) {
        case 'max_balance_module':
          deployedAddress = await trexClient.deployMaxBalanceModule(complianceAddress, {
            max_balance: toOptionalString(deployMaxBalance),
          });
          break;
        case 'max_holders_module':
          deployedAddress = await trexClient.deployMaxHoldersModule(complianceAddress, {
            max_holders: toOptionalNonNegativeInteger(deployMaxHolders),
          });
          break;
        case 'time_lock_module':
          deployedAddress = await trexClient.deployTimeLockModule(complianceAddress, {
            unlock_time: toOptionalNonNegativeInteger(deployUnlockTime),
          });
          break;
        case 'transfer_window_module':
          deployedAddress = await trexClient.deployTransferWindowModule(complianceAddress, {
            open: deployTransferWindowOpen,
          });
          break;
        case 'conditional_transfer_module':
          deployedAddress = await trexClient.deployConditionalTransferModule(complianceAddress, {});
          break;
      }
    } catch (error) {
      setDeployStep('idle');
      setDeployError(getErrorMessage(error));
      toast.error('Failed to deploy compliance module', {
        description: getErrorMessage(error),
      });
      return;
    }

    try {
      setDeployStep('registering');
      const moduleName = getAutoModuleName(deployType, existingModules);
      await trexClient.addComplianceModuleForAsset(assetId, deployedAddress, moduleName);
      toast.success(`Module deployed and registered as "${moduleName}".`);
      setDeployMaxBalance('');
      setDeployMaxHolders('');
      setDeployUnlockTime('');
      setDeployTransferWindowOpen(false);
      await onReload();
    } catch (error) {
      setDeployError(`Deployed ${deployedAddress}, but hub registration failed: ${getErrorMessage(error)}`);
      toast.error('Module deployed, but AddModule failed', {
        description: `Contract ${deployedAddress} is live. You can retry registration from the "Register existing" tab.`,
      });
    } finally {
      setDeployStep('idle');
    }
  };

  const handleRegisterExistingModule = async () => {
    if (!trexClient || !existingModuleAddress.trim()) {
      toast.error('Module contract address is required.');
      return;
    }

    setRegisterExistingPending(true);
    try {
      let moduleName = existingModuleName.trim();
      if (!moduleName) {
        const info = await trexClient.getComplianceModuleInfoAt(existingModuleAddress.trim());
        moduleName = getAutoModuleName(info.name, complianceModules?.modules ?? []);
      }

      await trexClient.addComplianceModuleForAsset(assetId, existingModuleAddress.trim(), moduleName);
      toast.success(`Existing module registered as "${moduleName}".`);
      setExistingModuleAddress('');
      setExistingModuleName('');
      await onReload();
    } catch (error) {
      toast.error('Failed to register existing module', {
        description: getErrorMessage(error),
      });
    } finally {
      setRegisterExistingPending(false);
    }
  };

  const handleCheckCompliance = async () => {
    if (!trexClient || !dryRunFrom.trim() || !dryRunTo.trim() || !dryRunAmount.trim()) {
      toast.error('From, to, and amount are required.');
      return;
    }

    setDryRunPending(true);
    try {
      const result = await trexClient.canTransferForAsset(assetId, dryRunFrom.trim(), dryRunTo.trim(), dryRunAmount.trim());
      setDryRunResult(result);
    } catch (error) {
      toast.error('Failed to run compliance check', {
        description: getErrorMessage(error),
      });
    } finally {
      setDryRunPending(false);
    }
  };

  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Compliance Modules
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={complianceConfig?.token ? 'default' : 'secondary'}>
            {complianceConfig?.token ? 'Token bound' : 'Token not bound'}
          </Badge>
          <Badge variant="outline">
            {complianceConfig?.module_count ?? 0} module{complianceConfig?.module_count === 1 ? '' : 's'} registered
          </Badge>
          {hubCodeId !== null && (
            <Badge variant={hubCodeId === PATCHED_COMPLIANCE_CODE_ID ? 'default' : 'destructive'}>
              Hub code ID {hubCodeId}
            </Badge>
          )}
          {!complianceConfig?.token && (
            <Button size="sm" variant="outline" disabled={bindPending} onClick={handleBindComplianceToken}>
              {bindPending ? 'Binding...' : 'Bind token to hub'}
            </Button>
          )}
        </div>

        {!complianceConfig?.token && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Settlement callbacks are unauthenticated</AlertTitle>
            <AlertDescription>
              Until the token is bound, any address can call this hub&apos;s Transferred, Created, and Destroyed callbacks.
            </AlertDescription>
          </Alert>
        )}

        {hubCodeId !== null && hubCodeId !== PATCHED_COMPLIANCE_CODE_ID && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Legacy compliance hub detected</AlertTitle>
            <AlertDescription>
              This asset is using hub code ID {hubCodeId}, not the patched module-aware hub {PATCHED_COMPLIANCE_CODE_ID}. You can still
              register modules here, but this hub either won&apos;t consult them at all during transfer checks (pre-2394 hubs), or
              (if it&apos;s exactly 2394) will enforce them on Transfer but not on Mint -- a max_holders_module/max_balance_module cap
              can still be exceeded by minting until this asset is migrated to {PATCHED_COMPLIANCE_CODE_ID}.
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-3">
          {complianceModules && complianceModules.modules.length > 0 ? (
            complianceModules.modules.map((module) => {
              const snapshot = moduleSnapshots[module.address];
              const forms = moduleForms[module.address] || createEmptyModuleFormState();
              const pendingLabel = moduleActionPending[module.address];

              return (
                <div key={module.address} className="rounded-md border p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{module.name}</p>
                        {snapshot?.info?.name && <Badge variant="outline">{snapshot.info.name}</Badge>}
                        {hubCodeId !== null && (
                          <Badge variant={hubCodeId === PATCHED_COMPLIANCE_CODE_ID ? 'secondary' : 'destructive'}>
                            {hubCodeId === PATCHED_COMPLIANCE_CODE_ID ? 'Patched hub' : 'Legacy hub'}
                          </Badge>
                        )}
                      </div>
                      <p className="break-all text-xs text-muted-foreground">{module.address}</p>
                      {snapshot?.info?.version && (
                        <p className="text-xs text-muted-foreground">Version {snapshot.info.version}</p>
                      )}
                      {snapshot?.error && (
                        <p className="text-xs text-destructive">{snapshot.error}</p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={Boolean(pendingLabel)}
                      onClick={() => handleRemoveComplianceModule(module.address)}
                    >
                      Remove
                    </Button>
                  </div>

                  {snapshot?.info?.name === 'max_balance_module' && (
                    <div className="mt-3 space-y-3 text-sm">
                      <div className="grid gap-2 md:grid-cols-2">
                        <div className="rounded-md bg-muted/40 p-3">
                          <p className="font-medium">Current limit</p>
                          <p>{(snapshot.config as MaxBalanceModuleConfigResponse | undefined)?.max_balance || 'Unlimited'}</p>
                        </div>
                        <div className="rounded-md bg-muted/40 p-3">
                          <p className="font-medium">Compliance hub</p>
                          <p className="break-all">{(snapshot.config as MaxBalanceModuleConfigResponse | undefined)?.compliance_hub}</p>
                        </div>
                      </div>

                      <div className="grid gap-2 md:grid-cols-[1fr_auto] md:items-end">
                        <div>
                          <Label className="text-xs">Max balance</Label>
                          <Input
                            type="number"
                            min="0"
                            placeholder="Leave blank for unlimited"
                            value={forms.maxBalance}
                            onChange={(event) => updateModuleForm(module.address, { maxBalance: event.target.value })}
                          />
                        </div>
                        <Button
                          disabled={Boolean(pendingLabel)}
                          onClick={() =>
                            runModuleAction(
                              module.address,
                              'Update max balance',
                              () => trexClient!.setMaxBalance(module.address, toOptionalString(forms.maxBalance)),
                              'Max balance updated.'
                            )
                          }
                        >
                          {pendingLabel === 'Update max balance' ? 'Saving...' : 'Save limit'}
                        </Button>
                      </div>

                      <div className="grid gap-2 md:grid-cols-[1fr_auto_auto] md:items-end">
                        <div>
                          <Label className="text-xs">Tracked balance lookup address</Label>
                          <Input
                            placeholder="zig1..."
                            value={forms.trackedBalanceAddress}
                            onChange={(event) => updateModuleForm(module.address, { trackedBalanceAddress: event.target.value })}
                          />
                        </div>
                        <Button
                          variant="outline"
                          disabled={Boolean(pendingLabel)}
                          onClick={async () => {
                            if (!trexClient || !forms.trackedBalanceAddress.trim()) {
                              toast.error('Tracked balance lookup address is required.');
                              return;
                            }
                            try {
                              const trackedBalance = await trexClient.getMaxBalanceTrackedBalance(
                                module.address,
                                forms.trackedBalanceAddress.trim()
                              );
                              setTrackedBalanceResults((previous) => ({ ...previous, [module.address]: trackedBalance }));
                            } catch (error) {
                              toast.error('Failed to query tracked balance', {
                                description: getErrorMessage(error),
                              });
                            }
                          }}
                        >
                          Query tracked balance
                        </Button>
                        {trackedBalanceResults[module.address] && (
                          <Badge variant="secondary">Tracked: {trackedBalanceResults[module.address]}</Badge>
                        )}
                      </div>

                      <div className="grid gap-2 md:grid-cols-[1fr_auto_auto] md:items-end">
                        <div>
                          <Label className="text-xs">Exempt address</Label>
                          <Input
                            placeholder="zig1..."
                            value={forms.exemptAddress}
                            onChange={(event) => updateModuleForm(module.address, { exemptAddress: event.target.value })}
                          />
                        </div>
                        <Button
                          variant="outline"
                          disabled={Boolean(pendingLabel)}
                          onClick={() =>
                            runModuleAction(
                              module.address,
                              'Grant exemption',
                              () => trexClient!.setModuleExempt(module.address, forms.exemptAddress.trim(), true),
                              'Address marked exempt.'
                            )
                          }
                        >
                          Exempt
                        </Button>
                        <Button
                          variant="outline"
                          disabled={Boolean(pendingLabel)}
                          onClick={() =>
                            runModuleAction(
                              module.address,
                              'Revoke exemption',
                              () => trexClient!.setModuleExempt(module.address, forms.exemptAddress.trim(), false),
                              'Exemption removed.'
                            )
                          }
                        >
                          Remove exemption
                        </Button>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-xs">Bootstrap balances</Label>
                        <Textarea
                          rows={3}
                          placeholder={'zig1...,761000\nzig1...,240000'}
                          value={forms.bootstrapBalances}
                          onChange={(event) => updateModuleForm(module.address, { bootstrapBalances: event.target.value })}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs text-muted-foreground">Use when attaching this module to a token that already has supply.</p>
                          <Button
                            variant="outline"
                            disabled={Boolean(pendingLabel)}
                            onClick={() => {
                              try {
                                const balances = parseBootstrapBalances(forms.bootstrapBalances);
                                void runModuleAction(
                                  module.address,
                                  'Bootstrap balances',
                                  () => trexClient!.bootstrapModuleBalances(module.address, balances),
                                  'Bootstrap balances saved.'
                                );
                              } catch (error) {
                                toast.error('Invalid bootstrap balances', {
                                  description: getErrorMessage(error),
                                });
                              }
                            }}
                          >
                            Bootstrap balances
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                  {snapshot?.info?.name === 'max_holders_module' && (
                    <div className="mt-3 space-y-3 text-sm">
                      <div className="grid gap-2 md:grid-cols-3">
                        <div className="rounded-md bg-muted/40 p-3">
                          <p className="font-medium">Current holder cap</p>
                          <p>{(snapshot.config as MaxHoldersModuleConfigResponse | undefined)?.max_holders ?? 'Unlimited'}</p>
                        </div>
                        <div className="rounded-md bg-muted/40 p-3">
                          <p className="font-medium">Tracked holders</p>
                          <p>{(snapshot.config as MaxHoldersModuleConfigResponse | undefined)?.holder_count ?? 0}</p>
                        </div>
                        <div className="rounded-md bg-muted/40 p-3">
                          <p className="font-medium">Compliance hub</p>
                          <p className="break-all">{(snapshot.config as MaxHoldersModuleConfigResponse | undefined)?.compliance_hub}</p>
                        </div>
                      </div>

                      <p className="text-xs text-muted-foreground">
                        At capacity, a transfer that empties the sender while creating a new holder is still allowed because the net holder count stays flat.
                      </p>

                      <div className="grid gap-2 md:grid-cols-[1fr_auto] md:items-end">
                        <div>
                          <Label className="text-xs">Max holders</Label>
                          <Input
                            type="number"
                            min="0"
                            placeholder="Leave blank for unlimited"
                            value={forms.maxHolders}
                            onChange={(event) => updateModuleForm(module.address, { maxHolders: event.target.value })}
                          />
                        </div>
                        <Button
                          disabled={Boolean(pendingLabel)}
                          onClick={() => {
                            try {
                              const maxHolders = toOptionalNonNegativeInteger(forms.maxHolders);
                              void runModuleAction(
                                module.address,
                                'Update max holders',
                                () => trexClient!.setMaxHolders(module.address, maxHolders),
                                'Max holders updated.'
                              );
                            } catch (error) {
                              toast.error('Invalid max holders value', {
                                description: getErrorMessage(error),
                              });
                            }
                          }}
                        >
                          {pendingLabel === 'Update max holders' ? 'Saving...' : 'Save cap'}
                        </Button>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-xs">Bootstrap balances</Label>
                        <Textarea
                          rows={3}
                          placeholder={'zig1...,761000\nzig1...,240000'}
                          value={forms.bootstrapBalances}
                          onChange={(event) => updateModuleForm(module.address, { bootstrapBalances: event.target.value })}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs text-muted-foreground">This is required when the token already has live holders.</p>
                          <Button
                            variant="outline"
                            disabled={Boolean(pendingLabel)}
                            onClick={() => {
                              try {
                                const balances = parseBootstrapBalances(forms.bootstrapBalances);
                                void runModuleAction(
                                  module.address,
                                  'Bootstrap balances',
                                  () => trexClient!.bootstrapModuleBalances(module.address, balances),
                                  'Bootstrap balances saved.'
                                );
                              } catch (error) {
                                toast.error('Invalid bootstrap balances', {
                                  description: getErrorMessage(error),
                                });
                              }
                            }}
                          >
                            Bootstrap balances
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                  {snapshot?.info?.name === 'time_lock_module' && (
                    <div className="mt-3 space-y-3 text-sm">
                      <div className="grid gap-2 md:grid-cols-2">
                        <div className="rounded-md bg-muted/40 p-3">
                          <p className="font-medium">Unlock time</p>
                          <p>{formatUnixSeconds((snapshot.config as TimeLockModuleConfigResponse | undefined)?.unlock_time)}</p>
                        </div>
                        <div className="rounded-md bg-muted/40 p-3">
                          <p className="font-medium">Compliance hub</p>
                          <p className="break-all">{(snapshot.config as TimeLockModuleConfigResponse | undefined)?.compliance_hub}</p>
                        </div>
                      </div>

                      <div className="grid gap-2 md:grid-cols-[1fr_auto] md:items-end">
                        <div>
                          <Label className="text-xs">Unlock time (unix seconds)</Label>
                          <Input
                            type="number"
                            min="0"
                            placeholder="Leave blank to clear the lock"
                            value={forms.unlockTime}
                            onChange={(event) => updateModuleForm(module.address, { unlockTime: event.target.value })}
                          />
                        </div>
                        <Button
                          disabled={Boolean(pendingLabel)}
                          onClick={() => {
                            try {
                              const unlockTime = toOptionalNonNegativeInteger(forms.unlockTime);
                              void runModuleAction(
                                module.address,
                                'Update unlock time',
                                () => trexClient!.setUnlockTime(module.address, unlockTime),
                                'Unlock time updated.'
                              );
                            } catch (error) {
                              toast.error('Invalid unlock time', {
                                description: getErrorMessage(error),
                              });
                            }
                          }}
                        >
                          Save unlock time
                        </Button>
                      </div>

                      <div className="grid gap-2 md:grid-cols-[1fr_auto_auto] md:items-end">
                        <div>
                          <Label className="text-xs">Exempt address</Label>
                          <Input
                            placeholder="zig1..."
                            value={forms.exemptAddress}
                            onChange={(event) => updateModuleForm(module.address, { exemptAddress: event.target.value })}
                          />
                        </div>
                        <Button
                          variant="outline"
                          disabled={Boolean(pendingLabel)}
                          onClick={() =>
                            runModuleAction(
                              module.address,
                              'Grant exemption',
                              () => trexClient!.setModuleExempt(module.address, forms.exemptAddress.trim(), true),
                              'Address marked exempt.'
                            )
                          }
                        >
                          Exempt
                        </Button>
                        <Button
                          variant="outline"
                          disabled={Boolean(pendingLabel)}
                          onClick={() =>
                            runModuleAction(
                              module.address,
                              'Revoke exemption',
                              () => trexClient!.setModuleExempt(module.address, forms.exemptAddress.trim(), false),
                              'Exemption removed.'
                            )
                          }
                        >
                          Remove exemption
                        </Button>
                      </div>
                    </div>
                  )}

                  {snapshot?.info?.name === 'transfer_window_module' && (
                    <div className="mt-3 space-y-3 text-sm">
                      <div className="grid gap-2 md:grid-cols-3">
                        <div className="rounded-md bg-muted/40 p-3">
                          <p className="font-medium">Window state</p>
                          <p>{(snapshot.config as TransferWindowModuleConfigResponse | undefined)?.open ? 'Open' : 'Closed'}</p>
                        </div>
                        <div className="rounded-md bg-muted/40 p-3">
                          <p className="font-medium">Auto close</p>
                          <p>{formatUnixSeconds((snapshot.config as TransferWindowModuleConfigResponse | undefined)?.closes_at)}</p>
                        </div>
                        <div className="rounded-md bg-muted/40 p-3">
                          <p className="font-medium">Compliance hub</p>
                          <p className="break-all">{(snapshot.config as TransferWindowModuleConfigResponse | undefined)?.compliance_hub}</p>
                        </div>
                      </div>

                      <div className="grid gap-2 md:grid-cols-[1fr_auto_auto] md:items-end">
                        <div>
                          <Label className="text-xs">Close at (unix seconds)</Label>
                          <Input
                            type="number"
                            min="0"
                            placeholder="Leave blank to keep it open indefinitely"
                            value={forms.closesAt}
                            onChange={(event) => updateModuleForm(module.address, { closesAt: event.target.value })}
                          />
                        </div>
                        <Button
                          disabled={Boolean(pendingLabel)}
                          onClick={() => {
                            try {
                              const closesAt = toOptionalNonNegativeInteger(forms.closesAt);
                              void runModuleAction(
                                module.address,
                                'Open window',
                                () => trexClient!.openTransferWindow(module.address, closesAt),
                                'Transfer window opened.'
                              );
                            } catch (error) {
                              toast.error('Invalid close time', {
                                description: getErrorMessage(error),
                              });
                            }
                          }}
                        >
                          Open window
                        </Button>
                        <Button
                          variant="outline"
                          disabled={Boolean(pendingLabel)}
                          onClick={() =>
                            runModuleAction(
                              module.address,
                              'Close window',
                              () => trexClient!.closeTransferWindow(module.address),
                              'Transfer window closed.'
                            )
                          }
                        >
                          Close window
                        </Button>
                      </div>

                      <div className="grid gap-2 md:grid-cols-[1fr_auto_auto] md:items-end">
                        <div>
                          <Label className="text-xs">Exempt address</Label>
                          <Input
                            placeholder="zig1..."
                            value={forms.exemptAddress}
                            onChange={(event) => updateModuleForm(module.address, { exemptAddress: event.target.value })}
                          />
                        </div>
                        <Button
                          variant="outline"
                          disabled={Boolean(pendingLabel)}
                          onClick={() =>
                            runModuleAction(
                              module.address,
                              'Grant exemption',
                              () => trexClient!.setModuleExempt(module.address, forms.exemptAddress.trim(), true),
                              'Address marked exempt.'
                            )
                          }
                        >
                          Exempt
                        </Button>
                        <Button
                          variant="outline"
                          disabled={Boolean(pendingLabel)}
                          onClick={() =>
                            runModuleAction(
                              module.address,
                              'Revoke exemption',
                              () => trexClient!.setModuleExempt(module.address, forms.exemptAddress.trim(), false),
                              'Exemption removed.'
                            )
                          }
                        >
                          Remove exemption
                        </Button>
                      </div>
                    </div>
                  )}

                  {snapshot?.info?.name === 'conditional_transfer_module' && (
                    <div className="mt-3 space-y-3 text-sm">
                      <Alert>
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                          This module has no Config query. Its live state is the approval map plus any exempt addresses you manage below.
                        </AlertDescription>
                      </Alert>

                      <div className="grid gap-2 md:grid-cols-3">
                        <div>
                          <Label className="text-xs">Approve from</Label>
                          <Input
                            placeholder="zig1..."
                            value={forms.approvalFrom}
                            onChange={(event) => updateModuleForm(module.address, { approvalFrom: event.target.value })}
                          />
                        </div>
                        <div>
                          <Label className="text-xs">Approve to</Label>
                          <Input
                            placeholder="zig1..."
                            value={forms.approvalTo}
                            onChange={(event) => updateModuleForm(module.address, { approvalTo: event.target.value })}
                          />
                        </div>
                        <div>
                          <Label className="text-xs">Approved amount</Label>
                          <Input
                            type="number"
                            min="0"
                            placeholder="5000"
                            value={forms.approvalAmount}
                            onChange={(event) => updateModuleForm(module.address, { approvalAmount: event.target.value })}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          disabled={Boolean(pendingLabel)}
                          onClick={() =>
                            runModuleAction(
                              module.address,
                              'Approve transfer',
                              () =>
                                trexClient!.approveConditionalTransfer(
                                  module.address,
                                  forms.approvalFrom.trim(),
                                  forms.approvalTo.trim(),
                                  forms.approvalAmount.trim()
                                ),
                              'Transfer pre-approval saved.'
                            )
                          }
                        >
                          Approve transfer
                        </Button>
                        <Button
                          variant="outline"
                          disabled={Boolean(pendingLabel)}
                          onClick={() =>
                            runModuleAction(
                              module.address,
                              'Revoke approval',
                              () =>
                                trexClient!.revokeConditionalTransferApproval(
                                  module.address,
                                  forms.approvalFrom.trim(),
                                  forms.approvalTo.trim()
                                ),
                              'Transfer approval revoked.'
                            )
                          }
                        >
                          Revoke approval
                        </Button>
                      </div>

                      <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto] md:items-end">
                        <div>
                          <Label className="text-xs">Lookup from</Label>
                          <Input
                            placeholder="zig1..."
                            value={forms.approvalLookupFrom}
                            onChange={(event) => updateModuleForm(module.address, { approvalLookupFrom: event.target.value })}
                          />
                        </div>
                        <div>
                          <Label className="text-xs">Lookup to</Label>
                          <Input
                            placeholder="zig1..."
                            value={forms.approvalLookupTo}
                            onChange={(event) => updateModuleForm(module.address, { approvalLookupTo: event.target.value })}
                          />
                        </div>
                        <Button
                          variant="outline"
                          disabled={Boolean(pendingLabel)}
                          onClick={async () => {
                            if (!trexClient) {
                              return;
                            }
                            try {
                              const approval = await trexClient.getConditionalTransferApproval(
                                module.address,
                                forms.approvalLookupFrom.trim(),
                                forms.approvalLookupTo.trim()
                              );
                              setApprovalResults((previous) => ({ ...previous, [module.address]: approval }));
                            } catch (error) {
                              toast.error('Failed to query approval', {
                                description: getErrorMessage(error),
                              });
                            }
                          }}
                        >
                          Check approval
                        </Button>
                      </div>

                      {approvalResults[module.address] && (
                        <Badge variant="secondary">Approved amount: {approvalResults[module.address].approved_amount}</Badge>
                      )}

                      <div className="grid gap-2 md:grid-cols-[1fr_auto_auto] md:items-end">
                        <div>
                          <Label className="text-xs">Exempt address</Label>
                          <Input
                            placeholder="zig1..."
                            value={forms.exemptAddress}
                            onChange={(event) => updateModuleForm(module.address, { exemptAddress: event.target.value })}
                          />
                        </div>
                        <Button
                          variant="outline"
                          disabled={Boolean(pendingLabel)}
                          onClick={() =>
                            runModuleAction(
                              module.address,
                              'Grant exemption',
                              () => trexClient!.setModuleExempt(module.address, forms.exemptAddress.trim(), true),
                              'Address marked exempt.'
                            )
                          }
                        >
                          Exempt
                        </Button>
                        <Button
                          variant="outline"
                          disabled={Boolean(pendingLabel)}
                          onClick={() =>
                            runModuleAction(
                              module.address,
                              'Revoke exemption',
                              () => trexClient!.setModuleExempt(module.address, forms.exemptAddress.trim(), false),
                              'Exemption removed.'
                            )
                          }
                        >
                          Remove exemption
                        </Button>
                      </div>
                    </div>
                  )}

                  {pendingLabel && (
                    <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {pendingLabel}...
                    </p>
                  )}
                </div>
              );
            })
          ) : (
            <p className="text-xs text-muted-foreground">No compliance modules registered for this asset yet.</p>
          )}
        </div>

        <Tabs defaultValue="deploy" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="deploy">Deploy new module</TabsTrigger>
            <TabsTrigger value="existing">Register existing</TabsTrigger>
            <TabsTrigger value="check">Check compliance</TabsTrigger>
          </TabsList>

          <TabsContent value="deploy" className="space-y-4 pt-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label className="text-xs">Module type</Label>
                <Select value={deployType} onValueChange={(value) => setDeployType(value as ComplianceModuleType)}>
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
                <p className="text-xs text-muted-foreground">
                  {MODULE_TYPE_OPTIONS.find((option) => option.value === deployType)?.hint}
                </p>
              </div>

              {deployType === 'max_balance_module' && (
                <div className="space-y-2">
                  <Label className="text-xs">Max balance</Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Leave blank for unlimited"
                    value={deployMaxBalance}
                    onChange={(event) => setDeployMaxBalance(event.target.value)}
                  />
                </div>
              )}

              {deployType === 'max_holders_module' && (
                <div className="space-y-2">
                  <Label className="text-xs">Max holders</Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Leave blank for unlimited"
                    value={deployMaxHolders}
                    onChange={(event) => setDeployMaxHolders(event.target.value)}
                  />
                </div>
              )}

              {deployType === 'time_lock_module' && (
                <div className="space-y-2">
                  <Label className="text-xs">Unlock time (unix seconds)</Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Leave blank for no lock"
                    value={deployUnlockTime}
                    onChange={(event) => setDeployUnlockTime(event.target.value)}
                  />
                </div>
              )}

              {deployType === 'transfer_window_module' && (
                <div className="space-y-3 rounded-md border p-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="deployTransferWindowOpen"
                      checked={deployTransferWindowOpen}
                      onCheckedChange={(checked) => setDeployTransferWindowOpen(checked === true)}
                    />
                    <Label htmlFor="deployTransferWindowOpen">Start with the trading window open</Label>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    You can still open or close the window later from the registered module card.
                  </p>
                </div>
              )}
            </div>

            {deployError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Deploy flow error</AlertTitle>
                <AlertDescription>{deployError}</AlertDescription>
              </Alert>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-muted-foreground">
                {deployStep === 'deploying' && 'Step 1/2: instantiating the module contract...'}
                {deployStep === 'registering' && 'Step 2/2: calling AddModule on the compliance hub...'}
                {deployStep === 'idle' && `The module will point at hub ${complianceAddress} and use token ${tokenAddress}.`}
              </div>
              <Button disabled={!trexClient || deployStep !== 'idle'} onClick={handleDeployAndRegister}>
                {deployStep === 'idle' ? 'Deploy & Register' : deployStep === 'deploying' ? 'Deploying...' : 'Registering...'}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="existing" className="space-y-4 pt-4">
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label className="text-xs">Existing module address</Label>
                <Input
                  placeholder="zig1..."
                  value={existingModuleAddress}
                  onChange={(event) => setExistingModuleAddress(event.target.value)}
                />
              </div>
              <div>
                <Label className="text-xs">Name on hub</Label>
                <Input
                  placeholder="Leave blank to auto-name from ModuleInfo"
                  value={existingModuleName}
                  onChange={(event) => setExistingModuleName(event.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                This keeps the old address-registration path, but auto-detects the module type if you leave the name blank.
              </p>
              <Button disabled={!trexClient || registerExistingPending} onClick={handleRegisterExistingModule}>
                {registerExistingPending ? 'Registering...' : 'Register existing module'}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="check" className="space-y-4 pt-4">
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <Label className="text-xs">From</Label>
                <Input placeholder="zig1..." value={dryRunFrom} onChange={(event) => setDryRunFrom(event.target.value)} />
              </div>
              <div>
                <Label className="text-xs">To</Label>
                <Input placeholder="zig1..." value={dryRunTo} onChange={(event) => setDryRunTo(event.target.value)} />
              </div>
              <div>
                <Label className="text-xs">Amount</Label>
                <Input
                  type="number"
                  min="0"
                  placeholder="5000"
                  value={dryRunAmount}
                  onChange={(event) => setDryRunAmount(event.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                This calls the hub&apos;s CanTransfer query using token {tokenAddress}.
              </p>
              <Button disabled={!trexClient || dryRunPending} onClick={handleCheckCompliance}>
                {dryRunPending ? 'Checking...' : 'Run check'}
              </Button>
            </div>
            {dryRunResult && (
              <Alert variant={dryRunResult.allowed ? 'default' : 'destructive'}>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>{dryRunResult.allowed ? 'Transfer allowed' : 'Transfer denied'}</AlertTitle>
                <AlertDescription>{dryRunResult.reason || 'No reason returned.'}</AlertDescription>
              </Alert>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
