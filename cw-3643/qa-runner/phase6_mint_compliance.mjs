// Phase 6: reproduces the exact bug reported live on zig-test-2 -- minting a
// 3rd distinct holder succeeded even with max_holders_module capped at 2,
// because execute_mint never queried the compliance hub's CanTransfer at all
// (only a local, unrelated per-recipient transfer-limit check), so no
// registered module was ever consulted during Mint. Fixed in
// contracts/cw3643-token/src/contract.rs (execute_mint now also calls
// check_compliance) and contracts/compliance_contract/src/contract.rs (the
// hub treats from == token as a mint sentinel, skipping only its own
// legacy per-address-limit/country checks -- module consultation is
// unconditional either way). Requires codeIds.token/compliance pinned to the
// patched code (2436/2434 or later) in wallets.json.
import {
  loadConfig, queryClient, wallet, signerFor, exec, execOrFail, inst, q,
  check, summary, loadOut, errHas,
} from "./lib.mjs";
import {
  addModuleMsg, removeModuleMsg, complianceModulesQuery, balanceQuery, mintMsg,
  maxHoldersInitMsg, bootstrapBalancesMsg, setMaxHoldersMsg,
  onchainidInitMsg, addClaimMsg, registerIdentityMsg, isVerifiedQuery, TOPIC_KYC,
} from "./trex.mjs";

const cfg = loadConfig();
const query = await queryClient(cfg);
const T = loadOut("token.json");

const owner = await wallet(cfg, "owner");
const issuer = await wallet(cfg, "issuer");
const investor = await wallet(cfg, "investor");
const investor2 = await wallet(cfg, "investor2");
// investor3 is a one-off, never broadcasts a tx of its own (only ever a mint
// recipient), so it doesn't need funding -- ephemeral and not persisted.
const investor3 = await wallet(cfg, "investor3", { allowEphemeral: true, persist: false });

const ownerS = await signerFor(cfg, owner);
const issuerS = await signerFor(cfg, issuer);

console.log(`==> Onboarding investor3 (${investor3.address}) -- KYC-verified, zero balance...`);
const oid = await inst(ownerS, owner.address, cfg.codeIds.onchainid, onchainidInitMsg(investor3.address), "qa-oid-investor3");
check("MINT-0-oid", "OnchainID deployed for investor3", !!oid.contractAddress, oid.contractAddress);
await execOrFail(issuerS, issuer.address, oid.contractAddress, addClaimMsg({ topic: TOPIC_KYC, issuer: issuer.address, data: "KYC_VERIFIED_QA" }), [], "KYC claim for investor3");
await execOrFail(ownerS, owner.address, T.identity_registry, registerIdentityMsg({ wallet: investor3.address, identityAddr: oid.contractAddress, country: "US" }), [], "Register investor3 in IR");
const verified = await q(query, T.identity_registry, isVerifiedQuery(investor3.address));
check("MINT-0-verified", "investor3 passes IsVerified (so a denial below is the module, not KYC)", verified.verified === true, JSON.stringify(verified));

const investorBal = await q(query, T.token, balanceQuery(investor.address));
const investor2Bal = await q(query, T.token, balanceQuery(investor2.address));
console.log(`current real holders: investor=${investorBal} investor2=${investor2Bal}`);

console.log("\n==> Deploying max_holders_module (cap=2, bootstrapped to today's 2 real holders)...");
const mh = await inst(
  ownerS, owner.address, cfg.codeIds.max_holders_module,
  maxHoldersInitMsg({ owner: owner.address, complianceHub: T.compliance, maxHolders: 2 }),
  "qa-mint-max-holders"
);
check("MINT-1", "max_holders_module deployed", !!mh.contractAddress, mh.contractAddress);
await execOrFail(
  ownerS, owner.address, mh.contractAddress,
  bootstrapBalancesMsg([[investor.address, investorBal], [investor2.address, investor2Bal]]),
  [], "bootstrap holder balances"
);
await execOrFail(ownerS, owner.address, T.compliance, addModuleMsg({ module: mh.contractAddress, name: "max_holders" }), [], "AddModule max_holders");
const modules = await q(query, T.compliance, complianceModulesQuery());
check("MINT-2", "Hub reports max_holders_module registered", (modules.modules?.length ?? 0) === 1, JSON.stringify(modules));

console.log("\n==> THE BUG: mint 1 token to investor3 (a brand-new, zero-balance, verified holder) while at the cap of 2...");
const mintDenied = await exec(issuerS, issuer.address, T.token, mintMsg({ recipient: investor3.address, amount: 1 }));
check(
  "MINT-3",
  "Mint to a 3rd holder is now DENIED by max_holders_module (previously silently succeeded)",
  errHas(mintDenied, "holder cap") || errHas(mintDenied, "NotCompliant"),
  mintDenied.error || "unexpectedly ok -- the bug is back"
);
const investor3BalAfterDeny = await q(query, T.token, balanceQuery(investor3.address));
check("MINT-4", "investor3's balance is still 0 after the denied mint (no partial credit)", investor3BalAfterDeny === "0", investor3BalAfterDeny);

console.log("\n==> Positive control: raise the cap to 3 and retry the identical mint -- must now succeed...");
await execOrFail(ownerS, owner.address, mh.contractAddress, setMaxHoldersMsg(3), [], "SetMaxHolders(3)");
const mintAllowed = await execOrFail(issuerS, issuer.address, T.token, mintMsg({ recipient: investor3.address, amount: 1 }), [], "mint after raising cap");
const investor3BalAfterAllow = await q(query, T.token, balanceQuery(investor3.address));
check("MINT-5", "Mint succeeds once the cap is raised to 3 (module logic isn't just always-deny)", mintAllowed.ok && investor3BalAfterAllow === "1", `balance=${investor3BalAfterAllow} tx=${mintAllowed.txHash}`);

console.log("\n==> Cleanup: RemoveModule, confirm hub is back to zero modules...");
await execOrFail(ownerS, owner.address, T.compliance, removeModuleMsg({ module: mh.contractAddress }), [], "RemoveModule max_holders");
const modulesAfter = await q(query, T.compliance, complianceModulesQuery());
check("MINT-6", "Hub reports zero modules after cleanup", (modulesAfter.modules?.length ?? -1) === 0, JSON.stringify(modulesAfter));

summary();
