# Fresh Deployment Guide (2026-07-11, v2)

A complete, fresh instance of the T-REX suite was redeployed on ZigChain testnet (zig-test-2),
with **every code ID matching the current source tree** — including the fixed compliance hub
(module-consulting `CanTransfer` on both Transfer *and* Mint, plus `SetToken` callback auth)
and the 5 compliance modules. The frontend (`frontend/src/config/contracts.ts`,
`frontend/.env.local`) has already been updated to point at this deployment. Full
address/code-ID record: `fresh_deployment_2026.env`.

> **This supersedes the 2026-07-10 deployment.** That deployment's `execute_mint` never
> consulted the compliance hub at all, so a registered module's cap (e.g. `max_holders_module`)
> could be silently bypassed by minting — reported live after minting a 3rd holder into an asset
> capped at 2. Rather than migrate MPRE/GOLD in place, this is a **full fresh redeploy** on the
> fixed code (`compliance` **2434**, `token` **2436**) — new addresses throughout, listed below
> and in `fresh_deployment_2026.env`. The old MPRE/GOLD/Pikachu/BULB instances still exist
> on-chain but are now deprecated/orphaned; don't mint or transfer on them, they still have the
> bug. See `CHANGELOG.md` "Unreleased" for the full audit of what else was checked (every
> execute handler that moves a balance was re-verified against every registered-module code
> path, not just the one that was reported) and `qa-runner/README.md` for live proof (8 phases,
> 66 checks, including phase6 which reproduces the original bug and confirms it's fixed, and
> phase7 which drives a full 7-wallet role-separation flow: distinct issuer/KYC/AML/investor
> wallets, minting and whitelisting authority transferred independently, and the 3rd investor's
> mint denied by the same holder cap).

## What's already done (by me, using `test-wallet` — the only chain-upload-authorized,
## factory-deployer wallet available)

| Step | Status |
|---|---|
| Fresh IdentityRegistryStorage deployed, `owner` = your OWNER wallet | ✅ |
| Fresh TREXFactory deployed, pinned to `token_code_id = 2436` / `compliance_code_id = 2434` (fixed code) | ✅ |
| MPRE (asset_id 1) created via factory — CTR/TIR/IR/Compliance/Token all wired | ✅ |
| GOLD (asset_id 2) created via factory — CTR/TIR/IR/Compliance/Token all wired | ✅ |
| Both compliance instances confirmed running code 2434 (Transfer *and* Mint gating) | ✅ |
| Factory + all 10 of MPRE/GOLD's sub-contracts (CTR/TIR/IR/Compliance/Token × 2) had their **wasm-level contract admin** transferred from test-wallet → your OWNER wallet, confirmed by querying `contract_info.admin` on each address — not just the factory's internal business-logic admin. (The 2026-07-10 deployment got this wrong: the admin transfer happened *after* token creation, so MPRE/GOLD's own sub-contracts kept test-wallet as their wasm-level admin, meaning *you* couldn't actually have migrated them even though the old guide implied you could. Fixed this time.) | ✅ |
| Factory's internal `config.admin` (authorizes `CreateToken`/`UpdateConfig`) transferred from test-wallet → your OWNER wallet | ✅ |
| OnchainID + KYC claim (topic 1) for INVESTOR1/INVESTOR2 — reused as-is from the old deployment (identity is independent of which token/factory it's registered against) | ✅ |

## What's still pending — needs YOUR wallets (you confirmed you still hold these keys)

`AddIssuer`, `update_issuer`, `RegisterIdentity`, and the AML/ABL claims are all gated to
addresses only you control (`OWNER`, `ASSET1_ISSUER`, `ASSET2_ISSUER`, `AML_PROVIDER`,
`ABL_PROVIDER`) — `trex_factory`'s `admin` is hardcoded to whoever signs its `Instantiate`
call, and per-token `default_owner`/`default_issuer` are likewise fixed at creation time, so I
cannot sign these myself. These are **exactly the same steps the frontend's own "Create New
Asset Token" flow automates for brand-new assets** (see `frontend/src/app/owner/page.tsx`,
`handleCreateToken`) — since MPRE/GOLD were created directly via CLI (to preserve the existing
names/addresses precisely), you need to run the equivalent steps once, either via raw CLI below
or via the frontend UI (§ "Frontend UI walkthrough").

