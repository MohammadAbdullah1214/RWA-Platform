import { NETWORK_CONFIG } from '@/config/contracts';

export interface ZigChainConfig {
  rpcEndpoint: string;
  chainId: string;
  prefix: string;
  gasPrice: string;
  restEndpoint?: string;
  explorerUrl?: string;
  tokenDenom: string;
  tokenSymbol: string;
}

export const ZIGCHAIN_TESTNET: ZigChainConfig = {
  rpcEndpoint: process.env.NEXT_PUBLIC_ZIGCHAIN_RPC || NETWORK_CONFIG.rpcEndpoint,
  chainId: process.env.NEXT_PUBLIC_CHAIN_ID || NETWORK_CONFIG.chainId,
  prefix: 'zig',
  gasPrice: '0.025uzig',
  restEndpoint: process.env.NEXT_PUBLIC_ZIGCHAIN_REST || 'https://rest.zigchain-testnet-1.zigchain.org',
  explorerUrl: 'https://explorer.zigchain.org',
  tokenDenom: 'uzig',
  tokenSymbol: 'ZIG',
};

// ZigChain Mainnet Configuration
export const ZIGCHAIN_MAINNET: ZigChainConfig = {
  rpcEndpoint: process.env.NEXT_PUBLIC_ZIGCHAIN_RPC || 'https://rpc.zigchain-mainnet-1.zigchain.org',
  chainId: process.env.NEXT_PUBLIC_ZIGCHAIN_CHAIN_ID || 'zigchain-mainnet-1',
  prefix: 'zig',
  gasPrice: '0.025uzig',
  restEndpoint: process.env.NEXT_PUBLIC_ZIGCHAIN_REST || 'https://rest.zigchain-mainnet-1.zigchain.org',
  explorerUrl: 'https://explorer.zigchain.org',
  tokenDenom: 'uzig',
  tokenSymbol: 'ZIG',
};

// Select configuration based on environment
export const getZigChainConfig = (): ZigChainConfig => {
  const isTestnet = process.env.NEXT_PUBLIC_ZIGCHAIN_CHAIN_ID?.includes('testnet') || 
                    process.env.NEXT_PUBLIC_ZIGCHAIN_CHAIN_ID?.includes('zig-test') || 
                    true;
  return isTestnet ? ZIGCHAIN_TESTNET : ZIGCHAIN_MAINNET;
};

import { DEPLOYED_CONTRACTS, CODE_IDS, PLATFORM_ROLES, TEST_INVESTORS } from '@/config/contracts';

export const TREX_CONTRACTS = {
  token: process.env.NEXT_PUBLIC_ASSET1_TOKEN || DEPLOYED_CONTRACTS.ASSET_MPRE.token,
  identityRegistry: process.env.NEXT_PUBLIC_ASSET1_IR || DEPLOYED_CONTRACTS.ASSET_MPRE.ir,
  trustedIssuers: process.env.NEXT_PUBLIC_ASSET1_TIR || DEPLOYED_CONTRACTS.ASSET_MPRE.tir,
  claimTopics: process.env.NEXT_PUBLIC_ASSET1_CTR || DEPLOYED_CONTRACTS.ASSET_MPRE.ctr,
  compliance: process.env.NEXT_PUBLIC_ASSET1_COMPLIANCE || DEPLOYED_CONTRACTS.ASSET_MPRE.compliance,
  onchainIdCodeId: parseInt(process.env.NEXT_PUBLIC_ONCHAINID_CODE_ID || String(CODE_IDS.ONCHAINID)),
  compliancePatchedCodeId: parseInt(process.env.NEXT_PUBLIC_COMPLIANCE_PATCHED_CODE_ID || String(CODE_IDS.COMPLIANCE_PATCHED)),
  maxBalanceModuleCodeId: parseInt(process.env.NEXT_PUBLIC_MAX_BALANCE_MODULE_CODE_ID || String(CODE_IDS.MAX_BALANCE_MODULE)),
  maxHoldersModuleCodeId: parseInt(process.env.NEXT_PUBLIC_MAX_HOLDERS_MODULE_CODE_ID || String(CODE_IDS.MAX_HOLDERS_MODULE)),
  timeLockModuleCodeId: parseInt(process.env.NEXT_PUBLIC_TIME_LOCK_MODULE_CODE_ID || String(CODE_IDS.TIME_LOCK_MODULE)),
  transferWindowModuleCodeId: parseInt(process.env.NEXT_PUBLIC_TRANSFER_WINDOW_MODULE_CODE_ID || String(CODE_IDS.TRANSFER_WINDOW_MODULE)),
  conditionalTransferModuleCodeId: parseInt(process.env.NEXT_PUBLIC_CONDITIONAL_TRANSFER_MODULE_CODE_ID || String(CODE_IDS.CONDITIONAL_TRANSFER_MODULE)),
  factory: process.env.NEXT_PUBLIC_FACTORY_ADDRESS || DEPLOYED_CONTRACTS.FACTORY.address,
  irs: process.env.NEXT_PUBLIC_IRS_ADDRESS || DEPLOYED_CONTRACTS.IRS.address,
};

export const CONTRACT_OWNERS = {
  deployer: PLATFORM_ROLES.OWNER.address,
  deployerName: 'owner',
  issuer: PLATFORM_ROLES.ASSET1_ISSUER.address,
  issuerName: 'asset_1_issuer',
  tokenIssuer: PLATFORM_ROLES.ASSET1_ISSUER.address,
  tokenIssuerName: 'asset_1_issuer',
  investor: TEST_INVESTORS.INVESTOR1.wallet,
  investorName: 'test_investor',
  admin: PLATFORM_ROLES.OWNER.address,
  adminName: 'owner',
};

export const CONTRACT_ADDRESSES = {
  rwaRegistry: TREX_CONTRACTS.token,
  complianceModule: TREX_CONTRACTS.compliance,
  tokenizationModule: TREX_CONTRACTS.token,
  kycModule: TREX_CONTRACTS.identityRegistry,
};
