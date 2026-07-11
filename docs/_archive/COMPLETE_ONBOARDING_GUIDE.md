# 📖 COMPLETE GUIDE: How Investor Onboarding Works

## 🎬 Visual Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                    INVESTOR ONBOARDING PROCESS                      │
│                                                                     │
│  Step 1: INVESTOR (Self-Service)                                   │
│  ┌───────────────────────────────────────────────────────────┐     │
│  │ 1. Go to /identity page                                   │     │
│  │ 2. Click "Create OnchainID"                               │     │
│  │    → New smart contract deployed:                         │     │
│  │       zig1onchainid-abc123...                              │     │
│  │ 3. Click "Register Identity"                              │     │
│  │    → Select Country: United States                        │     │
│  │ 4. Status: "⏳ Pending Verification"                       │     │
│  └───────────────────────────────────────────────────────────┘     │
│                            ↓                                        │
│  Step 2: YOU (Owner/Issuer/Controller)                             │
│  ┌───────────────────────────────────────────────────────────┐     │
│  │ 5. Go to /admin/identities page                           │     │
│  │ 6. Paste investor's OnchainID address                     │     │
│  │ 7. Click "Approve KYC + AML"                              │     │
│  │    → Adds Claim Topic 1 (KYC Verified)                    │     │
│  │    → Adds Claim Topic 2 (AML Checked)                     │     │
│  └───────────────────────────────────────────────────────────┘     │
│                            ↓                                        │
│  Result: INVESTOR VERIFIED ✅                                       │
│  ┌───────────────────────────────────────────────────────────┐     │
│  │ • Investor sees "✅ Verified" status                       │     │
│  │ • Can transfer tokens                                     │     │
│  │ • Can receive tokens                                      │     │
│  │ • Full platform access                                    │     │
│  └───────────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🔑 Key Concepts

### What is OnchainID?

**OnchainID** = A smart contract that stores someone's identity claims

Think of it like a **digital passport** on the blockchain:
- Each person has ONE OnchainID contract
- The contract stores verification claims (KYC, AML, etc.)
- Only trusted issuers (you) can add claims
- The contract is owned by the investor

### How It Works

```
Investor Wallet           OnchainID Contract           Identity Registry
     (zig1abc...)        (zig1onchainid...)           (zig1g8hl0f...)
         │                       │                            │
         ├──creates──────────────┤                            │
         │                       │                            │
         ├──────registers────────┼───────────────────────────►│
         │                       │                            │
         │                       │                            │
You (Admin Wallet)               │                            │
     (zig1ug335...)              │                            │
         │                       │                            │
         ├──adds KYC claim──────►│                            │
         │                       │                            │
         ├──adds AML claim──────►│                            │
         │                       │                            │
         │                       │                            │
Transfer Function                │                            │
         │                       │                            │
         ├──checks verification──┼───────────────────────────►│
         │                       │                            │
         │                       │◄───queries claims──────────┤
         │                       │                            │
         │◄──APPROVED─────────────                            │
```

---

## 📱 Step-by-Step with Screenshots

### INVESTOR ACTIONS

#### Step 1: Go to Identity Page

**URL**: `http://localhost:3000/identity`

**What investor sees**:
```
┌─────────────────────────────────────────────┐
│  Identity Management                 🔄     │
├─────────────────────────────────────────────┤
│                                             │
│  Identity Status                            │
│  ─────────────────                          │
│  Status: ❌ Not Verified                    │
│                                             │
│  Wallet: zig1investor123...                 │
│  OnchainID: None                            │
│                                             │
│  [Create OnchainID] ← CLICK THIS            │
│                                             │
└─────────────────────────────────────────────┘
```

#### Step 2: Create OnchainID

**Action**: Click "Create OnchainID" button

**Keplr Popup**:
```
┌─────────────────────────────────────────────┐
│  Keplr Wallet                               │
├─────────────────────────────────────────────┤
│  Request Transaction                        │
│                                             │
│  Create OnchainID Contract                  │
│  Gas: ~50,000 uzig                          │
│                                             │
│  [Reject]              [Approve] ← CLICK    │
└─────────────────────────────────────────────┘
```

