/**
 * Shared metadata for the 5 compliance module types, used by both the
 * per-asset Compliance Modules panel (attaching modules to an existing
 * asset) and the "Create New Asset Token" flow (attaching modules at
 * creation time). Single source of truth so the two surfaces can't drift.
 */
import type { ComplianceModuleInfo, ComplianceModuleType } from '@/types/trex-contracts';

export const MODULE_TYPE_OPTIONS: Array<{ value: ComplianceModuleType; label: string; hint: string }> = [
  { value: 'time_lock_module', label: 'Time Lock', hint: 'Block transfers until an unlock timestamp.' },
  { value: 'transfer_window_module', label: 'Transfer Window', hint: 'Only allow transfers while the trading window is open.' },
  { value: 'max_balance_module', label: 'Max Balance', hint: 'Cap how many tokens a single wallet can hold.' },
  { value: 'max_holders_module', label: 'Max Holders', hint: 'Cap the number of distinct token holders.' },
  { value: 'conditional_transfer_module', label: 'Conditional Transfer', hint: 'Require per-transfer pre-approval.' },
];

export const MODULE_BASE_NAMES: Record<ComplianceModuleType, string> = {
  max_balance_module: 'max_balance',
  max_holders_module: 'max_holders',
  time_lock_module: 'time_lock',
  transfer_window_module: 'transfer_window',
  conditional_transfer_module: 'conditional_transfer',
};

export function getAutoModuleName(type: ComplianceModuleType, modules: ComplianceModuleInfo[]): string {
  const base = MODULE_BASE_NAMES[type];
  const existingNames = new Set(modules.map((module) => module.name));
  if (!existingNames.has(base)) {
    return base;
  }
  let suffix = 2;
  while (existingNames.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}

export function toOptionalString(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function toOptionalNonNegativeInteger(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error('Enter a non-negative whole number.');
  }
  return parsed;
}
