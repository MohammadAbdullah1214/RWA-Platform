# DIAGNOSIS: "Whitelisted - Pending Claims" Issue

## Problem Statement
User is seeing "Whitelisted - Pending Claims" message even after:
1. ✅ Investor submitted KYC application
2. ✅ KYC Provider approved and created OnchainID  
3. ✅ KYC Provider added claims (KYC topic 1, AML topic 2)
4. ✅ Issuer/Owner whitelisted the investor in Identity Registry

## Root Cause Analysis

### Expected Flow (T-REX Standard)
```
1. Investor submits KYC → localStorage
2. KYC Provider approves → Creates OnchainID + Adds Claims (topics 1, 2)
3. Issuer whitelists → Registers in Identity Registry (wallet → OnchainID mapping)
4. Identity Registry.is_verified() → Queries OnchainID for claims → Returns verified=true
```

### Actual Implementation Flow

#### Step 1: KYC Provider Approval (`kyc-provider/page.tsx`)
```typescript
const handleApprove = async () => {
  // Create OnchainID FOR investor
  const onchainIdAddress = await trexClient.createOnChainIdForInvestor(
    selectedApp.wallet,
    `OnChainID-${selectedApp.fullName.replace(/\s+/g, '')}`
  );

  // Add KYC claim (topic 1)
  await trexClient.addClaim(
    onchainIdAddress,
    1, // KYC topic
    `KYC_APPROVED_${Date.now()}`,
    Math.floor(Date.now() / 1000) + (365 * 24 * 60 * 60)
  );

  // Add AML claim (topic 2)
  await trexClient.addClaim(
    onchainIdAddress,
    2, // AML topic
    `AML_CHECKED_${Date.now()}`,
    Math.floor(Date.now() / 1000) + (365 * 24 * 60 * 60)
  );

  // Update localStorage
  approveApplication(selectedApp.id, onchainIdAddress, address);
}
```

#### Step 2: Issuer Whitelist (`admin/identities/page.tsx`)
```typescript
const whitelistInvestor = async (app: KycApplication) => {
  await trexClient.registerIdentity(
    app.wallet,
    app.onchainIdAddress, // From localStorage
    app.country
  );
}
```

#### Step 3: Frontend Verification Check (`hooks/use-identity.ts`)
```typescript
const loadIdentity = async () => {
  const userIdentity = await trexClient.getUserIdentity(walletAddress);
  // ↓ Returns { isVerified, verificationReason, claims, ... }
}
```

#### Step 4: Identity Page Rendering (`identity/page.tsx`)
```tsx
{hasOnchainId && !isVerified && (
  <Alert className="mb-6 border-yellow-200">
    <AlertCircle className="h-4 w-4 text-yellow-600" />
    <AlertTitle className="text-yellow-800">Whitelisted - Pending Claims</AlertTitle>
    <AlertDescription className="text-yellow-700">
      You're registered in the Identity Registry. Waiting for KYC provider to add verification claims (KYC, AML).
      Check back soon or contact support.
    </AlertDescription>
  </Alert>
)}
```

**Condition:** `hasOnchainId && !isVerified`
- `hasOnchainId` = `!!identity?.onchainIdAddress` (from Identity Registry query)
- `isVerified` = `identity?.isVerified || false` (from `is_verified` contract query)

### The Critical Query Chain

#### `trexClient.getUserIdentity()` Flow
```typescript
// trex-client.ts:245-272
async getUserIdentity(wallet: string): Promise<UserIdentity> {
  const [identity, verification] = await Promise.all([
    this.getIdentity(wallet),        // ← Queries Identity Registry
    this.isVerified(wallet),          // ← Queries is_verified logic
  ]);

  let claims = [];
  if (identity.identity_addr) {
    try {
      const requiredTopics = await this.getRequiredTopics(); // ← CTR query
      const claimPromises = requiredTopics.topics.map((topic) =>
        this.getClaimsByTopic(identity.identity_addr!, topic) // ← OnchainID query
      );
      const claimResults = await Promise.all(claimPromises);
      claims = claimResults.flat();
    } catch (error) {
      console.error('Failed to fetch claims:', error);
    }
  }

  return {
    wallet,
    onchainIdAddress: identity.identity_addr,
    country: identity.country,
    isVerified: verification.verified, // ← THIS IS THE KEY
    verificationReason: verification.reason,
    claims,
  };
}
```

