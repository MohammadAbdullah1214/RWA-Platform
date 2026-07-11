# 🏗️ Complete RWA Tokenization Platform Flow

## 📋 Table of Contents
1. [Platform Overview](#platform-overview)
2. [Smart Contract Architecture](#smart-contract-architecture)
3. [Step-by-Step User Flow](#step-by-step-user-flow)
4. [Contract Deployment Flow](#contract-deployment-flow)
5. [Technical Flow](#technical-flow)
6. [Real-World Example](#real-world-example)

---

## 🎯 Platform Overview

### What This Platform Does
Converts **Real-World Assets** (real estate, art, commodities) into **blockchain tokens** with **full regulatory compliance**.

### Key Technologies
- **ERC-3643 (T-REX)**: Industry standard for security tokens
- **ZigChain**: Cosmos-based blockchain (low fees, fast)
- **CosmWasm**: Smart contract framework (Rust-based)
- **Next.js**: Modern frontend framework

---

## 🏛️ Smart Contract Architecture

### The 6 Core Contracts

```
┌─────────────────────────────────────────────────┐
│              CW3643 Token                       │  ← Main token contract
│  (Your actual security token - e.g., "PROP")    │
└────────────────┬────────────────────────────────┘
                 │
    ┌────────────┴──────────────┐
    │                           │
    ▼                           ▼
┌─────────────────┐    ┌─────────────────────────┐
│ Identity        │    │ Compliance              │
│ Registry        │    │ Contract                │
│                 │    │                         │
│ Who can trade?  │    │ What rules to follow?   │
└────┬─────┬──────┘    └─────────────────────────┘
     │     │
     │     └──────────────┐
     │                    │
     ▼                    ▼
┌─────────────────┐  ┌─────────────────────────┐
│ Trusted         │  │ Claim Topics            │
│ Issuers         │  │ Registry                │
│ Registry        │  │                         │
│                 │  │                         │
│ Who verifies    │  │ What KYC data           │
│ identities?     │  │ is required?            │
└─────────────────┘  └─────────────────────────┘
         │                    │
         └──────────┬─────────┘
                    │
                    ▼
           ┌─────────────────┐
           │ OnChainID       │
           │                 │
           │ User's digital  │
           │ identity        │
           └─────────────────┘
```

### 1. **CW3643 Token** (`cw3643-token/`)
**Purpose**: The actual security token that represents ownership

**Key Features**:
- Mint/Burn tokens
- Transfer with compliance checks
- Forced transfers (for regulatory recovery)
- Pause/Unpause functionality

**Example**: "PROP" token representing ownership of a building

**Key Functions**:
```rust
// Transfer tokens (with compliance checks)
Transfer { recipient, amount }

// Mint new tokens
Mint { recipient, amount }

// Check if transfer is allowed
CanTransfer { from, to, amount }
```

---

### 2. **Identity Registry** (`identity_registry/`)
**Purpose**: Manages who is allowed to hold/trade tokens

**Key Features**:
- Links wallet address to OnChainID
- Stores investor country
- Tracks verification status

**Example**: 
```
Address: zig1abc... 
  ↓
OnChainID: zig1xyz...
  ↓
Country: US
  ↓
Status: Verified ✓
```

**Key Functions**:
```rust
// Register a new identity
RegisterIdentity { 
  user_address, 
  identity_address, 
  country 
}

// Check if user is verified
IsVerified { user_address }

// Get user's country
GetCountry { user_address }
```

---

### 3. **Trusted Issuers Registry** (`trusted_issuers_registry/`)
**Purpose**: Manages who can verify identities (KYC providers)

**Key Features**:
- Add/Remove trusted KYC providers
- Link issuers to specific claim topics

**Example**:
```
Trusted Issuers:
1. Synaps.io       → Can verify: KYC, AML
2. Fractal ID      → Can verify: Accredited Investor
3. Government ID   → Can verify: Citizenship
```

**Key Functions**:
```rust
// Add a trusted KYC provider
AddTrustedIssuer { 
  issuer_address, 
  claim_topics 
}

// Remove a KYC provider
RemoveTrustedIssuer { issuer_address }

// Check if issuer is trusted
IsTrustedIssuer { issuer_address }
```

---

### 4. **Claim Topics Registry** (`claim_topics_registry/`)
**Purpose**: Defines what types of verification are required

**Key Features**:
- Set required verification types
- Add/Remove claim topics

**Example**:
```
Required Claims:
- Topic 1: KYC Verified
- Topic 2: AML Checked
- Topic 3: Accredited Investor (US only)
- Topic 4: Not Sanctioned
```

**Key Functions**:
```rust
// Add required claim topic
AddClaimTopic { topic_id }

// Remove claim topic
RemoveClaimTopic { topic_id }

// Get all required topics
GetClaimTopics {}
```

---

### 5. **Compliance Contract** (`compliance_contract/`)
**Purpose**: Enforces trading rules and restrictions

**Key Features**:
- Country restrictions (allow/block lists)
- Transfer limits (daily max per user)
- Custom compliance modules

**Example**:
```
Rules:
- ✗ Block: North Korea, Iran, Syria
- ✓ Allow: US, EU, Canada
- Max transfer: 10,000 tokens/day
- Cooldown: 24 hours between transfers
```

**Key Functions**:
```rust
// Check if transfer is compliant
CanTransfer { from, to, amount }

// Set country restrictions
SetCountryRestrictions { 
  allowed_countries,
  blocked_countries 
}

// Set transfer limits
SetTransferLimit { max_amount, time_period }
```

---

### 6. **OnChainID** (`onchainid/`)
**Purpose**: Stores user's verified identity claims

**Key Features**:
- Store KYC data (encrypted/hashed)
- Manage claims from trusted issuers
- Self-sovereign identity (user controls)

**Example**:
```
OnChainID: zig1xyz...
Owner: zig1abc...

Claims:
1. KYC Verified ✓ (by Synaps.io)
   - Issued: 2024-01-15
   - Expires: 2025-01-15
   
2. Accredited Investor ✓ (by SEC)
   - Issued: 2024-03-20
   - Expires: Never
   
3. Not Sanctioned ✓ (by Chainalysis)
   - Issued: 2024-06-01
   - Expires: 2024-12-01
```

**Key Functions**:
```rust
// Add a claim
AddClaim { 
  topic, 
  data, 
  issuer 
}

// Remove a claim
RemoveClaim { claim_id }

// Get user's claims
GetClaims { user_address }
```

---

## 👤 Step-by-Step User Flow

### **PHASE 1: Setup (One-time)**

#### 1. **Connect Wallet**
```
User clicks "Connect Wallet"
  ↓
Keplr/MetaMask opens
  ↓
User approves connection
  ↓
Frontend gets: zig1abc...xyz
  ↓
Dashboard loads
```

#### 2. **Get Verified (KYC)**
```
User clicks "Get Verified"
  ↓
Redirects to KYC provider (e.g., Synaps.io)
  ↓
User uploads:
  - Government ID
  - Selfie
  - Proof of address
  ↓
KYC provider verifies (1-24 hours)
  ↓
KYC provider creates OnChainID for user
  ↓
OnChainID stores claims:
  - KYC Verified ✓
  - AML Checked ✓
  - Country: US
  ↓
User's wallet address registered in Identity Registry
```

**Blockchain transactions**:
```bash
# KYC provider deploys OnChainID for user
instantiate onchainid { owner: zig1abc... }

# KYC provider adds claims
execute add_claim {
  topic: 1,  # KYC
  data: "hash_of_kyc_data",
  issuer: zig1kyc_provider...
}

# Token owner registers user in Identity Registry
execute register_identity {
  user_address: zig1abc...,
  identity_address: zig1onchainid...,
  country: 840  # US country code
}
```

---

### **PHASE 2: Token Issuance (Asset Owner)**

#### 3. **Create Security Token**

**Frontend Flow**:
```
Asset Owner navigates to "Issuance"
  ↓
Fills 4-step form:

STEP 1: Asset Details
  - Name: "Downtown Office Building"
  - Type: Real Estate
  - Description: "10-story, 50,000 sqft"
  - Location: "Manhattan, NY"
  - Documents: [deed.pdf, appraisal.pdf]

STEP 2: Valuation
  - Asset Value: $10,000,000
  - Total Supply: 10,000 tokens
  - Price per token: $1,000

STEP 3: Compliance Rules
  - KYC Required: ✓ Yes
  - Allowed Countries: [US, CA, EU]
  - Blocked Countries: [KP, IR, SY]
  - Transfer Limit: 1,000 tokens/day

STEP 4: Token Details
  - Token Name: "Downtown Office Token"
  - Symbol: "DOFT"
  - Decimals: 6

  ↓
User clicks "Create Token"
  ↓
Frontend submits transaction
```

**Blockchain Transactions** (happens in deploy scripts):

```bash
# 1. Deploy Claim Topics Registry
TX1: instantiate claim_topics_registry {
  owner: zig1owner...,
  required_topics: [1, 2]  # KYC + AML
}
Result: CTR_ADDR = zig1ctr...

# 2. Deploy Trusted Issuers Registry
TX2: instantiate trusted_issuers_registry {
  owner: zig1owner...
}
Result: TIR_ADDR = zig1tir...

# 3. Add KYC provider as trusted issuer
TX3: execute add_trusted_issuer {
  issuer: zig1synaps...,
  claim_topics: [1, 2]
}

# 4. Deploy Identity Registry
TX4: instantiate identity_registry {
  owner: zig1owner...,
  claim_topics: zig1ctr...,
  trusted_issuers: zig1tir...
}
Result: IR_ADDR = zig1ir...

# 5. Deploy Compliance Contract
TX5: instantiate compliance_contract {
  owner: zig1owner...,
  identity_registry: zig1ir...
}
Result: COMP_ADDR = zig1comp...

# 6. Set compliance rules
TX6: execute set_country_restrictions {
  allowed: [840, 124, 276],  # US, CA, DE
  blocked: [408, 364, 760]   # KP, IR, SY
}

TX7: execute set_transfer_limit {
  max_amount: "1000000000",  # 1000 tokens (6 decimals)
  time_period: 86400          # 24 hours
}

# 7. Deploy CW3643 Token
TX8: instantiate cw3643_token {
  name: "Downtown Office Token",
  symbol: "DOFT",
  decimals: 6,
  initial_balances: [],
  owner: zig1owner...,
  identity_registry: zig1ir...,
  compliance: zig1comp...
}
Result: TOKEN_ADDR = zig1token...

# 8. Mint initial supply to owner
TX9: execute mint {
  recipient: zig1owner...,
  amount: "10000000000"  # 10,000 tokens
}
```

**What Just Happened**:
- 6 smart contracts deployed on ZigChain
- $10M building now represented by 10,000 DOFT tokens
- Only KYC-verified users from allowed countries can trade
- Max 1,000 tokens per day per user

---

### **PHASE 3: Token Trading**

#### 4. **Investor Buys Tokens**

**Frontend Flow**:
```
Investor A (verified) wants to buy from Owner
  ↓
Owner navigates to "Transfer"
  ↓
Fills form:
  - Recipient: zig1investor_a...
  - Token: DOFT
  - Amount: 100 tokens
  ↓
Clicks "Transfer"
  ↓
Frontend calls smart contract
```

**Smart Contract Flow**:
```
1. CW3643 Token receives Transfer request
   from: zig1owner...
   to: zig1investor_a...
   amount: 100 tokens

2. Token calls Compliance.can_transfer()
   ↓
3. Compliance checks:
   a) Is sender verified in Identity Registry? ✓
   b) Is recipient verified in Identity Registry? 
      ↓
   c) Identity Registry checks:
      - Does recipient have OnChainID? ✓
      - Is OnChainID valid? ✓
      - Does recipient have required claims? ✓
      ↓
   d) Get recipient's country: US (840) ✓
   e) Is US in allowed list? ✓
   f) Is US in blocked list? ✗
   g) Check transfer limits:
      - Recipient's transfers today: 0
      - Requested: 100
      - Limit: 1000
      - Within limit? ✓

4. All checks passed! ✓
   ↓
5. Token executes transfer:
   - Deduct 100 from zig1owner...
   - Add 100 to zig1investor_a...
   ↓
6. Emit event: Transfer successful
```

**Transaction**:
```bash
zigchaind tx wasm execute $TOKEN_ADDR \
  '{"transfer":{"recipient":"zig1investor_a...","amount":"100000000"}}' \
  --from owner \
  --gas auto --fees 5000uzig
```

**Result**:
- Investor A now owns 100 DOFT tokens ($100,000 of the building)
- Owner has 9,900 DOFT tokens remaining
- Transfer recorded on blockchain (immutable)

---

#### 5. **Failed Transfer Example** (Non-Compliant)

```
Investor B (NOT verified) tries to receive tokens
  ↓
Compliance.can_transfer() checks:
  ↓
  Is recipient verified? ✗
  ↓
  REJECT: "Recipient not verified"
  ↓
Transaction fails before tokens move
```

**Another Example** (Country Blocked):
```
Investor C (verified, from Iran) tries to receive
  ↓
Compliance checks:
  ✓ Recipient verified
  ✓ Has OnChainID
  ✓ Has required claims
  ↓
  Get country: Iran (364)
  Is Iran in blocked list? ✓
  ↓
  REJECT: "Country blocked"
  ↓
Transaction fails
```

---

### **PHASE 4: Ongoing Management**

#### 6. **Owner Mints More Tokens**
```
Building appraises higher: $12M (was $10M)
  ↓
Owner decides to mint 2,000 more tokens
  ↓
Navigate to Token page → "Mint"
  ↓
execute mint {
  recipient: zig1owner...,
  amount: "2000000000"
}
  ↓
Total supply: 12,000 tokens
Price per token: $1,000 (same)
```

#### 7. **Update Compliance Rules**
```
Want to allow UK investors
  ↓
execute set_country_restrictions {
  allowed: [840, 124, 276, 826],  # Added UK (826)
  blocked: [408, 364, 760]
}
  ↓
UK investors can now trade
```

#### 8. **Pause Trading** (Emergency)
```
Legal issue discovered
  ↓
execute pause {}
  ↓
All transfers blocked
  ↓
Issue resolved
  ↓
execute unpause {}
  ↓
Trading resumes
```

---

## 🚀 Contract Deployment Flow

### **Script 1: `deploy_01_store.sh`** - Upload Contracts

**What it does**: Uploads compiled WebAssembly (.wasm) files to blockchain

```bash
# Upload each contract
TX1: zigchaind tx wasm store claim_topics_registry.wasm
     → Returns CODE_CTR=1562

TX2: zigchaind tx wasm store trusted_issuers_registry.wasm
     → Returns CODE_TIR=1563

TX3: zigchaind tx wasm store onchainid.wasm
     → Returns CODE_ONCHAINID=1566

TX4: zigchaind tx wasm store identity_registry.wasm
     → Returns CODE_IR=1567

TX5: zigchaind tx wasm store compliance_contract.wasm
     → Returns CODE_COMPLIANCE=1568

TX6: zigchaind tx wasm store cw3643_token.wasm
     → Returns CODE_TOKEN=1570
```

**Output**: Code IDs saved to `scripts/last_deploy.env`

**Analogy**: Uploading app to App Store (but doesn't install it yet)

---

### **Script 2: `deploy_02_instantiate.sh`** - Deploy Contracts

**What it does**: Creates actual contract instances with configuration

**Order matters!** Each contract needs addresses from previous ones:

```bash
# 1. Instantiate CTR (no dependencies)
instantiate CODE_CTR {
  owner: zig1owner...,
  required_topics: []
}
→ CTR_ADDR = zig1abc...

# 2. Instantiate TIR (no dependencies)
instantiate CODE_TIR {
  owner: zig1owner...
}
→ TIR_ADDR = zig1def...

# 3. Instantiate IR (needs CTR + TIR)
instantiate CODE_IR {
  owner: zig1owner...,
  claim_topics: zig1abc...,      # CTR_ADDR
  trusted_issuers: zig1def...    # TIR_ADDR
}
→ IR_ADDR = zig1ghi...

# 4. Instantiate Compliance (needs IR)
instantiate CODE_COMPLIANCE {
  owner: zig1owner...,
  identity_registry: zig1ghi...  # IR_ADDR
}
→ COMP_ADDR = zig1jkl...

# 5. Instantiate Token (needs IR + Compliance)
instantiate CODE_TOKEN {
  name: "RWA Security Token",
  symbol: "RWASEC",
  decimals: 6,
  owner: zig1owner...,
  identity_registry: zig1ghi...,  # IR_ADDR
  compliance: zig1jkl...          # COMP_ADDR
}
→ TOKEN_ADDR = zig1mno...
```

**Output**: Contract addresses saved to `scripts/last_deploy.env`

**Analogy**: Installing app instances (one for each building you tokenize)

---

### **Script 3: `deploy_03_post_instantiate.sh`** - Configure

**What it does**: Sets up rules and permissions

```bash
# 1. Set required claim topics
execute $CTR_ADDR add_claim_topics {
  topics: [1, 2, 3]  # KYC, AML, Accredited
}

# 2. Add trusted KYC providers
execute $TIR_ADDR add_trusted_issuer {
  issuer: zig1synaps...,
  claim_topics: [1, 2]
}

execute $TIR_ADDR add_trusted_issuer {
  issuer: zig1fractal...,
  claim_topics: [3]
}

# 3. Set compliance rules
execute $COMP_ADDR set_country_restrictions {
  allowed: [840, 124, 276],
  blocked: [408, 364, 760]
}

execute $COMP_ADDR set_transfer_limit {
  max_amount: "1000000000",
  time_period: 86400
}

# 4. Mint initial tokens
execute $TOKEN_ADDR mint {
  recipient: zig1owner...,
  amount: "10000000000"
}
```

---

## 🔧 Technical Flow

### **Frontend → Blockchain Communication**

```typescript
// 1. User clicks "Transfer"
const handleTransfer = async () => {
  // 2. Frontend prepares message
  const msg = {
    transfer: {
      recipient: "zig1investor...",
      amount: "100000000"  // 100 tokens (6 decimals)
    }
  };

  // 3. Sign transaction with Keplr
  const result = await signingClient.execute(
    walletAddress,           // Sender
    tokenContractAddress,    // CW3643 Token
    msg,                     // Transfer message
    "auto",                  // Gas (auto-calculate)
    undefined,               // Memo
    []                       // Funds
  );

  // 4. Wait for confirmation
  const txHash = result.transactionHash;
  console.log("TX:", txHash);

  // 5. Query updated balances
  const newBalance = await queryBalance(walletAddress);
};
```

### **Smart Contract Execution Flow**

```rust
// CW3643 Token Contract

#[entry_point]
pub fn execute(
    deps: DepsMut,
    env: Env,
    info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {
        ExecuteMsg::Transfer { recipient, amount } => {
            // 1. Validate inputs
            let recipient_addr = deps.api.addr_validate(&recipient)?;
            
            // 2. Check compliance
            let can_transfer = query_compliance_can_transfer(
                deps.as_ref(),
                &info.sender,
                &recipient_addr,
                amount,
            )?;
            
            if !can_transfer {
                return Err(ContractError::TransferNotCompliant {});
            }
            
            // 3. Execute transfer
            let mut balances = BALANCES.load(deps.storage)?;
            
            // Deduct from sender
            let sender_balance = balances.get(&info.sender)
                .ok_or(ContractError::InsufficientFunds {})?;
            if sender_balance < &amount {
                return Err(ContractError::InsufficientFunds {});
            }
            balances.insert(info.sender.clone(), sender_balance - amount);
            
            // Add to recipient
            let recipient_balance = balances.get(&recipient_addr).unwrap_or(&0);
            balances.insert(recipient_addr.clone(), recipient_balance + amount);
            
            // Save updated balances
            BALANCES.save(deps.storage, &balances)?;
            
            // 4. Return success
            Ok(Response::new()
                .add_attribute("action", "transfer")
                .add_attribute("from", info.sender)
                .add_attribute("to", recipient_addr)
                .add_attribute("amount", amount.to_string()))
        }
    }
}

// Query compliance contract
fn query_compliance_can_transfer(
    deps: Deps,
    from: &Addr,
    to: &Addr,
    amount: Uint128,
) -> StdResult<bool> {
    let config = CONFIG.load(deps.storage)?;
    
    let query_msg = ComplianceQueryMsg::CanTransfer {
        from: from.to_string(),
        to: to.to_string(),
        amount,
    };
    
    deps.querier.query_wasm_smart(
        config.compliance_contract,
        &query_msg,
    )
}
```

---

## 🏠 Real-World Example: Tokenizing a Building

### **Scenario**: Owner has a $10M office building in Manhattan

### **Step 1: Initial Setup** (One-time, 30 min)

```
1. Deploy all 6 contracts
   Cost: ~0.5 ZIG (~$5)
   Time: 5 minutes

2. Configure compliance rules
   - Allow: US, Canada, EU
   - Block: Sanctioned countries
   - Require: KYC + AML
   Cost: ~0.1 ZIG
   Time: 2 minutes

3. Add trusted KYC provider (e.g., Synaps)
   Cost: ~0.05 ZIG
   Time: 1 minute

4. Create token: "Manhattan Office Token" (MOFT)
   - Supply: 10,000 tokens
   - Price: $1,000 per token
   Cost: ~0.2 ZIG
   Time: 2 minutes

Total: ~$10 in gas fees, 10 minutes
```

### **Step 2: Investor Onboarding** (Per investor, 1-24 hours)

```
Investor wants to buy $50,000 (50 tokens)

1. Investor completes KYC with Synaps
   - Upload ID, selfie, proof of address
   - Synaps verifies (1-24 hours)
   Cost: $50-100 (KYC provider fee)

2. Synaps creates OnChainID for investor
   - Stores claims (KYC ✓, AML ✓, Country: US)
   Cost: ~0.1 ZIG (paid by Synaps)

3. Owner registers investor in Identity Registry
   Cost: ~0.05 ZIG
   Time: 1 minute

Investor is now verified and ready to trade!
```

### **Step 3: Token Sale** (Per transaction, instant)

```
Owner transfers 50 tokens to investor

1. Owner initiates transfer
   - Amount: 50 MOFT
   - To: investor's address
   
2. Smart contract checks:
   ✓ Investor verified
   ✓ Country allowed (US)
   ✓ Within transfer limit
   ✓ Owner has sufficient balance
   
3. Transfer executes
   Cost: ~0.05 ZIG (~$0.50)
   Time: 6 seconds (block time)

4. Investor now owns 50 tokens ($50,000)
   - Can trade on secondary market
   - Receives proportional rent/profits
   - Same compliance checks apply
```

### **Step 4: Secondary Market Trading** (Ongoing)

```
Investor A sells to Investor B

1. Both must be verified (one-time setup)
2. Transfer follows same compliance flow
3. No owner involvement needed
4. Fully decentralized

Cost per trade: ~$0.50
Time: 6 seconds
```

### **Step 5: Revenue Distribution** (Monthly/Quarterly)

```
Building generates $100,000 rent/month

Owner can distribute proportionally:

execute batch_transfer {
  transfers: [
    { recipient: investor_a, amount: 50 tokens → $5,000 },
    { recipient: investor_b, amount: 100 tokens → $10,000 },
    { recipient: investor_c, amount: 250 tokens → $25,000 },
    // ... all 10,000 tokens
  ]
}

Or: Send stablecoin (USDC) dividends directly
```

---

## 📊 Summary Table

| Action | Who | Cost | Time | Blockchain TXs |
|--------|-----|------|------|----------------|
| **Deploy Contracts** | Owner | ~$10 | 10 min | 9 |
| **KYC Verification** | Investor | $50-100 | 1-24 hrs | 2 |
| **Token Transfer** | Anyone | $0.50 | 6 sec | 1 |
| **Update Rules** | Owner | $0.20 | 1 min | 1 |
| **Mint Tokens** | Owner | $0.30 | 6 sec | 1 |
| **Pause Trading** | Owner | $0.10 | 6 sec | 1 |

---

## 🎓 Key Concepts Explained

### **Why 6 Contracts Instead of 1?**

**Modularity**: Each contract has one job, easy to upgrade individually

**Example**: If KYC provider changes, you only update Trusted Issuers Registry

### **Why On-Chain Compliance?**

**Enforcement**: Smart contract **automatically** blocks non-compliant trades

**Traditional stocks**: Broker can make mistakes, rules can be bypassed

**Security tokens**: Code enforces rules, no human error

### **Why OnChainID?**

**Privacy**: KYC data stays with user, not stored in token contract

**Portability**: One OnChainID works with all ERC-3643 tokens

**Control**: User owns their identity, can revoke access

---

## 🔐 Security Features

### **1. Forced Transfer** (Regulatory Recovery)
```
Court orders token seizure
  ↓
Owner (with proper authority) can execute:
  execute forced_transfer {
    from: criminal_address,
    to: government_address,
    amount: all_tokens
  }
```

### **2. Pause Mechanism** (Emergency Stop)
```
Hack detected
  ↓
execute pause {}
  ↓
All transfers frozen
  ↓
Issue resolved, audit complete
  ↓
execute unpause {}
```

### **3. Identity Revocation** (Remove Bad Actor)
```
Investor becomes sanctioned
  ↓
execute remove_identity { user_address }
  ↓
All future transfers to/from that address blocked
  ↓
Tokens still owned, but frozen (can be force-transferred)
```

---

## 📖 Learning Path

### **Beginner**: Understand the flow
1. Read this document
2. Use the frontend tour guide
3. Try testnet transactions

### **Intermediate**: Deploy your own token
1. Run deployment scripts
2. Configure compliance rules
3. Test transfers

### **Advanced**: Customize contracts
1. Read contract source code
2. Modify compliance rules
3. Add custom modules

---

## 🎯 Next Steps

1. **Try the Platform**:
   - Connect wallet
   - Go through tour guide
   - Create test token

2. **Understand Contracts**:
   - Read `contracts/cw3643-token/src/contract.rs`
   - Read `contracts/compliance_contract/src/contract.rs`

3. **Deploy Your Own**:
   - Run `scripts/deploy_01_store.sh`
   - Run `scripts/deploy_02_instantiate.sh`
   - Run `scripts/deploy_03_post_instantiate.sh`

4. **Explore Frontend**:
   - See `frontend/src/lib/trex-client.ts` (blockchain interaction)
   - See `frontend/src/hooks/use-wallet.ts` (wallet connection)

---

**Questions? Check the tour guide in the platform or read the contract comments!**
