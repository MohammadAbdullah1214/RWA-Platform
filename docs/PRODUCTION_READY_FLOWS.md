# Zamanat RWA Platform – Production-Ready User Flows & Implementation Plan

**Document Version:** 2.0  
**Author:** Senior RWA Platform Architect (10 Years Experience)  
**Date:** 2026-01-13  
**Status:** Planning Phase - Ready for Implementation

---

## Executive Summary

After analyzing the ERC-3643/TREX contract architecture, backend implementation, and current frontend flow, I've identified **critical gaps** and **flow improvements** needed for a production-ready RWA platform. This document provides a complete, role-based user journey specification with exact contract interactions.

---

## 🎯 Core Architecture Principles (Validated)

### ✅ **Correct Separation**

1. **Identity Layer** (Global): IR, OnchainID, TIR, CTR
2. **Asset Layer** (Per-Token): Factory, Token, Compliance

### ✅ **Single Source of Truth**

- Verification: `IR.is_verified(wallet)`
- Roles: `Token.roles()`
- Transfer Rules: `Compliance.can_transfer()`
- Factory Admin: `Factory.config().admin`

---

## 🚨 Critical Issues Found in Current Flow

### **Issue #1: Missing Issuance Request Tracking**

**Problem:** The flow mentions `IssueAsset` and `ApproveIssue` but doesn't specify:

- How issuance requests are stored
- How controllers see pending requests
- The UI for request approval workflow

**Solution:** Add `/token-admin/issuance-requests` page with:

- Pending requests table
- Approve/Reject actions
- Request history and audit trail

### **Issue #2: Incomplete Asset Lifecycle**

**Problem:** No clear state machine for assets from creation to closure.

**Solution:** Implement explicit lifecycle states:

```
DRAFT → ACTIVE → PAUSED → REDEEMING → CLOSED
```

### **Issue #3: Missing Investor Onboarding Flow**

**Problem:** Document doesn't specify step-by-step investor journey.

**Solution:** Add complete onboarding wizard (see below).

### **Issue #4: No Compliance Pre-Check UI**

**Problem:** Users can attempt transfers that will fail compliance.

**Solution:** Add real-time compliance simulation before every action.

### **Issue #5: Unclear KYC Provider Workflow**

**Problem:** How does a KYC provider process multiple applications?

**Solution:** Add batch KYC processing interface.

---

## 👥 Complete User Journeys (Production-Ready)

### **Journey 1: New Investor Onboarding**

#### **Step 1: Landing & Discovery** (`/` or `/assets`)

- **Access:** Public
- **UI:** Browse available tokenized assets
- **Actions:**
  - View asset details (read-only)
  - See compliance requirements
  - "Invest Now" → triggers wallet connect

#### **Step 2: Wallet Connection** (Modal)

- **Access:** Public
- **UI:** Keplr/Leap wallet connection
- **Backend:** Create JWT session
- **Redirect:** `/identity` (first-time) or `/assets` (returning)

#### **Step 3: Identity Check** (`/identity`)

- **Access:** Authenticated users
- **Queries:**
  ```
  IR.is_verified(wallet)
  IR.identity(wallet)
  CTR.required_topics()
  ```
- **UI States:**
  - ✅ **Verified:** Show identity card with claims
  - ⏳ **Pending:** Show "Waiting for KYC approval" with timeline
  - ❌ **Not Started:** Show "Complete KYC" wizard

#### **Step 4: KYC Application** (`/identity/apply`)

- **Access:** Unverified users only
- **UI:** Multi-step form
  1. Personal Information
  2. Document Upload (ID, proof of address)
  3. Country Selection
  4. Submit to KYC Provider
- **Backend:**
  - Store documents in secure storage
  - Create pending KYC application
  - Notify KYC providers
- **Contract:** None yet (off-chain application)

#### **Step 5: Wait for Approval**

- **UI:** `/identity` shows pending status
- **Notifications:** Email when KYC provider processes application

#### **Step 6: KYC Provider Approves** (See Journey 3)

- **Contract Calls:**
  ```
  1. OnchainID.create(wallet) // if not exists
  2. OnchainID.add_claim(topic: 1, issuer, data)
  3. IR.register_identity(wallet, onchain_id, country)
  ```

#### **Step 7: Investor is Verified** ✅

- **UI:** `/identity` shows green checkmark
- **Redirect:** `/assets` to start investing

#### **Step 8: Browse & Invest** (`/assets`)

