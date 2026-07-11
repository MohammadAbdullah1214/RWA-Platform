// Phase 2: mint + compliant/non-compliant transfer checks on the real token
// contract (not just the hub's CanTransfer query -- this exercises the whole
// check_compliance() path token-side). Reads out/token.json + out/identity.json.
import { DirectSecp256k1HdWallet } from "@cosmjs/proto-signing";
import {
  loadConfig, queryClient, wallet, signerFor, exec, execOrFail, q,
  check, summary, loadOut, errHas, zig,
} from "./lib.mjs";
import { mintMsg, transferMsg, balanceQuery } from "./trex.mjs";

const cfg = loadConfig();
const query = await queryClient(cfg);
const T = loadOut("token.json");

const issuer = await wallet(cfg, "issuer");
const investor = await wallet(cfg, "investor");
const investor2 = await wallet(cfg, "investor2");
const issuerS = await signerFor(cfg, issuer);
const investorS = await signerFor(cfg, investor);

const MINT_AMOUNT = 1_000_000; // 1 token at 6 decimals

console.log(`==> Minting ${MINT_AMOUNT} to investor (${investor.address})...`);
const mintR = await execOrFail(issuerS, issuer.address, T.token, mintMsg({ recipient: investor.address, amount: MINT_AMOUNT }), [], "QA mint");
const bal = await q(query, T.token, balanceQuery(investor.address));
check("TX-1", "Mint credits investor balance", bal === String(MINT_AMOUNT), `balance=${bal} tx=${mintR.txHash}`);

console.log("\n==> Transfer to an unregistered (non-KYC) wallet -- must be rejected...");
const stranger = await DirectSecp256k1HdWallet.generate(24, { prefix: "zig" });
const [strangerAcct] = await stranger.getAccounts();
let r = await exec(investorS, investor.address, T.token, transferMsg({ recipient: strangerAcct.address, amount: 1000 }));
check("TX-2", "Transfer to non-verified wallet rejected", errHas(r, "NotCompliant") || errHas(r, "not verified") || !r.ok, r.error || "unexpectedly ok");

console.log("\n==> Transfer between two verified investors -- must succeed...");
r = await execOrFail(investorS, investor.address, T.token, transferMsg({ recipient: investor2.address, amount: 250_000 }), [], "QA compliant transfer");
const investorBalAfter = await q(query, T.token, balanceQuery(investor.address));
const investor2BalAfter = await q(query, T.token, balanceQuery(investor2.address));
check(
  "TX-3", "Compliant transfer moves balance investor -> investor2",
  investorBalAfter === "750000" && investor2BalAfter === "250000",
  `investor=${investorBalAfter} investor2=${investor2BalAfter} tx=${r.txHash}`
);

console.log(`\ninvestor balance:  ${zig(investorBalAfter)} tokens (raw units)`);
console.log(`investor2 balance: ${zig(investor2BalAfter)} tokens (raw units)`);
summary();
