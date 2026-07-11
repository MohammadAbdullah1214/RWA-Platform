# Prompt for Codex: bring the modular-compliance system fully into the frontend

Paste everything below this line into Codex as your task brief. It is self-contained: it does not
assume you have seen any prior conversation about this repo.

---

## 1. What this repo is

This is a CosmWasm implementation of the ERC-3643 ("T-REX") permissioned security-token standard,
deployed on ZigChain (a Cosmos SDK chain). The contract suite lives in `contracts/`, a Next.js/React
demo frontend lives in `frontend/`, and an onchain QA harness lives in `qa-runner/`.

Core contracts (all under `contracts/`, each a separate CosmWasm crate):

- `cw3643-token` — the security token itself (transfer/mint/burn, KYC gating, agent roles).
- `identity_registry` (IR) — per-token registry answering "is this wallet verified?" by checking
  claims via the Trusted Issuers Registry + Claim Topics Registry + the wallet's OnchainID.
- `onchainid` — a self-sovereign identity contract holding signed claims (e.g. KYC, AML).
- `trusted_issuers_registry` (TIR) — which addresses are authorized to issue claims for which topics.
- `claim_topics_registry` (CTR) — which claim topics (1=KYC, 2=AML, etc.) a token requires.
- `identity_registry_storage` (IRS) — an optional shared identity store multiple IRs can bind to
  (a fallback path; not required if you register identities directly on the per-token IR).
- `trex_factory` — deploys one full suite (CTR → TIR → IR → Compliance → Token) per asset via a
  CosmWasm reply chain, and exposes `Token{asset_id}` / `AllTokens{}` queries the frontend already uses.
- `compliance_contract` — the "hub" described below. This and 5 new sibling crates are what changed.

## 2. What just changed (the actual subject of this task)

`compliance_contract` mirrors ERC-3643's `ModularCompliance.sol`: it holds a registry of external
**module** contract addresses (`AddModule`/`RemoveModule`, owner-only) that it (a) notifies after every
settlement via `Transferred`/`Created`/`Destroyed` callbacks, and (b) — as of this change — actually
**consults** before allowing a transfer, via each module's `CanTransfer` query. Previously (bug, now
fixed) the hub registered modules but never queried them for the allow/deny decision, so `AddModule` was
decorative. This is now fixed and live-tested on ZigChain testnet (`qa-runner/`, 40 checks passing).

Five new module contracts were added, each a separate CosmWasm crate under `contracts/`, each
implementing the same wire interface the hub already expected
(`contracts/compliance_contract/src/module.rs`: `ModuleQueryMsg::{CanTransfer, ModuleInfo}` /
`ModuleExecuteMsg::{Transferred, Created, Destroyed}`):

| Crate | What it enforces |
|---|---|
| `max_balance_module` | Caps the max token balance any single wallet may hold |
| `max_holders_module` | Caps the number of distinct token holders |
| `time_lock_module` | Blocks transfers until a configured unlock timestamp |
| `transfer_window_module` | Allows transfers only while a platform-controlled trading window is open |
| `conditional_transfer_module` | Requires per-transfer pre-approval by platform operations |