- **Access:** Verified investors
- **UI:** Asset cards with "Buy Tokens" button
- **Pre-Check:** `Compliance.can_transfer()` before showing buy button
- **Actions:**
  - Click "Buy Tokens"
  - Enter amount
  - Confirm transaction
  - `Token.transfer(from: seller, to: investor, amount)`

#### **Step 9: Portfolio Management** (`/manage`)

- **Access:** Token holders
- **UI:**
  - Holdings table
  - Transfer form (with compliance check)
  - Redemption request button
- **Actions:**
  - Transfer tokens
  - Request redemption
  - View transaction history

---

### **Journey 2: Asset Issuer (Tokenizing Real Estate)**

#### **Step 1: Platform Access**

- **Prerequisite:** Must be verified investor first
- **Access:** Verified users only

#### **Step 2: Request Factory Admin Access**

- **UI:** `/request-access` form
- **Process:**
  - Submit business documents
  - Platform owner reviews
  - Platform owner grants factory admin role (off-chain approval)

#### **Step 3: Create Token** (`/issuance`)

- **Access:** Factory admin ONLY
- **Query:** `Factory.config()` to verify admin
- **UI:** Multi-step issuance form (current implementation)
  1. Asset Details (name, symbol, description)
  2. Valuation (underlying value, total supply)
  3. Compliance (KYC required, jurisdictions)
  4. Tokenization (decimals, initial price)
  5. Documents (legal docs, appraisals)
- **Contract Call:**
  ```
  Factory.create_token({
    reference_id: "PROP-001",
    name: "Manhattan Luxury Apartments",
    symbol: "MLA",
    decimals: 6,
    description: "...",
    legal_owner: wallet,
    metadata: {...},
    initial_supply: 0,
    initial_holder: None
  })
  ```
- **Result:** Token contract deployed, **state = DRAFT**

#### **Step 4: Create Asset Entry** (`/token-admin/{token}`)

- **Access:** Token owner (from factory defaults)
- **UI:** "Complete Token Setup" wizard
- **Contract Call:**
  ```
  Token.create_asset({
    reference_id: "PROP-001",
    description: "...",
    legal_owner: wallet,
    metadata: {...}
  })
  ```
- **Result:** Asset entry created, **state = ACTIVE**

#### **Step 5: Issue Tokens** (`/token-admin/{token}/issue`)

- **Access:** Token issuer
- **UI:** Issuance request form
  - Asset ID
  - Recipient (can be self or investor)
  - Amount
  - Reason
- **Contract Call:**
  ```
  Token.issue_asset({
    asset_id: 1,
    recipient: wallet,
    amount: 1000000
  })
  ```
- **Result:** Issuance request created (ID: 1), **pending controller approval**

#### **Step 6: Approve Issuance** (`/token-admin/{token}/requests`)

- **Access:** Token controller
- **UI:** Pending requests table
  - Request ID
  - Recipient
  - Amount
  - Status
  - Actions: [Approve] [Reject]
- **Contract Call:**
  ```
  Token.approve_issue({
    request_id: 1
  })
  ```
- **Result:** Tokens minted to recipient ✅

#### **Step 7: List on Marketplace** (`/assets`)

- **Backend:** Indexer picks up new token
- **UI:** Asset appears in public marketplace
- **Investors:** Can now discover and buy

---

### **Journey 3: KYC Provider (Claim Issuer)**

#### **Step 1: Platform Authorization**

- **Prerequisite:** Platform owner adds KYC provider to TIR
- **Contract Call (by IR owner):**
  ```
  TIR.add_issuer({
    issuer: kyc_provider_wallet,
    topics: [1, 2] // KYC, AML
  })
  ```

#### **Step 2: Access KYC Dashboard** (`/kyc-provider`)

- **Access:** TIR authorized issuers ONLY
- **Query:** `TIR.is_issuer_for_topic(wallet, 1)`
- **Hard Block:** If not authorized, show "Access Denied"

#### **Step 3: View Pending Applications** (`/kyc-provider/applications`)

- **Access:** KYC providers
- **Backend:** `/api/kyc/applications?status=pending`
- **UI:** Applications table
  - Applicant wallet
  - Country
  - Documents
  - Submission date
  - Actions: [Review] [Approve] [Reject]

#### **Step 4: Review Application**

- **UI:** Document viewer
  - ID verification
  - Address proof
  - Sanctions check
  - Risk assessment
- **Actions:**
  - Approve → proceed to Step 5
  - Reject → send notification
  - Request more info

#### **Step 5: Approve KYC** (`/kyc-provider/approve/{wallet}`)

