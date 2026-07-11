## Contract Overview (Frontend Reference)

This document lists each on-chain contract, its purpose, key execute/query entrypoints, and the roles that can call them. Use this to design a correct frontend flow.

---

### 1) TREX Factory (`contracts/trex_factory`)

Purpose:
- Factory that creates a dedicated CW3643 token contract per asset.
- Stores asset metadata at the factory level and returns token contract addresses.

Key Execute:
- `CreateToken`: Admin-only. Creates a new asset + token contract.
- `UpdateConfig`: Admin-only. Update token code ID, identity registry, compliance address, default roles.
- `UpdateAdmin`: Admin-only. Transfer factory admin.

Key Query:
- `Config`: Factory config (admin, code ID, shared IR/compliance, default roles).
- `Token { asset_id }`: Factory asset metadata + token contract.
- `AllTokens { start_after, limit }`: List all assets/tokens.
- `AssetIdByContract { contract }`: Lookup asset_id by token contract.

Frontend implications:
- Asset creation lives here; only the factory admin can create assets.
- Factory metadata is not the same as token internal asset entries (CW3643 `CreateAsset`).

---

### 2) CW3643 Token (`contracts/cw3643-token`)

Purpose:
- The per-asset token contract; holds balances, KYC status, and RWA flows (issue/redeem).

Key Execute (role-sensitive):
- `Transfer`, `TransferFrom`, `Approve`: Standard CW20.
- `Mint`: Issuer-only.
- `Burn`: Token holder (burns own balance).
- `CreateAsset`: Token owner-only. Creates the internal asset entry in token contract.
- `IssueAsset`: Issuer-only. Creates issuance request (does not mint yet).
- `ApproveIssue`: Controller-only. Approves request and mints to recipient.
- `RequestRedemption`: Token holder. Locks/burns balance into a request.
- `ApproveRedemption`: Controller-only. Finalizes redemption and burns supply.
- `SetKycStatus`, `BatchSetKyc`: Owner or agent (see contract).
- `Freeze`, `Unfreeze`, `FreezeMany`: Owner or agent.
- `UpdateOwner`, `UpdateIssuer`, `UpdateController`: Owner-only.
- `Pause`, `Unpause`: Owner-only.
- `SetTransferLimit`: Owner-only.

Key Query:
- `TokenInfo`, `TotalSupply`, `Balance`, `Allowance`
- `Roles` (owner, issuer, controller)
- `AssetInfo { asset_id }` (token internal asset entry)
- `RedemptionRequests`
- `KycStatus`, `Agents`, `Frozen`, `Paused`, `ComplianceMetrics`

Frontend implications:
- “Issue asset” is a request, not a mint. Mint happens on `ApproveIssue`.
- `CreateAsset` must be done by token owner before `IssueAsset` works.
- For transfer/issuance, identity verification happens via Identity Registry + Compliance.

---

### 3) Identity Registry (`contracts/identity_registry`)

Purpose:
- Maps wallet address → OnchainID contract address + country.
- Verifies wallets by checking claims on OnchainID using Trusted Issuers and Claim Topics.

Key Execute:
- `RegisterIdentity`: Owner-only. Links wallet → OnchainID + country.
- `UnregisterIdentity`: Owner-only.
- `UpdateOwner`: Owner-only.
- `UpdateTrustedIssuers`: Owner-only.
- `UpdateClaimTopics`: Owner-only.

Key Query:
- `IsVerified { wallet }`: Returns verified + reason.
- `Identity { wallet }`: Returns OnchainID address + country.
- `Config`: Owner + pointers to TIR/CTR.

Frontend implications:
- Registration is owner-only (identity registry admin).
- Verification checks TIR + CTR and then OnchainID claims for required topics.

---

### 4) Trusted Issuers Registry (TIR) (`contracts/trusted_issuers_registry`)

Purpose:
- Global list of which issuer wallets are allowed to issue which claim topics.

Key Execute (owner-only):
- `AddIssuer { issuer, topics }`
- `UpdateIssuerTopics { issuer, topics }`
- `RemoveIssuer { issuer }`
- `UpdateOwner`

Key Query:
- `IssuerTopics { issuer }`
- `IsIssuerForTopic { issuer, topic }`
- `AllIssuers`

Frontend implications:
- KYC provider UI should verify that the wallet is a trusted issuer for topic 1 before adding claims.

---

### 5) Claim Topics Registry (CTR) (`contracts/claim_topics_registry`)

Purpose:
- Defines required claim topics for verification (e.g., KYC=1, AML=2).

Key Execute (owner-only):
- `SetRequiredTopics { topics }`
- `UpdateOwner`

Key Query:
- `RequiredTopics`
- `Owner`

Frontend implications:
- Identity verification depends on this list.

---

### 6) Compliance Contract (`contracts/compliance_contract`)

Purpose:
- Transfer rule enforcement and plug-in compliance modules.

Key Execute (owner-only):
- `SetAllowedCountries { countries }`
- `SetPerAddressLimit { address, limit }`
- `AddModule`, `RemoveModule`
- `SetIdentityRegistry`, `UpdateOwner`

Key Execute (callbacks from token):
- `Transferred`, `Created`, `Destroyed`

Key Query:
- `CanTransfer { token, from, to, amount }`
- `Config`, `Modules`, `ModuleInfo`

Frontend implications:
- “Can transfer?” checks should use `CanTransfer`.
- Compliance config screens should be owner-only.

---

