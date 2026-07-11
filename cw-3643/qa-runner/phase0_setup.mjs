// Phase 0: deploy a fresh IdentityRegistryStorage + TREXFactory (pinned to the
// patched compliance hub code id) and create one token through it. Saves
// out/token.json for later phases.
import {
  loadConfig, queryClient, wallet, signerFor, execOrFail, inst, q,
  check, summary, ensureBalances, saveOut, zig, balance, waitForValue,
} from "./lib.mjs";
import { irsInitMsg, factoryInitMsg, createTokenMsg, TOPIC_KYC } from "./trex.mjs";

const cfg = loadConfig();
const query = await queryClient(cfg);

const owner = await wallet(cfg, "owner");
const issuer = await wallet(cfg, "issuer");
const investor = await wallet(cfg, "investor");
const investor2 = await wallet(cfg, "investor2");

console.log("owner:    ", owner.address, owner.ephemeral ? "(generated)" : "");
console.log("issuer:   ", issuer.address, issuer.ephemeral ? "(generated)" : "");
console.log("investor: ", investor.address, investor.ephemeral ? "(generated)" : "");
console.log("investor2:", investor2.address, investor2.ephemeral ? "(generated)" : "");

const ownerBal = await balance(query, owner.address, cfg.denom);
console.log(`owner balance: ${zig(ownerBal)} ZIG`);
if (ownerBal < 2_000_000n) {
  throw new Error(
    `owner (${owner.address}) has only ${zig(ownerBal)} ZIG. Fund it with at least 2 ZIG ` +
    `(covers deploying IRS + factory + a token + everything phase1-3 need) and re-run.`
  );
}

// issuer/investor/investor2 self-fund from owner (mirrors the reference qa-runner's
// platform_admin -> role pattern) so no extra mnemonics are ever required.
await ensureBalances(cfg, query, owner, [
  { wallet: issuer, requiredAmount: 300_000n, topUpTo: 1_000_000n },
  { wallet: investor, requiredAmount: 300_000n, topUpTo: 1_000_000n },
  { wallet: investor2, requiredAmount: 300_000n, topUpTo: 1_000_000n },
]);

const ownerS = await signerFor(cfg, owner);

console.log("\n==> Deploying IdentityRegistryStorage (shared, unused fallback path)...");
const irs = await inst(ownerS, owner.address, cfg.codeIds.identity_registry_storage, irsInitMsg(owner.address), "qa-irs");
check("SETUP-1", "IdentityRegistryStorage instantiated", !!irs.contractAddress, irs.contractAddress);

console.log("\n==> Deploying TREXFactory (compliance_code_id pinned to the patched hub)...");
const factoryMsg = factoryInitMsg({
  codeIds: cfg.codeIds,
  irsAddr: irs.contractAddress,
  owner: owner.address,
  issuer: issuer.address,
  controller: owner.address,
});
const factory = await inst(ownerS, owner.address, cfg.codeIds.factory, factoryMsg, "qa-factory");
check("SETUP-2", "TREXFactory instantiated", !!factory.contractAddress, factory.contractAddress);

const factoryConfig = await q(query, factory.contractAddress, { config: {} });
check(
  "SETUP-3", "Factory config.compliance_code_id matches the patched hub",
  factoryConfig.compliance_code_id === cfg.codeIds.compliance,
  `compliance_code_id=${factoryConfig.compliance_code_id} expected=${cfg.codeIds.compliance}`
);

console.log("\n==> CreateToken...");
const msg = createTokenMsg({
  referenceId: `qa-${Date.now()}`,
  name: "QA Test Security Token",
  symbol: "QAT",
  description: "cw3643-qa-runner test asset",
  legalOwner: owner.address,
  mintingCap: 1_000_000_000_000,
  claimTopics: [TOPIC_KYC],
  issuers: [issuer.address],
  issuerClaims: [[TOPIC_KYC]],
});
const r = await execOrFail(ownerS, owner.address, factory.contractAddress, msg, [], "QA create token");

const assetIdAttr = (r.raw.events || [])
  .flatMap((e) => e.attributes || [])
  .find((a) => a.key === "asset_id");
const assetId = assetIdAttr ? Number(assetIdAttr.value) : null;
check("SETUP-4", "CreateToken emitted asset_id", assetId != null, `asset_id=${assetId} tx=${r.txHash}`);
if (assetId == null) {
  summary();
  process.exit(1);
}

const tokenInfo = await waitForValue(
  () => q(query, factory.contractAddress, { token: { asset_id: assetId } }).catch(() => null),
  (result) => !!result?.contract_address,
  { attempts: 10, delayMs: 1500 }
);
check("SETUP-5", "Factory Token query returns full wiring", !!tokenInfo?.contract_address, JSON.stringify(tokenInfo));
if (!tokenInfo?.contract_address) {
  summary();
  process.exit(1);
}

const complianceCode = await query.getContract(tokenInfo.compliance);
check(
  "SETUP-6", "Deployed compliance instance runs the patched hub code id",
  complianceCode.codeId === cfg.codeIds.compliance,
  `codeId=${complianceCode.codeId} expected=${cfg.codeIds.compliance}`
);

saveOut("token.json", {
  created_at: new Date().toISOString(),
  irs: irs.contractAddress,
  factory: factory.contractAddress,
  asset_id: assetId,
  token: tokenInfo.contract_address,
  identity_registry: tokenInfo.identity_registry,
  trusted_issuers_registry: tokenInfo.trusted_issuers_registry,
  claim_topics_registry: tokenInfo.claim_topics_registry,
  compliance: tokenInfo.compliance,
  owner: owner.address,
  issuer: issuer.address,
  investor: investor.address,
  investor2: investor2.address,
});
console.log("\nsaved out/token.json");
summary();