- **UI:** Confirmation dialog
- **Contract Calls (sequence):**

  ```
  1. Check if OnchainID exists:
     IR.identity(wallet)

  2. If not exists, create:
     OnchainID.instantiate({
       owner: wallet,
       trusted_issuers: TIR_ADDRESS
     })

  3. Add KYC claim:
     OnchainID.add_claim({
       topic: 1, // KYC
       issuer: kyc_provider_wallet,
       data: "KYC_APPROVED",
       expires_at: timestamp + 1_year
     })

  4. Register in IR:
     IR.register_identity({
       wallet: wallet,
       identity_addr: onchain_id_address,
       country: "US"
     })
  ```

- **Result:** Investor is now verified ✅

#### **Step 6: Batch Processing** (`/kyc-provider/batch`)

- **Access:** KYC providers
- **UI:** Bulk approve interface
  - Select multiple applications
  - Batch approve
- **Contract Call:**
  ```
  Token.batch_set_kyc({
    updates: [
      { address: wallet1, status: Approved },
      { address: wallet2, status: Approved },
      ...
    ]
  })
  ```
- **Note:** This is token-level KYC, NOT identity claims

---

### **Journey 4: Platform Owner (IR Admin)**

#### **Step 1: Access Admin Panel** (`/admin/identities`)

- **Access:** IR owner ONLY
- **Query:** `IR.config()` to verify owner
- **Hard Block:** If not owner, show "Access Denied"

#### **Step 2: Manage Identity Registry**

- **UI:** Admin dashboard with tabs:
  1. Registered Identities
  2. Trusted Issuers (TIR)
  3. Claim Topics (CTR)
  4. System Configuration

#### **Step 3: Add KYC Provider** (`/admin/identities/issuers`)

- **UI:** Add issuer form
  - Issuer wallet address
  - Topics (checkboxes: KYC, AML, Accreditation)
  - Issuer name
- **Contract Call:**
  ```
  TIR.add_issuer({
    issuer: wallet,
    topics: [1, 2]
  })
  ```

#### **Step 4: Configure Required Topics** (`/admin/identities/topics`)

- **UI:** Topic management
  - Topic ID
  - Topic name
  - Required (yes/no)
- **Contract Call:**
  ```
  CTR.add_topic({
    topic: 3,
    name: "Accredited Investor"
  })
  ```

#### **Step 5: Manual Identity Registration** (Emergency)

- **UI:** Register identity form
- **Contract Call:**
  ```
  IR.register_identity({
    wallet: wallet,
    identity_addr: onchain_id,
    country: "US"
  })
  ```

---

### **Journey 5: Compliance Officer**

#### **Step 1: Access Compliance Dashboard** (`/compliance`)

- **Access:** Compliance owner ONLY
- **Query:** `Compliance.config()` to verify owner

#### **Step 2: Configure Transfer Rules**

- **UI:** Compliance settings
  - Allowed countries (multi-select)
  - Per-address limits
  - Compliance modules
- **Contract Calls:**

  ```
  Compliance.set_allowed_countries({
    countries: ["US", "UK", "SG"]
  })

  Compliance.set_per_address_limit({
    address: wallet,
    limit: 100000
  })
  ```

#### **Step 3: Test Compliance** (`/compliance/simulate`)

- **UI:** Simulation tool
  - From address
  - To address
  - Amount
  - [Simulate Transfer]
- **Query:**
  ```
  Compliance.can_transfer({
    token: token_address,
    from: from_wallet,
    to: to_wallet,
    amount: amount
  })
  ```
- **Result:** Shows if transfer would succeed + reason if blocked

---

## 📊 Page-by-Page Implementation Spec

### **Page: `/` (Landing)**

- **Access:** Public
- **Purpose:** Marketing, asset discovery
- **Components:**
  - Hero section
  - Featured assets
  - Platform stats
  - "Get Started" CTA

### **Page: `/assets` (Marketplace)**

- **Access:** Public (read), Verified (buy)
- **Queries:**
  - `Factory.all_tokens()`
  - For each token: `Token.token_info()`, `Token.total_supply()`
- **Components:**
  - Asset grid/list
  - Filters (type, location, compliance status)
  - Search
  - Asset cards with "Buy" button (if verified)

### **Page: `/assets/{id}` (Asset Details)**

- **Access:** Public
- **Queries:**
  - `Token.token_info()`
  - `Token.asset_info(asset_id)`
  - `Token.roles()`
  - `Compliance.can_transfer()` (if logged in)
- **Components:**
  - Asset overview
  - Tokenomics
  - Compliance requirements
  - Holder distribution
  - Transaction history
  - "Buy Tokens" form (if verified)