The hub also gained an optional callback-auth hardening: `SetToken { addr }` (owner-only) binds the
real token contract; once bound, `Transferred`/`Created`/`Destroyed` require `info.sender == token`,
closing a gap where any address could previously call these directly and corrupt module state (e.g. a
module's mirrored balance map). Unbound (`token: null`, the default) preserves old behavior — this is
fully backward compatible, nothing existing breaks if you never call `SetToken`.

**Design intent, in case you're tempted to "simplify" it**: modules are deliberately separate deployed
contracts, not logic folded into `compliance_contract` itself. This matches the real ERC-3643 standard
and lets each deal/asset mix-and-match whichever modules it needs, upgrade one module without touching
the hub or other deals, and keep the hub small and stable. Do not suggest merging them.

Full narrative + rationale: `docs/cw-3643.md` § "Compliance Contract" and § "Wiring a compliance
module", and the root `CHANGELOG.md` "Unreleased" entry. Read those first if anything below is unclear.

### 2.1 Exact message shapes (ground truth — copy these, don't guess)

**Hub** (`contracts/compliance_contract/src/msg.rs`):

```rust
InstantiateMsg { owner: String, identity_registry: Option<String>, token: Option<String> }

ExecuteMsg {
    AddModule { module: String, name: String },
    RemoveModule { module: String },
    SetPerAddressLimit { address: String, limit: Option<Uint128> },   // legacy, pre-existing
    SetAllowedCountries { countries: Option<Vec<String>> },            // legacy, pre-existing
    Transferred { from: String, to: String, amount: Uint128 },
    Created { to: String, amount: Uint128 },
    Destroyed { from: String, amount: Uint128 },
    SetIdentityRegistry { addr: Option<String> },
    SetToken { addr: Option<String> },        // <-- NEW
    UpdateOwner { owner: String },
}

QueryMsg {
    CanTransfer { token: String, from: String, to: String, amount: Uint128 } -> CanTransferResponse,
    Config {} -> ConfigResponse,
    Modules {} -> ModulesResponse,
    ModuleInfo { module: String } -> ModuleInfoResponse,
}

CanTransferResponse { allowed: bool, reason: Option<String> }
ConfigResponse { owner: String, identity_registry: Option<String>, allowed_countries: Option<Vec<String>>, module_count: u32, token: Option<String> }  // <-- token is NEW
ModulesResponse { modules: Vec<ModuleInfo> }          // ModuleInfo { address: String, name: String }
ModuleInfoResponse { info: Option<ModuleInfo> }
```

**Every module's shared interface** (identical across all 5 crates, snake_case on the wire):

```rust
// The hub calls these (module -> hub trust direction: only_hub gated in every module)
ExecuteMsg::Transferred { from: String, to: String, amount: Uint128 }
ExecuteMsg::Created { to: String, amount: Uint128 }
ExecuteMsg::Destroyed { from: String, amount: Uint128 }

// The hub queries this before allowing a transfer
QueryMsg::CanTransfer { from: String, to: String, amount: Uint128 } -> ModuleCanTransferResponse { allowed: bool, reason: Option<String> }
QueryMsg::ModuleInfo {} -> ModuleInfoResponse { name: String, description: Option<String>, version: String }
```

**Per-module additions** (instantiate + admin execute + custom query, exact field names):

```rust
// max_balance_module
InstantiateMsg { owner: String, compliance_hub: String, max_balance: Option<Uint128> }
ExecuteMsg::SetMaxBalance { max_balance: Option<Uint128> }
ExecuteMsg::SetExempt { address: String, exempt: bool }
ExecuteMsg::BootstrapBalances { balances: Vec<(String, Uint128)> }  // seed mirrored balances when attaching to a token with existing supply
ExecuteMsg::UpdateOwner { owner: String }
ExecuteMsg::UpdateHub { compliance_hub: String }
QueryMsg::Config {} -> ConfigResponse { owner: String, compliance_hub: String, max_balance: Option<Uint128> }
QueryMsg::TrackedBalance { address: String } -> Uint128

// max_holders_module
InstantiateMsg { owner: String, compliance_hub: String, max_holders: Option<u32> }
ExecuteMsg::SetMaxHolders { max_holders: Option<u32> }
ExecuteMsg::BootstrapBalances { balances: Vec<(String, Uint128)> }
ExecuteMsg::UpdateOwner / UpdateHub  (same shape as above)
QueryMsg::Config {} -> ConfigResponse { owner: String, compliance_hub: String, max_holders: Option<u32>, holder_count: u32 }
// Note: a transfer that empties the sender while adding a new holder is allowed even at capacity
// (net holder count unchanged) -- this is deliberate, not a bug, mention it in any help text.

// time_lock_module
InstantiateMsg { owner: String, compliance_hub: String, unlock_time: Option<u64> }  // unix seconds
ExecuteMsg::SetUnlockTime { unlock_time: Option<u64> }
ExecuteMsg::SetExempt { address: String, exempt: bool }
ExecuteMsg::UpdateOwner / UpdateHub
QueryMsg::Config {} -> ConfigResponse { owner: String, compliance_hub: String, unlock_time: Option<u64> }

// transfer_window_module
InstantiateMsg { owner: String, compliance_hub: String, open: bool }
ExecuteMsg::OpenWindow { closes_at: Option<u64> }   // unix seconds, optional auto-close
ExecuteMsg::CloseWindow {}
ExecuteMsg::SetExempt { address: String, exempt: bool }
ExecuteMsg::UpdateOwner / UpdateHub
QueryMsg::Config {} -> ConfigResponse { owner: String, compliance_hub: String, open: bool, closes_at: Option<u64> }

// conditional_transfer_module
InstantiateMsg { owner: String, compliance_hub: String }
ExecuteMsg::ApproveTransfer { from: String, to: String, amount: Uint128 }   // pre-approve up to `amount`
ExecuteMsg::RevokeApproval { from: String, to: String }
ExecuteMsg::SetExempt { address: String, exempt: bool }
ExecuteMsg::UpdateOwner / UpdateHub
QueryMsg::Approval { from: String, to: String } -> ApprovalResponse { approved_amount: Uint128 }
// No Config query on this one -- there's nothing beyond owner/hub to show.
```

All 5 modules share the identical `ModuleInfoResponse`/`ModuleCanTransferResponse` shapes shown above.

### 2.2 Code IDs (ZigChain testnet, zig-test-2) — stored and verified working

```
compliance (patched hub)     2394
max_balance_module           2395
max_holders_module           2396
time_lock_module             2397
transfer_window_module       2398
conditional_transfer_module  2399
onchainid                    2400
claim_topics_registry        2401
trusted_issuers_registry     2402
identity_registry_storage    2403
identity_registry            2404
token (cw3643)                2405
trex_factory                  2406
```

These are real, currently-stored code IDs on zig-test-2 (see `qa-runner/wallets.example.json`'s
`codeIds` block, and `scripts/deploy_core_suite.sh` / `scripts/deploy_compliance_modules.sh` if you need
to re-store any of them). Existing already-deployed assets on testnet (see
`frontend/src/config/contracts.ts` → `CODE_IDS`, currently pointing at older code IDs like `COMPLIANCE:
1917`) run the **unpatched** hub — they don't consult modules and don't support `SetToken`. Don't assume
every deployed asset in the frontend's config is running the new code; only assets created against
factory code ID 2406 (or a factory whose config you've `UpdateConfig`'d to point `compliance_code_id` at
2394) get the new behavor. Surface this distinction in the UI if a hub's code ID doesn't match 2394 (see
task 4 below) rather than assuming every asset supports modules.

### 2.3 Ready-to-use live deployment (zero setup — point the frontend at this directly)

This is a real, currently-deployed, currently-funded T-REX suite on zig-test-2, created via
`qa-runner/` specifically so there's no deployment step standing between you and testing the frontend
changes. Read-only queries need nothing. Write actions (deploy a module, `AddModule`, `SetToken`, mint,
etc.) need a signer — the `owner` wallet's mnemonic is included below for exactly that purpose. This is
a wallet generated solely for this task, holding only a few testnet ZIG with no real-world value and
used nowhere else — treat it as disposable, but still don't paste it into a public repo or anywhere
outside this workflow.

```
Contract addresses:
  irs (identity_registry_storage):  zig149tyqxy4wt3n399jgsg5z8ad3ll9w7kzy3tmexp9fxcm57pfffestjt500
  factory:                          zig142g3u5cyd0j6yuqx6v27g9ucnucgvjcs2zcjz462llqe0n2l5uts96xdp9
  token (asset_id 1):               zig15ekgl6v4dandrgtrxwd78c77jsrm8ezn7hwt45dp3t2rc8jslwvsphxhqr
  identity_registry:                zig1gyj0huzdvy96tky8ny2dv7hg9a2p9vdy2qysgms3fhz8ag2836cqe6js5w
  trusted_issuers_registry:         zig12y625fgs2yhfz8zdccxku3r9l5hjsssu4gqy0kk38rlpk8j9dj8qjf6daq
  claim_topics_registry:            zig13y7mrwqgrgc0jz38pltx8wy0qj5lhn7vrv4waz8t2fe8d8qhmu2qsnwahd
  compliance (hub, code id 2394):   zig1lrgmt4mw57kcpsa6zl8h54ms0wf8xa8q0h8tckn5fg6m7gyhl2fs0wx4m3
  investor_onchainid:               zig1scxck3hgca0awpj00drazl96ykvnvkefyxrwvxv8mc90xnyfezssyg4fzj
  investor2_onchainid:              zig1x4mmpjhcmsy5ffe6d58uwmwd2pl78z8e3lx4tsxl9fcm95zwqrustj9z2l

Wallets:
  owner    (signer — has the mnemonic below): zig1phydccxux4yehc94xgepsl39kvc25scn4nz8mq
  issuer   (read-only reference; no mnemonic needed for this task): zig18trcnst0agxhqtphyhs8uataqac2x7wturu4ts
  investor (read-only reference; no mnemonic needed for this task): zig1q2t457xn2uruweejsweg5u4runlme74hdrld6u
  investor2(read-only reference; no mnemonic needed for this task): zig1vukcdc4sjajt52ntcgeh5tn224ck70475q4x5y

owner mnemonic (testnet-only, disposable, ~9.8 ZIG balance):
  champion vicious frown merry tissue breeze confirm actual renew quality path enemy picnic traffic
  humble curious suit abuse bleak sting punch close ignore gadget
```

Why `owner`'s key is the only one you need: every action this task involves — deploying a module
contract, `AddModule`/`RemoveModule`, `SetToken`, `UpdateConfig` — is owner-gated on either the
compliance hub or the module itself, and `owner` here is the owner of all of them (the hub, both
investors' identities were registered *by* owner, and owner is also the factory's admin). You do not
need the issuer or investor keys to build or test the module-management UI. (If you also want to
exercise the *token transfer* path — e.g. a "check compliance" dry-run panel — that only needs
read-only `CanTransfer` queries, no signing, so it's covered too.)

Current state as of this writing (query it yourself to confirm — it may have shifted if this
deployment gets reused for further testing): `compliance` config reports `module_count: 0` and
`token` bound to the token address above; `investor` holds `761000` units, `investor2` holds
`240000` units; both investors are KYC-verified (`is_verified` returns `true` against the
`identity_registry` above).

If this deployment ever becomes unusable (e.g. `owner` runs out of gas, or you want a fully fresh
instance), redeploy in one command: `cd qa-runner && npm install && cp wallets.example.json
wallets.json`, paste the mnemonic above into `wallets.json`'s `owner` field (or generate + fund a new
one), then `npm run all` — see `qa-runner/README.md`.

## 3. What already exists in the frontend (don't redo this, build on it)

- `frontend/src/types/trex-contracts.ts` — `ComplianceConfigResponse` already extended with
  `identity_registry`, `allowed_countries`, `module_count`, `token` (all present, matching § 2.1).
  `ComplianceModuleInfo`, `ComplianceModulesResponse`, `ComplianceModuleInfoResponse` types added.
  `ComplianceQueryMsg` has `modules?: {}` and `module_info?: { module: string }` added.
  `ComplianceExecuteMsg` has `add_module?`, `remove_module?`, `set_token?` added.
  **Missing**: no per-module Instantiate/Execute/Query/Config types exist yet — that's part of this task.
- `frontend/src/lib/trex-client.ts` (`TrexClient` class) already has, on the hub only:
  `getComplianceConfigAt(addr)`, `getComplianceModulesAt(addr)`, `addComplianceModuleAt(addr, module, name)`,
  `removeComplianceModuleAt(addr, module)`, `setComplianceTokenAt(addr, tokenAddr?)`, plus asset-scoped
  convenience wrappers `getComplianceConfigForAsset(assetId)`, `getComplianceModulesForAsset(assetId)`,
  `addComplianceModuleForAsset(assetId, module, name)`, `removeComplianceModuleForAsset(assetId, module)`,
  `bindComplianceTokenForAsset(assetId)`. **Missing**: nothing exists yet to instantiate a module
  contract, or to call/query a module's own admin methods (`SetExempt`, `SetMaxBalance`, `OpenWindow`,
  `ApproveTransfer`, etc.) — that's the bulk of this task.
