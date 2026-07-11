# T-REX Platform - Correct Implementation Guide

## Overview

This document explains the **correct** T-REX (Token for Regulated EXchanges) architecture as implemented in this project, following the ERC-3643 standard for Real World Asset (RWA) tokenization.

## Architecture - Three Distinct Roles

### 1. **INVESTOR** (Bob/Alice)
- **What they do:** Apply for KYC verification to trade security tokens
- **Access:** `/identity` page
- **Workflow:**
  1. Connect wallet
  2. Submit KYC application (personal info, documents)
  3. Wait for KYC Provider approval
  4. Wait for Issuer to whitelist
  5. Trade tokens once fully verified

### 2. **KYC PROVIDER** (Licensed Entity)
- **Who they are:** SumSub, Jumio, Onfido, Banks, Law Firms, Government bodies
- **What they do:** Review investor applications and create OnchainID contracts
- **Access:** `/kyc-provider` page
- **Workflow:**
  1. Review pending KYC applications
  2. Verify investor identity documents
  3. **Create OnchainID contract FOR approved investor**
  4. Add initial verification claims (KYC topic 1, AML topic 2)
  5. Reject with reason if documents invalid

### 3. **ISSUER / ASSET OWNER** (Platform Admin)
- **Who they are:** Company issuing security tokens (e.g., real estate tokenization company)
- **What they do:** Whitelist approved investors to allow token trading
- **Access:** `/admin/identities` page
- **Workflow:**
  1. View investors with approved KYC and OnchainID
  2. **Register investor in Identity Registry (whitelist)**
  3. Investor can now trade tokens

## Complete User Journey

```
┌─────────────────────────────────────────────────────────────────┐
│                    INVESTOR ONBOARDING FLOW                       │
└─────────────────────────────────────────────────────────────────┘

1. INVESTOR: Submit KYC Application (/identity page)
   ├─ Personal info (name, email, DOB, address)
   ├─ Document type (passport, driver's license, national ID)
   ├─ Country of residence
   └─ Stored in localStorage (demo) / Backend API (production)

2. KYC PROVIDER: Review Application (/kyc-provider page)
   ├─ View all pending applications
   ├─ Review investor details
   ├─ Decision:
   │  ├─ APPROVE:
   │  │  ├─ Create OnchainID contract (investor is owner)
   │  │  ├─ Add KYC claim (topic 1)
   │  │  ├─ Add AML claim (topic 2)
   │  │  └─ Application status: APPROVED
   │  └─ REJECT:
   │     ├─ Provide rejection reason
   │     └─ Application status: REJECTED

3. ISSUER: Whitelist Investor (/admin/identities page)
   ├─ View approved applications with OnchainID
   ├─ Click "Whitelist" button
   ├─ Execute: registerIdentity(wallet, onchainIdAddress, country)
   └─ Investor registered in Identity Registry

4. INVESTOR: Trade Tokens (/identity page shows verified status)
   ├─ Identity Registry: ✅ Whitelisted
   ├─ OnchainID Claims: ✅ KYC + AML
   └─ Can now: transfer(), trade(), hold security tokens
```

## Key Contract Functions

### OnchainID Contract
```rust
// Instantiate OnchainID FOR investor
// Called by KYC Provider
instantiate(owner: investor_wallet)

// Add verification claim
// Called by KYC Provider (if they're trusted issuer)
add_claim(topic: 1, issuer: kyc_provider, data: "KYC_VERIFIED")
```

### Identity Registry Contract
```rust
// Register investor (whitelist)
// Called by Issuer/Owner ONLY
register_identity(wallet, identity_addr, country)

// Check if investor is verified
is_verified(wallet) -> bool
```

## Smart Contract Access Control

| Function | Who Can Call | Purpose |
|----------|--------------|---------|
| `instantiate OnchainID` | **KYC Provider** | Create identity FOR investor |
| `add_claim` | **KYC Provider** (must be trusted issuer) | Add KYC/AML verification |
| `register_identity` | **Issuer/Owner ONLY** | Whitelist investor |
| `transfer token` | **Whitelisted investors** | Trade security tokens |

## Frontend Pages

### `/identity` - Investor Dashboard
- **Purpose:** KYC application submission and status tracking
- **Features:**
  - KYC application form
  - Application status (pending/approved/rejected)
  - OnchainID address (once created)
  - Verification claims display
  - Trade eligibility status

### `/kyc-provider` - KYC Provider Dashboard
- **Purpose:** Review and approve investor applications
- **Features:**
  - Pending applications table
  - Application review dialog
  - Approve button (creates OnchainID + claims)
  - Reject button (with reason)
  - Application history

### `/admin/identities` - Issuer Dashboard
- **Purpose:** Whitelist approved investors
- **Features:**
  - Approved applications table
  - Whitelist status indicator
  - Whitelist button (calls registerIdentity)
  - Statistics (approved, whitelisted, pending)

## Storage Layer

### localStorage (Demo - KYC Applications)
```typescript
interface KycApplication {
  id: string;
  wallet: string;
  fullName: string;
  email: string;
  country: string;
  documentType: 'passport' | 'drivers_license' | 'national_id';
  documentNumber: string;
  dateOfBirth: string;
  address: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: number;
  onchainIdAddress?: string; // Set by KYC Provider
  rejectionReason?: string;
}
```

**Production:** Replace with backend API (PostgreSQL + file storage for documents)

## Common Misconceptions Fixed