**Result** (after 2-3 seconds):
```
┌─────────────────────────────────────────────┐
│  ✅ OnchainID created!                      │
│  Address: zig1onchainid-abc123...           │
├─────────────────────────────────────────────┤
│  Identity Status                            │
│  Status: ⏳ OnchainID Created               │
│                                             │
│  Wallet: zig1investor123...                 │
│  OnchainID: zig1onchainid-abc123... 📋      │
│                                             │
│  [Register Identity] ← CLICK NEXT           │
└─────────────────────────────────────────────┘
```

**IMPORTANT**: Investor should **copy the OnchainID address** - they need to give it to you!

#### Step 3: Register with Country

**Action**: Click "Register Identity" button

**Country Selection Dialog**:
```
┌─────────────────────────────────────────────┐
│  Register Your Identity                     │
├─────────────────────────────────────────────┤
│  Select your country of residence:          │
│                                             │
│  Country:                                   │
│  ┌───────────────────────────────────────┐ │
│  │ United States                      ▼  │ │
│  └───────────────────────────────────────┘ │
│                                             │
│  [Cancel]              [Register] ← CLICK   │
└─────────────────────────────────────────────┘
```

**Result**:
```
┌─────────────────────────────────────────────┐
│  ✅ Identity registered!                    │
├─────────────────────────────────────────────┤
│  Identity Status                            │
│  Status: ⏳ Pending Verification            │
│                                             │
│  Wallet: zig1investor123...                 │
│  OnchainID: zig1onchainid-abc123...         │
│  Country: 🇺🇸 United States                │
│                                             │
│  Your Claims                                │
│  └─ No claims yet                           │
│                                             │
│  ⚠️ Waiting for admin approval              │
└─────────────────────────────────────────────┘
```

**INVESTOR IS DONE!** Now they wait for you to approve them.

---

### YOUR ACTIONS (Admin)

#### Step 4: Go to Admin Panel

**URL**: `http://localhost:3000/admin/identities`

**What you see**:
```
┌─────────────────────────────────────────────────────────────────┐
│  🛡️ Identity Management                          [Owner] 🔄     │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  How Investor Verification Works                                │
│  ────────────────────────────────────                           │
│  ① Investor creates OnchainID (self-service)                    │
│  ② Investor registers with country (self-service)               │
│  ③ You approve KYC and AML (this page)                          │
│  ④ Investor can trade tokens!                                   │
│                                                                 │
│  Manual Investor Approval                                       │
│  ────────────────────────────────                               │
│  Investor's OnchainID Address:                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ zig1onchainid-abc123...                                 │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  [Approve KYC + AML] ← CLICK THIS                               │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

#### Step 5: Approve Investor

**Action**: 
1. Get OnchainID address from investor
2. Paste it in the input field
3. Click "Approve KYC + AML"

**Keplr Popup #1** (KYC Claim):
```
┌─────────────────────────────────────────────┐
│  Keplr Wallet                               │
├─────────────────────────────────────────────┤
│  Request Transaction                        │
│                                             │
│  Add Claim to OnchainID                     │
│  Topic: 1 (KYC Verified)                    │
│  Gas: ~70,000 uzig                          │
│                                             │
│  [Reject]              [Approve] ← CLICK    │
└─────────────────────────────────────────────┘
```

**Keplr Popup #2** (AML Claim):
```
┌─────────────────────────────────────────────┐
│  Keplr Wallet                               │
├─────────────────────────────────────────────┤
│  Request Transaction                        │
│                                             │
│  Add Claim to OnchainID                     │
│  Topic: 2 (AML Checked)                     │
│  Gas: ~70,000 uzig                          │
│                                             │
│  [Reject]              [Approve] ← CLICK    │
└─────────────────────────────────────────────┘
```

**Result**:
```
┌─────────────────────────────────────────────┐
│  ✅ Investor fully approved!                │
└─────────────────────────────────────────────┘
```

**YOU'RE DONE!** Investor is now verified.

---

### INVESTOR SEES VERIFICATION

When investor refreshes `/identity` page:

```
┌─────────────────────────────────────────────┐
│  Identity Management                 🔄     │
├─────────────────────────────────────────────┤
│  Identity Status                            │
│  Status: ✅ Verified                        │
│                                             │
│  Wallet: zig1investor123...                 │
│  OnchainID: zig1onchainid-abc123...         │
│  Country: 🇺🇸 United States                │
│                                             │
│  Your Claims                                │
│  ├─ ✅ KYC Verified                         │
│  │   Issued by: zig1ug335... (You)         │
│  │   Status: Active                        │
│  │                                         │
│  └─ ✅ AML Checked                          │
│      Issued by: zig1ug335... (You)         │
│      Status: Active                        │
│                                             │
│  🎉 You can now trade security tokens!      │
└─────────────────────────────────────────────┘
```

---

## 💻 Alternative: Using CLI Commands

### Investor Side (CLI)

```bash
# Set variables
INVESTOR_WALLET="zig1investor123..."
IDENTITY_REGISTRY="zig1g8hl0fxm7hvewg6c3gawp2vxr36ck7d7jv5nz9s8l3a2s8wzfcpqwxp8fh"

