# RWA Token (ERC‑3643‑style) — Audit & Test Guide

This document explains what the contracts do, how to deploy them, how to test them on ZigChain testnet, and how to call their functions and queries. The goal is to make auditing and validation easy for reviewers.

## 1. Overview

- Purpose: A regulated asset (RWA) token with ERC‑3643 (T‑REX) features built on CosmWasm.
- Main features:
  - Identity & compliance checks (Identity Registry + Compliance module + Trusted Issuers + Claim Topics)
  - Role control (owner, issuer, controller, agents)
  - Freeze/unfreeze, pause/unpause, recovery (replace wallet)
  - CW20‑like approvals and transferFrom with KYC and compliance
  - Batch ops (batch freeze / batch set KYC)
  - Rule plugin hooks and post_* events
  - Live test suite script that runs real transactions and verifies behavior

Implementation note update: forceTransfer now enforces compliance and requires a verified receiver (controller power still required). It ignores global pause to allow emergency recovery.

## 2. Architecture

Contracts:
- Token (this repo) — main RWA token logic
- Identity Registry (IR) — wallet ↔ identity mapping, optional country
- Compliance Contract — per‑address limits and country allow‑list, queries IR for country
- Trusted Issuers Registry (TIR) — list of issuers and topics they can assert
- Claim Topics Registry (CTR) — list of required claim topics
- ONCHAINID (per identity) — validated claims (used through IR → TIR/CTR)

Scripts:
- `scripts/deploy_*.sh` — deploy and wire contracts
- `scripts/validators_09_trex_compat.sh` — run the live T‑REX compatibility suite
- `scripts/cleanup_repo.sh` — clean transient files before publishing

Artifacts and addresses are stored in `scripts/vars/`.

## 3. Environment setup

Copy the example and adjust values.

- File: `scripts/validators_env.example` → copy to `scripts/validators.env`
- Important vars:
  - Node/Chain: `ZIG_NODE`, `ZIG_CHAIN_ID`
  - Fees: `FEE_DENOM`, `GAS_PRICES`, `GAS_ADJ`
  - Keyring: `KEYRING_BACKEND`, `KEY` (local key alias with funds)
  - Artifacts: paths under `artifacts/`
  - Output dir: `OUT_DIR` (usually `scripts/vars`)
  - Test runner switches (optional):
    - `FIXUP=1` to set up identities/compliance/KYC before tests
    - `REVERT=1` to undo setup and skip fixup

## 4. Build & deploy (optional)

If you need to deploy from scratch on a testnet:
- Build artifacts locally (or use provided ones under `artifacts/`).
- Use the deploy scripts in `scripts/` to store and instantiate in the right order:
  - CTR → TIR → ONCHAINID(s) → IR → Compliance → Token
- The scripts write code IDs and addresses into `scripts/vars` as `*_code_id` and `*_addr`.

## 5. Test suite (live, on-chain)

We provide a live test runner that performs real transactions and queries to validate behavior.

- Script: `scripts/validators_09_trex_compat.sh`
- Pre‑requisites:
  - Contracts deployed, and addresses available in `scripts/vars` (token, ir, comp, tir, ctr)
  - ONCHAINID addresses for ALICE2 and BOB in `scripts/vars/onid_alice2_addr` and `scripts/vars/onid_bob_addr`
  - Local key for `KEY` and for `BOB` with enough `uzig` for gas

Common runs:
- One‑time setup + test:
  - `FIXUP=1 bash scripts/validators_09_trex_compat.sh scripts/validators.env`
- Test only (no state changes):
  - `bash scripts/validators_09_trex_compat.sh scripts/validators.env`
- Revert setup (optional):
  - `REVERT=1 FIXUP=0 bash scripts/validators_09_trex_compat.sh scripts/validators.env`

The script reports `PASS/FAIL` line by line and an OVERALL result. It checks:
- Approvals and transferFrom with proper KYC/verification enforcement
- Agent add/remove and unauthorized behavior
- IR verification and unauthorized mutation attempts
- Compliance rulings (can_transfer 100=false, 25=true)
- Transfers, freeze/unfreeze, pause/unpause, forceTransfer
- Mint/Burn under compliance and verification
- CTR/TIR queries and unauthorized updates rejection
- Recovery invariants (post‑replace wallet)

## 6. Token API (execute and query)

