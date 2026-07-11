// Message builders mirroring the exact wire shapes in contracts/*/src/msg.rs,
// so a shape drift in the Rust source shows up here as an onchain QA failure
// rather than silently deserializing into the wrong fields.

export const TOPIC_KYC = 1;
export const TOPIC_AML = 2;

export function irsInitMsg(owner) {
  return { owner };
}

export function factoryInitMsg({ codeIds, irsAddr, owner, issuer, controller }) {
  return {
    token_code_id: codeIds.token,
    ctr_code_id: codeIds.claim_topics_registry,
    tir_code_id: codeIds.trusted_issuers_registry,
    compliance_code_id: codeIds.compliance,
    ir_code_id: codeIds.identity_registry,
    identity_registry_storage: irsAddr,
    onchainid_code_id: codeIds.onchainid,
    default_owner: owner,
    default_issuer: issuer,
    default_controller: controller,
  };
}

export function createTokenMsg({
  referenceId, name, symbol, decimals = 6, description, legalOwner,
  metadata, mintingCap, claimTopics, issuers, issuerClaims,
}) {
  return {
    create_token: {
      reference_id: referenceId,
      name,
      symbol,
      decimals,
      description,
      legal_owner: legalOwner,
      metadata: metadata ?? null,
      initial_supply: null,
      initial_holder: null,
      minting_cap: String(mintingCap),
      claim_details: {
        claim_topics: claimTopics,
        issuers,
        issuer_claims: issuerClaims,
      },
    },
  };
}

export function onchainidInitMsg(owner) {
  return { owner };
}

export function addClaimMsg({ topic, issuer, data, expiresAt }) {
  return { add_claim: { topic, issuer, data: data ?? null, expires_at: expiresAt ?? null } };
}

export function addIssuerMsg({ issuer, topics }) {
  return { add_issuer: { issuer, topics } };
}

export function registerIdentityMsg({ wallet, identityAddr, country }) {
  return { register_identity: { wallet, identity_addr: identityAddr, country: country ?? null } };
}

export function isVerifiedQuery(wallet) {
  return { is_verified: { wallet } };
}

export function mintMsg({ recipient, amount }) {
  return { mint: { recipient, amount: String(amount) } };
}

export function updateIssuerMsg(issuer) {
  return { update_issuer: { issuer } };
}

export function irUpdateOwnerMsg(owner) {
  return { update_owner: { owner } };
}

export function tokenRolesQuery() {
  return { roles: {} };
}

export function transferMsg({ recipient, amount }) {
  return { transfer: { recipient, amount: String(amount) } };
}

export function balanceQuery(address) {
  return { balance: { address } };
}

// ---- Compliance hub (contracts/compliance_contract/src/msg.rs) ----

export function complianceConfigQuery() {
  return { config: {} };
}

export function complianceModulesQuery() {
  return { modules: {} };
}

export function canTransferQuery({ token, from, to, amount }) {
  return { can_transfer: { token, from, to, amount: String(amount) } };
}

export function addModuleMsg({ module, name }) {
  return { add_module: { module, name } };
}

export function removeModuleMsg({ module }) {
  return { remove_module: { module } };
}

export function setTokenMsg(addr) {
  return { set_token: { addr: addr ?? null } };
}

// ---- Compliance modules (contracts/<module>/src/msg.rs) ----

export function timeLockInitMsg({ owner, complianceHub, unlockTime }) {
  return { owner, compliance_hub: complianceHub, unlock_time: unlockTime ?? null };
}

export function setExemptMsg({ address, exempt }) {
  return { set_exempt: { address, exempt } };
}

export function conditionalTransferInitMsg({ owner, complianceHub }) {
  return { owner, compliance_hub: complianceHub };
}

export function approveTransferMsg({ from, to, amount }) {
  return { approve_transfer: { from, to, amount: String(amount) } };
}

export function maxHoldersInitMsg({ owner, complianceHub, maxHolders }) {
  return { owner, compliance_hub: complianceHub, max_holders: maxHolders ?? null };
}

export function bootstrapBalancesMsg(balances) {
  // balances: [[address, amount], ...]
  return { bootstrap_balances: { balances: balances.map(([a, amt]) => [a, String(amt)]) } };
}

export function setMaxHoldersMsg(maxHolders) {
  return { set_max_holders: { max_holders: maxHolders ?? null } };
}

// Ported line-for-line from frontend/src/lib/compliance-module-options.ts so this
// test exercises the *identical* naming-collision-avoidance algorithm the
// owner dashboard's "Create New Asset Token" -> Compliance Modules flow uses,
// not just a similar-looking one.
export const MODULE_BASE_NAMES = {
  max_balance_module: 'max_balance',
  max_holders_module: 'max_holders',
  time_lock_module: 'time_lock',
  transfer_window_module: 'transfer_window',
  conditional_transfer_module: 'conditional_transfer',
};

export function getAutoModuleName(type, modules) {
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
