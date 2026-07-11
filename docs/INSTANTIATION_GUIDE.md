# TREX Platform Instantiation — Complete Guide

This guide walks you through instantiating the TREX (T-REX 3643) platform on ZigChain testnet with your deployed contract code IDs.

**Timeline:** ~5 minutes to complete  
**Result:** Fully operational TREX platform with 7 wallets, 6 core contracts, and 5 identity contracts

---

## 🎯 Overview

Your TREX platform consists of:

```
TREX Platform (3643 Token Standard)
├── Core Contracts
│   ├── Claim Topics Registry (CTR) — Defines KYC/AML requirements
│   ├── Trusted Issuers Registry (TIR) — Whitelists KYC providers
│   ├── Identity Registry (IR) — Links wallets to their identities
│   ├── Compliance Contract — Enforces transfer rules
│   └── Factory — Creates security tokens
│
├── Wallets (7 total)
│   ├── Platform Owner — Platform administrator
│   ├── KYC Issuer — Issues KYC/AML claims
│   ├── Investor 1, 2, 3 — Token holders
│   └── Fund RealEstate, Fund Stocks — Fund managers/issuers
│
└── Identity Contracts (OnchainID)
    ├── One per wallet — Stores KYC/AML claims
    └── All verified with issuer claims
```

---

## 📋 Prerequisites

### Required Software (WSL)

```bash
# In WSL, verify you have:
zigchaind version          # Should print version
jq --version              # Should print version (for JSON parsing)
bash --version            # Should print version

# If any are missing, install:
sudo apt update
sudo apt install -y jq    # JSON parser (needed for script)
# zigchaind should already be installed
```

### Network & Chain

- **RPC:** `https://public-zigchain-testnet-rpc.numia.xyz:443`
- **Chain ID:** `zig-test-2`
- **Keyring Backend:** `test` (for local development)

### Code IDs (from DEPLOYED_CODEIDS.pdf)

| Contract | Code ID |
|----------|---------|
| OnchainID | 1594 |
| CW3643 Token | 1595 |
| Claim Topics Registry | 1596 |
| Trusted Issuers Registry | 1597 |
| Compliance | 1598 |
| Factory | 1660 |

---

## ⚡ Quick Start (3 Options)

### Option 1: PowerShell (Windows) — EASIEST

```powershell
# In PowerShell, run:
cd C:\Users\User\Desktop\contract\3643
.\instantiate.ps1
```

This automatically:
- Opens WSL
- Runs the instantiation script
- Creates all wallets & contracts
- Saves config to `scripts/instantiation_config.env`

**Total time:** ~5 minutes

---

### Option 2: WSL Terminal (Preferred for Linux/Mac users)

```bash
# Open WSL and run:
cd /mnt/c/Users/User/Desktop/contract/3643
chmod +x scripts/instantiate_all.sh
./scripts/instantiate_all.sh
```

Same result, slightly faster (no PowerShell overhead)

---

### Option 3: Manual (Advanced — for learning)

If you want to instantiate contracts one by one, see **Manual Instantiation** section below.

---

## 🚀 Running the Automated Script

### Step 1: Open PowerShell (Windows)

```powershell
# Windows PowerShell 5.1 or newer
cd C:\Users\User\Desktop\contract\3643
```

### Step 2: Run Instantiation

```powershell
.\instantiate.ps1
```

### What Happens

The script will:

