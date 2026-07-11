/**
 * Complete TREX Contract Type Definitions
 * Generated from deployed contracts - Jan 7, 2026
 * Exact TypeScript mappings for all Rust contract schemas
 */

// ==================== TOKEN CONTRACT ====================

export interface TokenInfo {
  name: string;
  symbol: string;
  decimals: number;
  total_supply: string;
}

export interface MintingCapResponse {
  minting_cap: string;
  current_supply: string;
  available_to_mint: string;
}

export interface TokenQueryMsg {
  token_info?: {};
  balance?: { address: string };
  allowance?: { owner: string; spender: string };
  roles?: {};
  agents?: {};
  paused?: {};
  minting_cap?: {};
  frozen?: { address: string };
}

export interface TokenExecuteMsg {
  transfer?: { recipient: string; amount: string };
  burn?: { amount: string };
  mint?: { recipient: string; amount: string };
  freeze?: { address: string };
  unfreeze?: { address: string };
  pause?: {};
  unpause?: {};
  force_transfer?: { from: string; to: string; amount: string };
  set_identity_registry?: { new_ir: string };
  set_compliance?: { new_compliance: string };
  update_owner?: { owner: string };
  update_issuer?: { issuer: string };
  update_controller?: { controller: string };
  add_agent?: { address: string };
  remove_agent?: { address: string };
}

export interface RolesResponse {
  owner: string;
  issuer: string;
  controller: string;
}

// ==================== FACTORY CONTRACT ====================

export interface FactoryQueryMsg {
  config?: {};
  token?: { asset_id: number };
  all_tokens?: { start_after?: number; limit?: number };
  asset_id_by_contract?: { contract: string };
}

export interface ClaimDetails {
  claim_topics: number[];
  issuers: string[];
  issuer_claims: number[][];
}

export interface FactoryExecuteMsg {
  create_token?: {
    reference_id: string;
    name: string;
    symbol: string;
    decimals: number;
    description: string;
    legal_owner: string;
    metadata?: string;
    initial_supply?: string;
    initial_holder?: string;
    claim_details: ClaimDetails;
  };
  update_config?: {
    token_code_id?: number;
    ctr_code_id?: number;
    tir_code_id?: number;
    compliance_code_id?: number;
    ir_code_id?: number;
    identity_registry_storage?: string;
    onchainid_code_id?: number;
    default_owner?: string;
    default_issuer?: string;
    default_controller?: string;
  };
  update_admin?: { new_admin: string };
}

export interface FactoryConfig {
  admin: string;
  token_code_id: number;
  ctr_code_id: number;
  tir_code_id: number;
  compliance_code_id: number;
  ir_code_id: number;
  identity_registry_storage: string;
  onchainid_code_id: number;
  default_owner: string;
  default_issuer: string;
  default_controller: string;
}

export interface TokenInfoResponse {
  asset_id: number;
  contract_address: string;
  identity_registry: string;
  trusted_issuers_registry: string;
  claim_topics_registry: string;
  compliance: string;
  reference_id: string;
  name: string;
  symbol: string;
  decimals: number;
  description: string;
  legal_owner: string;
  metadata?: string;
  deployed_at: number;
}

export interface AllTokensResponse {
  tokens: TokenInfoResponse[];
}

export interface AssetIdResponse {
  asset_id: number;
}

// ==================== IDENTITY REGISTRY (IR) ====================

export interface IRQueryMsg {
  is_verified?: { wallet: string; to_wallet?: string };
  identity?: { wallet: string };
  config?: {};
  owner?: {};
}

export interface IRExecuteMsg {
  register_identity?: {
    wallet: string;
    identity: string;
    country: number;
  };
  update_identity?: {
    wallet: string;
    identity: string;
  };
  update_country?: {
    wallet: string;
    country: number;
  };
  delete_identity?: {
    wallet: string;
  };
  bind_identity_storage?: {
    addr?: string;
  };
  transfer_ownership?: {
    new_owner: string;
  };
}

export interface IsVerifiedResponse {
  verified: boolean;
  reason?: string;
}

export interface IdentityResponse {
  exists: boolean;
  identity_address?: string;
  country?: number;
}

export interface IRConfigResponse {
  owner: string;
  trusted_issuers: string;
  claim_topics: string;
  identity_storage?: string;
}

// ==================== IDENTITY REGISTRY STORAGE (IRS) ====================

