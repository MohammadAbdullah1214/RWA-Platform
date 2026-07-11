# Quick Reference: User Flow Decision Tree

## 🎯 "Who am I and what can I do?"

```
START: User connects wallet
│
├─ Is wallet verified? (IR.is_verified)
│  │
│  ├─ NO → Show /identity page
│  │  │
│  │  ├─ Has OnchainID?
│  │  │  ├─ NO → "Apply for KYC" → /identity/apply
│  │  │  └─ YES → "Waiting for approval" (check claims)
│  │  │
│  │  └─ After KYC approved → Redirect to /assets
│  │
│  └─ YES → Proceed to role checks
│
├─ Is Factory Admin? (Factory.config().admin)
│  └─ YES → Show "Issuance" in nav → /issuance
│
├─ Is KYC Provider? (TIR.is_issuer_for_topic)
│  └─ YES → Show "KYC Provider" in nav → /kyc-provider
│
├─ Is IR Owner? (IR.config().owner)
│  └─ YES → Show "Admin" in nav → /admin/identities
│
├─ Is Compliance Owner? (Compliance.config().owner)
│  └─ YES → Show "Compliance" in nav → /compliance
│
├─ Has Token Role? (Token.roles() for any token)
│  └─ YES → Show "Token Admin" tab in /manage
│
└─ Default: Investor
   └─ Can access: /assets, /manage, /identity
```

---

## 🔄 Critical Workflows

### **Workflow 1: Investor Buys Tokens**

```
1. Browse /assets (public)
2. Click "Buy Tokens" → Check wallet connected
3. If not verified → Redirect to /identity
4. If verified → Show buy form
5. Enter amount → Call Compliance.can_transfer()
6. If blocked → Show reason (missing claim, country, limit)
7. If allowed → Confirm → Token.transfer()
8. Success → Show in /manage
```

### **Workflow 2: Issuer Creates Asset**

```
1. Factory Admin: /issuance → Factory.create_token()
   Result: Token deployed, state = DRAFT

2. Token Owner: /token-admin/{token} → Token.create_asset()
   Result: Asset entry created, state = ACTIVE

3. Token Issuer: /token-admin/{token}/issue → Token.issue_asset()
   Result: Issuance request created, pending approval

4. Token Controller: /token-admin/{token}/requests → Token.approve_issue()
   Result: Tokens minted ✅

5. Indexer: Picks up new token → Shows in /assets
```

### **Workflow 3: KYC Provider Approves Investor**

```
1. Investor: /identity/apply → Submit KYC application
   Backend: Store documents, notify KYC provider

2. KYC Provider: /kyc-provider → See pending application

3. KYC Provider: /kyc-provider/review/{wallet} → Review docs

4. KYC Provider: Approve → Execute sequence:
   a. Check OnchainID exists (IR.identity)
   b. If not, create OnchainID
   c. Add claim (OnchainID.add_claim, topic: 1)
   d. Register in IR (IR.register_identity)

5. Investor: /identity → Shows verified ✅
```

### **Workflow 4: Investor Redeems Tokens**

```
1. Investor: /manage → Click "Redeem"
2. Enter amount → Token.request_redemption()
   Result: Redemption request created, tokens locked

3. Controller: /token-admin/{token}/requests → See redemption
4. Controller: Approve → Token.approve_redemption()
   Result: Tokens burned, supply reduced

5. Off-chain: Issuer transfers fiat/asset to investor
```

---

## 🚨 Common Error Scenarios

### **Error: "Transfer blocked by compliance"**

**Causes:**

- Sender not verified (IR.is_verified = false)
- Recipient not verified
- Recipient country not allowed
- Amount exceeds per-address limit
- Token paused

**Solution:**

- Check IR verification
- Check Compliance.can_transfer() before attempting
- Show specific reason in UI

### **Error: "Only factory admin can create tokens"**

**Cause:** Wallet is not Factory.config().admin

**Solution:**

- Hard block /issuance page
- Show "Request Access" form
- Platform owner manually grants admin role

### **Error: "Only token owner can create asset"**

**Cause:** Wallet is not Token.roles().owner

**Solution:**

- Check Token.roles() before showing "Create Asset" button
- Show who the owner is
- Provide "Transfer Ownership" option (if current owner)

### **Error: "KYC application not found"**

**Cause:** Backend database issue

**Solution:**

- Check backend logs
- Verify document upload succeeded
- Retry application submission

---

## 📊 Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     FRONTEND (Next.js)                       │
│                                                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │ /assets  │  │ /identity│  │ /issuance│  │  /manage │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘   │
│       │             │              │             │          │
└───────┼─────────────┼──────────────┼─────────────┼──────────┘
        │             │              │             │
        ▼             ▼              ▼             ▼
