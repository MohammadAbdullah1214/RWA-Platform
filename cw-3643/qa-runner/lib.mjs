// Shared helpers for the CW-3643 T-REX + modular-compliance onchain QA runner.
// Uses the same CosmJS stack the frontend ships with (@cosmjs/cosmwasm-stargate).
import { CosmWasmClient, SigningCosmWasmClient } from "@cosmjs/cosmwasm-stargate";
import { DirectSecp256k1HdWallet } from "@cosmjs/proto-signing";
import { GasPrice } from "@cosmjs/stargate";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(HERE, "out");
const RUNTIME_WALLETS_PATH = join(OUT_DIR, "runtime-wallets.json");
const GAS_PRICE = GasPrice.fromString("0.025uzig");
const GAS_ADJUST = 1.4;
const DEFAULT_FALLBACK_RPCS = [
  "https://public-zigchain-testnet-rpc.numia.xyz:443",
  "https://rpc.zig-test-2.zigchain.io",
];
// Roles the runner is allowed to auto-generate an ephemeral wallet for when no
// mnemonic is configured. `owner` is the exception: fund it yourself (it's the
// factory admin / contract owner / module owner for everything this runner
// deploys), then the other roles self-fund from it via ensureBalances().
const AUTO_PERSIST_WALLETS = new Set(["owner", "issuer", "investor", "investor2"]);

export function loadConfig() {
  const path = join(HERE, "wallets.json");
  if (!existsSync(path)) {
    throw new Error("qa-runner/wallets.json not found. Copy wallets.example.json to wallets.json first.");
  }
  const cfg = JSON.parse(readFileSync(path, "utf8"));
  const runtimeWallets = readJsonIfExists(RUNTIME_WALLETS_PATH);
  cfg.wallets = { ...(cfg.wallets || {}), ...(runtimeWallets?.wallets || {}) };
  cfg.runtimeWalletsPath = RUNTIME_WALLETS_PATH;
  cfg.rpc = process.env.QA_RPC || cfg.rpc;
  cfg.chainId = process.env.QA_CHAIN_ID || cfg.chainId || "zig-test-2";
  cfg.__rpcUrls = rpcUrls(cfg);
  cfg.__rpcIndex = 0;
  return cfg;
}

export function outPath(name) {
  return join(OUT_DIR, name);
}

export function saveOut(name, data) {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(outPath(name), JSON.stringify(data, null, 2));
}

export function loadOut(name) {
  const p = outPath(name);
  if (!existsSync(p)) {
    throw new Error(`qa-runner/out/${name} not found. Run the earlier phase(s) first.`);
  }
  return JSON.parse(readFileSync(p, "utf8"));
}

export async function queryClient(cfg) {
  return new FailoverCosmWasmClient(cfg);
}

/**
 * Returns { name, address, hd, ephemeral } for a wallet by key.
 * Missing/placeholder mnemonics for roles in AUTO_PERSIST_WALLETS are replaced
 * with a fresh in-memory wallet, persisted to out/runtime-wallets.json so
 * re-runs reuse the same address instead of minting a new one every time.
 */
export async function wallet(cfg, name, options = {}) {
  const envMnemonic = process.env[`QA_${String(name).toUpperCase()}_MNEMONIC`];
  const mnemonic = envMnemonic || cfg.wallets?.[name];
  let hd;
  let ephemeral = false;
  if (isMissingMnemonic(mnemonic)) {
    if (!options.allowEphemeral && !AUTO_PERSIST_WALLETS.has(String(name))) return null;
    hd = await DirectSecp256k1HdWallet.generate(24, { prefix: "zig" });
    ephemeral = true;
    if (options.persist !== false && AUTO_PERSIST_WALLETS.has(String(name))) {
      persistRuntimeWallet(cfg, name, hd.mnemonic);
    }
  } else {
    hd = await DirectSecp256k1HdWallet.fromMnemonic(mnemonic, { prefix: "zig" });
  }
  const [acct] = await hd.getAccounts();
  return { name, address: acct.address, hd, ephemeral };
}

export async function signerFor(cfg, w) {
  return new FailoverSigningCosmWasmClient(cfg, w.hd);
}

export async function balance(client, address, denom) {
  const c = await client.getBalance(address, denom);
  return BigInt(c.amount);
}

export async function q(client, contract, msg) {
  return client.queryContractSmart(contract, msg);
}

/** Current chain time (unix seconds) from the latest block header. */
export const chainNow = async (client) =>
  Math.floor(Date.parse((await client.getBlock()).header.time) / 1000);

