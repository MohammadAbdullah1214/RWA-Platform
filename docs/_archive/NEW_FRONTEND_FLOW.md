
# Zamanat RWA Platform – Frontend Access & Flow Specification

## Core Principle

This document defines the correct frontend flow, role-based access, and page responsibilities for the Zamanat RWA platform, strictly aligned with the ERC-3643 / TREX contract architecture.

The platform consists of **two separate systems that must never be mixed in UI logic**:

---

## 1. Identity & Compliance System (Global)

Contracts:
- Identity Registry (IR)
- OnchainID
- Trusted Issuers Registry (TIR)
- Claim Topics Registry (CTR)

Purpose:
- Determine who is verified
- Determine who can issue claims
- Determine which claims are required

Source of truth:
- `IR.is_verified(wallet)`

---

## 2. Asset & Token Lifecycle System (Per Asset)

Contracts:
- TREX Factory
- CW-3643 Token
- Compliance Contract

Purpose:
- Create assets
- Issue / redeem tokens
- Enforce transfer rules

Source of truth:
- Token roles (`owner / issuer / controller`)
- Compliance `can_transfer`

---

## Roles Overview

| Role | Responsibility |
|-----|---------------|
| Investor | Hold, transfer, redeem tokens |
| KYC Provider / Claim Issuer | Issue identity claims |
| IR Owner | Manage identity registry |
| Factory Admin | Create asset tokens |
| Token Owner | Own token contract |
| Token Issuer | Request issuance |
| Token Controller | Approve issuance/redemption |
| Compliance Owner | Manage compliance rules |

---

## Page Access Matrix

### /identity
- Accessible by: All logged-in users
- Shows verification status, country, missing claims
- No admin or issuance controls

### /kyc-provider
- Accessible by: Trusted Issuers ONLY
- Gate: `TIR.is_issuer_for_topic(wallet, topic)`
- Actions: Create OnchainID, add claims
- Hard block if unauthorized

### /admin/identities
- Accessible by: IR Owner ONLY
- Actions: Register/unregister identity, manage CTR/TIR pointers

### /issuance
- Accessible by: Factory Admin ONLY
- Actions: Factory.create_token
- Follow-up: Token owner must call token.create_asset

### /manage
- Accessible by: All users
- Base features: balances, transfer, redemption request
- Expanded per-token role UI:
  - Owner: pause/freeze/agents
  - Issuer: issue requests
  - Controller: approve issuance/redemption

### /compliance
- Accessible by: Compliance Owner ONLY
- Actions: manage country rules, transfer limits, modules, simulations

---

## Hard Authorization Rule

Every protected page must pass:
1. Authentication (JWT + wallet)
2. Authorization (on-chain truth)

Authorization sources:
- Factory admin → Factory config
- IR admin → IR config
- Compliance owner → Compliance config
- Token roles → Token contract
- Claim issuer → TIR

If authorization fails:
- The page must not render at all

---

## Identity vs Token KYC (Critical)

Primary system:
- OnchainID + IR verification (real compliance)

Secondary system:
- Token-level set_kyc_status (optional admin control)

Frontend must clearly distinguish:
- Identity Claims (OnchainID)
- Token Flags (Admin-only)

---

## Navigation Rules

Public:
- Assets
- Issuers
- Login / Connect

Investor:
- My Identity
- My Portfolio

Conditional:
- KYC Provider
- Factory Issuance
- Identity Registry Admin
- Compliance

Token admin actions live inside `/manage` only.

---

## Final Rule

Identity defines **who you are**.
Tokens define **what you can do**.
The frontend must never guess — only read contracts.

---

# Refinements & Target Flow (Planned)

This section upgrades the flow into a production-grade spec with explicit lifecycle states, page-level checks, and required validation steps.

## A) Authentication Model (JWT + Wallet)

Define three access modes and apply consistently:

1. **Wallet-only** (on-chain actions):
   - Any tx to contracts (issue, approve, transfer, register identity).
2. **JWT-only** (backend reads):
   - Activity logs, audit trails, indexed listings.
3. **JWT + Wallet** (privileged actions):
   - Compliance actions that require audit logs + on-chain writes.

Rule: if backend access is required, the user must be logged in **and** have a connected wallet for on-chain txs.

---

## B) Asset Lifecycle States (Required)

Define a lifecycle per asset to gate UI actions:

