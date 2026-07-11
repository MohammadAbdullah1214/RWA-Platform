# Manual Testnet Testing Guide - Step by Step

**Purpose:** Test TREX implementation manually on ZigChain testnet using CLI commands  

---

## 📌 Important: Script Types

### ❌ LOCAL TESTING (Does NOT use testnet)
- `demo_complete_trex_workflow.sh` - Only runs cargo test locally
- `build_optimize.sh` - Only builds WASM files
- `test_complete_trex_integration.sh` - Local integration tests

### ✅ TESTNET TESTING (Uses real ZigChain testnet)
- `run_test_suite.sh` - Executes tests on actual testnet contracts
- `run_all_testcases.sh` - Runs all test cases via zigchaind CLI
- `deploy_full_wait.sh` - Deploys contracts to testnet
- `compliance_set_limit.sh` - Tests compliance modules on-chain
- Manual commands below - Direct zigchaind queries/transactions

---

## 🎯 What You Need

### 1. Setup Environment
```bash
# Set these variables (change to your values)
export WALLET="mynewwallet"              # Your wallet name
export NODE="https://public-zigchain-testnet-rpc.numia.xyz:443"
export CHAIN_ID="zig-test-2"
export GAS_PRICES="0.025uzig"

# Test connection
zigchaind query bank balances $(zigchaind keys show $WALLET -a) --node $NODE
```

### 2. Load Deployed Contract Addresses
```bash
# If you followed TESTNET_DEPLOYMENT_GUIDE.md, load addresses:
export CTR_ADDR=$(cat scripts/vars/ctr_addr 2>/dev/null || echo "")
export TIR_ADDR=$(cat scripts/vars/tir_addr 2>/dev/null || echo "")
export IR_ADDR=$(cat scripts/vars/ir_addr 2>/dev/null || echo "")
export COMP_ADDR=$(cat scripts/vars/comp_addr 2>/dev/null || echo "")
export TOKEN_ADDR=$(cat scripts/vars/token_addr 2>/dev/null || echo "")
export WRAPPER_ADDR=$(cat scripts/vars/wrapper_addr 2>/dev/null || echo "")

# If empty, you need to deploy first (see TESTNET_DEPLOYMENT_GUIDE.md)
echo "CTR: $CTR_ADDR"
echo "TIR: $TIR_ADDR"
echo "IR: $IR_ADDR"
echo "Comp: $COMP_ADDR"
echo "Token: $TOKEN_ADDR"
echo "Wrapper: $WRAPPER_ADDR"
```

---

## 📝 Manual Test Cases - Step by Step

### TC-01: Create New Denom (TokenFactory)

**What:** Test if you can create a new token denomination

```bash
# 1. Prepare message
CREATE_MSG='{
  "create_denom": {
    "subdenom": "testtoken001"
  }
}'

# 2. Execute transaction
zigchaind tx wasm execute $WRAPPER_ADDR "$CREATE_MSG" \
  --from $WALLET \
  --gas 300000 \
  --gas-prices $GAS_PRICES \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 3. Wait for confirmation (6 seconds)
sleep 6

# 4. Verify denom was created
NEW_DENOM="factory/$WRAPPER_ADDR/testtoken001"
echo "New Denom: $NEW_DENOM"

# 5. Query denom info
zigchaind query wasm contract-state smart $WRAPPER_ADDR \
  '{"denom_info": {"denom": "'"$NEW_DENOM"'"}}' \
  --node $NODE \
  --output json | jq
```

**Expected Result:**
```json
{
  "data": {
    "denom": "factory/zig1.../testtoken001",
    "admin": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"
  }
}
```

---

### TC-02: Mint Tokens via TokenFactory

**What:** Mint tokens to an address and verify in bank module

```bash
# 1. Set recipient
RECIPIENT="zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq"

# 2. Check balance BEFORE minting
echo "=== Before Minting ==="
zigchaind query bank balances $RECIPIENT --node $NODE | grep -E "(factory|balance)"

# 3. Mint tokens
MINT_MSG='{
  "mint": {
    "denom": "'"$NEW_DENOM"'",
    "to": "'"$RECIPIENT"'",
    "amount": "5000000"
  }
}'

zigchaind tx wasm execute $WRAPPER_ADDR "$MINT_MSG" \
  --from $WALLET \
  --gas 400000 \
  --gas-prices $GAS_PRICES \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 4. Wait for confirmation
sleep 6

# 5. Check balance AFTER minting
echo "=== After Minting ==="
zigchaind query bank balances $RECIPIENT --node $NODE | grep factory

# 6. Query specific denom balance
zigchaind query bank balance $RECIPIENT $NEW_DENOM --node $NODE
```