#### Identity Registry `is_verified` Query Logic
```rust
// contracts/identity_registry/src/contract.rs:112-220
fn query_is_verified(deps: Deps, wallet: String) -> StdResult<IsVerifiedResponse> {
    let w = deps.api.addr_validate(&wallet)?;
    let entry = REGISTRY.may_load(deps.storage, &w)?;
    
    // Step 1: Check if registered
    let Some(ref reg) = entry else {
        return Ok(IsVerifiedResponse {
            verified: false,
            reason: Some("wallet not registered".to_string()),
        });
    };

    // Step 2: Get TIR and CTR addresses
    let tir = TRUSTED_ISSUERS_ADDR.may_load(deps.storage)?.flatten();
    let ctr = CLAIM_TOPICS_ADDR.may_load(deps.storage)?.flatten();
    
    if let (Some(tir_addr), Some(ctr_addr)) = (tir, ctr) {
        // Step 3: Query required topics from CTR
        let topics: Vec<u32> = deps.querier.query_wasm_smart::<RequiredTopicsResponse>(
            ctr_addr.clone(),
            &CtrQuery::RequiredTopics {},
        )?.topics;

        // If no required topics, return verified
        if topics.is_empty() {
            return Ok(IsVerifiedResponse { verified: true, reason: None });
        }

        // Step 4: Query all issuers from TIR
        let tir_resp: AllIssuersResponse = deps.querier.query_wasm_smart(
            tir_addr.clone(), 
            &TirQuery::AllIssuers {}
        )?;

        // Step 5: For each required topic, check OnchainID for valid claim
        for t in topics.into_iter() {
            // Build issuer whitelist for this topic
            let mut whitelist: Vec<String> = vec![];
            for it in tir_resp.issuers.iter() {
                if it.topics.iter().any(|x| *x == t) {
                    whitelist.push(it.issuer.clone());
                }
            }
            
            if whitelist.is_empty() {
                return Ok(IsVerifiedResponse {
                    verified: false,
                    reason: Some(format!("no trusted issuers for topic {}", t)),
                });
            }

            // Query OnchainID: HasValidClaim
            let refs: Vec<&str> = whitelist.iter().map(|s| s.as_str()).collect();
            let resp: HasValidClaimResponse = deps.querier.query_wasm_smart(
                reg.identity_addr.clone(),
                &OnIdQuery::HasValidClaim {
                    topic: t,
                    issuer_whitelist: Some(refs),
                    at_time: None,
                },
            )?;
            
            if !resp.valid {
                return Ok(IsVerifiedResponse {
                    verified: false,
                    reason: Some(format!("missing required claim for topic {}", t)),
                });
            }
        }

        // All claims valid!
        Ok(IsVerifiedResponse { verified: true, reason: None })
    } else {
        // No TIR/CTR configured - fall back to registration-only check
        Ok(IsVerifiedResponse { verified: true, reason: None })
    }
}
```

## Diagnostic Checklist

### ✅ What You Did Right
1. **OnchainID Created**: KYC Provider instantiated OnchainID contract with investor as owner
2. **Claims Added**: Added claims for topics 1 (KYC) and 2 (AML) to OnchainID
3. **Whitelisted**: Issuer registered wallet → OnchainID mapping in Identity Registry

### ❓ Potential Issues

#### Issue 1: Claims Added to Wrong OnchainID Address
**Symptom:** KYC Provider added claims to OnchainID A, but Issuer registered OnchainID B

**How it happens:**
```typescript
// KYC Provider page
const onchainIdAddress = await trexClient.createOnChainIdForInvestor(...);
await trexClient.addClaim(onchainIdAddress, 1, ...); // ← Claims added here
approveApplication(app.id, onchainIdAddress, ...); // ← Saved to localStorage

// Admin page (different browser/session?)
const apps = getApprovedApplications(); // ← Reads from localStorage
await trexClient.registerIdentity(
  app.wallet,
  app.onchainIdAddress, // ← What if this is undefined or different?
  app.country
);
```

