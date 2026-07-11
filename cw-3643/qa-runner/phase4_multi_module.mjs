// Phase 4: module COMPOSITION, live -- two modules not yet exercised live
// (max_holders_module + conditional_transfer_module) registered on the same
// hub at once, driving a real token Transfer, mirroring
// contracts/compliance_contract/tests/multi_module_composition.rs but against
// deployed bytecode instead of cw-multi-test. Reads out/token.json.
import {
  loadConfig, queryClient, wallet, signerFor, exec, execOrFail, inst, q,
  check, summary, loadOut, errHas,
} from "./lib.mjs";
import {
  addModuleMsg, removeModuleMsg, complianceModulesQuery, transferMsg, balanceQuery,
  conditionalTransferInitMsg, approveTransferMsg, maxHoldersInitMsg, bootstrapBalancesMsg,
} from "./trex.mjs";

const cfg = loadConfig();
const query = await queryClient(cfg);
const T = loadOut("token.json");

const owner = await wallet(cfg, "owner");
const investor = await wallet(cfg, "investor");
const investor2 = await wallet(cfg, "investor2");
const ownerS = await signerFor(cfg, owner);
const investorS = await signerFor(cfg, investor);

const investorBal = await q(query, T.token, balanceQuery(investor.address));
const investor2Bal = await q(query, T.token, balanceQuery(investor2.address));
console.log(`current balances: investor=${investorBal} investor2=${investor2Bal}`);

console.log("\n==> Deploying max_holders_module (cap=2, bootstrapped to today's 2 existing holders)...");
const mh = await inst(
  ownerS, owner.address, cfg.codeIds.max_holders_module,
  maxHoldersInitMsg({ owner: owner.address, complianceHub: T.compliance, maxHolders: 2 }),
  "qa-max-holders"
);
check("MULTI-1", "max_holders_module deployed", !!mh.contractAddress, mh.contractAddress);
await execOrFail(
  ownerS, owner.address, mh.contractAddress,
  bootstrapBalancesMsg([[investor.address, investorBal], [investor2.address, investor2Bal]]),
  [], "bootstrap holder balances"
);

console.log("==> Deploying conditional_transfer_module (requires pre-approval for every transfer)...");
const ct = await inst(
  ownerS, owner.address, cfg.codeIds.conditional_transfer_module,
  conditionalTransferInitMsg({ owner: owner.address, complianceHub: T.compliance }),
  "qa-conditional-transfer"
);
check("MULTI-2", "conditional_transfer_module deployed", !!ct.contractAddress, ct.contractAddress);

console.log("==> Registering both modules on the hub...");
await execOrFail(ownerS, owner.address, T.compliance, addModuleMsg({ module: mh.contractAddress, name: "max_holders" }), [], "AddModule max_holders");
await execOrFail(ownerS, owner.address, T.compliance, addModuleMsg({ module: ct.contractAddress, name: "conditional_transfer" }), [], "AddModule conditional_transfer");
const modules = await q(query, T.compliance, complianceModulesQuery());
check("MULTI-3", "Hub reports both modules registered", (modules.modules?.length ?? 0) === 2, JSON.stringify(modules));

console.log("\n==> Transfer investor -> investor2 with no pre-approval -- max_holders allows (no new holder) but conditional_transfer must deny...");
let r = await exec(investorS, investor.address, T.token, transferMsg({ recipient: investor2.address, amount: 5000 }));
check(
  "MULTI-4", "Unapproved transfer rejected by conditional_transfer despite max_holders allowing it",
  errHas(r, "not been pre-approved") || errHas(r, "NotCompliant"),
  r.error || "unexpectedly ok"
);

console.log("==> ApproveTransfer(investor -> investor2, 5000) on conditional_transfer_module...");
await execOrFail(ownerS, owner.address, ct.contractAddress, approveTransferMsg({ from: investor.address, to: investor2.address, amount: 5000 }), [], "ApproveTransfer");

console.log("==> Retry the same transfer -- both modules now allow it...");
r = await execOrFail(investorS, investor.address, T.token, transferMsg({ recipient: investor2.address, amount: 5000 }), [], "approved transfer");
const investorBalAfter = await q(query, T.token, balanceQuery(investor.address));
check("MULTI-5", "Pre-approved transfer succeeds with both modules registered", r.ok && investorBalAfter === String(BigInt(investorBal) - 5000n), `investor=${investorBalAfter} tx=${r.txHash}`);

console.log("\n==> Cleanup: RemoveModule both, confirm hub is back to zero modules...");
await execOrFail(ownerS, owner.address, T.compliance, removeModuleMsg({ module: mh.contractAddress }), [], "RemoveModule max_holders");
await execOrFail(ownerS, owner.address, T.compliance, removeModuleMsg({ module: ct.contractAddress }), [], "RemoveModule conditional_transfer");
const modulesAfter = await q(query, T.compliance, complianceModulesQuery());
check("MULTI-6", "Hub reports zero modules after cleanup", (modulesAfter.modules?.length ?? -1) === 0, JSON.stringify(modulesAfter));

summary();