/**
 * Execute with auto gas; returns { ok, txHash, error, raw }. Never throws —
 * records the result so phase scripts can assert on failure paths too.
 *
 * Retries on account-sequence mismatches (the dominant flake on a multi-RPC
 * testnet): a rejected tx due to sequence mismatch is NOT included onchain, so
 * re-signing with a fresh sequence (after hopping RPC + a short backoff) is
 * safe and cannot double-execute.
 */
export async function exec(signer, sender, contract, msg, funds = [], memo = "") {
  const maxAttempts = 6;
  let lastError = "exec not attempted";
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await signer.execute(sender, contract, msg, GAS_ADJUST, memo, funds);
      return { ok: true, txHash: res.transactionHash, raw: res };
    } catch (e) {
      lastError = (e?.message || String(e)).split("\n")[0];
      if (isSequenceMismatchError(e) && attempt < maxAttempts - 1) {
        if (typeof signer.forceRotate === "function") signer.forceRotate(e);
        await sleep(1500 * (attempt + 1));
        continue;
      }
      return { ok: false, error: lastError };
    }
  }
  return { ok: false, error: lastError };
}

/** Execute and assert success. Throws if the transaction fails — use for setup steps. */
export async function execOrFail(signer, sender, contract, msg, funds = [], memo = "") {
  const r = await exec(signer, sender, contract, msg, funds, memo);
  if (!r.ok) {
    throw new Error(`[execOrFail] ${memo || JSON.stringify(msg).slice(0, 80)}: ${r.error}`);
  }
  return r;
}

/** Instantiate with auto gas; returns { contractAddress, txHash }. */
export async function inst(signer, sender, codeId, msg, label, adminAddr) {
  const res = await signer.instantiate(sender, codeId, msg, label, GAS_ADJUST, {
    admin: adminAddr || sender,
  });
  return { contractAddress: res.contractAddress, txHash: res.transactionHash };
}

/**
 * Fund a wallet from `fundingWallet` if its balance is below requiredAmount.
 * Prevents silent tx failures when wallets are depleted from prior QA runs.
 */
export async function fundIfNeeded(cfg, query, fundingWallet, targetWallet, requiredAmount, topUpTo) {
  const denom = cfg.denom;
  const current = await balance(query, targetWallet.address, denom);
  if (current >= requiredAmount) {
    console.log(`   ${targetWallet.name}: balance=${zig(current)} ZIG (sufficient)`);
    return current;
  }
  const sendAmount = topUpTo != null ? BigInt(topUpTo) : requiredAmount * 2n;
  console.log(`   ${targetWallet.name}: balance=${zig(current)} ZIG < required ${zig(requiredAmount)} ZIG.`);
  console.log(`     sending ${zig(sendAmount)} ZIG from ${fundingWallet.name} (${fundingWallet.address})...`);
  const funder = await signerFor(cfg, fundingWallet);
  await funder.sendTokens(fundingWallet.address, targetWallet.address, [{ denom, amount: String(sendAmount) }]);
  const newBal = await balance(query, targetWallet.address, denom);
  console.log(`     new balance=${zig(newBal)} ZIG`);
  return newBal;
}

export async function ensureBalances(cfg, query, fundingWallet, entries) {
  for (const entry of entries) {
    if (!entry?.wallet) continue;
    await fundIfNeeded(
      cfg, query, fundingWallet, entry.wallet,
      BigInt(entry.requiredAmount),
      entry.topUpTo == null ? undefined : BigInt(entry.topUpTo)
    );
  }
}