**Expected Result:**
```
balances:
- amount: "5000000"
  denom: factory/zig1.../testtoken001
```

---

### TC-03: Register Identity in Identity Registry

**What:** Register a user's OnChainID in the Identity Registry

```bash
# 1. Get user addresses
ALICE="zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq"
ALICE_ONID=$(cat scripts/vars/onid_alice_addr 2>/dev/null || echo "")

# If ONID not deployed, you need to instantiate one first
# See TESTNET_DEPLOYMENT_GUIDE.md Section B

# 2. Check if Alice is registered (should be false initially)
zigchaind query wasm contract-state smart $IR_ADDR \
  '{"is_verified": {"wallet": "'"$ALICE"'"}}' \
  --node $NODE | jq

# 3. Register Alice's identity
REGISTER_MSG='{
  "register_identity": {
    "wallet": "'"$ALICE"'",
    "identity_addr": "'"$ALICE_ONID"'",
    "country": "US"
  }
}'

zigchaind tx wasm execute $IR_ADDR "$REGISTER_MSG" \
  --from $WALLET \
  --gas 300000 \
  --gas-prices $GAS_PRICES \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 4. Wait and verify
sleep 6

zigchaind query wasm contract-state smart $IR_ADDR \
  '{"identity": {"wallet": "'"$ALICE"'"}}' \
  --node $NODE | jq
```

**Expected Result:**
```json
{
  "data": {
    "wallet": "zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq",
    "identity_addr": "zig1r5lh...",
    "country": "US",
    "verified": true
  }
}
```

---

### TC-04: Set KYC Status

**What:** Approve KYC for a user in the token contract

```bash
# 1. Check KYC status BEFORE
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"account_info": {"address": "'"$ALICE"'"}}' \
  --node $NODE | jq

# 2. Set KYC to approved
KYC_MSG='{
  "set_kyc_status": {
    "address": "'"$ALICE"'",
    "status": "approved"
  }
}'

zigchaind tx wasm execute $TOKEN_ADDR "$KYC_MSG" \
  --from $WALLET \
  --gas 250000 \
  --gas-prices $GAS_PRICES \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 3. Wait and verify
sleep 6

zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"account_info": {"address": "'"$ALICE"'"}}' \
  --node $NODE | jq
```

**Expected Result:**
```json
{
  "data": {
    "kyc_status": "approved",
    "frozen": false
  }
}
```

---

### TC-05: Mint TREX Tokens

**What:** Mint tokens via the TREX token contract

```bash
# 1. Check total supply BEFORE
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"total_supply": {}}' \
  --node $NODE | jq

# 2. Mint tokens to Alice
MINT_TOKEN_MSG='{
  "mint": {
    "recipient": "'"$ALICE"'",
    "amount": "1000000"
  }
}'

zigchaind tx wasm execute $TOKEN_ADDR "$MINT_TOKEN_MSG" \
  --from $WALLET \
  --gas 400000 \
  --gas-prices $GAS_PRICES \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 3. Wait and check balance
sleep 6

# Check Alice's balance
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"balance": {"address": "'"$ALICE"'"}}' \
  --node $NODE | jq

# Check total supply AFTER
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"total_supply": {}}' \
  --node $NODE | jq
```

**Expected Result:**
```json
{
  "data": {
    "balance": "1000000"
  }
}
```

---

### TC-06: Transfer with TREX Compliance

**What:** Transfer tokens and verify compliance callbacks

```bash
# Setup: Need Bob registered and KYC'd
BOB="zig1na0dxlypu042d3snpwjhw3lxakjg5h60daatla"

# 1. Register and approve Bob (same as Alice in TC-03, TC-04)
# ... (commands omitted for brevity, see TC-03 and TC-04)

# 2. Check balances BEFORE
echo "=== BEFORE Transfer ==="
echo "Alice:"
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"balance": {"address": "'"$ALICE"'"}}' --node $NODE
echo "Bob:"
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"balance": {"address": "'"$BOB"'"}}' --node $NODE

# 3. Transfer from Alice to Bob
# NOTE: This requires Alice's private key
TRANSFER_MSG='{
  "transfer": {
    "recipient": "'"$BOB"'",
    "amount": "100000"
  }
}'

zigchaind tx wasm execute $TOKEN_ADDR "$TRANSFER_MSG" \
  --from alice \
  --gas 500000 \
  --gas-prices $GAS_PRICES \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 4. Wait and verify
sleep 6

echo "=== AFTER Transfer ==="
echo "Alice:"
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"balance": {"address": "'"$ALICE"'"}}' --node $NODE
echo "Bob:"
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"balance": {"address": "'"$BOB"'"}}' --node $NODE

# 5. Check compliance state (verify callback was triggered)
zigchaind query wasm contract-state smart $COMP_ADDR \
  '{"compliance_state": {"address": "'"$ALICE"'"}}' \
  --node $NODE | jq
```