### ❌ WRONG: Investor creates their own OnchainID
**Why wrong:** OnchainID represents verified identity. Self-creation defeats the purpose.

### ✅ CORRECT: KYC Provider creates OnchainID FOR investor
**Why correct:** Licensed entity verifies identity THEN creates on-chain record.

---

### ❌ WRONG: Investor can self-register in Identity Registry
**Why wrong:** Would allow unverified wallets to trade regulated securities.

### ✅ CORRECT: Issuer whitelists after KYC approval
**Why correct:** Issuer controls who can hold their security tokens.

---

### ❌ WRONG: Frontend calls `createOnchainId()` from investor wallet
**Why wrong:** Investor doesn't have authority to certify their own identity.

### ✅ CORRECT: KYC Provider calls `createOnChainIdForInvestor(investorWallet)`
**Why correct:** KYC Provider pays gas and creates contract, investor is the owner.

## Testing the Flow

### Step 1: As Investor
```bash
# Navigate to http://localhost:3000/identity
# Connect wallet (e.g., zig19cjkl38hr04k6xnvfyh37kka9ad289yey7xaxj)
# Fill KYC form:
- Name: John Doe
- Email: john@example.com
- Country: US
- DOB: 1990-01-01
- Document: Passport / ABC123456
- Address: 123 Main St, New York, NY 10001
# Submit Application
```

### Step 2: As KYC Provider
```bash
# Navigate to http://localhost:3000/kyc-provider
# Connect KYC Provider wallet (must have ZIG tokens for gas)
# Click "Review" on John Doe's application
# Verify information
# Click "Approve & Create OnchainID"
# Wait for transactions:
  1. Instantiate OnchainID contract
  2. Add KYC claim (topic 1)
  3. Add AML claim (topic 2)
# Application now shows: APPROVED with OnchainID address
```

### Step 3: As Issuer
```bash
# Navigate to http://localhost:3000/admin/identities
# Connect Owner wallet (zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92)
# See John Doe in "Approved Investors" table
# Click "Whitelist" button
# Execute registerIdentity transaction
# Status changes to: Whitelisted ✅
```

### Step 4: Verify (As Investor)
```bash
# Navigate back to http://localhost:3000/identity
# See status: "Fully Verified ✅"
# Can now trade security tokens
```

## Contract Addresses (zig-test-2)

| Contract | Address | Owner |
|----------|---------|-------|
| **Identity Registry** | `zig1pjn4hd64fjms4tpuprfdct40cs67xhan4jjjs309rd3rkz7v3sdq2x3ply` | `zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92` |
| **OnchainID Code** | `1566` | N/A (code ID) |
| **Token** | `zig1wmaqftzcu3azfeazmsphgl6rn75drkye8dv4j7jdltrzxl23ex4st53f85` | Owner |
| **Trusted Issuers** | `zig13n35tvz8xynq8sh8gnjf7yjg23ndem8fhhdw6uuwdm035anzsnkqh286at` | Owner |
| **Claim Topics** | `zig1395e2g3r027zkqzwzd80vndmry2mchmrqsfvlpe08klyhadvx7qsdksx60` | Owner |
| **Compliance** | `zig1ysn73dvppe782gedztkrm8lssupc42my6lfzjc6xadq5z6xyw05qhyk2y4` | Owner |

## Deployment Considerations

### Production Checklist
- [ ] Replace localStorage with backend API
- [ ] Implement document upload (AWS S3 / IPFS)
- [ ] Add email notifications for application status
- [ ] Implement role-based access control (JWT auth)
- [ ] Add KYC Provider registration/approval flow
- [ ] Implement audit logging for all actions
- [ ] Add compliance reporting dashboard
- [ ] Implement token claim expiry monitoring
- [ ] Add investor wallet recovery mechanism
- [ ] Implement multi-signature for critical operations

### Security Best Practices
1. **KYC Provider Identity:** Verify off-chain before granting KYC Provider role
2. **Document Storage:** Encrypt sensitive documents, store hashes on-chain
3. **Access Control:** Implement proper authentication for dashboards
4. **Gas Management:** Use relayers or sponsor transactions for investors
5. **Audit Trail:** Log all actions (application, approval, rejection, whitelisting)

## Troubleshooting

### Issue: "Unauthorized" when registering identity
**Cause:** Only contract owner can call `register_identity`  
**Solution:** Ensure you're using the owner wallet (`zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92`)

### Issue: "Insufficient funds" when creating OnchainID
**Cause:** KYC Provider wallet lacks ZIG tokens for gas  
**Solution:** Fund KYC Provider wallet from faucet or transfer tokens

### Issue: Application not showing in KYC Provider dashboard
**Cause:** localStorage is browser-specific  
**Solution:** Submit application and review from same browser, or implement backend API

### Issue: Investor still shows "not verified" after whitelisting
**Cause:** Claims might be missing or expired  
**Solution:** Ensure KYC Provider added both KYC (topic 1) and AML (topic 2) claims

## References

- **T-REX Standard:** https://github.com/TokenySolutions/T-REX
- **ERC-3643 Spec:** https://eips.ethereum.org/EIPS/eip-3643
- **OnchainID:** https://github.com/onchain-id/solidity
- **ZigChain Docs:** https://docs.zigchain.org

---

**Implementation Date:** December 10, 2025  
**Standard:** ERC-3643 (T-REX)  
**Network:** ZigChain Testnet (zig-test-2)