function rpcUrls(cfg) {
  const configured = Array.isArray(cfg.rpcs) ? cfg.rpcs : [cfg.rpc];
  const envUrls = (process.env.QA_RPC_URLS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return [...new Set([...configured, ...envUrls, ...DEFAULT_FALLBACK_RPCS].filter(Boolean))];
}

function readJsonIfExists(path) {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

function isMissingMnemonic(mnemonic) {
  return !mnemonic || String(mnemonic).startsWith("<");
}

function persistRuntimeWallet(cfg, name, mnemonic) {
  mkdirSync(OUT_DIR, { recursive: true });
  const existing = readJsonIfExists(cfg?.runtimeWalletsPath || RUNTIME_WALLETS_PATH) || { wallets: {} };
  if (existing.wallets?.[name] === mnemonic) return;
  const next = {
    generated_at: new Date().toISOString(),
    wallets: { ...(existing.wallets || {}), [name]: mnemonic },
  };
  writeFileSync(cfg?.runtimeWalletsPath || RUNTIME_WALLETS_PATH, JSON.stringify(next, null, 2));
  cfg.wallets ||= {};
  cfg.wallets[name] = mnemonic;
  console.warn(`   auto-generated QA wallet for ${name} and saved it to qa-runner/out/runtime-wallets.json`);
}

function activeRpc(cfg) {
  cfg.__rpcUrls ||= rpcUrls(cfg);
  cfg.__rpcIndex ||= 0;
  return cfg.__rpcUrls[cfg.__rpcIndex];
}

function isTransientRpcError(error) {
  const message = `${error?.message || ""} ${error?.cause?.status || ""} ${error?.cause?.body || ""}`.toLowerCase();
  return [
    "bad status on response", "bad gateway", "gateway timeout", "service unavailable",
    "cloudflare", "fetch failed", "econnreset", "etimedout", "socket hang up",
  ].some((needle) => message.includes(needle));
}

function rotateRpc(cfg, error) {
  const urls = cfg.__rpcUrls || rpcUrls(cfg);
  if (urls.length < 2) return false;
  const previous = activeRpc(cfg);
  cfg.__rpcIndex = ((cfg.__rpcIndex || 0) + 1) % urls.length;
  const next = activeRpc(cfg);
  console.warn(`   rpc failover: ${previous} -> ${next} (${error?.message || error})`);
  return true;
}

class FailoverCosmWasmClient {
  constructor(cfg) {
    this.cfg = cfg;
    this.clients = new Map();
  }
  async client() {
    const rpc = activeRpc(this.cfg);
    if (!this.clients.has(rpc)) this.clients.set(rpc, CosmWasmClient.connect(rpc));
    return this.clients.get(rpc);
  }
  async call(method, ...args) {
    const attempts = this.cfg.__rpcUrls?.length || 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        const client = await this.client();
        return await client[method](...args);
      } catch (error) {
        if (!isTransientRpcError(error) || attempt === attempts - 1 || !rotateRpc(this.cfg, error)) throw error;
      }
    }
  }
  getHeight() { return this.call("getHeight"); }
  getBlock(height) { return height === undefined ? this.call("getBlock") : this.call("getBlock", height); }
  getBalance(address, denom) { return this.call("getBalance", address, denom); }
  getCodeDetails(codeId) { return this.call("getCodeDetails", codeId); }
  getContract(address) { return this.call("getContract", address); }
  queryContractSmart(contract, msg) { return this.call("queryContractSmart", contract, msg); }
}

class FailoverSigningCosmWasmClient {
  constructor(cfg, hd) {
    this.cfg = cfg;
    this.hd = hd;
    this.clients = new Map();
  }
  async client() {
    const rpc = activeRpc(this.cfg);
    if (!this.clients.has(rpc)) {
      this.clients.set(rpc, SigningCosmWasmClient.connectWithSigner(rpc, this.hd, { gasPrice: GAS_PRICE }));
    }
    return this.clients.get(rpc);
  }
  async call(method, ...args) {
    const attempts = this.cfg.__rpcUrls?.length || 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        const client = await this.client();
        return await client[method](...args);
      } catch (error) {
        if (!isTransientRpcError(error) || attempt === attempts - 1 || !rotateRpc(this.cfg, error)) throw error;
      }
    }
  }
  /** Force a hop to the next RPC node after a sequence mismatch. */
  forceRotate(error) {
    return rotateRpc(this.cfg, error || new Error("account sequence mismatch — rotating node"));
  }
  execute(...args) { return this.call("execute", ...args); }
  upload(...args) { return this.call("upload", ...args); }
  instantiate(...args) { return this.call("instantiate", ...args); }
  sendTokens(senderAddress, recipientAddress, amount) {
    return this.call("sendTokens", senderAddress, recipientAddress, amount, GAS_ADJUST);
  }
}

export const zig = (uzig) => (Number(uzig) / 1e6).toFixed(6);
export const toUzig = (zigAmt) => String(Math.round(Number(zigAmt) * 1e6));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function waitForValue(fetcher, predicate, options = {}) {
  const attempts = options.attempts ?? 8;
  const delayMs = options.delayMs ?? 1500;
  let value = await fetcher();
  for (let i = 0; i < attempts && !predicate(value); i++) {
    await sleep(delayMs);
    value = await fetcher();
  }
  return value;
}

function isSequenceMismatchError(error) {
  return /account sequence mismatch|incorrect account sequence/i.test(`${error?.message || error || ""}`);
}

/** True if the (failed) result's error message contains any of the needles (case-insensitive). */
export function errHas(r, ...needles) {
  if (r.ok) return false;
  const normalize = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const e = normalize(r.error);
  return needles.some((n) => e.includes(normalize(n)));
}

let _passes = 0, _fails = 0;
export function check(id, desc, passed, detail = "") {
  const mark = passed ? "PASS" : "FAIL";
  if (passed) _passes++; else _fails++;
  console.log(`${mark}  ${id}  ${desc}${detail ? "  --  " + detail : ""}`);
  return passed;
}
export function summary() {
  console.log(`\n==== ${_passes} passed, ${_fails} failed ====`);
  if (_fails > 0) process.exitCode = 1;
}