# Step 1: Create OnchainID
zigchaind tx wasm execute $IDENTITY_REGISTRY \
  '{
    "create_onchain_id": {
      "owner": "'$INVESTOR_WALLET'",
      "name": "Investor-ID"
    }
  }' \
  --from investor \
  --gas auto \
  --gas-adjustment 1.3 \
  --fees 5000uzig \
  --chain-id zig-test-2 \
  --yes

# Step 2: Check what OnchainID was created
zigchaind query wasm contract-state smart $IDENTITY_REGISTRY \
  '{"identity":{"wallet":"'$INVESTOR_WALLET'"}}' \
  --chain-id zig-test-2

# Response shows: "identity_addr": "zig1onchainid-abc123..."
# SAVE THIS ADDRESS!

# Step 3: Register with country
ONCHAIN_ID="zig1onchainid-abc123..."  # From step 2

zigchaind tx wasm execute $IDENTITY_REGISTRY \
  '{
    "register_identity": {
      "wallet": "'$INVESTOR_WALLET'",
      "identity_addr": "'$ONCHAIN_ID'",
      "country": "US"
    }
  }' \
  --from investor \
  --gas auto \
  --gas-adjustment 1.3 \
  --fees 5000uzig \
  --chain-id zig-test-2 \
  --yes
```

### Your Side (Admin - CLI)

```bash
# Get OnchainID from investor
ONCHAIN_ID="zig1onchainid-abc123..."

# Add KYC claim (Topic 1)
zigchaind tx wasm execute $ONCHAIN_ID \
  '{
    "add_claim": {
      "topic": 1,
      "data": "KYC_VERIFIED",
      "uri": ""
    }
  }' \
  --from admin \
  --gas auto \
  --gas-adjustment 1.3 \
  --fees 5000uzig \
  --chain-id zig-test-2 \
  --yes

# Add AML claim (Topic 2)
zigchaind tx wasm execute $ONCHAIN_ID \
  '{
    "add_claim": {
      "topic": 2,
      "data": "AML_CHECKED",
      "uri": ""
    }
  }' \
  --from admin \
  --gas auto \
  --gas-adjustment 1.3 \
  --fees 5000uzig \
  --chain-id zig-test-2 \
  --yes

# Verify it worked
INVESTOR_WALLET="zig1investor123..."
IDENTITY_REGISTRY="zig1g8hl0fxm7hvewg6c3gawp2vxr36ck7d7jv5nz9s8l3a2s8wzfcpqwxp8fh"

zigchaind query wasm contract-state smart $IDENTITY_REGISTRY \
  '{"is_verified":{"wallet":"'$INVESTOR_WALLET'"}}' \
  --chain-id zig-test-2