### **Page: `/identity` (Investor Identity)**

- **Access:** Authenticated
- **Queries:**
  - `IR.is_verified(wallet)`
  - `IR.identity(wallet)`
  - `CTR.required_topics()`
  - `TIR.all_issuers()`
  - `OnchainID.claims_by_topic(topic)` for each topic
- **Components:**
  - Verification status card
  - Required claims checklist
  - Missing claims alert
  - "Apply for KYC" button (if not verified)
  - Claims history table (if verified)

### **Page: `/identity/apply` (KYC Application)**

- **Access:** Unverified users
- **Backend:** `/api/kyc/apply`
- **Components:**
  - Multi-step form
  - Document upload
  - Country selector
  - Terms acceptance
  - Submit button

### **Page: `/kyc-provider` (KYC Dashboard)**

- **Access:** TIR issuers ONLY
- **Query:** `TIR.is_issuer_for_topic(wallet, 1)`
- **Components:**
  - Pending applications table
  - Approved/Rejected history
  - Batch processing tool
  - Statistics

### **Page: `/kyc-provider/review/{wallet}` (Review Application)**

- **Access:** KYC providers
- **Backend:** `/api/kyc/application/{wallet}`
- **Components:**
  - Applicant info
  - Document viewer
  - Verification checklist
  - Approve/Reject buttons
  - Notes field

### **Page: `/issuance` (Create Token)**

- **Access:** Factory admin ONLY
- **Query:** `Factory.config()`
- **Components:**
  - Factory admin notice (enhanced ✅)
  - Step indicator (enhanced ✅)
  - Multi-step form
  - Asset details
  - Valuation
  - Compliance settings
  - Document upload

### **Page: `/manage` (Portfolio)**

- **Access:** All users
- **Queries:**
  - `Token.balance(wallet)` for each token
  - `IR.is_verified(wallet)`
  - `Token.roles()`
- **Components:**
  - Holdings table
  - Transfer form (with compliance check)
  - Redemption request form
  - Transaction history
  - Role-based tabs (if owner/issuer/controller)

### **Page: `/token-admin/{token}` (Token Administration)**

- **Access:** Token owner/issuer/controller/agent
- **Query:** `Token.roles()`
- **Components:**
  - **Owner Tab:**
    - Create asset entry
    - Pause/unpause
    - Freeze addresses
    - Manage agents
    - Update validators
  - **Issuer Tab:**
    - Issue asset form
    - Issuance history
  - **Controller Tab:**
    - Pending issuance requests
    - Pending redemption requests
    - Approve/reject actions
    - Audit log

### **Page: `/token-admin/{token}/requests` (Issuance Requests)** ⭐ NEW

- **Access:** Token controller
- **Backend:** `/api/tokens/{token}/issuance-requests`
- **Components:**
  - Pending requests table
    - Request ID
    - Asset ID
    - Recipient
    - Amount
    - Requested by
    - Date
    - Actions: [Approve] [Reject]
  - Approved requests history
  - Rejected requests history

### **Page: `/compliance` (Compliance Management)**

- **Access:** Compliance owner ONLY
- **Query:** `Compliance.config()`
- **Components:**
  - Allowed countries manager
  - Per-address limits
  - Compliance modules
  - Simulation tool
  - Audit log

### **Page: `/admin/identities` (IR Administration)**

- **Access:** IR owner ONLY
- **Query:** `IR.config()`
- **Components:**
  - Registered identities table
  - Manual registration form
  - TIR management
  - CTR management
  - System configuration

### **Page: `/activity-logs` (Audit Trail)**

- **Access:** Platform owner
- **Backend:** `/api/activity-logs`
- **Components:**
  - Filterable log table
  - Export to CSV
  - Search by wallet/action/date

---

## 🔐 Authorization Matrix (Enforced)

| Page                   | Role Required    | Contract Check                       | Fallback             |
| ---------------------- | ---------------- | ------------------------------------ | -------------------- |
| `/`                    | None             | -                                    | -                    |
| `/assets`              | None (read)      | -                                    | -                    |
| `/assets/{id}`         | None (read)      | -                                    | -                    |
| `/identity`            | Authenticated    | -                                    | Redirect to login    |
| `/identity/apply`      | Unverified       | `IR.is_verified()` = false           | Redirect if verified |
| `/kyc-provider`        | TIR Issuer       | `TIR.is_issuer_for_topic(wallet, 1)` | Hard block           |
| `/issuance`            | Factory Admin    | `Factory.config().admin`             | Hard block           |
| `/manage`              | Authenticated    | -                                    | Redirect to login    |
| `/token-admin/{token}` | Token Role       | `Token.roles()`                      | Hard block           |
| `/compliance`          | Compliance Owner | `Compliance.config().owner`          | Hard block           |
| `/admin/identities`    | IR Owner         | `IR.config().owner`                  | Hard block           |
| `/activity-logs`       | Platform Owner   | JWT role check                       | Hard block           |