Source the deployment record first: `source fresh_deployment_2026.env`

### 1. Add trusted issuers to each TIR (signed by `$OWNER`)

```bash
# MPRE: KYC (topic 1) + AML (topic 2)
zigchaind tx wasm execute $ASSET1_TIR '{"add_issuer":{"issuer":"'$KYC_PROVIDER'","topics":[1]}}' \
  --from owner_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
zigchaind tx wasm execute $ASSET1_TIR '{"add_issuer":{"issuer":"'$AML_PROVIDER'","topics":[2]}}' \
  --from owner_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y

# GOLD: KYC (1) + AML (2) + ABL (5)
zigchaind tx wasm execute $ASSET2_TIR '{"add_issuer":{"issuer":"'$KYC_PROVIDER'","topics":[1]}}' \
  --from owner_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
zigchaind tx wasm execute $ASSET2_TIR '{"add_issuer":{"issuer":"'$AML_PROVIDER'","topics":[2]}}' \
  --from owner_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
zigchaind tx wasm execute $ASSET2_TIR '{"add_issuer":{"issuer":"'$ABL_PROVIDER'","topics":[5]}}' \
  --from owner_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
```
**Verify:**
```bash
zigchaind query wasm contract-state smart $ASSET1_TIR '{"all_issuers":{}}' --node $NODE -o json
# Expected: 2 issuers (KYC_PROVIDER topic [1], AML_PROVIDER topic [2])
zigchaind query wasm contract-state smart $ASSET2_TIR '{"all_issuers":{}}' --node $NODE -o json
# Expected: 3 issuers (KYC [1], AML [2], ABL [5])
```

### 2. Bind each IR to the shared IRS (signed by `$OWNER` — optional but matches the platform's usual pattern; not strictly required since RegisterIdentity below works locally per-IR either way)

```bash
zigchaind tx wasm execute $IDENTITY_REGISTRY_STORAGE '{"bind_identity_registry":{"registry":"'$ASSET1_IR'"}}' \
  --from owner_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
zigchaind tx wasm execute $IDENTITY_REGISTRY_STORAGE '{"bind_identity_registry":{"registry":"'$ASSET2_IR'"}}' \
  --from owner_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
```
**Verify:**
```bash
zigchaind query wasm contract-state smart $IDENTITY_REGISTRY_STORAGE '{"linked_registries":{}}' --node $NODE -o json
# Expected: {"data": {"registries": ["<ASSET1_IR>", "<ASSET2_IR>"]}}
```

### 3. Transfer minting authority to each asset's legal owner (signed by `$OWNER`, the current issuer)

```bash
zigchaind tx wasm execute $ASSET1_TOKEN '{"update_issuer":{"issuer":"'$ASSET1_ISSUER'"}}' \
  --from owner_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
zigchaind tx wasm execute $ASSET2_TOKEN '{"update_issuer":{"issuer":"'$ASSET2_ISSUER'"}}' \
  --from owner_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
```
**Verify:**
```bash
zigchaind query wasm contract-state smart $ASSET1_TOKEN '{"roles":{}}' --node $NODE -o json
# Expected: issuer == ASSET1_ISSUER (not OWNER anymore)
```

### 4. Register both investors in each asset's IR (signed by `$OWNER`, the IR owner)

```bash
for IR in $ASSET1_IR $ASSET2_IR; do
  zigchaind tx wasm execute $IR '{"register_identity":{"wallet":"'$INVESTOR1'","identity_addr":"'$INVESTOR1_IDENTITY'","country":"840"}}' \
    --from owner_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
  sleep 6
  zigchaind tx wasm execute $IR '{"register_identity":{"wallet":"'$INVESTOR2'","identity_addr":"'$INVESTOR2_IDENTITY'","country":"840"}}' \
    --from owner_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
  sleep 6
done
```

### 5. Add AML claims (signed by `$AML_PROVIDER`) and ABL claim (signed by `$ABL_PROVIDER`, GOLD only)

