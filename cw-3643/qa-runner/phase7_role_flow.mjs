// Phase 7: the exact w1..w7 role-separation flow the user described, driven
// live against a real factory/token/IR/TIR/compliance hub -- not the same
// shape as phases 0-6 (which mostly reuse one shared token/investor pair),
// this one creates its OWN asset with genuinely distinct wallets per role so
// each authority-transfer step is provably independent of the others:
//
//   w1 = platform admin (factory deployer; starts holding every authority)
//   w2 = asset issuer   (gets minting authority via UpdateIssuer, AND
//                        whitelisting authority via IR::UpdateOwner -- two
//                        separate transfers, proving they're independent)
//   w3 = KYC claim provider (topic 1)
//   w4 = AML claim provider (topic 2)
//   w5, w6 = investors that successfully onboard + get minted to
//   w7 = the 3rd investor -- onboards fine (KYC+AML+whitelist all succeed),
//        but the actual Mint is denied by max_holders_module (cap 2)
//
// Reuses the factory from out/token.json (phase0) but creates a brand-new
// asset here, so it doesn't disturb state the other phases depend on.
import {
  loadConfig, queryClient, wallet, signerFor, exec, execOrFail, inst, q,
  check, summary, loadOut, ensureBalances, errHas,
} from "./lib.mjs";
import {
  createTokenMsg, addIssuerMsg, onchainidInitMsg, addClaimMsg, registerIdentityMsg,
  isVerifiedQuery, updateIssuerMsg, irUpdateOwnerMsg, tokenRolesQuery, mintMsg, balanceQuery,
  maxHoldersInitMsg, addModuleMsg, setTokenMsg, complianceModulesQuery,
  TOPIC_KYC, TOPIC_AML,
} from "./trex.mjs";

const cfg = loadConfig();
const query = await queryClient(cfg);
const T = loadOut("token.json");

const w1 = await wallet(cfg, "owner"); // platform admin -- reuse the standard funded role
const w2 = await wallet(cfg, "w2_issuer", { allowEphemeral: true, persist: false });
const w3 = await wallet(cfg, "w3_kyc_provider", { allowEphemeral: true, persist: false });
const w4 = await wallet(cfg, "w4_aml_provider", { allowEphemeral: true, persist: false });
const w5 = await wallet(cfg, "w5_investor1", { allowEphemeral: true, persist: false });
const w6 = await wallet(cfg, "w6_investor2", { allowEphemeral: true, persist: false });
const w7 = await wallet(cfg, "w7_investor3", { allowEphemeral: true, persist: false });

console.log("w1 (admin):        ", w1.address);
console.log("w2 (asset issuer): ", w2.address);
console.log("w3 (KYC provider): ", w3.address);
console.log("w4 (AML provider): ", w4.address);
console.log("w5 (investor1):    ", w5.address);
console.log("w6 (investor2):    ", w6.address);
console.log("w7 (investor3):    ", w7.address);

// w2/w3/w4 all sign transactions in this flow (mint, whitelist, add-claim) so
// they need gas; w5/w6/w7 never sign anything here, so they need none.
await ensureBalances(cfg, query, w1, [
  { wallet: w2, requiredAmount: 300_000n, topUpTo: 1_000_000n },
  { wallet: w3, requiredAmount: 300_000n, topUpTo: 1_000_000n },
  { wallet: w4, requiredAmount: 300_000n, topUpTo: 1_000_000n },
]);

const w1S = await signerFor(cfg, w1);
const w2S = await signerFor(cfg, w2);
const w3S = await signerFor(cfg, w3);
const w4S = await signerFor(cfg, w4);