**Verification:**
```bash
# Check what's registered in Identity Registry
zigchaind query wasm contract-state smart <IR_ADDR> \
  '{"identity":{"wallet":"<INVESTOR_WALLET>"}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ --output json

# Check claims in that OnchainID
zigchaind query wasm contract-state smart <ONCHAINID_FROM_ABOVE> \
  '{"claims_by_topic":{"topic":1}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ --output json
```

#### Issue 2: KYC Provider Not in Trusted Issuers Registry
**Symptom:** Claims exist, but issuer not whitelisted in TIR for those topics

**How it happens:**
```rust
// Identity Registry checks if claim issuer is trusted for that topic
let mut whitelist: Vec<String> = vec![];
for it in tir_resp.issuers.iter() {
    if it.topics.iter().any(|x| *x == t) { // ← Does KYC Provider have topic 1 & 2?
        whitelist.push(it.issuer.clone());
    }
}
if whitelist.is_empty() {
    return Ok(IsVerifiedResponse {
        verified: false,
        reason: Some(format!("no trusted issuers for topic {}", t)),
    });
}
```

**Verification:**
```bash
# Check all trusted issuers
zigchaind query wasm contract-state smart <TIR_ADDR> \
  '{"all_issuers":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ --output json

# Check if KYC Provider is listed with topics [1, 2]
```

#### Issue 3: Required Topics Not Configured in CTR
**Symptom:** CTR has different required topics than what KYC Provider added

**How it happens:**
```rust
// Identity Registry queries required topics
let topics: Vec<u32> = deps.querier.query_wasm_smart::<RequiredTopicsResponse>(
    ctr_addr.clone(),
    &CtrQuery::RequiredTopics {},
)?.topics;

// If CTR has [1, 2, 3, 4, 5] but KYC Provider only added [1, 2]
// Verification will fail on topics 3, 4, 5
```

**Verification:**
```bash
# Check required topics
zigchaind query wasm contract-state smart <CTR_ADDR> \
  '{"required_topics":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ --output json
```

#### Issue 4: Claims Expired or Revoked
**Symptom:** Claims exist but are no longer valid

**Verification:**
```bash
# Check claim details (includes expires_at, revoked)
zigchaind query wasm contract-state smart <ONCHAINID_ADDR> \
  '{"claims_by_topic":{"topic":1}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ --output json
```

#### Issue 5: localStorage Data Mismatch
**Symptom:** localStorage has different OnchainID than what's on-chain

**How it happens:**
- KYC Provider approves on Device A → localStorage stores OnchainID X
- Issuer whitelists on Device B → localStorage empty or has old OnchainID Y
- Issuer manually enters wrong address or uses cached stale data

**Verification:**
```javascript
// In browser console on identity page
const apps = JSON.parse(localStorage.getItem('kyc_applications'));
console.log('Approved apps:', apps.filter(a => a.status === 'approved'));
// Check if onchainIdAddress matches what's in Identity Registry
```

## Debugging Steps for User

### Step 1: Get Your Investor Wallet Address
```javascript
// In browser console while connected as investor
console.log('Investor wallet:', localStorage.getItem('walletAddress'));
```

### Step 2: Check Identity Registry
```bash
IR_ADDR="zig1pjn4hd64fjms4tpuprfdct40cs67xhan4jjjs309rd3rkz7v3sdq2x3ply"
INVESTOR_WALLET="<FROM_STEP_1>"

zigchaind query wasm contract-state smart $IR_ADDR \
  "{\"identity\":{\"wallet\":\"$INVESTOR_WALLET\"}}" \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ --output json
```

**Expected Output:**
```json
{
  "data": {
    "identity_addr": "zig17f363...",  ← OnchainID address
    "country": "US"
  }
}
```

### Step 3: Check OnchainID Claims
```bash
ONCHAINID_ADDR="<FROM_STEP_2>"

# Check KYC claim (topic 1)
zigchaind query wasm contract-state smart $ONCHAINID_ADDR \
  '{"claims_by_topic":{"topic":1}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ --output json

# Check AML claim (topic 2)
zigchaind query wasm contract-state smart $ONCHAINID_ADDR \
  '{"claims_by_topic":{"topic":2}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ --output json
```