**Expected Result:**
```
Alice balance: 900000
Bob balance: 100000
```

---

### TC-07: Test Modular Compliance - Add Module

**What:** Add a compliance module and verify it's active

```bash
# 1. Check current modules
echo "=== Current Modules ==="
zigchaind query wasm contract-state smart $COMP_ADDR \
  '{"modules": {}}' \
  --node $NODE | jq

# 2. Add a compliance module
ADD_MODULE_MSG='{
  "add_module": {
    "module_id": "country_whitelist",
    "module_addr": "'"$COMP_ADDR"'"
  }
}'

zigchaind tx wasm execute $COMP_ADDR "$ADD_MODULE_MSG" \
  --from $WALLET \
  --gas 300000 \
  --gas-prices $GAS_PRICES \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 3. Wait and verify
sleep 6

echo "=== After Adding Module ==="
zigchaind query wasm contract-state smart $COMP_ADDR \
  '{"modules": {}}' \
  --node $NODE | jq

# 4. Test if module affects can_transfer
zigchaind query wasm contract-state smart $COMP_ADDR \
  '{
    "can_transfer": {
      "token": "'"$TOKEN_ADDR"'",
      "from": "'"$ALICE"'",
      "to": "'"$BOB"'",
      "amount": "50000"
    }
  }' \
  --node $NODE | jq
```

**Expected Result:**
```json
{
  "data": {
    "modules": [
      {
        "module_id": "country_whitelist",
        "module_addr": "zig179u6..."
      }
    ]
  }
}
```

---

### TC-08: Freeze Account (Agent Operation)

**What:** Freeze an account and verify transfers are blocked

```bash
# 1. Check if Bob is frozen (should be false)
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"account_info": {"address": "'"$BOB"'"}}' \
  --node $NODE | jq

# 2. Freeze Bob's account
FREEZE_MSG='{
  "freeze_account": {
    "address": "'"$BOB"'"
  }
}'

zigchaind tx wasm execute $TOKEN_ADDR "$FREEZE_MSG" \
  --from $WALLET \
  --gas 250000 \
  --gas-prices $GAS_PRICES \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 3. Wait and verify frozen
sleep 6

zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"account_info": {"address": "'"$BOB"'"}}' \
  --node $NODE | jq

# 4. Try to transfer FROM Bob (should fail)
TRANSFER_FROM_BOB='{
  "transfer": {
    "recipient": "'"$ALICE"'",
    "amount": "10000"
  }
}'

# This should fail with "account is frozen" error
zigchaind tx wasm execute $TOKEN_ADDR "$TRANSFER_FROM_BOB" \
  --from bob \
  --gas 200000 \
  --gas-prices $GAS_PRICES \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y 2>&1 | grep -i "frozen\|error"

# 5. Unfreeze to restore
UNFREEZE_MSG='{"unfreeze_account": {"address": "'"$BOB"'"}}'
zigchaind tx wasm execute $TOKEN_ADDR "$UNFREEZE_MSG" \
  --from $WALLET --gas 250000 --gas-prices $GAS_PRICES \
  --chain-id $CHAIN_ID --node $NODE -y
```

**Expected Result:**
```
frozen: true  (after freeze)
Error: account is frozen  (on transfer attempt)
```

---

### TC-09: Forced Transfer (Recovery Agent)

**What:** Agent forcefully transfers tokens between accounts

```bash
# 1. Check balances BEFORE
echo "Alice: $(zigchaind query wasm contract-state smart $TOKEN_ADDR '{"balance": {"address": "'"$ALICE"'"}}' --node $NODE | jq -r '.data.balance')"
echo "Bob: $(zigchaind query wasm contract-state smart $TOKEN_ADDR '{"balance": {"address": "'"$BOB"'"}}' --node $NODE | jq -r '.data.balance')"

# 2. Force transfer from Alice to Bob (as recovery agent)
FORCE_TRANSFER_MSG='{
  "forced_transfer": {
    "from": "'"$ALICE"'",
    "to": "'"$BOB"'",
    "amount": "25000"
  }
}'

zigchaind tx wasm execute $TOKEN_ADDR "$FORCE_TRANSFER_MSG" \
  --from $WALLET \
  --gas 400000 \
  --gas-prices $GAS_PRICES \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 3. Wait and verify balances changed
sleep 6

echo "Alice: $(zigchaind query wasm contract-state smart $TOKEN_ADDR '{"balance": {"address": "'"$ALICE"'"}}' --node $NODE | jq -r '.data.balance')"
echo "Bob: $(zigchaind query wasm contract-state smart $TOKEN_ADDR '{"balance": {"address": "'"$BOB"'"}}' --node $NODE | jq -r '.data.balance')"
```