- `frontend/src/app/issuer/[assetId]/page.tsx` has a "Compliance Modules" card (search for that string)
  with: a "token bound / not bound" badge + module count badge + "Bind token to hub" button; a list of
  registered modules (address + name) with a "Remove" button each; a bare-bones "Add module" form that
  just takes a **pre-existing** module contract address + a name string and calls `AddModule` — it does
  **not** deploy/instantiate a new module contract, it only registers an address you already have. This
  is the main gap this task should close.
- Existing reference pattern for instantiating a contract from the frontend:
  `TrexClient.createOnChainIdForInvestor()` in `trex-client.ts` — uses
  `(this.client as SigningCosmWasmClient).instantiate(this.walletAddress!, codeId, msg, label, 'auto')`.
  Follow this exact pattern for module instantiation.
- Code ID config pattern: `frontend/src/config/contracts.ts` → `CODE_IDS` (a `const` object, currently
  8 entries) and `frontend/src/lib/zigchain-config.ts` → `TREX_CONTRACTS` (reads from `CODE_IDS` +
  `process.env.NEXT_PUBLIC_*` overrides). Add the 6 new code IDs (patched compliance + 5 modules) here,
  following the exact same `parseInt(process.env.NEXT_PUBLIC_X_CODE_ID || String(CODE_IDS.X))` pattern
  already used for `onchainIdCodeId`.