**DRAFT → ISSUED → ACTIVE → REDEEMING → CLOSED**

State rules:
- **DRAFT**: factory token exists, token asset entry not created yet.
- **ISSUED**: token asset entry created, no tokens minted yet.
- **ACTIVE**: tokens minted/issued to holders.
- **REDEEMING**: redemptions open, issuance locked.
- **CLOSED**: no issuance or redemption.

UI gating:
- Create asset entry only in **DRAFT**.
- Issue requests in **ISSUED/ACTIVE**.
- Redemptions in **ACTIVE/REDEEMING**.

---

## C) Issuance Flow (Strict Sequence)

1. **Factory Admin**: `Factory.CreateToken`  
2. **Token Owner**: `Token.CreateAsset`  
3. **Token Issuer**: `Token.IssueAsset` (creates issuance request)  
4. **Token Controller**: `Token.ApproveIssue` (mints tokens)

Frontend must clearly label:
- “Issue Request” (not minted yet)
- “Approve Issue (mints)”  

---

## D) Redemption Flow (Strict Sequence)

1. **Investor**: `Token.RequestRedemption`  
2. **Controller**: `Token.ApproveRedemption` (burns + reduces supply)

UI must show:
- “Pending Redemption” vs “Approved Redemption”  
- Locked balance when redemption is pending.

---

## E) Compliance Simulation (Required)

Before any transfer, issuance, or redemption:
- Call `Compliance.CanTransfer` or backend `/compliance/simulate`.
- If blocked, show explicit reason (missing claim, country blocked, limit exceeded).

---

## F) KYC & Claims (Multi-Issuer)

Claims are per topic, per issuer:
- Topic 1: KYC
- Topic 2: AML
- Topic 3: Accreditation (example)

Frontend must:
- Show required topics from CTR.
- Show issuer whitelist from TIR for each topic.
- Highlight which claims are missing.

---

## G) Page-Level Access Checks (Must Implement)

### /identity
Checks:
- JWT or Wallet connected (read-only allowed)
Displays:
- IR identity info + missing claims (source of truth: IR `IsVerified`)

### /kyc-provider
Checks:
- Wallet in TIR for topic 1
Actions:
- OnchainID add claim, create identity if needed

### /admin/identities
Checks:
- IR owner only
Actions:
- Register/unregister identities, set IR pointers

### /issuance
Checks:
- Factory admin only
Actions:
- `Factory.CreateToken`, lifecycle set to DRAFT

### /manage
Checks:
- Wallet connected
Actions:
- Transfer, redemption request, identity view
Role-based sections for owner/issuer/controller

### /token-admin
Checks:
- Token role required (owner/issuer/controller/agent)
Actions:
- Admin panel, issuance approvals, redemption approvals, compliance tools

### /compliance
Checks:
- Compliance owner only
Actions:
- Set countries, limits, modules + audit log entries

### /issuers
Checks:
- Issuer only
Actions:
- View issuer portfolio, holders, pending compliance blocks

### /activity-logs
Checks:
- Platform owner only
Actions:
- Audit trail for compliance/identity events

---

## H) Audit Trail Rules (Non-Negotiable)

Every privileged change must record:
- `who` (wallet + user id)
- `what` (action type)
- `when`
- `reason`
- `before → after` diff
- optional `tx_hash`

---

## I) Investor UX Enhancements

Per asset, show:
- Holding amount
- Compliance status
- Transfer limits / country restrictions
- Redemption eligibility
- Risk disclosures

---

## J) Issuer UX Enhancements

Per asset, show:
- Holder count + balances
- Issuance requests (pending/approved)
- Compliance blocks (who is blocked + why)
- Redemption queue

---

## K) Indexer Rules

Indexer should maintain:
- Token balances (holders)
- Issuance requests (issue_asset + approve_issue)
- Redemption requests
- Asset lifecycle state
- Health checkpoints

Expose health:
- `/health`
- `/indexer/status`

---

## L) Implementation Checklist (Plan)

1. Add lifecycle state model + UI gating.
2. Wire compliance simulation into transfer/issuance forms.
3. Add identity snapshots for audit/legal checks.
4. Index issuance requests and render “Recent Issuances”.
5. Add issuer dashboard data (holders, blocks, redemption queue).
6. Add activity log page + backend audit trail.

---

# Page → Required Queries → Role Checks (No Ambiguity)