export interface IRSQueryMsg {
  stored_identity?: { wallet: string };
  stored_country?: { wallet: string };
  linked_registries?: {};
  owner?: {};
}

export interface IRSExecuteMsg {
  add_identity?: {
    wallet: string;
    identity: string;
    country: number;
  };
  modify_identity?: {
    wallet: string;
    identity: string;
  };
  modify_country?: {
    wallet: string;
    country: number;
  };
  remove_identity?: {
    wallet: string;
  };
  bind_identity_registry?: {
    registry: string;
  };
  unbind_identity_registry?: {
    registry: string;
  };
  transfer_ownership?: {
    new_owner: string;
  };
}

export interface StoredIdentityResponse {
  exists: boolean;
  identity_address: string;
  country: number;
}

export interface LinkedRegistriesResponse {
  registries: string[];
}

// ==================== TRUSTED ISSUERS REGISTRY (TIR) ====================

export interface TIRQueryMsg {
  issuer_topics?: { issuer: string };
  is_issuer_for_topic?: { issuer: string; topic: number };
  all_issuers?: {};
  trusted_issuers_for_topic?: { topic: number };
  owner?: {};
}

export interface TIRExecuteMsg {
  add_issuer?: {
    issuer: string;
    topics: number[];
  };
  remove_issuer?: {
    issuer: string;
  };
  update_issuer_topics?: {
    issuer: string;
    topics: number[];
  };
  transfer_ownership?: {
    new_owner: string;
  };
}

export interface IssuerTopicsResponse {
  topics: number[];
}

export interface IssuerTopicsResponse {
  issuer: string;
  topics: number[];
}

export interface IsIssuerForTopicResponse {
  is_issuer: boolean;
}

export interface AllIssuersResponse {
  issuers: IssuerTopicsResponse[];
}

export interface TrustedIssuersForTopicResponse {
  issuers: string[];
}

// ==================== CLAIM TOPICS REGISTRY (CTR) ====================

export interface CTRQueryMsg {
  required_topics?: {};
  is_topic_required?: { topic: number };
  owner?: {};
}

export interface CTRExecuteMsg {
  add_topic?: { topic: number };
  remove_topic?: { topic: number };
  transfer_ownership?: { new_owner: string };
}

export interface RequiredTopicsResponse {
  topics: number[];
}

export interface IsTopicRequiredResponse {
  required: boolean;
}

// ==================== COMPLIANCE ====================

export interface ComplianceQueryMsg {
  can_transfer?: {
    from: string;
    to: string;
    amount: string;
  };
  is_transfer_blocked?: {
    from: string;
    to: string;
  };
  country_allowed?: { country: number };
  config?: {};
}

export interface ComplianceExecuteMsg {
  add_country_restriction?: { country: number };
  remove_country_restriction?: { country: number };
  set_transfer_limit?: {
    amount: string;
  };
  pause?: {};
  unpause?: {};
  transfer_ownership?: { new_owner: string };
}

export interface CanTransferResponse {
  transferable: boolean;
  reason?: string;
}

export interface IsBlockedResponse {
  blocked: boolean;
  reason?: string;
}

export interface CountryAllowedResponse {
  allowed: boolean;
}

export interface ComplianceConfigResponse {
  owner: string;
  identity_registry: string;
  paused: boolean;
  transfer_limit?: string;
}

// ==================== ONCHAINID ====================

export interface OIDQueryMsg {
  owner?: {};
  get_claim?: { issuer: string; topic: number };
  get_claims_by_topic?: { topic: number };
  has_claim?: { issuer: string; topic: number };
}

export interface OIDExecuteMsg {
  add_claim?: {
    topic: number;
    scheme: number;
    issuer: string;
    signature: string;
    data: string;
    uri: string;
  };
  remove_claim?: {
    claim_id: string;
  };
  transfer_ownership?: {
    new_owner: string;
  };
}

export interface OIDInstantiateMsg {
  owner: string;
}

export interface ClaimResponse {
  topic: number;
  scheme: number;
  issuer: string;
  signature: string;
  data: string;
  uri: string;
}

export interface ClaimsByTopicResponse {
  claims: ClaimResponse[];
}

export interface HasClaimResponse {
  has_claim: boolean;
}

export interface OwnerResponse {
  owner: string;
}

// ==================== COMMON TYPES ====================

export interface Coin {
  denom: string;
  amount: string;
}

export type ExecuteResult = {
  transactionHash: string;
  events: readonly any[];
  contractAddress?: string; // For instantiate operations
};
