# 🎯 TREX Frontend Wiring - Complete Implementation Plan

**Date**: December 6, 2025  
**Project**: CW-3643 TREX Security Token Frontend  
**Backend**: 6 deployed TREX contracts on ZigChain testnet  

---

## 📋 PROJECT UNDERSTANDING

### Backend Architecture (Deployed & Tested ✅)

**Deployed Contracts on ZigChain Testnet:**

```bash
# TREX Suite Contract Addresses (from scripts/last_deploy.env)
TREX_CTR_ADDR=zig1395e2g3r027zkqzwzd80vndmry2mchmrqsfvlpe08klyhadvx7qsdksx60  # Claim Topics Registry
TREX_TIR_ADDR=zig13n35tvz8xynq8sh8gnjf7yjg23ndem8fhhdw6uuwdm035anzsnkqh286at  # Trusted Issuers Registry
TREX_IR_ADDR=zig1pjn4hd64fjms4tpuprfdct40cs67xhan4jjjs309rd3rkz7v3sdq2x3ply   # Identity Registry
TREX_COMPLIANCE_ADDR=zig1ysn73dvppe782gedztkrm8lssupc42my6lfzjc6xadq5z6xyw05qhyk2y4  # Compliance Contract
TREX_TOKEN_ADDR=zig1wmaqftzcu3azfeazmsphgl6rn75drkye8dv4j7jdltrzxl23ex4st53f85  # CW3643 Token

# OnChainID Code (for creating identities)
CODE_ONCHAINID=1566

# Example OnChainID instances
ISSUER_IDENTITY=zig139hh8qq7nkcq6k3g2489g9wnlwuw8gvl4tm6pvk0e02xzt0h9n5qg8qyzu
INVESTOR_IDENTITY=zig1xluthvmel70tfjhdys8pkmtmw25y3ej6sw959m2mvrdlgnq6t9ksy9psu6
```

**Contract Flow (Validated 8/8 Tests):**

```
┌──────────────────────────────────────────────────────────────┐
│                    TREX ARCHITECTURE                          │
└──────────────────────────────────────────────────────────────┘

1. TOKEN CONTRACT (cw3643-token)
   ├─ Transfer (requires compliance check)
   ├─ Mint (issuer only, requires verified recipient)
   ├─ Burn
   ├─ Freeze/Unfreeze
   ├─ Pause/Unpause
   └─ Query: token_info, balance, allowance

2. IDENTITY REGISTRY (identity_registry)
   ├─ RegisterIdentity (wallet → OnChainID → country)
   ├─ UnregisterIdentity
   ├─ IsVerified (checks claims via TIR & CTR)
   └─ Query: identity, config

3. TRUSTED ISSUERS REGISTRY (trusted_issuers_registry)
   ├─ AddIssuer (issuer address + topic IDs)
   ├─ RemoveIssuer
   ├─ UpdateIssuerTopics
   └─ Query: issuer_topics, is_issuer_for_topic, all_issuers

4. CLAIM TOPICS REGISTRY (claim_topics_registry)
   ├─ SetRequiredTopics (e.g., [1=KYC, 2=AML])
   └─ Query: required_topics

5. ONCHAINID (onchainid)
   ├─ AddClaim (topic, issuer, data, uri)
   ├─ RemoveClaim
   └─ Query: get_claim, get_claims_by_topic

6. COMPLIANCE CONTRACT (compliance_contract)
   ├─ CanTransfer (checks rules)
   ├─ Transferred (callback)
   └─ Query: can_transfer, config
```

### Frontend Structure (Partially Built)

**Current State:**
```
frontend/src/
├── app/
│   ├── (auth)/          # Login pages (placeholder)
│   ├── (dashboard)/
│   │   ├── assets/      # Asset listing
│   │   ├── compliance/  # Compliance dashboard
│   │   ├── issuance/    # Create new assets
│   │   └── page.tsx     # Main dashboard (MOCK DATA)
│   └── api/             # Next.js API routes (empty)
├── components/
│   ├── rwa/
│   │   ├── asset-card.tsx           # Asset display (good UI)
│   │   ├── compliance-dashboard.tsx  # Compliance stats
│   │   └── ...
│   ├── theme/           # Theme switcher
│   └── ui/              # shadcn components
├── hooks/
│   ├── use-assets.ts    # PLACEHOLDER - needs implementation
│   ├── use-theme.ts     # ✅ Working
│   └── use-wallet.ts    # PLACEHOLDER - needs implementation
├── lib/
│   ├── contract.ts         # PLACEHOLDER client (RWA registry concept, not TREX)
│   ├── cosmos-client.ts    # Basic CosmWasm connection (needs Keplr)
│   ├── zigchain-config.ts  # PLACEHOLDER addresses
│   └── utils.ts            # ✅ Working
└── types/
    ├── cosmos.ts        # Basic types
    └── rwa.ts           # RWAAsset interface (not matching TREX)
```

