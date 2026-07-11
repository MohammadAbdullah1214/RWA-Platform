// Read-only state inspector. Usage: node inspect.mjs
import { loadConfig, queryClient, wallet, balance, q, zig, loadOut } from "./lib.mjs";
import { complianceConfigQuery, complianceModulesQuery, balanceQuery, isVerifiedQuery } from "./trex.mjs";

const cfg = loadConfig();
const client = await queryClient(cfg);

console.log("chain height:", await client.getHeight());

for (const name of ["owner", "issuer", "investor", "investor2"]) {
  const w = await wallet(cfg, name);
  if (!w) { console.log(`wallet ${name}: (not configured)`); continue; }
  const bal = await balance(client, w.address, cfg.denom);
  console.log(`wallet ${name}: ${w.address}  balance=${zig(bal)} ZIG`);
}

let T;
try {
  T = loadOut("token.json");
} catch {
  console.log("\nno out/token.json yet -- run `npm run setup` first.");
  process.exit(0);
}

console.log("\ntoken suite:", JSON.stringify(T, null, 2));

const investor = await wallet(cfg, "investor");
const investor2 = await wallet(cfg, "investor2");
if (investor) {
  console.log(`\ninvestor verified:  ${JSON.stringify(await q(client, T.identity_registry, isVerifiedQuery(investor.address)))}`);
  console.log(`investor balance:   ${await q(client, T.token, balanceQuery(investor.address))}`);
}
if (investor2) {
  console.log(`investor2 verified: ${JSON.stringify(await q(client, T.identity_registry, isVerifiedQuery(investor2.address)))}`);
  console.log(`investor2 balance:  ${await q(client, T.token, balanceQuery(investor2.address))}`);
}

console.log("\ncompliance config:", JSON.stringify(await q(client, T.compliance, complianceConfigQuery())));
console.log("compliance modules:", JSON.stringify(await q(client, T.compliance, complianceModulesQuery())));