// --- w1 creates TOK1 (claim topics 1=KYC, 2=AML); legal_owner=w2 is purely
// descriptive (AssetInfo record) -- it grants w2 zero operational authority
// on its own, which the next two steps make explicit by transferring real
// authority via dedicated messages instead of assuming legal_owner implies it.
console.log("\n==> w1 creates TOK1 via the factory (claim topics KYC+AML)...");
const createMsg = createTokenMsg({
  referenceId: `qa-roleflow-${Date.now()}`,
  name: "Role Flow Demo Token",
  symbol: "RFD",
  description: "phase7 role-separation demo asset",
  legalOwner: w2.address,
  mintingCap: 1_000_000_000_000,
  claimTopics: [TOPIC_KYC, TOPIC_AML],
  issuers: [w3.address, w4.address],
  issuerClaims: [[TOPIC_KYC], [TOPIC_AML]],
});
const createR = await execOrFail(w1S, w1.address, T.factory, createMsg, [], "CreateToken TOK1");
const assetId = (createR.raw.events || [])
  .flatMap((e) => e.attributes || [])
  .find((a) => a.key === "asset_id")?.value;
check("ROLE-1", "TOK1 created", !!assetId, `asset_id=${assetId} tx=${createR.txHash}`);

const tok1 = await q(query, T.factory, { token: { asset_id: Number(assetId) } });
check("ROLE-2", "Factory Token query returns full wiring for TOK1", !!tok1?.contract_address, JSON.stringify(tok1));

// --- claim_details in CreateToken only sets the CTR's *required* topics --
// it does NOT register w3/w4 on the TIR (the factory literally cannot: TIR's
// AddIssuer requires info.sender == TIR owner, and the factory isn't the
// owner). This is always a separate, owner-signed step.
console.log("\n==> w1 (current TIR owner) registers w3 for KYC(1) and w4 for AML(2)...");
await execOrFail(w1S, w1.address, tok1.trusted_issuers_registry, addIssuerMsg({ issuer: w3.address, topics: [TOPIC_KYC] }), [], "AddIssuer w3/KYC");
await execOrFail(w1S, w1.address, tok1.trusted_issuers_registry, addIssuerMsg({ issuer: w4.address, topics: [TOPIC_AML] }), [], "AddIssuer w4/AML");
const tirIssuers = await q(query, tok1.trusted_issuers_registry, { all_issuers: {} });
check("ROLE-3", "TIR reports both w3 (KYC) and w4 (AML)", (tirIssuers.issuers?.length ?? 0) === 2, JSON.stringify(tirIssuers));

// --- Transfer minting authority to w2. After this, w1 can no longer mint --
// only_issuer is an exact-match gate, not owner-or-issuer.
console.log("\n==> w1 transfers minting authority (issuer role) to w2...");
await execOrFail(w1S, w1.address, tok1.contract_address, updateIssuerMsg(w2.address), [], "UpdateIssuer -> w2");
const rolesAfter = await q(query, tok1.contract_address, tokenRolesQuery());
check("ROLE-4", "Token roles.issuer is now w2", rolesAfter.issuer === w2.address, JSON.stringify(rolesAfter));

// --- Separately, transfer whitelisting authority (IR ownership) to w2 too --
// independent of the issuer transfer above, proving these two authorities
// don't move together unless you explicitly move both.
console.log("==> w1 transfers whitelisting authority (IR owner) to w2...");
await execOrFail(w1S, w1.address, tok1.identity_registry, irUpdateOwnerMsg(w2.address), [], "IR UpdateOwner -> w2");

// --- Compliance module authority is a THIRD independent axis -- left with
// w1 here on purpose (never transferred), to show it doesn't have to follow
// issuer/whitelisting around. w1 deploys + registers max_holders_module(2)
// and binds the token, all still signed by w1.
console.log("==> w1 (still compliance hub owner) deploys max_holders_module (cap=2) and binds the token...");
const mh = await inst(w1S, w1.address, cfg.codeIds.max_holders_module, maxHoldersInitMsg({ owner: w1.address, complianceHub: tok1.compliance, maxHolders: 2 }), "qa-roleflow-max-holders");
check("ROLE-5", "max_holders_module deployed", !!mh.contractAddress, mh.contractAddress);
await execOrFail(w1S, w1.address, tok1.compliance, addModuleMsg({ module: mh.contractAddress, name: "max_holders" }), [], "AddModule max_holders");
await execOrFail(w1S, w1.address, tok1.compliance, setTokenMsg(tok1.contract_address), [], "SetToken");
const modules = await q(query, tok1.compliance, complianceModulesQuery());
check("ROLE-6", "Hub reports max_holders_module registered and token bound", (modules.modules?.length ?? 0) === 1, JSON.stringify(modules));