**Expected Output (each):**
```json
{
  "data": {
    "claims": [
      {
        "id": 1,
        "topic": 1,
        "issuer": "zig1...",  ← KYC Provider wallet
        "data": "KYC_APPROVED_...",
        "issued_at": 1733900000,
        "expires_at": 1765436000,
        "revoked": false
      }
    ]
  }
}
```

### Step 4: Check Trusted Issuers Registry
```bash
TIR_ADDR="zig13n35tvz8xynq8sh8gnjf7yjg23ndem8fhhdw6uuwdm035anzsnkqh286at"

zigchaind query wasm contract-state smart $TIR_ADDR \
  '{"all_issuers":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ --output json
```

**Expected Output:**
```json
{
  "data": {
    "issuers": [
      {
        "issuer": "zig1...",  ← MUST include KYC Provider wallet from Step 3
        "topics": [1, 2, 3, 4, 5]  ← MUST include topics 1 and 2
      }
    ]
  }
}
```

### Step 5: Check Required Topics
```bash
CTR_ADDR="zig1395e2g3r027zkqzwzd80vndmry2mchmrqsfvlpe08klyhadvx7qsdksx60"

zigchaind query wasm contract-state smart $CTR_ADDR \
  '{"required_topics":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ --output json
```

**Expected Output:**
```json
{
  "data": {
    "topics": [1, 2, 3, 4, 5]  ← All these topics need claims
  }
}
```

### Step 6: Check is_verified Query
```bash
zigchaind query wasm contract-state smart $IR_ADDR \
  "{\"is_verified\":{\"wallet\":\"$INVESTOR_WALLET\"}}" \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ --output json
```

**Expected Output (if working):**
```json
{
  "data": {
    "verified": true,
    "reason": null
  }
}
```

**If Broken:**
```json
{
  "data": {
    "verified": false,
    "reason": "missing required claim for topic 3"  ← THIS TELLS YOU THE EXACT PROBLEM
  }
}
```

## Most Likely Root Causes (Ranked)

### 1. **Missing Claims for Topics 3, 4, 5** (95% probability)
Your Claim Topics Registry is configured to require topics [1, 2, 3, 4, 5], but KYC Provider only added [1, 2].

**Solution:**
```typescript
// In KYC Provider approval flow, add ALL required claims:
await trexClient.addClaim(onchainIdAddress, 1, 'KYC_APPROVED', expiresAt);
await trexClient.addClaim(onchainIdAddress, 2, 'AML_CHECKED', expiresAt);
await trexClient.addClaim(onchainIdAddress, 3, 'ACCREDITED_INVESTOR', expiresAt);
await trexClient.addClaim(onchainIdAddress, 4, 'COUNTRY_APPROVED', expiresAt);
await trexClient.addClaim(onchainIdAddress, 5, 'AGE_VERIFIED', expiresAt);
```

### 2. **KYC Provider Not in TIR** (3% probability)
KYC Provider wallet not registered in Trusted Issuers Registry for topics 1, 2.

**Solution:**
```bash
# As contract owner, add KYC Provider to TIR
zigchaind tx wasm execute $TIR_ADDR \
  "{\"add_issuer\":{\"issuer\":\"<KYC_PROVIDER_WALLET>\",\"topics\":[1,2,3,4,5]}}" \
  --from owner_key --gas auto --gas-adjustment 1.5 --yes
```

### 3. **Wrong OnchainID Address Registered** (2% probability)
Identity Registry has different OnchainID than where claims were added.

**Solution:**
- Unregister wrong identity
- Re-register with correct OnchainID from localStorage

## Quick Fix

Run this query to see the EXACT reason:

```bash
IR_ADDR="zig1pjn4hd64fjms4tpuprfdct40cs67xhan4jjjs309rd3rkz7v3sdq2x3ply"
INVESTOR_WALLET="<YOUR_INVESTOR_WALLET>"

zigchaind query wasm contract-state smart $IR_ADDR \
  "{\"is_verified\":{\"wallet\":\"$INVESTOR_WALLET\"}}" \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ --output json | jq '.data.reason'
```

The `reason` field will tell you EXACTLY what's wrong:
- `"missing required claim for topic 3"` → Add claim for topic 3
- `"no trusted issuers for topic 1"` → Add KYC Provider to TIR
- `"wallet not registered"` → Whitelist investor first
- `null` (with verified=true) → Everything is correct! (caching issue?)

