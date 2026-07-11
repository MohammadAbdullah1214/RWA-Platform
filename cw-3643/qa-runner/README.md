# cw3643-qa-runner

Onchain QA runner for the CW-3643 T-REX suite + modular compliance, modeled after
`defa-psp-frontend/qa-runner`: plain CosmJS scripts (no test framework) that deploy
real contracts on ZigChain testnet and assert against real transaction results, not
mocks. Each phase is a standalone Node script; phases are sequential and each reads
the previous phase's output from `out/`.

## Setup

```bash
cd qa-runner
npm install
cp wallets.example.json wallets.json
```

`wallets.json` (gitignored) needs at minimum an `owner` wallet **with a real
mnemonic and some testnet ZIG already in it** — this is the factory admin / contract
owner / module owner for everything this runner deploys. Fund it with at least 2 ZIG.

Every other role (`issuer`, `investor`, `investor2`) can be left as the placeholder
in `wallets.example.json` — on first run the runner generates an ephemeral wallet for
each, persists it to `out/runtime-wallets.json` (so re-runs reuse the same address),
and self-funds it from `owner` via `ensureBalances()`. No extra mnemonics ever need
to leave your machine.

`codeIds` in `wallets.example.json` are already filled in with the code IDs stored on
`zig-test-2` for the current source tree (see `scripts/deploy_core_suite.sh` and
`scripts/deploy_compliance_modules.sh` at the repo root) — override them if you
re-store to new code IDs. As of 2026-07-11, `token`/`compliance` point at the
mint-compliance-gating fix (`2436`/`2434`, was `2405`/`2394` — see CHANGELOG.md); if
your local `wallets.json` was copied before that, update those two fields by hand or
phase0 will deploy against the old buggy code.

Each `npm run` script already passes `--experimental-global-webcrypto` to `node`. On
Node 18.x, `globalThis.crypto` is otherwise only defined when Node is invoked in
CommonJS mode, not when running `.mjs` files directly — without the flag,
`DirectSecp256k1HdWallet.generate()` (the ephemeral-wallet path) fails with
`Cannot read properties of undefined (reading 'getRandomValues')`. Node 19+ doesn't
need this.

## Running

```bash
npm run setup           # phase0: deploy IRS + factory (pinned to the patched compliance
                        #   hub) + create one token
npm run identity        # phase1: trusted issuer + KYC onboarding for investor/investor2
npm run transfer        # phase2: mint + compliant/non-compliant transfer checks
npm run modules         # phase3: the modular-compliance fixes, end-to-end (time_lock_module)
npm run multi           # phase4: module COMPOSITION, live (max_holders + conditional_transfer
                        #   registered together on the same hub)
npm run batch           # phase5: same-type module batch (naming-collision regression test --
                        #   the exact scenario the frontend's "Create New Asset Token" ->
                        #   Compliance Modules flow depends on)
npm run mintcompliance  # phase6: mint vs max_holders_module cap -- reproduces the live-reported
                        #   bug (execute_mint never consulted the hub) and proves the fix
npm run roleflow        # phase7: w1..w7 role-separation flow -- distinct issuer/KYC/AML/investor
                        #   wallets, minting and whitelisting authority transferred independently
npm run all             # all eight in order
npm run inspect         # read-only dump of current wallet/token/compliance state
```

Each phase prints `PASS`/`FAIL` lines with a `summary()` at the end; a non-zero exit
code means at least one check failed.

## What phase3 actually proves

`phase3_compliance_modules.mjs` is the one most directly validating the recent fix to
`compliance_contract`: previously `AddModule` registered a module but `CanTransfer`
never consulted it, so modules could observe settlements but never block a transfer.
The phase deploys `time_lock_module`, registers it, and drives a **real token
`Transfer` execute** (not just a direct hub query) to confirm it now reverts while
locked, succeeds again after `SetExempt`, and that binding the token via `SetToken`
rejects a spoofed settlement callback while leaving the real token-driven path intact.

## What phase6 actually proves

`phase6_mint_compliance.mjs` reproduces the bug reported live on zig-test-2: minting a
3rd distinct holder into an asset with `max_holders_module` capped at 2 succeeded,
because `execute_mint` only ran a local, unrelated per-recipient limit check and never
queried the compliance hub's `CanTransfer` at all -- no registered module was ever
consulted during a `Mint`. The phase deploys `max_holders_module` (cap 2, bootstrapped
to the 2 real existing holders), onboards a brand-new KYC-verified 3rd wallet with zero
balance, and drives a **real `Mint` execute** to confirm it's now denied with
`holder cap 2 reached` -- then raises the cap to 3 and confirms the identical mint
succeeds, proving the module's logic (not just an always-deny regression) is what's
being exercised.

