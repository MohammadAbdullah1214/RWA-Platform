const requirePublicAddress = (name: string, value?: string) => {
  const address = value?.trim();
  if (!address) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return address;
};

const PLATFORM_OWNER_ADDRESS = requirePublicAddress(
  'NEXT_PUBLIC_PLATFORM_OWNER',
  process.env.NEXT_PUBLIC_PLATFORM_OWNER,
);

/**
 * Smart Contract Configuration
 * Fresh redeploy: 2026-07-11 (v2), superseding the 2026-07-10 deployment.
 * Every code ID matches the current source tree, including the fixed
 * compliance hub (module-consulting CanTransfer on both Transfer *and*
 * Mint, plus SetToken callback auth) and the 5 compliance modules. The
 * 2026-07-10 deployment's execute_mint never consulted the compliance hub
 * at all -- see CHANGELOG.md "Unreleased" for the full fix + audit.
 * See fresh_deployment_2026.env and FRESH_DEPLOYMENT_GUIDE.md at repo root
 * for the full deployment record and remaining owner-gated setup steps.
 */

export const DEPLOYED_CONTRACTS = {
  // Core Infrastructure
  IRS: {
    address: 'zig1vcc9cvw2ve6w2e0ua2zn6tre3f8fl6tdhlzf79muu0tgkljtzavsv3gnkd',
    name: 'Identity Registry Storage',
    description: 'Shared storage for all investor identities',
  },
  FACTORY: {
    address: 'zig1u0t7m7cejwth4e0hap08pjeldpnkyhs06k6yw4h36e004x733hxs5tv4l8',
    name: 'TREX Factory',
    description: 'Creates and manages security tokens',
  },

  // Asset 1: Real Estate (MPRE)
  ASSET_MPRE: {
    token: 'zig1ud4zxqu9fxzjr4v0jx43ksluwz438zap0xflmnec20tq0kpume6sg8yser',
    ir: 'zig1ykpj82h5pcunk8suj3s00rpmngjuyltq0rqtejmjzrclpr0epx9sumpv9w',
    tir: 'zig1ln3nw7lvprwqtfn5ektull098c628n2e0qnn6ejllfxfzwe3krwq7etffp',
    ctr: 'zig1hrs2ml7fe7ll0esf52rpswef3gtpa7ehmwa4yac52nky8gqawqfqkq3856',
    compliance: 'zig14d2w9ahuc40m0rxde4qqe0ws4snt99hsve7gdzl4ewvh87uvelmstz0y4m',
    name: 'Manhattan Prime Real Estate',
    symbol: 'MPRE',
    requiredTopics: [1, 2], // KYC, AML
    assetId: 1,
  },

  // Asset 2: Commodity (GOLD)
  ASSET_GOLD: {
    token: 'zig1nvjm5fee7q7tjqtuyq4n803z0qhvgagdz4fy4fvn07lpqun346fq3lgcnd',
    ir: 'zig1zunze4dpkpfvlkr4egjl3wnsarcwwccavmgqkx03wp2kyr8kwpdqefk246',
    tir: 'zig19z043y2ejvq2f3ft8hx3865rk8zllnlrdzeszsq6l8cpwumy0mhqxnf3xd',
    ctr: 'zig10qxfz5ep2tykc829arxd6r7htk3evyz849lx3sswp3ada3n98jhsurns0p',
    compliance: 'zig1xuskszqvvg9ghuhnvqf3qf4xxqdrwyyh953mvxy794049xs69u4q9ade3f',
    name: 'Gold Commodity Token',
    symbol: 'GOLD',
    requiredTopics: [1, 2, 5], // KYC, AML, ABL
    assetId: 2,
  },
} as const;

// Code IDs -- matching the current contracts/ source tree.
// NOTE: TOKEN/COMPLIANCE here are display/reference values only -- new asset
// creation goes through the already-deployed FACTORY contract's own on-chain
// config (token_code_id/compliance_code_id), which was pinned to these exact
// values at instantiate time for this fresh redeploy.
export const CODE_IDS = {
  ONCHAINID: 2400,
  CTR: 2401,
  TIR: 2402,
  IRS: 2403,
  IR: 2404,
  // 2405 had a bug: execute_mint never consulted the compliance hub, so
  // registered modules (e.g. max_holders_module) could be bypassed by
  // minting. Fixed; re-stored as 2435, then again as 2436 (a second,
  // unrelated fix -- execute_replace_wallet also wasn't notifying the hub).
  // 2436 is what this deployment's factory is pinned to.
  TOKEN: 2436,
  FACTORY: 2406,
  // COMPLIANCE now *is* the fixed hub -- 2434 also treats mint (from ==
  // token) as a sentinel so modules are consulted on Mint, not just
  // Transfer. 2394 only had the Transfer-side fix.
  COMPLIANCE: 2434,
  COMPLIANCE_PATCHED: 2434,
  MAX_BALANCE_MODULE: 2395,
  MAX_HOLDERS_MODULE: 2396,
  TIME_LOCK_MODULE: 2397,
  TRANSFER_WINDOW_MODULE: 2398,
  CONDITIONAL_TRANSFER_MODULE: 2399,
} as const;