```bash
zigchaind tx wasm execute $INVESTOR1_IDENTITY '{"add_claim":{"topic":2,"issuer":"'$AML_PROVIDER'","data":"AML_VERIFIED"}}' \
  --from aml_provider_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
zigchaind tx wasm execute $INVESTOR2_IDENTITY '{"add_claim":{"topic":2,"issuer":"'$AML_PROVIDER'","data":"AML_VERIFIED"}}' \
  --from aml_provider_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y

# ABL only needed to trade GOLD (requiredTopics = [1,2,5])
zigchaind tx wasm execute $INVESTOR1_IDENTITY '{"add_claim":{"topic":5,"issuer":"'$ABL_PROVIDER'","data":"ABL_VERIFIED"}}' \
  --from abl_provider_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
```
**Verify:**
```bash
zigchaind query wasm contract-state smart $ASSET1_IR '{"is_verified":{"wallet":"'$INVESTOR1'"}}' --node $NODE -o json
# Expected: {"data": {"verified": true, "reason": null}}
```

### 6. Mint tokens (signed by the new issuer, after step 3's transfer)

```bash
zigchaind tx wasm execute $ASSET1_TOKEN '{"mint":{"recipient":"'$INVESTOR1'","amount":"1000000000"}}' \
  --from asset1_issuer_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig -y
zigchaind tx wasm execute $ASSET2_TOKEN '{"mint":{"recipient":"'$INVESTOR1'","amount":"5000000000"}}' \
  --from asset2_issuer_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig -y
```
**Verify:**
```bash
zigchaind query wasm contract-state smart $ASSET1_TOKEN '{"balance":{"address":"'$INVESTOR1'"}}' --node $NODE -o json
# Expected: {"data": "1000000000"}
```

### 7. Test a transfer (signed by `investor1_key`)

```bash
zigchaind tx wasm execute $ASSET1_TOKEN '{"transfer":{"recipient":"'$INVESTOR2'","amount":"100000000"}}' \
  --from investor1_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment 1.4 --gas-prices 0.025uzig -y
# Expected: succeeds (code: 0) once INVESTOR2 also has KYC+AML on Asset 1's IR
```

---

## Frontend UI walkthrough (equivalent to steps 1–7 above)

Once you've run steps 1–6 (or done the equivalent through the UI below), everything is
queryable and testable directly through the frontend.

1. **Connect as OWNER** (`zig1staghs...`) at `/owner`.
   - "Add Trusted Issuer to Multiple Assets" dialog → select MPRE + GOLD → add KYC/AML/ABL
     issuers with their topics. (Covers step 1.)
   - The asset cards show `identity_registry`, `trusted_issuers_registry`, etc. — cross-check
     against `fresh_deployment_2026.env`.
   - **New: "Compliance Modules (optional)" section in the "Create New Asset Token" dialog.**
     This only applies to a *brand-new* asset you create from this dialog — MPRE/GOLD already
     exist, so for those two use the issuer page's Compliance Modules panel instead (step 2
     below). When creating a new asset, click **"+ Add Module"** once per module you want, pick
     its type from the dropdown, and fill in the one field that type needs:

     | Module type (dropdown label) | Field you fill in | Example value to type in | What it does |
     |---|---|---|---|
     | Time Lock | Unlock time (unix seconds) — blank = no lock | `1791820800` (get one quickly with `date -d '+10 minutes' +%s`) | Blocks every transfer until this timestamp |
     | Transfer Window | "Start with the trading window open" checkbox | Leave **unchecked** to start closed (blocks transfers immediately, so you can test opening it), or check it to start open | Blocks transfers while the window is closed |
     | Max Balance | Max balance — blank = unlimited | `1000000000` (1,000 whole tokens at 6 decimals) | Caps how many tokens any single wallet can hold |
     | Max Holders | Max holders — blank = unlimited | `2` (tight enough to actually hit the cap with just INVESTOR1/INVESTOR2 while testing) | Caps the number of distinct non-zero holders |
     | Conditional Transfer | *(no field — nothing to configure at deploy time)* | — | Every transfer needs an explicit from→to→amount pre-approval |

     Unix timestamps: run `date -d '+10 minutes' +%s` (Linux) in a terminal to get "10 minutes
     from now" as a number, or use any epoch-converter site. `date -d '+1 hour' +%s` etc.

     Click **"✕"** next to a row to remove it before submitting. When you click "Create Asset",
     after the token/CTR/TIR/IR/Compliance chain finishes and the issuer-transfer step runs, the
     dialog deploys and registers each module you added, one at a time (6s apart, to avoid
     account-sequence collisions), toasting `Module i/N (<name>) deployed and registered` for
     each. If two modules share a type, the second is auto-named with a numeric suffix (e.g.
     `time_lock`, `time_lock_2`) so the hub's `AddModule` doesn't reject a duplicate name — this
     exact logic is regression-tested live in `qa-runner`'s phase5 (see § Reference). If your
     wallet's signing client isn't ready yet, you'll get a warning toast and the token itself is
     still created — you can add modules afterward from the issuer page's panel (step 2).
