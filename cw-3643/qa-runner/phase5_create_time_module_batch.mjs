// Phase 5: proves the specific logic added to the frontend's "Create New
// Asset Token" -> Compliance Modules flow (frontend/src/app/owner/page.tsx,
// "Step 6"): deploying and registering *multiple modules of the same type*
// in one batch, back to back, without a hub-registration name collision.
//
// The hub's AddModule rejects a name that's already registered
// (contracts/compliance_contract/src/contract.rs: MODULE_NAMES.has(name)
// check), so naming both modules "time_lock" would make the second
// AddModule call fail. getAutoModuleName (ported from
// frontend/src/lib/compliance-module-options.ts, see trex.mjs) disambiguates
// with a numeric suffix -- this phase runs that exact algorithm against a
// real hub to prove it actually avoids the collision, not just in theory.
import {
  loadConfig, queryClient, wallet, signerFor, execOrFail, inst, q,
  check, summary, loadOut,
} from "./lib.mjs";
import {
  timeLockInitMsg, addModuleMsg, removeModuleMsg, complianceModulesQuery, getAutoModuleName,
} from "./trex.mjs";

const cfg = loadConfig();
const query = await queryClient(cfg);
const T = loadOut("token.json");

const owner = await wallet(cfg, "owner");
const ownerS = await signerFor(cfg, owner);

const before = await q(query, T.compliance, complianceModulesQuery());
check("BATCH-0", "Starting from a known module set", Array.isArray(before.modules), JSON.stringify(before.modules));

// Mirrors the frontend loop exactly: deploy, compute the auto name against
// what's been registered *so far in this batch*, AddModule, track it, repeat.
const registeredSoFar = [...before.modules];
const deployed = [];

for (let i = 0; i < 2; i++) {
  const now = Math.floor(Date.now() / 1000);
  const module = await inst(
    ownerS, owner.address, cfg.codeIds.time_lock_module,
    timeLockInitMsg({ owner: owner.address, complianceHub: T.compliance, unlockTime: now + 600 }),
    `qa-batch-time-lock-${i}`
  );
  check(`BATCH-${i}-deploy`, `time_lock_module #${i + 1} deployed`, !!module.contractAddress, module.contractAddress);

  const name = getAutoModuleName("time_lock_module", registeredSoFar);
  const r = await execOrFail(ownerS, owner.address, T.compliance, addModuleMsg({ module: module.contractAddress, name }), [], `AddModule ${name}`);
  check(`BATCH-${i}-register`, `Registered as "${name}" with no name collision`, r.ok, r.txHash);

  registeredSoFar.push({ address: module.contractAddress, name });
  deployed.push({ address: module.contractAddress, name });
}

check(
  "BATCH-NAMES",
  'Two same-type modules got distinct auto-generated names ("time_lock", "time_lock_2")',
  deployed[0].name === "time_lock" && deployed[1].name === "time_lock_2",
  `${deployed[0].name}, ${deployed[1].name}`
);

const after = await q(query, T.compliance, complianceModulesQuery());
const afterNames = after.modules.map((m) => m.name).sort();
const expectedNames = [...before.modules.map((m) => m.name), "time_lock", "time_lock_2"].sort();
check(
  "BATCH-HUB-STATE",
  "Hub's Modules query reflects both, no overwrite/collision",
  JSON.stringify(afterNames) === JSON.stringify(expectedNames),
  JSON.stringify(afterNames)
);

// Cleanup -- leave the hub as we found it so this phase is re-runnable.
for (const m of deployed) {
  await execOrFail(ownerS, owner.address, T.compliance, removeModuleMsg({ module: m.address }), [], `RemoveModule ${m.name}`);
}
const cleaned = await q(query, T.compliance, complianceModulesQuery());
check(
  "BATCH-CLEANUP",
  "Hub restored to its original module set",
  JSON.stringify(cleaned.modules.map((m) => m.name).sort()) === JSON.stringify(before.modules.map((m) => m.name).sort()),
  JSON.stringify(cleaned.modules)
);

summary();