// Platform Roles and Addresses
export const PLATFORM_ROLES = {
  OWNER: {
    address: PLATFORM_OWNER_ADDRESS,
    role: 'Platform Owner',
    permissions: ['deploy_contracts', 'manage_factory', 'manage_irs'],
  },
  ASSET1_ISSUER: {
    address: 'zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j',
    role: 'Asset 1 Issuer',
    permissions: ['mint_tokens', 'burn_tokens', 'manage_asset1'],
  },
  ASSET2_ISSUER: {
    address: 'zig1exqatgctkhw7pu9pyr8gqnttmsgcw5468tn6dn',
    role: 'Asset 2 Issuer',
    permissions: ['mint_tokens', 'burn_tokens', 'manage_asset2'],
  },
  KYC_PROVIDER: {
    address: 'zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92',
    role: 'KYC Provider',
    permissions: ['add_kyc_claims'],
    claimTopic: 1,
  },
  AML_PROVIDER: {
    address: 'zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq',
    role: 'AML Provider',
    permissions: ['add_aml_claims'],
    claimTopic: 2,
  },
  ABL_PROVIDER: {
    address: 'zig1zk50k99wyz7g6mez3k3zrnygtejaa6ysv6td63',
    role: 'ABL Provider',
    permissions: ['add_abl_claims'],
    claimTopic: 5,
  },
} as const;

// Sample Investor Data -- fresh deployment 2026-07-10.
// Both OnchainIDs are deployed and hold a KYC claim (topic 1) already.
// AML (topic 2) and ABL (topic 5) claims, IR registration, and minting are
// still pending -- these are owner/issuer-gated steps; see
// FRESH_DEPLOYMENT_GUIDE.md for the exact commands. Balances are 0 until
// then. Query live state instead of trusting these once you've run those
// steps -- this is a point-in-time snapshot, not a live source of truth.
export const TEST_INVESTORS = {
  INVESTOR1: {
    wallet: 'zig19cjkl38hr04k6xnvfyh37kka9ad289yey7xaxj',
    onchainId: 'zig1rkd7sjc44500hayxc9e7gxq4fuurm9vynw954qgw8p8zc6rc68rsw3uf2x',
    claims: [1], // KYC only so far; AML + ABL pending (owner-gated)
    balances: {
      MPRE: '0',
      GOLD: '0',
    },
  },
  INVESTOR2: {
    wallet: 'zig1na0dxlypu042d3snpwjhw3lxakjg5h60daatla',
    onchainId: 'zig1h7xsrc6rurj6fal4v6s8ggtucrun309kpy7s7g7wrd9qgzhfgkdqxpy3av',
    claims: [1], // KYC only so far; AML pending (owner-gated)
    balances: {
      MPRE: '0',
      GOLD: '0',
    },
  },
} as const;

// Claim Topics
export const CLAIM_TOPICS = {
  1: { name: 'KYC', description: 'Know Your Customer verification' },
  2: { name: 'AML', description: 'Anti-Money Laundering compliance' },
  5: { name: 'ABL', description: 'Anti-Bitcoin Laundering compliance' },
} as const;

// Network Configuration
export const NETWORK_CONFIG = {
  rpcEndpoint: 'https://public-zigchain-testnet-rpc.numia.xyz/',
  chainId: 'zig-test-2',
  prefix: 'zig',
  gasPrice: '0.025uzig',
  tokenDenom: 'uzig',
  tokenSymbol: 'ZIG',
} as const;

// Helper function to get role of connected wallet
// Returns: 'owner', 'asset1_issuer', 'asset2_issuer', 'kyc_provider', 'aml_provider', 'abl_provider'
export function getUserRole(address: string | undefined): string | null {
  if (!address) return null;
  
  const roleMap: Record<string, string> = {
    OWNER: 'owner',
    ASSET1_ISSUER: 'asset1_issuer',
    ASSET2_ISSUER: 'asset2_issuer',
    KYC_PROVIDER: 'kyc_provider',
    AML_PROVIDER: 'aml_provider',
    ABL_PROVIDER: 'abl_provider',
  };
  
  for (const [key, value] of Object.entries(PLATFORM_ROLES)) {
    if (value.address.toLowerCase() === address.toLowerCase()) {
      return roleMap[key] || null;
    }
  }
  
  return null;
}

// Helper function to check if user has specific permission
export function hasPermission(address: string | undefined, permission: string): boolean {
  if (!address) return false;
  
  for (const role of Object.values(PLATFORM_ROLES)) {
    if (role.address.toLowerCase() === address.toLowerCase()) {
      return (role.permissions as readonly string[]).includes(permission);
    }
  }
  
  return false;
}

// Helper function to get user's display role name
export function getUserDisplayRole(address: string | undefined): string | null {
  if (!address) return null;
  
  for (const value of Object.values(PLATFORM_ROLES)) {
    if (value.address.toLowerCase() === address.toLowerCase()) {
      return value.role;
    }
  }
  
  return null;
}

// Get all assets
export function getAllAssets() {
  return [
    {
      ...DEPLOYED_CONTRACTS.ASSET_MPRE,
      id: DEPLOYED_CONTRACTS.ASSET_MPRE.assetId,
    },
    {
      ...DEPLOYED_CONTRACTS.ASSET_GOLD,
      id: DEPLOYED_CONTRACTS.ASSET_GOLD.assetId,
    },
  ];
}