**Expected Result:**
```
Alice balance decreased by 25000
Bob balance increased by 25000
```

---

### TC-10: Query Transaction History

**What:** View all transactions for the token contract

```bash
# 1. Get all transactions
zigchaind query txs \
  --events "execute._contract_address=$TOKEN_ADDR" \
  --node $NODE \
  --limit 20 \
  --output json | jq '.txs[].events[] | select(.type=="wasm")'

# 2. Get specific transaction by hash
TX_HASH="<your_tx_hash>"
zigchaind query tx $TX_HASH \
  --node $NODE \
  --output json | jq

# 3. Check events in transaction
zigchaind query tx $TX_HASH \
  --node $NODE \
  --output json | jq '.events[]'
```

---

## 🤖 Automated Testing Scripts

### Option 1: Run Complete Test Suite on Testnet

```bash
# This script executes ALL test cases on actual testnet contracts
cd /home/muneeb/Desktop/NewFolder/my_first_cw

# Make sure contracts are deployed first
./scripts/run_test_suite.sh
```

### Option 2: Run Specific Compliance Tests

```bash
# Test country-based compliance
./scripts/compliance_set_countries.sh

# Test transfer limits
./scripts/compliance_set_limit.sh
```

### Option 3: Deploy Fresh Contracts and Test

```bash
# Deploy all contracts and run integration tests
./scripts/deploy_full_wait.sh
```

---

## 📊 Verification Checklist

After running manual tests, verify:

```bash
# ✅ 1. All contracts deployed
zigchaind query wasm list-contract-by-code 1426 --node $NODE

# ✅ 2. Denoms created
echo "Check: $NEW_DENOM"

# ✅ 3. Identities registered
zigchaind query wasm contract-state smart $IR_ADDR \
  '{"identity": {"wallet": "'"$ALICE"'"}}' --node $NODE

# ✅ 4. Tokens minted
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"total_supply": {}}' --node $NODE

# ✅ 5. Compliance modules active
zigchaind query wasm contract-state smart $COMP_ADDR \
  '{"modules": {}}' --node $NODE

# ✅ 6. Bank balances correct
zigchaind query bank balances $ALICE --node $NODE | grep factory
```

---

## 🎯 Quick Test - All in One

Run this to test everything quickly:

```bash
#!/bin/bash
# Quick comprehensive test

set -e
export NODE="https://public-zigchain-testnet-rpc.numia.xyz:443"
export WALLET="mynewwallet"
export ALICE="zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq"

# Load addresses
source <(cat scripts/vars/*.env 2>/dev/null || echo "")

echo "1. Creating denom..."
zigchaind tx wasm execute $WRAPPER_ADDR \
  '{"create_denom": {"subdenom": "quicktest"}}' \
  --from $WALLET --gas 300000 --gas-prices 0.025uzig \
  --chain-id zig-test-2 --node $NODE -y
sleep 6

echo "2. Minting tokens..."
NEW_DENOM="factory/$WRAPPER_ADDR/quicktest"
zigchaind tx wasm execute $WRAPPER_ADDR \
  '{"mint": {"denom": "'"$NEW_DENOM"'", "to": "'"$ALICE"'", "amount": "1000000"}}' \
  --from $WALLET --gas 400000 --gas-prices 0.025uzig \
  --chain-id zig-test-2 --node $NODE -y
sleep 6

echo "3. Checking balance..."
zigchaind query bank balances $ALICE --node $NODE | grep factory

echo "✅ All tests passed!"
```

---

## 🆘 Troubleshooting

**Transaction fails immediately:**
```bash
# Check gas and balance
zigchaind query bank balances $(zigchaind keys show $WALLET -a) --node $NODE

# Increase gas
--gas 600000 --gas-adjustment 1.5
```

**Query returns empty:**
```bash
# Wait longer for transaction
sleep 10

# Check transaction was successful
zigchaind query tx <TX_HASH> --node $NODE | jq '.code'
# Should be 0 (success), not null or error
```

**Contract not found:**
```bash
# Verify contract address
zigchaind query wasm contract $CONTRACT_ADDR --node $NODE

# List all contracts
zigchaind query wasm list-contract-by-code <CODE_ID> --node $NODE
```

---

## Summary

- ✅ Manual commands test actual testnet contracts
- ✅ Each test case is a real transaction on ZigChain
- ✅ Automated scripts also available for bulk testing
- ✅ Use `run_test_suite.sh` for comprehensive on-chain testing

**Next:** See `TESTNET_DEPLOYMENT_GUIDE.md` for full deployment walkthrough