2. **Connect as ASSET1_ISSUER** (`zig1m2n9p...`) at `/issuer/1`.
   - "Mint Tokens" card → mint to `$INVESTOR1`. (Covers step 6, MPRE — only works after step 3's
     `update_issuer` transfer has happened, since `only_issuer` gates minting.)
   - **"Compliance Modules" card — full walkthrough** (this is where you'll spend most of your
     time testing the modular-compliance system for MPRE, since it was created before the
     Create-Asset-dialog module flow existed):
     - **Header badges**: `Token bound` / `Token not bound`, `N module(s) registered`, and
       `Hub code ID <id>` (shown green only if it's `2434`, the mint-aware fixed hub — red
       otherwise). **MPRE and GOLD both show green/2434** on this deployment — module caps are
       enforced on Mint as well as Transfer. If you ever see a red badge here, it means you're
       looking at an asset still on the old, deprecated deployment (or a pre-2434 hub) where a
       module's cap can still be silently exceeded by minting.
     - **"Bind token to hub"** button — shown only while `token: not bound`. Click it once; this
       calls `SetToken` so the hub only accepts `Transferred`/`Created`/`Destroyed` settlement
       callbacks from the real token contract (not a spoofed caller). An amber alert
       ("Settlement callbacks are unauthenticated") is shown until you do this.
     - **Tab: "Deploy new module"** — pick a "Module type" from the same 5-option dropdown as
       the Create Asset dialog (same fields as the table above), then click **"Deploy &
       Register"**. The button walks through two visible steps: *"Step 1/2: instantiating the
       module contract..."* then *"Step 2/2: calling AddModule on the compliance hub..."*. When
       it finishes, the module appears as a card above the tabs (see the per-type breakdown
       below).
     - **Tab: "Register existing"** — for a module contract that's already instantiated
       somewhere (e.g. one you deployed via CLI, or are re-attaching after removing it). Fill in:
       - "Existing module address" — e.g. `zig1...` (the module contract's own address, from
         `zigchaind tx wasm instantiate` output or `qa-runner/out/*.json`)
       - "Name on hub" — leave **blank** to auto-detect the type/name from the module's own
         `ModuleInfo` query, or type an explicit name like `time_lock_backup`
       then click "Register existing module".
     - **Tab: "Check compliance"** — a dry-run: fill in
       - "From" — e.g. `$INVESTOR1`'s address
       - "To" — e.g. `$INVESTOR2`'s address
       - "Amount" — e.g. `100000000` (100 tokens at 6 decimals)
       then click "Run check". This calls the hub's `CanTransfer` query directly (no transaction,
       no gas) and shows a green "Transfer allowed" or red "Transfer denied" alert with the
       module's denial reason — use this to confirm a module's current rule *before* attempting
       a real transfer from `/investor`.
     - **Once a module is registered**, its card shows live on-chain state plus the admin
       controls for that specific type:

       | Module type | Live state shown | Admin controls (exact labels) | Example values to type in |
       |---|---|---|---|
       | `max_balance_module` | Max balance, compliance hub | "Max balance" input + **Save limit**; "Tracked balance lookup address" + **Query tracked balance**; "Exempt address" + **Exempt** / **Remove exemption**; "Bootstrap balances" textarea + **Bootstrap balances** (use this when attaching the module to a token that already has live supply, so existing holders aren't wrongly flagged) | Max balance: `500000000`; Tracked balance lookup address: `$INVESTOR1`; Exempt address: `$INVESTOR1`; Bootstrap balances: one `address,amount` pair per line, e.g. `zig1investor1...,761000000` / `zig1investor2...,240000000` |
       | `max_holders_module` | Current holder cap, tracked holders, compliance hub | "Max holders" input + **Save cap**; "Bootstrap balances" textarea + **Bootstrap balances** (required if the token already has live holders) | Max holders: `2`; Bootstrap balances: same `address,amount`-per-line format as above |
       | `time_lock_module` | Unlock time (formatted), compliance hub | "Unlock time (unix seconds)" input (blank clears the lock) + **Save unlock time**; "Exempt address" + **Exempt** / **Remove exemption** | Unlock time: `1791820800` (or `date -d '+10 minutes' +%s`); Exempt address: `$INVESTOR1` |
       | `transfer_window_module` | Window state (Open/Closed), auto-close time, compliance hub | "Close at (unix seconds)" input (blank = stays open indefinitely) + **Open window**; **Close window** (no input needed); "Exempt address" + **Exempt** / **Remove exemption** | Close at: `1791824400` (or `date -d '+1 hour' +%s`, or leave blank to open with no auto-close); Exempt address: `$INVESTOR1` |
       | `conditional_transfer_module` | *(no Config query — an info alert says so)*; live state is just the approval map + exemptions | "Approve from" / "Approve to" / "Approved amount" + **Approve transfer**; **Revoke approval** (uses the same from/to fields); "Lookup from" / "Lookup to" + **Check approval** (shows an "Approved amount: N" badge); "Exempt address" + **Exempt** / **Remove exemption** | Approve from: `$INVESTOR1`; Approve to: `$INVESTOR2`; Approved amount: `100000000`; Lookup from/to: same two addresses; Exempt address: `$INVESTOR1` |

     - **Worked example** (Time Lock, the one already proven live end-to-end in
       `qa-runner`'s phase3): Deploy tab → Module type = "Time Lock" → Unlock time =
       a timestamp ~10 minutes from now → Deploy & Register. Go to `/investor`, try
       transferring MPRE — it should fail with a compliance denial. Come back here, put the
       investor's address in "Exempt address" under the new module's card, click **Exempt**.
       Retry the transfer from `/investor` — it now succeeds despite the lock, because the
       module carves out an exception for that one address. Click **Remove exemption** and
       retry again to confirm it goes back to being blocked.
3. **Connect as ASSET2_ISSUER** (`zig1exqat...`) at `/issuer/2`, same panel/flow as above for
   GOLD (e.g. good asset to try `max_holders_module` + `conditional_transfer_module` together —
   this exact combination is what `qa-runner`'s phase4 proves live on a real hub).
4. **Connect as KYC/AML/ABL provider wallets** at `/claims-provider` — add claims to
   INVESTOR1/INVESTOR2's OnchainIDs (steps 4/5 equivalent, if your `claims-provider` page
   supports registering identities too; otherwise use the CLI for `RegisterIdentity`, which is
   IR-owner-gated and not currently exposed in that page).
5. **Connect as INVESTOR1/INVESTOR2** at `/investor` — check balances, attempt a transfer.

---

## Full verification checklist

Run these against the addresses in `fresh_deployment_2026.env` (`source` it first) to confirm
the whole architecture is wired and working, independent of whether you used the CLI or the UI
for steps 1–7:

- [ ] `zigchaind query wasm contract-state smart $FACTORY_ADDRESS '{"config":{}}'` →
      `admin` == `$OWNER`, `token_code_id` == `2436`, `compliance_code_id` == `2434`
- [ ] `zigchaind query wasm contract-state smart $FACTORY_ADDRESS '{"all_tokens":{}}'` →
      2 tokens, asset_id 1 (MPRE) and 2 (GOLD)
- [ ] `zigchaind query wasm contract-state smart $ASSET1_COMPLIANCE '{"config":{}}'` and
      `$ASSET2_COMPLIANCE` → both report `module_count: 0`, `token: null` (until you bind one)
- [ ] `zigchaind query wasm contract-state smart $ASSET1_TIR '{"all_issuers":{}}'` → 2 issuers
- [ ] `zigchaind query wasm contract-state smart $ASSET2_TIR '{"all_issuers":{}}'` → 3 issuers
- [ ] `zigchaind query wasm contract-state smart $ASSET1_TOKEN '{"roles":{}}'` →
      `issuer` == `$ASSET1_ISSUER`
- [ ] `zigchaind query wasm contract-state smart $ASSET1_IR '{"is_verified":{"wallet":"'$INVESTOR1'"}}'`
      → `verified: true` (needs KYC + AML on Asset 1; ABL not required there)
- [ ] `zigchaind query wasm contract-state smart $ASSET2_IR '{"is_verified":{"wallet":"'$INVESTOR1'"}}'`
      → `verified: true` (needs KYC + AML + ABL on Asset 2)
- [ ] Mint MPRE to INVESTOR1, confirm balance
- [ ] Transfer MPRE INVESTOR1 → INVESTOR2, confirm it succeeds once INVESTOR2 is also verified,
      and fails cleanly before that with a `Not verified` error
- [ ] In the frontend: connect each role wallet in turn, confirm `getUserRole()` correctly
      identifies owner/asset1_issuer/asset2_issuer/kyc_provider/aml_provider/abl_provider
      (`frontend/src/config/contracts.ts`)
- [ ] `/issuer/1` → Compliance Modules card → "Bind token to hub", confirm badge flips to
      `Token bound` (proves `SetToken` / callback-auth hardening is live on this deployment)
- [ ] Deploy tab → "Time Lock" → unlock time a few minutes out → Deploy & Register, then
      confirm a real `/investor` MPRE `Transfer` is blocked while locked, and succeeds again
      after using that module's "Exempt address" + **Exempt** control — this is the live proof
      the fixed hub (2434) actually consults registered modules in `CanTransfer`, not just that
      the fix exists in code
- [ ] On the same hub, Deploy tab → "Max Balance" (or any second type) → Deploy & Register,
      confirm both modules show up under "N module(s) registered" and both are enforced — this
      exercises module *composition* on one hub (mirrors `qa-runner` phase4)
- [ ] Deploy two modules of the *same* type back to back (e.g. two Time Locks) and confirm the
      second auto-registers as `time_lock_2`, not a rejected duplicate name — this exercises the
      exact naming-collision-avoidance logic proven live in `qa-runner` phase5
- [ ] Deploy `max_holders_module` capped at 2 on MPRE's hub, bootstrap it to the asset's current 2
      real holders, then mint to a brand-new 3rd verified wallet — confirm the `Mint` transaction
      now fails with `Not compliant: holder cap 2 reached`, instead of silently succeeding. This
      is the live proof the mint-gating fix is active on this deployment (mirrors `qa-runner`
      phase6, and is the exact scenario originally reported as a bug on the 2026-07-10 deployment)
- [ ] `zigchaind query wasm contract $ASSET1_TOKEN` and `$ASSET1_COMPLIANCE` (also `$ASSET2_*`)
      → `contract_info.admin` == `$OWNER` on all four — confirms these are actually migratable by
      your wallet if a future fix ever needs it (this was silently *not* true on the 2026-07-10
      deployment despite that guide's migration section claiming otherwise — see
      `fresh_deployment_2026.env` for what went wrong there)

---

## Reference

- `fresh_deployment_2026.env` — every address/code-ID from this deployment
- `CHANGELOG.md`, `docs/cw-3643.md` — what changed in the contracts and why
- `COMPLETE_DEPLOYMENT_QUERIES.md` § Phase 9 — the modular-compliance CLI walkthrough this
  guide's module-related steps are drawn from
- `frontend/src/lib/compliance-module-options.ts` — the single source of truth for the 5 module
  types' labels/hints/config fields and the auto-naming logic, shared by both the Create Asset
  dialog (`frontend/src/app/owner/page.tsx`) and the issuer page's Compliance Modules panel
  (`frontend/src/components/trex/compliance-modules-panel.tsx`), so the two flows can't drift
- `qa-runner/` — if you'd rather not touch MPRE/GOLD directly, `qa-runner` deploys its own
  fully independent, fully automated (including all owner-gated steps, since it uses a single
  self-funded wallet for every role) throwaway suite in one command: `make qa-runner` (8 phases,
  66 checks — phase3 proves module gating + `SetToken` live, phase4 proves 2-module composition
  on one hub, phase5 proves the same-type-module auto-naming logic, phase6 proves mint vs
  `max_holders_module` cap gating, phase7 drives a full distinct-wallet-per-role flow (asset
  issuer, separate KYC/AML claim providers, 3 investors) with minting and whitelisting authority
  transferred independently, all against a real hub rather than just by inspection)