- UI component library available (shadcn/ui, all under `frontend/src/components/ui/`): `alert`, `badge`,
  `button`, `card`, `checkbox`, `command`, `dialog`, `form`, `input`, `label`, `popover`, `progress`,
  `select`, `seperator` (sic — that's the actual filename), `skeleton`, `table`, `tabs`, `textarea`,
  `tooltip`. **There is no date/time picker component.** For unix-timestamp fields (`unlock_time`,
  `closes_at`), use a plain number input labeled "unix seconds" or a native
  `<input type="datetime-local">` converted to/from unix seconds — don't pull in a new npm dependency
  for this.
- Toast/error conventions: `sonner`'s `toast.success(...)` / `toast.error(...)`, exactly as used
  throughout `issuer/[assetId]/page.tsx` already (see `handleBindComplianceToken` etc. right above the
  "Compliance Modules" card for the established try/catch/toast/reload pattern — copy it).

## 4. The actual task

Extend the frontend so an issuer can fully manage a deal's compliance modules without ever touching a
CLI: deploy a new module of any of the 5 types (with its type-specific config), see it appear registered
on the hub, adjust its config afterward, and understand at a glance which modules are governing this
asset and what each one currently allows/denies. Concretely:

1. **Types** (`frontend/src/types/trex-contracts.ts`): add Instantiate/Execute/Query/Config-response
   types for all 5 modules, matching § 2.1 exactly (snake_case fields, `Option<T>` → `T | null` or
   `T | undefined` consistent with how the file already handles optionals elsewhere).

2. **Config** (`frontend/src/config/contracts.ts`, `frontend/src/lib/zigchain-config.ts`): add code IDs
   for the patched compliance hub and all 5 modules (§ 2.2), following the existing `CODE_IDS` /
   `TREX_CONTRACTS` pattern exactly, with `NEXT_PUBLIC_*` env-var overrides matching the existing
   convention.

3. **Client** (`frontend/src/lib/trex-client.ts`): add, per module type:
   - `deploy<Module>Module(complianceHub: string, config: {...})` — instantiates the module (pattern:
     `createOnChainIdForInvestor`), label it sensibly (e.g. `"TimeLock-<hub-suffix>"`), return the new
     contract address. Do **not** auto-register it on the hub inside this method — keep instantiate and
     `AddModule` as two explicit, separately-awaitable steps so the UI can show progress for each and
     the user can retry `AddModule` alone if it fails after a successful instantiate.
   - Query wrappers: `get<Module>Config(moduleAddr)` for the 4 modules that have a `Config` query, and
     `getConditionalTransferApproval(moduleAddr, from, to)` for the one that doesn't.
   - Execute wrappers for every admin message in § 2.1 (`setModuleExempt`, `setMaxBalance`,
     `setMaxHolders`, `setUnlockTime`, `openTransferWindow`, `closeTransferWindow`, `bootstrapBalances`,
     `approveConditionalTransfer`, `revokeConditionalTransferApproval`, etc. — name them however reads
     best, just cover every variant in § 2.1's per-module list including `UpdateOwner`/`UpdateHub` for
     completeness).
   - A helper to fetch `ModuleInfo {}` from an arbitrary module address and branch UI rendering on
     `info.name` (`"max_balance_module"`, `"max_holders_module"`, `"time_lock_module"`,
     `"transfer_window_module"`, `"conditional_transfer_module"`) rather than requiring the user to
     remember which address is which type — this is how the UI will know which config form to render
     for an already-registered module it didn't just deploy itself.

4. **UI** (`frontend/src/app/issuer/[assetId]/page.tsx`, extending the existing "Compliance Modules"
   card — don't create a whole separate page unless you find the card becoming unreasonably large, in
   which case factor it into `frontend/src/components/trex/compliance-modules-panel.tsx` or similar and
   import it):
   - Replace the "Add module" form's plain address+name inputs with a **"Deploy new module"** flow: a
     `Select` for module type, a config sub-form that changes based on the selected type (e.g. selecting
     `time_lock_module` shows an unlock-time input + nothing else; `max_balance_module` shows a max
     balance amount input), a "Deploy & Register" button that (a) instantiates the module, (b) calls
     `AddModule` with a sensible auto-generated name (e.g. `time_lock`, `max_balance`, disambiguated with
     a numeric suffix if that name is already taken on this hub), (c) refreshes the module list. Show
     both steps' progress/errors distinctly since either can fail independently (e.g. instantiate
     succeeds but `AddModule` reverts because the name collides).
   - Keep the ability to register an **existing** already-deployed module by address too (the current
     behavior) — make it a secondary "Register existing module address" option, not the only path.
   - For each module already in the registered-modules list: query `ModuleInfo {}` to determine its
     type, then query and render its type-specific `Config` (or `Approval` for conditional_transfer)
     inline, plus the relevant inline admin actions for that type (e.g. `time_lock_module` gets an
     "unlock time" field with a save button and an exempt-address add/remove row; `transfer_window_module`
     gets Open/Close buttons and a closes-at field; `conditional_transfer_module` gets an
     approve-transfer mini-form with from/to/amount and a way to check/revoke an existing approval).
   - Add a small badge on each registered module showing whether its compliance-hub code ID matches the
     patched hub (2394) — reuse `query.getContract(hubAddr).codeId` (CosmWasm client already exposes
     this; see `qa-runner/lib.mjs`'s `getContract` wrapper for the exact call, though the frontend uses
     its own CosmWasm client setup — check `contract-client.ts` for how it constructs its client) so the
     UI doesn't silently show a module UI on a hub that can't actually consult modules.
   - A "check compliance" dry-run panel is a nice-to-have, not required: given a from/to/amount, call
     the hub's `CanTransfer` query and show the allow/deny + reason live, so an issuer can sanity-check
     "would this transfer succeed right now" before advising an investor to attempt it.

