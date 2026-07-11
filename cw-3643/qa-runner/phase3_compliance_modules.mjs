// Phase 3: the star of this runner -- proves the modular-compliance fixes
// work against REAL deployed bytecode, not just direct hub queries:
//   1) an unregistered module never blocks anything (baseline);
//   2) registering time_lock_module makes an actual token Transfer revert
//      while locked, even though KYC/compliance would otherwise allow it;
//   3) SetExempt lifts the block for the exempted sender;
//   4) RemoveModule restores normal operation;
//   5) SetToken closes the callback-spoofing gap without breaking the real
//      token -> hub settlement path.
// Reads out/token.json + out/identity.json.
import {
  loadConfig, queryClient, wallet, signerFor, exec, execOrFail, inst, q,
  check, summary, loadOut, errHas,
} from "./lib.mjs";
import {
  timeLockInitMsg, addModuleMsg, removeModuleMsg, setExemptMsg, setTokenMsg,
  complianceConfigQuery, complianceModulesQuery, transferMsg, mintMsg,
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
const investorS = await signerFor(cfg, investor);
const investor2S = await signerFor(cfg, investor2);

const now = Math.floor(Date.now() / 1000);

console.log("==> Baseline: transfer investor2 -> investor with no module registered...");
let r = await exec(investor2S, investor2.address, T.token, transferMsg({ recipient: investor.address, amount: 10_000 }));
check("MOD-1", "Baseline transfer succeeds with zero modules registered", r.ok, r.error || r.txHash);

console.log("\n==> Deploying time_lock_module (locked for the next 10 minutes)...");
const tl = await inst(
  ownerS, owner.address, cfg.codeIds.time_lock_module,
  timeLockInitMsg({ owner: owner.address, complianceHub: T.compliance, unlockTime: now + 600 }),
  "qa-time-lock"
);
check("MOD-2", "time_lock_module deployed", !!tl.contractAddress, tl.contractAddress);

console.log("==> AddModule on the compliance hub...");
r = await execOrFail(ownerS, owner.address, T.compliance, addModuleMsg({ module: tl.contractAddress, name: "time_lock" }), [], "AddModule");
const modulesAfterAdd = await q(query, T.compliance, complianceModulesQuery());
check("MOD-3", "Hub reports the module registered", modulesAfterAdd.modules?.some((m) => m.address === tl.contractAddress), JSON.stringify(modulesAfterAdd));

console.log("\n==> Real token Transfer while locked -- must now revert (this is the bug fix: previously AddModule never affected CanTransfer)...");
r = await exec(investor2S, investor2.address, T.token, transferMsg({ recipient: investor.address, amount: 5_000 }));
check("MOD-4", "Locked transfer rejected end-to-end through the real token contract", errHas(r, "locked") || errHas(r, "NotCompliant") || !r.ok, r.error || "unexpectedly ok");

console.log("\n==> SetExempt(investor2) on the module -- transfer should succeed again...");
r = await execOrFail(ownerS, owner.address, tl.contractAddress, setExemptMsg({ address: investor2.address, exempt: true }), [], "SetExempt");
r = await exec(investor2S, investor2.address, T.token, transferMsg({ recipient: investor.address, amount: 5_000 }));
check("MOD-5", "Exempted sender's transfer succeeds despite the lock", r.ok, r.error || r.txHash);

console.log("\n==> RemoveModule -- normal operation resumes for everyone...");
r = await execOrFail(ownerS, owner.address, T.compliance, removeModuleMsg({ module: tl.contractAddress }), [], "RemoveModule");
const modulesAfterRemove = await q(query, T.compliance, complianceModulesQuery());
check("MOD-6", "Hub reports zero modules registered", (modulesAfterRemove.modules?.length ?? -1) === 0, JSON.stringify(modulesAfterRemove));

console.log("\n==> SetToken -- bind the real token so settlement callbacks can't be spoofed...");
r = await execOrFail(ownerS, owner.address, T.compliance, setTokenMsg(T.token), [], "SetToken");
const cfgAfterBind = await q(query, T.compliance, complianceConfigQuery());
check("MOD-7", "Hub config reports the bound token", cfgAfterBind.token === T.token, JSON.stringify(cfgAfterBind));

console.log("==> A non-token sender calling Created directly on the hub must now be rejected...");
r = await exec(investorS, investor.address, T.compliance, { created: { to: investor.address, amount: "1" } });
check("MOD-8", "Spoofed settlement callback rejected (Unauthorized)", errHas(r, "unauthorized"), r.error || "unexpectedly ok");

console.log("==> ...but the real token contract's own mint (which fires the same callback) still works normally...");
r = await execOrFail(issuerS, issuer.address, T.token, mintMsg({ recipient: investor.address, amount: 1000 }), [], "post-bind mint");
check("MOD-9", "Legitimate token-driven settlement still works after binding", r.ok, r.error || r.txHash);

summary();