Execute (sender: role depends on action):
- Transfer { recipient, amount }
- Approve { spender, amount }
- TransferFrom { owner, recipient, amount }
- Mint { recipient, amount } (issuer only; requires verification + compliance)
- Burn { amount }
- ForceTransfer { from, to, amount, reason } (controller only; ignores paused for recovery; enforces compliance and verified receiver)
- SetKycStatus { address, status } where status ∈ { Pending, Approved, Revoked } (owner/agent)
- Pause {}, Unpause {} (owner)
- UpdateOwner { owner }, UpdateIssuer { issuer }, UpdateController { controller }
- UpdateValidators { identity_registry, compliance }
- AddAgent { address }, RemoveAgent { address }
- Freeze { address }, Unfreeze { address }, FreezeMany { addresses }
- BatchTransfer { transfers: [{ recipient, amount }, ...] }
- BatchSetKyc { updates: [{ address, status }, ...] }
- ReplaceWallet { lost, new }
- UpdateRulePlugins { add: [addr], remove: [addr] }

Query:
- TokenInfo {}
- Balance { address }
- Allowance { owner, spender }
- TotalSupply {}
- KycStatus { address }
- Roles {}
- Paused {}
- TransferLimit { address }
- Cap {}
- Validators {} (IR/Compliance addresses)
- Agents {}
- Frozen { address }
- RulePlugins {}

Example (CLI execute):
- Approve 1 token to BOB:
  - `zigchaind tx wasm execute $TOKEN '{"approve":{"spender":"$BOB","amount":"1"}}' ...`
- Query allowance:
  - `zigchaind query wasm contract-state smart $TOKEN '{"allowance":{"owner":"$ALICE2","spender":"$BOB"}}'`

## 7. Identity Registry API

Execute (owner only):
- RegisterIdentity { wallet, identity_addr, country? }
- UnregisterIdentity { wallet }
- UpdateOwner { owner }
- UpdateTrustedIssuers { addr? }
- UpdateClaimTopics { addr? }

Query:
- IsVerified { wallet }
- Identity { wallet } → identity_addr, country
- Config {}

Notes:
- If TIR and CTR are configured, `IsVerified` checks that the identity has valid claims for required topics from trusted issuers; otherwise it falls back to “registered = verified”.

## 8. Compliance Contract API

Execute (owner only):
- SetPerAddressLimit { address, limit? }
- SetAllowedCountries { countries? }
- SetIdentityRegistry { addr? }
- UpdateOwner { owner }

Query:
- CanTransfer { token, from, to, amount }
- Config {}

Policy:
- If a limit is set for `from`, it must be >= amount
- If allowed countries list is set and IR is configured, both `from` and `to` must have countries in the allow‑list; otherwise it returns not allowed with reason.

## 9. Trusted Issuers & Claim Topics APIs

CTR (Claim Topics Registry):
- Query: RequiredTopics {}
- Execute (owner): SetRequiredTopics { topics: [u32, ...] }

TIR (Trusted Issuers Registry):
- Query: AllIssuers {} (issuers: [{ issuer, topics: [u32...] }])
- Execute (owner): AddIssuer { issuer, topics }, RemoveIssuer { issuer }

These are read by IR to validate claims via ONCHAINID.

## 10. Known deviations and options

- ForceTransfer tightened: controller actions now enforce compliance checks (can_transfer) and verified receiver.
- ERC‑1643 (Documents) not included. If required, add a documents registry module with Set/RemoveDocument, history, and queries. We have a ready design.
- Freeze granularity is address‑level only (no amount partitions).

## 11. Security and ops

- Key management: never commit private keys. `scripts/validators.env` should stay local; `.gitignore` protects it.
- Cleanup: use `scripts/cleanup_repo.sh` before pushing to GitHub to remove transient files and backups.
- RPC: the test runner auto‑selects a healthy RPC among known public endpoints; you can override with `BROADCAST_NODE`.

## 12. Troubleshooting

- "KYC not approved" on approve: set BOB KYC to Approved (or ensure IR verification for spender). The test runner FIXUP does this.
- Mint fails with "missing country info": register both TOKEN and recipient addresses in IR with a country, or adjust compliance to allow mint without a country.
- transferFrom fails with "insufficient funds": the spender (BOB) must have native `uzig` for gas.
- Unauthorized tests: expected to fail with a non‑zero tx code; the runner checks codes, not error text.

## 13. Optional ERC‑1643 (Documents)

If you need document management:
- Add a `documents_registry_cw` contract with:
  - SetDocument(name, uri, document_hash_hex[32]) and RemoveDocument(name)
  - GetDocument(name), GetDocumentNames, GetDocumentCount
  - Owner/agents access control and update events
- Token can store the registry address and/or expose forwarding helpers.

We can scaffold this module on request.

---

If you need stricter forceTransfer semantics or to add ERC‑1643, we can implement them quickly and extend the test runner accordingly.