## 5. Constraints / non-goals

- **Do not touch anything under `contracts/`** — the Rust contracts are finalized, tested (unit +
  multitest + live testnet), and out of scope for this task.
- **Do not merge the 5 modules' logic into `compliance_contract`** — see § 2's design-intent note.
  They must stay separate deployed contracts.
- **Don't break existing pages/flows.** `owner/page.tsx`, the rest of `issuer/[assetId]/page.tsx`
  (KYC/claims/minting), `investor/`, `claims-provider/`, etc. are all out of scope — touch only what's
  needed for this task, and don't refactor unrelated code you happen to pass by.
- **No new npm dependencies** unless there's genuinely no way to do something with what's already
  installed (`@cosmjs/cosmwasm-stargate`, `@cosmjs/proto-signing`, the shadcn/ui set listed above,
  `sonner`, `lucide-react` for icons). If you think you need one, say so explicitly rather than adding it
  silently.
- Match the file's existing code style (this codebase does not use Prettier/ESLint flat-config
  consistently — there's no `eslint.config.js` at all currently — so just mirror the surrounding code's
  formatting rather than reformatting whole files).
- Keep `Option<T>`/nullable handling consistent with how the file already treats it elsewhere (e.g.
  `identity_registry?: string | null` in `ComplianceConfigResponse` — follow that convention for new
  fields, don't introduce a different nullability style).

## 6. How to verify your work

1. `cd frontend && npx tsc --noEmit` must complete with zero errors (this is the fastest, most reliable
   check available in this environment).
2. `cd frontend && npm run build` (needs Node ≥20 — if you see an EBADENGINE warning or the build refuses
   to run, you're on an old Node version; this repo has been built successfully with Node v24.13.0 via
   `nvm`, check `nvm list` / `nvm use` before concluding the build is broken).
3. For live/manual testing you need a real deployed compliance hub + modules to point the frontend at.
   You don't have to deploy anything: § 2.3 above already has a live, funded, ready-to-use deployment
   with a signer (`owner`'s mnemonic included) — point the frontend's `NEXT_PUBLIC_ASSET1_*` env vars
   (see `zigchain-config.ts`) at those addresses and you can both read and write against a hub that's
   guaranteed to actually support modules, with zero setup. Only redeploy your own via `qa-runner` (see
   § 2.3's last paragraph) if that instance becomes unusable or you want a fully independent one.
   - Reference for exact wallet-signed call sequences that are proven to work: `qa-runner/trex.mjs`
     (message builders — cross-check your TrexClient methods build identical JSON),
     `qa-runner/phase3_compliance_modules.mjs` (single-module deploy → register → gate → exempt →
     remove → bind-token flow) and `qa-runner/phase4_multi_module.mjs` (two-module composition:
     `max_holders_module` + `conditional_transfer_module` registered together). These are Node/CosmJS,
     not React, but the message shapes and call order are ground truth — if your frontend code sends
     different JSON for the same logical action, the qa-runner scripts are right and your code is wrong.
4. Manually drive the UI in a browser: connect a wallet that's the compliance hub's `owner`, deploy each
   of the 5 module types once, verify each appears in the registered list with correct type-specific
   config rendered, exercise at least one admin action per module type (e.g. toggle a transfer window,
   set an exempt address, approve a conditional transfer), and confirm `Bind token to hub` still works
   and disables once bound.

## 7. Reference file map

| File | Relevance |
|---|---|
| `contracts/compliance_contract/src/{msg.rs,module.rs,contract.rs,state.rs}` | Hub source — ground truth for § 2.1's hub shapes |
| `contracts/{max_balance_module,max_holders_module,time_lock_module,transfer_window_module,conditional_transfer_module}/src/msg.rs` | Per-module source — ground truth for § 2.1's module shapes |
| `docs/cw-3643.md` | § "Compliance Contract" and § "Wiring a compliance module" — narrative + CLI examples |
| `CONTRACTS_QUERY_REFERENCE.md` | § 6 "Compliance Contract" — more CLI query/execute examples |
| `CHANGELOG.md` | "Unreleased" section — what changed and why, in one place |
| `qa-runner/trex.mjs` | Message builders, proven correct live — cross-check your TS types/client methods against these |
| `qa-runner/phase3_compliance_modules.mjs`, `qa-runner/phase4_multi_module.mjs` | Proven call sequences for single- and multi-module wiring |
| `qa-runner/README.md` | How to deploy a fresh, patched-hub-backed token suite to test against |
| `frontend/src/types/trex-contracts.ts` | TS types — extend here |
| `frontend/src/lib/trex-client.ts` | `TrexClient` — extend here; `createOnChainIdForInvestor` is your instantiate-pattern reference |
| `frontend/src/lib/contract-client.ts` | Read-only client — check its patterns too, it's used for some queries in `issuer/[assetId]/page.tsx` |
| `frontend/src/config/contracts.ts`, `frontend/src/lib/zigchain-config.ts` | Code ID / address config — extend here |
| `frontend/src/app/issuer/[assetId]/page.tsx` | The page to extend — search for "Compliance Modules" |
