// Phase 1: trusted issuer + KYC onboarding for `investor` and `investor2`.
// Reads out/token.json (from phase0_setup.mjs).
import {
  loadConfig, queryClient, wallet, signerFor, exec, execOrFail, inst, q,
  check, summary, loadOut, saveOut,
} from "./lib.mjs";
import {
  onchainidInitMsg, addClaimMsg, addIssuerMsg, registerIdentityMsg, isVerifiedQuery, TOPIC_KYC,
} from "./trex.mjs";

const cfg = loadConfig();
const query = await queryClient(cfg);
const T = loadOut("token.json");

const owner = await wallet(cfg, "owner");
const issuer = await wallet(cfg, "issuer");
const investor = await wallet(cfg, "investor");
const investor2 = await wallet(cfg, "investor2");
const ownerS = await signerFor(cfg, owner);
const issuerS = await signerFor(cfg, issuer);

console.log("==> AddIssuer (TIR owner registers the KYC issuer for topic KYC=1)...");
let r = await exec(ownerS, owner.address, T.trusted_issuers_registry, addIssuerMsg({ issuer: issuer.address, topics: [TOPIC_KYC] }));
// Idempotent across re-runs of this phase against the same token.
check("ID-1", "AddIssuer succeeds (or already registered)", r.ok || /already|exists/i.test(r.error || ""), r.error || r.txHash);

const issuerTopics = await q(query, T.trusted_issuers_registry, { issuer_topics: { issuer: issuer.address } }).catch(() => null);
check("ID-2", "TIR reports the issuer authorized for KYC topic", !!issuerTopics?.topics?.includes(TOPIC_KYC), JSON.stringify(issuerTopics));

async function onboard(label, investorWallet) {
  console.log(`\n==> Onboarding ${label} (${investorWallet.address})...`);

  const oid = await inst(ownerS, owner.address, cfg.codeIds.onchainid, onchainidInitMsg(investorWallet.address), `qa-oid-${label}`);
  check(`ID-${label}-1`, "OnchainID deployed", !!oid.contractAddress, oid.contractAddress);

  const claimR = await execOrFail(
    issuerS, issuer.address, oid.contractAddress,
    addClaimMsg({ topic: TOPIC_KYC, issuer: issuer.address, data: "KYC_VERIFIED_QA" }),
    [], `KYC claim for ${label}`
  );
  check(`ID-${label}-2`, "Issuer adds KYC claim", claimR.ok, claimR.txHash);

  const regR = await execOrFail(
    ownerS, owner.address, T.identity_registry,
    registerIdentityMsg({ wallet: investorWallet.address, identityAddr: oid.contractAddress, country: "US" }),
    [], `Register ${label} in IR`
  );
  check(`ID-${label}-3`, "IR owner registers investor identity", regR.ok, regR.txHash);

  const verified = await q(query, T.identity_registry, isVerifiedQuery(investorWallet.address));
  check(`ID-${label}-4`, "IsVerified returns true", verified.verified === true, JSON.stringify(verified));

  return oid.contractAddress;
}

const investorOid = await onboard("investor", investor);
const investor2Oid = await onboard("investor2", investor2);

saveOut("identity.json", {
  investor_onchainid: investorOid,
  investor2_onchainid: investor2Oid,
});
console.log("\nsaved out/identity.json");
summary();