// --- Onboard an investor: OnchainID + KYC claim (signed by w3, the address
// TIR now trusts for topic 1) + AML claim (signed by w4) + whitelist (now
// signed by w2, NOT w1 -- w1 no longer owns this IR).
async function onboard(label, investorWallet) {
  console.log(`\n==> Onboarding ${label} (${investorWallet.address})...`);
  const oid = await inst(w1S, w1.address, cfg.codeIds.onchainid, onchainidInitMsg(investorWallet.address), `qa-roleflow-oid-${label}`);
  check(`ROLE-${label}-oid`, "OnchainID deployed", !!oid.contractAddress, oid.contractAddress);

  await execOrFail(w3S, w3.address, oid.contractAddress, addClaimMsg({ topic: TOPIC_KYC, issuer: w3.address, data: "KYC_VERIFIED" }), [], `${label} KYC claim (by w3)`);
  await execOrFail(w4S, w4.address, oid.contractAddress, addClaimMsg({ topic: TOPIC_AML, issuer: w4.address, data: "AML_VERIFIED" }), [], `${label} AML claim (by w4)`);

  await execOrFail(w2S, w2.address, tok1.identity_registry, registerIdentityMsg({ wallet: investorWallet.address, identityAddr: oid.contractAddress, country: "US" }), [], `${label} whitelisted (by w2)`);
  const verified = await q(query, tok1.identity_registry, isVerifiedQuery(investorWallet.address));
  check(`ROLE-${label}-verified`, `${label} IsVerified true (KYC+AML from w3/w4, whitelisted by w2)`, verified.verified === true, JSON.stringify(verified));
}

await onboard("w5", w5);
await onboard("w6", w6);
await onboard("w7", w7);

// --- Prove the role transfer is exclusive: w1 (former issuer) can no longer mint.
console.log("\n==> Confirm w1 can no longer mint (issuer role moved to w2)...");
const w1MintAttempt = await exec(w1S, w1.address, tok1.contract_address, mintMsg({ recipient: w5.address, amount: 1000 }));
check("ROLE-7", "w1's mint attempt is rejected (Unauthorized) now that w2 holds the issuer role", errHas(w1MintAttempt, "Unauthorized"), w1MintAttempt.error || "unexpectedly ok");

// --- w2 mints to w5 and w6 -- fills the cap exactly.
console.log("==> w2 mints to w5 and w6 (fills the max_holders cap of 2)...");
await execOrFail(w2S, w2.address, tok1.contract_address, mintMsg({ recipient: w5.address, amount: 1_000_000 }), [], "Mint to w5");
await execOrFail(w2S, w2.address, tok1.contract_address, mintMsg({ recipient: w6.address, amount: 1_000_000 }), [], "Mint to w6");
const w5Bal = await q(query, tok1.contract_address, balanceQuery(w5.address));
const w6Bal = await q(query, tok1.contract_address, balanceQuery(w6.address));
check("ROLE-8", "w5 and w6 both minted successfully", w5Bal === "1000000" && w6Bal === "1000000", `w5=${w5Bal} w6=${w6Bal}`);

// --- w7 onboarded fine (KYC/AML/whitelist all succeeded above) -- but the
// mint itself must now be denied by max_holders_module, exactly the scenario
// originally reported as a bug and fixed this session.
console.log("\n==> w2 attempts to mint to w7 (3rd holder) while max_holders is capped at 2...");
const w7MintAttempt = await exec(w2S, w2.address, tok1.contract_address, mintMsg({ recipient: w7.address, amount: 1_000_000 }));
check(
  "ROLE-9", "Mint to w7 is denied with 'holder cap 2 reached' (w7 was verified/whitelisted fine -- only the mint itself is blocked)",
  errHas(w7MintAttempt, "holder cap") || errHas(w7MintAttempt, "NotCompliant"),
  w7MintAttempt.error || "unexpectedly ok -- the bug is back"
);
const w7Bal = await q(query, tok1.contract_address, balanceQuery(w7.address));
check("ROLE-10", "w7's balance is still 0 after the denied mint", w7Bal === "0", w7Bal);

summary();