```
✓ WSL found
✓ Project path found
✓ Instantiation script found

Launching WSL to run instantiation script...

========================================
   TREX Platform Setup & Instantiation
========================================

📋 Code IDs:
  OnchainID:         1594
  CW3643 Token:      1595
  Claim Topics:      1596
  Trusted Issuers:   1597
  Compliance:        1598
  Factory:           1660

==========================================
STEP 1: Creating wallets...
==========================================

Creating wallet: platform_owner
  ✓ Already exists
Creating wallet: kyc_issuer
...

✅ All wallets created
Platform Owner:   zig1...
KYC Issuer:       zig1...
...

==========================================
STEP 2: Checking balances...
==========================================

Platform Owner: 50000 uzig
KYC Issuer: 0 uzig
...

⚠️  Ensure all wallets have at least 100 uzig for transaction fees

==========================================
STEP 3: Instantiate Claim Topics Registry
==========================================

Instantiating CTR with owner=zig1...
TX: 1A2B3C...
✅ CTR Address: zig1z47k5f09afk7sr46rg7zkzj70xhsvu9eu95hmsjsf5c9rfvvqh0sejrlvh

[... continues through steps 4-10 ...]

✅ PLATFORM SETUP COMPLETE
==========================================

📋 PLATFORM SUMMARY
==================

Core Infrastructure:
  Claim Topics Registry: zig1z47k5f...
  Trusted Issuers Registry: zig1g7rx...
  Identity Registry: zig1k9tgxhx5...
  Compliance Contract: zig1mch49a...
  Factory: zig1j8xs2n...

Wallets:
  Platform Owner: zig1ug335m...
  KYC Issuer: zig1staghsa...
  Investor 1: zig1pvucnr...
  ...

Identities Created (OnchainID Contracts):
  Investor 1: zig1qvvmr8...
  ...

Next Steps:
1. Create asset tokens via Factory...
2. Mint tokens to funds...
3. Transfer tokens between investors...

All configurations saved to: scripts/instantiation_config.env
Load it with: source scripts/instantiation_config.env
```

### Step 3: If Wallets Have Zero Balance

The script checks balances. If any wallet shows `0 uzig`, you need to fund it:

**Option A: Faucet (if available)**

```bash
# In WSL, request funds from ZigChain testnet faucet
# (check https://docs.zigchain.io for faucet URL)
curl -X POST https://faucet.zig-test-2.io/request \
  -H "Content-Type: application/json" \
  -d '{"address":"zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92","amount":"500"}'
```

**Option B: Transfer from funded account**

If you have another funded wallet:

```bash
# In WSL:
zigchaind tx bank send <funded_account> <recipient_address> 200uzig \
  --from <funded_account> \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 \
  --gas auto --gas-adjustment 1.5 \
  --keyring-backend test -y
```

Then re-run the script.

---

## ✅ Verification After Setup

Once complete, verify everything:

```bash
# In WSL, load the configuration
source /mnt/c/Users/User/Desktop/contract/3643/scripts/instantiation_config.env

# Test 1: Check a wallet's KYC claim
zigchaind query wasm contract-state smart $INV1_ONCHAIN_ADDR \
  '{"has_valid_claim":{"topic":1}}' \
  --node $RPC

# Expected output: {"valid": true}

# Test 2: Check issuer is registered
zigchaind query wasm contract-state smart $TIR_ADDR \
  '{"is_issuer_for_topic":{"issuer":"'$KYC_ISSUER'","topic":1}}' \
  --node $RPC

# Expected output: {"allowed": true}

# Test 3: Check factory configuration
zigchaind query wasm contract-state smart $FACTORY_ADDR \
  '{"config":{}}' \
  --node $RPC
```

If all return expected results, **your platform is live!** ✅

---

## 🎫 Creating Your First Asset Token

After instantiation, create security tokens:

```bash
# Load config
source /mnt/c/Users/User/Desktop/contract/3643/scripts/instantiation_config.env

# Create a Real-Estate token
ASSET_MSG='{
  "create_token": {
    "reference_id": "REALESTATE-001",
    "name": "Miami Property Token",
    "symbol": "MIAMIPT",
    "decimals": 6,
    "description": "Tokenized real estate in Miami",
    "legal_owner": "'$FUND_REALESTATE'",
    "metadata": "{\"type\":\"real-estate\",\"location\":\"Miami, FL\",\"value\":2500000}",
    "initial_supply": "10000000000",
    "initial_holder": "'$FUND_REALESTATE'"
  }
}'

zigchaind tx wasm execute $FACTORY_ADDR "$ASSET_MSG" \
  --from fund_realestate \
  --node $RPC --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --keyring-backend test -y
```

After this, the transaction will emit an `asset_id` event. Use it to query token info or mint more tokens.

---

## 💰 Transferring Tokens Between Investors

Once tokens are minted to investors:

```bash
# Investor 1 sends 100 tokens to Investor 2
TRANSFER_MSG='{
  "transfer": {
    "recipient": "'$INVESTOR2'",
    "amount": "100000000"
  }
}'

# Extract the token contract address from create_token response
TOKEN_ADDR="zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32"

zigchaind tx wasm execute $TOKEN_ADDR "$TRANSFER_MSG" \
  --from investor1 \
  --node $RPC --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --keyring-backend test -y
```

The transfer will automatically:
- ✅ Verify both parties have valid KYC (topic 1)
- ✅ Check compliance limits
- ✅ Update balances atomically

If either party lacks KYC, the transfer fails with "NotCompliant" error.

---

## 📖 Manual Instantiation (For Understanding)

If you want to instantiate contracts manually, follow this order:

### 1. Create Claim Topics Registry

```bash
zigchaind tx wasm instantiate 1596 \
  '{
    "owner": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92",
    "required_topics": [1, 2]
  }' \
  --from platform_owner \
  --label "claim-topics-registry" \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --keyring-backend test --admin "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92" -y
```

Extract address from output, save as `$CTR_ADDR`.

### 2. Create Trusted Issuers Registry

```bash
zigchaind tx wasm instantiate 1597 \
  '{"owner": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"}' \
  --from kyc_issuer \
  --label "trusted-issuers-registry" \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --keyring-backend test --admin "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6" -y
```

Save address as `$TIR_ADDR`.

### 3. Add Issuer to TIR

```bash
zigchaind tx wasm execute $TIR_ADDR \
  '{"add_issuer": {"issuer": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6", "topics": [1, 2]}}' \
  --from kyc_issuer \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --keyring-backend test -y
```

### 4-6. Continue with IR, Compliance, Factory

Follow the same pattern from [DEPLOYED_CODES_REFERENCE.md](DEPLOYED_CODES_REFERENCE.md) section "Deployment Flow".

---

## 🛠️ Troubleshooting

| Problem | Solution |
|---------|----------|
| `zigchaind: command not found` | WSL doesn't have zigchaind installed. Install it or check PATH. |
| `jq: command not found` | Run `sudo apt install -y jq` in WSL |
| `Failed to get <contract> address` | TX succeeded but address extraction failed. Check TX manually: `zigchaind query tx <TXHASH> --node $RPC -o json \| jq '.events'` |
| `Insufficient funds` | Fund wallets from faucet or transfer from another account |
| `transaction failed: code 11` | Usually "out of gas". Rerun with `--gas auto --gas-adjustment 2.0` |
| `owner not authorized` | Using wrong key. Ensure you use the correct `--from` key for each contract |

---

## 📁 What Gets Created

After running the script, you'll have:

```
scripts/
├── instantiate_all.sh           (the main automation script)
├── instantiation_config.env     (saved config — addresses & keys)
└── [other existing scripts]

Local Keyring (~/.zig-chains/keys/test/):
├── platform_owner.json
├── kyc_issuer.json
├── investor1.json
├── investor2.json
├── investor3.json
├── fund_realestate.json
└── fund_stocks.json

On-Chain Contracts:
├── ClaimTopicsRegistry
├── TrustedIssuersRegistry
├── IdentityRegistry
├── ComplianceContract
├── Factory
└── 5× OnchainID instances (one per wallet)
```

---

## 🎯 Next Steps

1. ✅ Run `instantiate_all.sh` — Platform is live
2. 📦 Create asset tokens via factory (see "Creating Your First Asset Token" above)
3. 💰 Mint tokens to funds
4. 🔄 Transfer tokens between investors
5. 📊 Query balances & verify compliance

---

## 📚 Additional Resources

- [DEPLOYED_CODES_REFERENCE.md](DEPLOYED_CODES_REFERENCE.md) — Detailed contract reference
- [INSTANTIATION_QUICK_START.md](INSTANTIATION_QUICK_START.md) — Quick WSL guide
- [DEMO_DEPLOYMENT.md](DEMO_DEPLOYMENT.md) — Demo scenario instructions

---

**Status:** Ready to instantiate ✅  
**Time to complete:** ~5 minutes  
**Support:** All scripts are self-contained and handle error checking

Get started with:
```powershell
cd C:\Users\User\Desktop\contract\3643
.\instantiate.ps1
```