## What phase7 actually proves

`phase7_role_flow.mjs` drives the exact multi-wallet business flow a real deployment
looks like, rather than reusing one "owner does everything" wallet like phases 0-6.
Seven distinct wallets: `w1` (platform admin), `w2` (asset issuer), `w3`/`w4` (KYC/AML
claim providers), `w5`/`w6`/`w7` (investors). It creates its own asset with two
required claim topics, then proves three things the codebase doesn't otherwise have
live coverage for:

1. **`CreateToken`'s `claim_details` does not register trusted issuers on the TIR** --
   only the CTR's required topics. `w3`/`w4` still need an explicit, separately-signed
   `AddIssuer` call (the factory's own code comments say why: it can't call `AddIssuer`
   itself since the TIR requires `info.sender == owner` and the factory isn't the owner).
2. **Minting authority (token `issuer`) and whitelisting authority (IR `owner`) are
   independently transferable.** `w1` hands both to `w2` via two separate messages
   (`UpdateIssuer`, `IR::UpdateOwner`), and the phase proves the split is real by having
   `w1` attempt a `Mint` afterward and confirming it's rejected `Unauthorized` -- the
   role moved, it didn't get shared.
3. **The holder-cap denial is orthogonal to onboarding.** `w7` completes KYC, AML, and
   whitelisting successfully (`IsVerified: true`) -- only the `Mint` itself is denied by
   `max_holders_module`, proving the cap gates issuance specifically, not identity.

## Files

| File | Purpose |
|---|---|
| `lib.mjs` | Shared CosmJS helpers: failover RPC client, wallet loading (with ephemeral auto-gen), `exec`/`execOrFail` (retries on account-sequence mismatches), `check`/`summary`, balance top-ups. |
| `trex.mjs` | Message builders mirroring the exact wire shapes in `contracts/*/src/msg.rs`. |
| `phase0_setup.mjs` | Deploy IdentityRegistryStorage + TREXFactory + create a token. |
| `phase1_identity.mjs` | Trusted issuer + OnchainID + KYC claim + IR registration for two investors. |
| `phase2_transfer.mjs` | Mint + compliant/non-compliant transfer checks on the real token. |
| `phase3_compliance_modules.mjs` | Deploy `time_lock_module`, prove module gating + callback-auth end-to-end. |
| `phase4_multi_module.mjs` | Deploy `max_holders_module` + `conditional_transfer_module` together, prove composition live. |
| `phase5_create_time_module_batch.mjs` | Deploy 2 modules of the *same* type back to back, prove the auto-naming logic (ported from the frontend) avoids a hub-registration name collision. |
| `phase6_mint_compliance.mjs` | Deploy `max_holders_module`, prove `Mint` (not just `Transfer`) is now gated by it, live. |
| `phase7_role_flow.mjs` | Full w1..w7 role-separation flow: distinct issuer/claim-provider/investor wallets, independent authority transfers, holder-cap denial on the 3rd investor. |
| `inspect.mjs` | Read-only state dump (no signing, no broadcast). |

## Frontend code coverage

`qa-runner` is pure Node/CosmJS -- it never executes the React/TypeScript frontend code
itself, so a passing phase proves the underlying contract calls work, not that the
frontend's UI code calls them correctly. Where a frontend feature's logic is novel
enough to be worth a dedicated regression test (not just "reuses an already-proven
call"), that logic is *ported* into a phase rather than assumed to work by analogy --
see `phase5_create_time_module_batch.mjs`, which runs the exact naming algorithm from
`frontend/src/lib/compliance-module-options.ts` (`getAutoModuleName`, copied line for
line into `trex.mjs`) against a real hub. If that frontend function's algorithm ever
changes, `trex.mjs`'s copy needs updating too, or this phase silently tests stale logic.

## Test coverage across all 5 modules

| Module | Proven by |
|---|---|
| `time_lock_module` | Live, phase3 (real token Transfer blocked/unblocked) |
| `max_holders_module` | Live, phase4 (composed with conditional_transfer) and phase6 (real token Mint blocked/unblocked) |
| `conditional_transfer_module` | Live, phase4 (composed with max_holders) |
| `max_balance_module` | `contracts/compliance_contract/tests/multi_module_composition.rs` (transfer path) and `contracts/cw3643-token/tests/mint_compliance.rs` (mint path), both multitest |
| `transfer_window_module` | `contracts/compliance_contract/tests/multi_module_composition.rs` (multitest, same compiled code) |