---

## 🎨 UI/UX Enhancements (Critical)

### **1. Real-Time Compliance Checks**

- **Where:** Before every transfer, issuance, redemption
- **How:** Call `Compliance.can_transfer()` on form input
- **UI:** Show green checkmark or red X with reason

### **2. Asset Lifecycle Indicators**

- **States:** DRAFT, ACTIVE, PAUSED, REDEEMING, CLOSED
- **UI:** Badge on asset cards
- **Gating:** Disable actions based on state

### **3. Pending Request Notifications**

- **Where:** Token controller dashboard
- **UI:** Badge count on "Requests" tab
- **Backend:** WebSocket or polling

### **4. KYC Status Timeline**

- **Where:** `/identity`
- **UI:** Visual timeline showing:
  1. Application submitted ✅
  2. Under review ⏳
  3. Approved ✅

### **5. Compliance Simulation Widget**

- **Where:** Transfer forms, issuance forms
- **UI:** "Check Compliance" button
- **Result:** Modal showing pass/fail + detailed reason

---

## 🔄 Backend API Requirements

### **New Endpoints Needed:**

```
POST   /api/kyc/apply
GET    /api/kyc/applications?status=pending
GET    /api/kyc/application/{wallet}
POST   /api/kyc/approve/{wallet}
POST   /api/kyc/reject/{wallet}

GET    /api/tokens/{token}/issuance-requests
GET    /api/tokens/{token}/redemption-requests
POST   /api/tokens/{token}/issuance-requests/{id}/approve
POST   /api/tokens/{token}/issuance-requests/{id}/reject

GET    /api/activity-logs?wallet={wallet}&action={action}&from={date}&to={date}
POST   /api/activity-logs

GET    /api/compliance/simulate?from={wallet}&to={wallet}&amount={amount}&token={token}
```

---

## 📋 Implementation Checklist

### **Phase 1: Critical Fixes (Week 1-2)**

- [ ] Add issuance request tracking (backend + frontend)
- [ ] Implement asset lifecycle states
- [ ] Add compliance pre-check to all forms
- [ ] Create `/token-admin/{token}/requests` page
- [ ] Add KYC application backend

### **Phase 2: User Journeys (Week 3-4)**

- [ ] Build investor onboarding wizard
- [ ] Create KYC provider dashboard
- [ ] Add batch KYC processing
- [ ] Implement IR admin panel
- [ ] Build compliance simulation tool

### **Phase 3: Polish & Security (Week 5-6)**

- [ ] Add activity logging to all privileged actions
- [ ] Implement real-time notifications
- [ ] Add audit trail export
- [ ] Security audit of authorization checks
- [ ] Performance optimization

### **Phase 4: Testing & Launch (Week 7-8)**

- [ ] End-to-end testing of all user journeys
- [ ] Load testing
- [ ] Security penetration testing
- [ ] Documentation
- [ ] Production deployment

---

## ✅ Validation: Is NEW_FRONTEND_FLOW.md Correct?

### **What's Correct:**

✅ Role separation (Identity vs Token)  
✅ Authorization sources (contract-based)  
✅ Page access matrix  
✅ Source of truth rules

### **What's Missing:**

❌ Complete user journey flows  
❌ Issuance request workflow  
❌ KYC application process  
❌ Compliance simulation UI  
❌ Asset lifecycle states  
❌ Batch operations UI

### **What Needs Improvement:**

⚠️ More specific UI specifications  
⚠️ Backend API contracts  
⚠️ Error handling flows  
⚠️ Notification system

---

## 🎯 Final Recommendation

**The NEW_FRONTEND_FLOW.md is 70% correct** but needs the enhancements outlined in this document to be production-ready. The core architecture is sound, but the **user experience layer** and **operational workflows** need significant expansion.

**Next Steps:**

1. Review this document with the team
2. Prioritize Phase 1 critical fixes
3. Begin implementation with `/token-admin/requests` page
4. Iterate on user feedback

---

**Document Status:** ✅ Ready for Implementation Planning  
**Approval Required:** Product Owner, Tech Lead, Security Team