**Issues Identified:**

1. ❌ **Mock Data Everywhere**: Dashboard uses `mockAssets`, not real blockchain data
2. ❌ **Wrong Contract Addresses**: `CONTRACT_ADDRESSES` has placeholders `zig1...`
3. ❌ **Wrong Contract Model**: Code assumes "RWA Registry" contract (doesn't exist), not TREX suite
4. ❌ **Missing Wallet Integration**: No Keplr/Leap connection
5. ❌ **Missing Types**: Contract messages don't match Rust schemas
6. ❌ **No Identity Management**: No OnChainID, claims, or verification UI
7. ❌ **No Compliance Checks**: UI doesn't query actual compliance status

---

## 🎯 IMPLEMENTATION PLAN

### Phase 1: Foundation (Tasks 3-4)

#### Task 3: Create Contract Interface Types ✅

**Location**: `frontend/src/types/trex-contracts.ts`

```typescript
// Exact matches to Rust contract schemas

// ========== TOKEN CONTRACT ==========
export interface TokenInfo {
  name: string;
  symbol: string;
  decimals: number;
  total_supply: string;
}

export interface BalanceResponse {
  balance: string;
}

export interface TokenQueryMsg {
  token_info?: {};
  balance?: { address: string };
  allowance?: { owner: string; spender: string };
}

export interface TokenExecuteMsg {
  transfer?: { recipient: string; amount: string };
  mint?: { recipient: string; amount: string };
  burn?: { amount: string };
  freeze?: { address: string };
  unfreeze?: { address: string };
  pause?: {};
  unpause?: {};
}

// ========== IDENTITY REGISTRY ==========
export interface IsVerifiedResponse {
  verified: boolean;
  reason?: string;
}

export interface IdentityResponse {
  wallet: string;
  identity_addr?: string;
  country?: string;
}

export interface IRQueryMsg {
  is_verified?: { wallet: string };
  identity?: { wallet: string };
  config?: {};
}

export interface IRExecuteMsg {
  register_identity?: {
    wallet: string;
    identity_addr: string;
    country?: string;
  };
  unregister_identity?: { wallet: string };
}

// ========== TRUSTED ISSUERS REGISTRY ==========
export interface IssuerTopicsResponse {
  issuer: string;
  topics: number[];
}

export interface AllIssuersResponse {
  issuers: Array<{
    issuer: string;
    topics: number[];
  }>;
}

export interface TIRQueryMsg {
  issuer_topics?: { issuer: string };
  is_issuer_for_topic?: { issuer: string; topic: number };
  all_issuers?: {};
}

export interface TIRExecuteMsg {
  add_issuer?: { issuer: string; topics: number[] };
  remove_issuer?: { issuer: string };
  update_issuer_topics?: { issuer: string; topics: number[] };
}

// ========== CLAIM TOPICS REGISTRY ==========
export interface RequiredTopicsResponse {
  topics: number[];
}

export interface CTRQueryMsg {
  required_topics?: {};
}

export interface CTRExecuteMsg {
  set_required_topics?: { topics: number[] };
}

// ========== ONCHAINID ==========
export interface Claim {
  topic: number;
  issuer: string;
  data: string;
  uri: string;
}

export interface ClaimResponse {
  claim?: Claim;
}

export interface OIDQueryMsg {
  get_claim?: { topic: number; issuer: string };
  get_claims_by_topic?: { topic: number };
}

export interface OIDExecuteMsg {
  add_claim?: {
    topic: number;
    issuer: string;
    data: string;
    uri: string;
  };
  remove_claim?: { topic: number; issuer: string };
}

// ========== COMPLIANCE CONTRACT ==========
export interface CanTransferResponse {
  allowed: boolean;
  reason?: string;
}

export interface ComplianceQueryMsg {
  can_transfer?: {
    token: string;
    from: string;
    to: string;
    amount: string;
  };
}
```

#### Task 4: Update Configuration with Real Addresses

**File**: `frontend/src/lib/zigchain-config.ts`

**Changes**:
```typescript
// BEFORE (placeholder):
export const CONTRACT_ADDRESSES = {
  rwaRegistry: process.env.NEXT_PUBLIC_RWA_REGISTRY_CONTRACT || 'zig1...',
  // ...
};

// AFTER (real addresses):
export const TREX_CONTRACTS = {
  token: process.env.NEXT_PUBLIC_TREX_TOKEN || 'zig1wmaqftzcu3azfeazmsphgl6rn75drkye8dv4j7jdltrzxl23ex4st53f85',
  identityRegistry: process.env.NEXT_PUBLIC_TREX_IR || 'zig1pjn4hd64fjms4tpuprfdct40cs67xhan4jjjs309rd3rkz7v3sdq2x3ply',
  trustedIssuers: process.env.NEXT_PUBLIC_TREX_TIR || 'zig13n35tvz8xynq8sh8gnjf7yjg23ndem8fhhdw6uuwdm035anzsnkqh286at',
  claimTopics: process.env.NEXT_PUBLIC_TREX_CTR || 'zig1395e2g3r027zkqzwzd80vndmry2mchmrqsfvlpe08klyhadvx7qsdksx60',
  compliance: process.env.NEXT_PUBLIC_TREX_COMPLIANCE || 'zig1ysn73dvppe782gedztkrm8lssupc42my6lfzjc6xadq5z6xyw05qhyk2y4',
  onchainIdCodeId: 1566,
};
```

**Also create**: `frontend/.env.local`
```env
NEXT_PUBLIC_ZIGCHAIN_RPC=https://public-zigchain-testnet-rpc.numia.xyz/
NEXT_PUBLIC_ZIGCHAIN_CHAIN_ID=zig-test-2
NEXT_PUBLIC_TREX_TOKEN=zig1wmaqftzcu3azfeazmsphgl6rn75drkye8dv4j7jdltrzxl23ex4st53f85
NEXT_PUBLIC_TREX_IR=zig1pjn4hd64fjms4tpuprfdct40cs67xhan4jjjs309rd3rkz7v3sdq2x3ply
NEXT_PUBLIC_TREX_TIR=zig13n35tvz8xynq8sh8gnjf7yjg23ndem8fhhdw6uuwdm035anzsnkqh286at
NEXT_PUBLIC_TREX_CTR=zig1395e2g3r027zkqzwzd80vndmry2mchmrqsfvlpe08klyhadvx7qsdksx60
NEXT_PUBLIC_TREX_COMPLIANCE=zig1ysn73dvppe782gedztkrm8lssupc42my6lfzjc6xadq5z6xyw05qhyk2y4
```

### Phase 2: Core Integration (Tasks 5-7)

#### Task 5: Build TREX Contract Client

**File**: `frontend/src/lib/trex-client.ts`

**Structure**:
```typescript
export class TrexClient {
  // Token operations
  async getTokenInfo()
  async getBalance(address: string)
  async transfer(recipient: string, amount: string)
  async mint(recipient: string, amount: string) // issuer only
  async burn(amount: string)
  
  // Identity operations
  async isVerified(wallet: string)
  async getIdentity(wallet: string)
  async registerIdentity(wallet: string, identityAddr: string, country?: string)
  
  // OnChainID operations
  async instantiateOnChainId(owner: string)
  async addClaim(identityAddr: string, topic: number, data: string, uri: string)
  async getClaim(identityAddr: string, topic: number, issuer: string)
  
  // Compliance checks
  async canTransfer(from: string, to: string, amount: string)
  
  // Registry queries
  async getTrustedIssuers()
  async getRequiredTopics()
}
```

#### Task 6: Implement Wallet Connection

**File**: `frontend/src/hooks/use-wallet.ts`

**Features**:
- Keplr/Leap detection
- ZigChain network addition (if not exists)
- Account change listener
- Disconnect functionality
- Balance tracking

#### Task 7: Create Assets Data Hook

**File**: `frontend/src/hooks/use-assets.ts`

**Replaces mock data with**:
- Query token info from `TREX_TOKEN_ADDR`
- Fetch compliance status
- Get identity verification state
- Format data to match `AssetCard` props

### Phase 3: UI Components (Tasks 8-10)

**Component Mapping**:

| UI Need | File | Integration |
|---------|------|-------------|
| Compliance indicator | `compliance-status.tsx` | Query `isVerified`, show KYC/AML claims |
| Identity registration | `identity-manager.tsx` | Forms for `registerIdentity`, `addClaim` |
| Token transfers | `token-transfer.tsx` | `transfer` with compliance pre-check |
| Minting (issuer) | `mint-tokens.tsx` | `mint` with verification check |
| Admin controls | `admin-panel.tsx` | Freeze, pause, force transfer |

### Phase 4: Advanced Features (Tasks 11-14)

**Issuance Flow** (New TREX token deployment - for future):
- Step 1: Upload token metadata
- Step 2: Set compliance rules
- Step 3: Deploy OnChainID for issuer
- Step 4: Configure registries
- Step 5: Mint initial supply

**Admin Dashboard**:
- Manage trusted issuers (add/remove)
- Set claim topics (KYC, AML, Accreditation)
- View all registered identities
- Analytics: Total supply, verified users, transfers

**Investor Flow**:
1. Connect wallet
2. Check if OnChainID exists
3. If not, create OnChainID
4. Submit for KYC (off-chain trigger → on-chain claim by issuer)
5. Register identity in IR
6. View verified status
7. Buy/transfer tokens

### Phase 5: Polish (Tasks 15-18)

- Transaction confirmation modals
- Loading skeletons
- Error boundaries with helpful messages
- Toast notifications for success/errors
- Explorer links for TX hashes
- Refresh button to re-fetch data

---

## 🔧 TECHNICAL SPECIFICATIONS

### Contract Message Examples

**Transfer Tokens:**
```json
// Execute
{
  "transfer": {
    "recipient": "zig1...",
    "amount": "1000000"
  }
}

// Query balance first
{
  "balance": {
    "address": "zig1..."
  }
}
// Response: { "balance": "5000000" }
```

**Check if Verified:**
```json
// Query
{
  "is_verified": {
    "wallet": "zig1..."
  }
}
// Response: { "verified": true, "reason": null }
// OR: { "verified": false, "reason": "No KYC claim from trusted issuer" }
```

**Register Identity:**
```json
// Execute
{
  "register_identity": {
    "wallet": "zig1...",
    "identity_addr": "zig1...onchainid...",
    "country": "US"
  }
}
```

**Add KYC Claim to OnChainID:**
```json
// Execute (on OnChainID contract)
{
  "add_claim": {
    "topic": 1,  // KYC
    "issuer": "zig1...bank...",
    "data": "KYC_VERIFIED_2025",
    "uri": "https://kyc-provider.com/proof"
  }
}
```

### Data Flow Example

**User wants to transfer 1000 tokens:**

1. Frontend: `TrexClient.transfer("zig1bob...", "1000000")`
2. Smart Contract receives transfer request
3. Contract checks:
   - ✅ Sender has balance
   - ✅ Token not paused
   - ✅ Sender not frozen
   - → Query IdentityRegistry: `isVerified(sender)`
     - → IR queries TrustedIssuersRegistry for allowed issuers
     - → IR queries ClaimTopicsRegistry for required topics [1, 2]
     - → IR queries sender's OnChainID for claims
     - → Returns `verified: true`
   - → Query IdentityRegistry: `isVerified(recipient)`
     - → Same process
   - → Query ComplianceContract: `canTransfer(sender, recipient, amount)`
     - → Checks country restrictions, transfer limits, etc.
     - → Returns `allowed: true`
4. All checks pass → Execute transfer
5. Emit Transfer event
6. Frontend shows success toast
7. Refresh balances

---

## 📦 DEPENDENCIES TO ADD

```json
// package.json additions
{
  "dependencies": {
    "@cosmjs/cosmwasm-stargate": "^0.32.4",
    "@cosmjs/proto-signing": "^0.32.4",
    "@cosmjs/stargate": "^0.32.4",
    "@keplr-wallet/types": "^0.12.0",
    "long": "^5.2.3"
  }
}
```

---

## 🚀 ROLLOUT PLAN

### Week 1: Foundation
- [x] Analyze project (completed)
- [ ] Create contract types
- [ ] Update config with real addresses
- [ ] Build basic TrexClient
- [ ] Test with hardcoded wallet

### Week 2: Core Features
- [ ] Wallet integration (Keplr)
- [ ] Asset data hook
- [ ] Dashboard with real data
- [ ] Transfer functionality

### Week 3: Advanced
- [ ] Identity management UI
- [ ] Compliance dashboard
- [ ] Admin features
- [ ] Investor onboarding

### Week 4: Polish
- [ ] Error handling
- [ ] Loading states
- [ ] Real-time updates
- [ ] Testing & fixes

---

## ✅ SUCCESS CRITERIA

**When is frontend "complete"?**

1. ✅ Connect Keplr/Leap wallet to ZigChain testnet
2. ✅ Display real token data from `TREX_TOKEN_ADDR`
3. ✅ Show user's balance and verification status
4. ✅ Transfer tokens with compliance pre-check
5. ✅ Verify identity (show claims from OnChainID)
6. ✅ Admin can add trusted issuers, set topics
7. ✅ Investor can see onboarding progress
8. ✅ All operations show TX hashes & status
9. ✅ Error messages are helpful
10. ✅ UI remains clean and professional (existing design maintained)

---

## 🎯 CURRENT STATUS

- ✅ Smart contracts deployed and tested (8/8 tests passing)
- ✅ Frontend UI designed (good looking, clean)
- ❌ No real blockchain integration
- ❌ Mock data everywhere
- ❌ No wallet connection

**Next Immediate Step**: Start Task 3 (Create contract types)