# Should return: {"verified": true}
```

---

## 🎯 What Each Role Can Do

### Investor (Anyone)
- ✅ Create their own OnchainID
- ✅ Register with their country
- ❌ **CANNOT** add claims to their own OnchainID
- ❌ **CANNOT** add claims to other people's OnchainIDs
- ⏳ Must wait for admin approval

### Owner/Issuer/Controller (You)
- ✅ Create OnchainID for anyone
- ✅ Register anyone's identity
- ✅ **CAN** add claims to ANY OnchainID
- ✅ Add KYC claims (Topic 1)
- ✅ Add AML claims (Topic 2)
- ✅ Add any other claim types
- ✅ Full admin access

### Agent
- ✅ **CAN** add claims (if designated)
- ❌ Cannot change roles
- ❌ Cannot manage other agents

---

## 🔐 Why This Design?

### Self-Service Benefits
- **Investor creates OnchainID**: They own it, they control it
- **Investor registers country**: They provide their own data
- **You just verify**: You don't handle sensitive data storage

### Security Benefits
- **OnchainID is a smart contract**: Can't be faked or duplicated
- **Claims are signed**: Can verify who issued each claim
- **On-chain verification**: Transfer function checks claims automatically
- **Trusted issuers**: Only you (and designated agents) can issue claims

---

## 📊 Data Storage

### Where Data Lives

```
Identity Registry Contract (zig1g8hl0f...)
├─ Mapping: wallet → OnchainID address
│   Example: zig1investor123... → zig1onchainid-abc...
│
├─ Mapping: wallet → country
│   Example: zig1investor123... → "US"
│
└─ Verification logic
    Checks: Does wallet have OnchainID? Do they have required claims?

OnchainID Contract (zig1onchainid-abc...)
├─ Owner: zig1investor123... (the investor)
│
├─ Claims: Array of verification claims
│   ├─ Claim 1: { topic: 1, data: "KYC_VERIFIED", issuer: zig1ug335... }
│   └─ Claim 2: { topic: 2, data: "AML_CHECKED", issuer: zig1ug335... }
│
└─ Functions:
    ├─ add_claim (only trusted issuers)
    ├─ get_claims_by_topic
    └─ has_claim
```

---

## ⚡ Gas Costs

| Action | Who Pays | Cost (Testnet) | Cost (Mainnet Estimate) |
|--------|----------|----------------|-------------------------|
| Create OnchainID | Investor | ~50,000 uzig | ~0.001 ZIG |
| Register Identity | Investor | ~60,000 uzig | ~0.001 ZIG |
| Add KYC Claim | You (admin) | ~70,000 uzig | ~0.001 ZIG |
| Add AML Claim | You (admin) | ~70,000 uzig | ~0.001 ZIG |
| **Total per investor** | Split | ~250,000 uzig | ~0.004 ZIG |

**Note**: Testnet uses free testnet tokens. Mainnet would cost real ZIG.

---

## 🎓 Learning Exercise

### Try This Right Now (5 minutes)

1. **Open two browsers**:
   - Browser 1: Your admin wallet
   - Browser 2: Different Keplr account (investor)

2. **Browser 2** (Investor):
   - Go to `http://localhost:3000/identity`
   - Create OnchainID
   - Copy the OnchainID address
   - Register with country

3. **Browser 1** (You):
   - Go to `http://localhost:3000/admin/identities`
   - Paste investor's OnchainID
   - Click "Approve KYC + AML"
   - Approve both transactions

4. **Browser 2** (Investor):
   - Refresh page
   - See "✅ Verified" status
   - See both claims listed

**You just verified your first investor!** 🎉

---

## 🆘 Common Questions

### Q: Do I need to create OnchainID for investors?
**A**: No! Investors do it themselves. You just approve them.

### Q: Can investors add their own KYC claims?
**A**: No. Only trusted issuers (you) can add claims.

### Q: What if investor loses their OnchainID address?
**A**: They can query it from the Identity Registry using their wallet address.

### Q: Can I revoke approval later?
**A**: Yes, you can mark claims as revoked (requires additional code).

### Q: How many investors can I have?
**A**: Unlimited! Each gets their own OnchainID contract.

### Q: What if investor changes country?
**A**: You can update their registration with the new country.

---

## 🚀 Next Steps

1. **Test the flow** with a second wallet
2. **Bookmark the admin page**: `/admin/identities`
3. **Keep a spreadsheet** of investor wallets → OnchainID addresses
4. **Later**: Integrate with KYC provider API to automate approvals

---

**You're now an expert on investor onboarding! 🎓**

Any questions? Just ask!