### 7) OnchainID (`contracts/onchainid`)

Purpose:
- Stores claims (topic/issuer/data) for an identity.
- Validates claims using TIR (Trusted Issuers) if configured.

Key Execute:
- `AddClaim { topic, issuer, data, expires_at }` (owner-only).
- `RevokeClaim { topic, claim_id }` (owner-only).
- `UpdateOwner` (owner-only).

Key Query:
- `ClaimsByTopic { topic }`
- `HasValidClaim { topic, issuer_whitelist, at_time }`
- `TestTirQuery { issuer, topic }`
- `GetTirAddress`

Frontend implications:
- KYC providers add claims on investor OnchainID.
- Identity Registry uses `HasValidClaim` to verify.

---

## Role Summary (Frontend)

- Factory admin: creates assets (factory CreateToken), sets defaults, updates factory config.
- Token owner: creates token asset entry (`CreateAsset`), updates roles, pause/freeze, manage agents.
- Token issuer: issues tokens (`IssueAsset`) and can mint via `Mint`.
- Token controller: approves issuance/redemption.
- Identity registry owner: registers wallets to OnchainID (register/unregister).
- Trusted issuer: allowed to issue claims for specific topics.
- Compliance owner: sets allowed countries and transfer limits, manages modules.

---

## Frontend Flow Notes

- Asset creation = Factory `CreateToken` (admin only).
- Token internal asset entry = Token `CreateAsset` (owner only).
- Issuance request = Token `IssueAsset` (issuer). Mint happens on `ApproveIssue` (controller).
- Redemption request = Token `RequestRedemption` (holder). Burn happens on `ApproveRedemption` (controller).
- Identity verification = Identity Registry `IsVerified` + OnchainID claims.
- KYC provider UX must verify TIR topic authorization before adding claims.

---

## Current Frontend Flow (As Implemented)

This section describes how the current frontend behaves today, which pages exist, and which contracts or backend APIs they use.

### Authentication & Routing
- Login/Register pages store JWTs in localStorage (`rwa_access_token`, `rwa_refresh_token`).
- Root layout redirects to `/login` when no access token is present.
- Wallet connection (Keplr) is still used for on-chain actions; backend JWT controls protected API endpoints (activity logs, compliance logs, etc.).

### Dashboard Home (`/`)
- UI-only dashboard cards and summary widgets.
- No direct on-chain write operations here.

### Assets List (`/assets`)
- Uses `useAssets` (with backend `/indexed/assets` fallback to factory query).
- Shows factory-level asset metadata and links to asset detail pages.

### Asset Detail (`/assets/[id]`)
- Shows factory metadata (asset name, token contract, factory asset id).
- Displays token contract address; mint/issue actions are not initiated here.

### Token Management (`/manage`)
- Wallet must be connected.
- Token selector drives all actions for a chosen token.
- Uses on-chain `balance` query for the connected wallet (`useTokenBalance`).
- Tabs: Transfer (CW3643 `Transfer`/`TransferFrom`), Identity (Identity status + IR admin tools).

### Token Admin (`/token-admin`)
- Wallet must be connected.
- Token selector drives all actions for chosen token.
- Shows Admin Panel, Issuance & Redemption, Compliance Rules (if role allows).
- Issuance/Redemption uses token contract:
  - Issue requests: `IssueAsset` (issuer).
  - Approve issue: `ApproveIssue` (controller).
  - Request redemption: `RequestRedemption` (holder).
  - Approve redemption: `ApproveRedemption` (controller).
- Batch KYC has been moved off this page.

### KYC Provider (`/kyc-provider`)
- Accessible to trusted issuers for topic 1 (KYC).
- Shows pending KYC applications (local storage).
- Approve flow:
  - Create OnchainID if missing (OnchainID instantiate).
  - Add KYC claim (OnchainID `AddClaim` topic 1).
- Includes Batch KYC operations:
  - Requires selecting a token contract.
  - Calls token `BatchSetKyc` (owner/agent).

### Compliance (`/compliance`)
- Intended for compliance owner/factory admin.
- Uses Compliance Rules Manager:
  - On-chain: `SetAllowedCountries`, `SetPerAddressLimit`.
  - Backend: audit log record with reason + tx hash.
- Includes compliance tabs but still uses on-chain calls for enforcement.

### Issuance (`/issuance`)
- Factory admin only.
- Creates new asset tokens via factory `CreateToken`.
- Recent tab currently uses asset list (factory data), not issuance requests.

### Identity (`/identity`)
- Investor identity view.
- Shows identity status from Identity Registry `IsVerified` and OnchainID.
- KYC application form is shown until verified.

### Admin Identities (`/admin/identities`)
- Identity Registry owner tools.
- Register/unregister wallet to OnchainID (`RegisterIdentity`, `UnregisterIdentity`).

### Issuers (`/issuers`)
- Uses backend indexed assets.
- Filters by issuer wallet (legal owner).
- Shows holders from indexed balances (tracked wallets + tx scan).

### Activity Logs (`/activity-logs`)
- Owner-only (platform owner).
- Uses backend `/activity-logs` to show compliance/identity audit records.

---

## Current Gaps in Flow

- Issuance “Recent” uses factory assets instead of actual issuance requests.
- Token contract holder discovery depends on indexed wallets; no global holder list on-chain.
- Compliance simulation endpoint exists but is not wired into UI.
- Identity snapshots exist in backend but are not yet driven by KYC Provider flow.