Use this matrix to decide what to show, and which contract is the source of truth.
Addresses from `Contract Query Reference Guide.txt`:
- Factory: `zig1j8xs2n3ukeeaggr5dm49twth2mqnqey74k7wxe420rf0t45ksd7sag704c`
- Identity Registry (IR): `zig1k9tgxhx5u7ckk7fwsqnezpsavk6sxsnt2yzrslg00etng4pj7skqhdl9uy`
- Trusted Issuers Registry (TIR): `zig1g7rx34vu76ckdupyclf7s0nq0rrtje6elrj5s6jl8htndm4xhc0sffnsrw`
- Claim Topics Registry (CTR): `zig1z47k5f09afk7sr46rg7zkzj70xhsvu9eu95hmsjsf5c9rfvvqh0sejrlvh`
- Compliance: `zig1mch49ad7hrtn0y3aq6958tfckrju0l2lq66hvfh74lsjmeu56xusjkehgp`
- Token: per-asset token contract from Factory `Token` / `AllTokens`

## /identity (Investor Identity)
Queries:
- IR `is_verified { wallet }`
- IR `identity { wallet }` (OnchainID + country)
- CTR `required_topics {}`
- TIR `all_issuers {}` (build issuer whitelist per topic)
- OnchainID `claims_by_topic { topic }` (optional display)
Role checks:
- Any logged-in user (wallet connected)
UI rules:
- If verified: show identity status + claims summary.
- If not verified: show missing topics + KYC application form.

## /kyc-provider (Claim Issuer)
Queries:
- TIR `is_issuer_for_topic { issuer: wallet, topic: 1 }`
- TIR `issuer_topics { issuer: wallet }`
- CTR `required_topics {}`
Role checks:
- Wallet must be authorized in TIR for topic 1.
Actions:
- OnchainID `add_claim` (topic 1).
- Optional: create OnchainID if missing.
- Batch KYC uses Token `batch_set_kyc` (token owner/agent).

## /admin/identities (IR Owner)
Queries:
- IR `config {}`
Role checks:
- Wallet must match IR owner.
Actions:
- IR `register_identity`, `unregister_identity`.

## /issuance (Factory Admin)
Queries:
- Factory `config {}`
Role checks:
- Wallet must match factory admin.
Actions:
- Factory `create_token`.
Follow-up:
- Token owner must call Token `create_asset` before issuances work.

## /manage (All Users)
Queries:
- Token `balance { wallet }` for selected token.
- Token `roles {}` to show role tabs.
- IR `is_verified { wallet }`
Role checks:
- Any connected wallet.
Actions:
- Transfer: Token `transfer`.
- Redemption request: Token `request_redemption`.
- Identity tab: IR verification info.

## /token-admin (Token Roles)
Queries:
- Token `roles {}` (owner/issuer/controller)
- Token `asset_info { asset_id }` (token internal asset entry)
- Token `issuance_requests` (if implemented) or indexer data
- Token `redemption_requests`
Role checks:
- Wallet must be owner/issuer/controller/agent.
Actions:
- Owner: `create_asset`, `pause`, `freeze`, agents.
- Issuer: `issue_asset`.
- Controller: `approve_issue`, `approve_redemption`.

## /compliance (Compliance Owner)
Queries:
- Compliance `config {}`
Role checks:
- Wallet must match compliance owner.
Actions:
- Compliance `set_allowed_countries`, `set_per_address_limit`.
Notes:
- Always call Compliance `can_transfer` for simulation in UI.

## /issuers (Issuer Portfolio)
Queries:
- Factory `all_tokens {}` for assets
- Token `roles {}` to confirm issuer role
- Token `balance { address }` for indexed holders (backend)
Role checks:
- Wallet must be issuer for the token (Token `roles.issuer`).
Actions:
- View holders, compliance blocks, redemption queue.

## /activity-logs (Platform Owner)
Queries:
- Backend `/activity-logs`
Role checks:
- JWT user with `platform_owner` role.

---

## Source-of-Truth Rules (Enforced)

- Roles: Token `roles {}` is the source of truth for token owner/issuer/controller.
- KYC: IR `is_verified` is the only verification source.
- Compliance: Compliance `can_transfer` is the only transfer gate.
- Factory admin: Factory `config.admin`.
- TIR/CTR: TIR + CTR define required topics and authorized issuers.