┌─────────────────────────────────────────────────────────────┐
│                    BACKEND (NestJS)                          │
│                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │ Asset Index  │  │  KYC Service │  │ Activity Log │     │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘     │
│         │                  │                  │             │
└─────────┼──────────────────┼──────────────────┼─────────────┘
          │                  │                  │
          ▼                  ▼                  ▼
┌─────────────────────────────────────────────────────────────┐
│                   BLOCKCHAIN (ZigChain)                      │
│                                                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │ Factory  │  │    IR    │  │   Token  │  │Compliance│   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
│       │             │              │             │          │
│       └─────────────┴──────────────┴─────────────┘          │
│                   Single Source of Truth                     │
└─────────────────────────────────────────────────────────────┘
```

---

## 🎯 Page Access Quick Reference

| Page                   | Public | Investor           | KYC Provider | Factory Admin | IR Owner            | Compliance Owner | Token Owner | Token Issuer | Token Controller |
| ---------------------- | ------ | ------------------ | ------------ | ------------- | ------------------- | ---------------- | ----------- | ------------ | ---------------- |
| `/`                    | ✅     | ✅                 | ✅           | ✅            | ✅                  | ✅               | ✅          | ✅           | ✅               |
| `/assets`              | ✅     | ✅                 | ✅           | ✅            | ✅                  | ✅               | ✅          | ✅           | ✅               |
| `/assets/{id}`         | ✅     | ✅                 | ✅           | ✅            | ✅                  | ✅               | ✅          | ✅           | ✅               |
| `/identity`            | ❌     | ✅                 | ✅           | ✅            | ✅                  | ✅               | ✅          | ✅           | ✅               |
| `/identity/apply`      | ❌     | ✅ (if unverified) | ❌           | ❌            | ❌                  | ❌               | ❌          | ❌           | ❌               |
| `/kyc-provider`        | ❌     | ❌                 | ✅           | ❌            | ❌                  | ❌               | ❌          | ❌           | ❌               |
| `/issuance`            | ❌     | ❌                 | ❌           | ✅            | ❌                  | ❌               | ❌          | ❌           | ❌               |
| `/manage`              | ❌     | ✅                 | ✅           | ✅            | ✅                  | ✅               | ✅          | ✅           | ✅               |
| `/token-admin/{token}` | ❌     | ❌                 | ❌           | ❌            | ❌                  | ❌               | ✅          | ✅           | ✅               |
| `/compliance`          | ❌     | ❌                 | ❌           | ❌            | ❌                  | ✅               | ❌          | ❌           | ❌               |
| `/admin/identities`    | ❌     | ❌                 | ❌           | ❌            | ✅                  | ❌               | ❌          | ❌           | ❌               |
| `/activity-logs`       | ❌     | ❌                 | ❌           | ❌            | ✅ (platform owner) | ❌               | ❌          | ❌           | ❌               |

---

## 🔐 Contract Query Cheat Sheet

### **Check if user is verified:**

```typescript
const { verified } = await IR.is_verified({ wallet });
```

### **Check if user is factory admin:**

```typescript
const { admin } = await Factory.config();
const isAdmin = admin === wallet;
```

### **Check if user is KYC provider:**

```typescript
const { is_issuer } = await TIR.is_issuer_for_topic({
  issuer: wallet,
  topic: 1,
});
```

### **Check if user has token role:**

```typescript
const { owner, issuer, controller } = await Token.roles();
const hasRole = [owner, issuer, controller].includes(wallet);
```

### **Check if transfer is allowed:**

```typescript
const { allowed, reason } = await Compliance.can_transfer({
  token: tokenAddress,
  from: senderWallet,
  to: recipientWallet,
  amount: amount,
});
```

### **Get user's identity:**

```typescript
const { identity_addr, country } = await IR.identity({ wallet });
```

### **Get required claims:**

```typescript
const { topics } = await CTR.required_topics();
// topics = [1, 2] // KYC, AML
```

### **Check if user has valid claim:**

```typescript
const { valid } = await OnchainID.has_valid_claim({
  topic: 1,
  issuer_whitelist: [kycProviderWallet],
  at_time: currentTimestamp,
});
```

---

## 📝 Implementation Priority

### **🔴 Critical (Must Have for MVP)**

1. Investor onboarding flow
2. Asset browsing and details
3. KYC application and approval
4. Token creation (factory admin)
5. Basic transfer functionality
6. Compliance checks

### **🟡 Important (Should Have for Launch)**

7. Issuance request workflow
8. Redemption workflow
9. Token admin panel
10. KYC provider dashboard
11. Activity logging
12. Batch operations

### **🟢 Nice to Have (Post-Launch)**

13. Advanced compliance simulation
14. Multi-sig governance
15. Analytics dashboard
16. Mobile app
17. Email notifications
18. Document management system

---

**Use this document for quick reference during implementation!**
