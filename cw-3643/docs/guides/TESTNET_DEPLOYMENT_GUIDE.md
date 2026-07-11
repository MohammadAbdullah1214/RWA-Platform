# ZigChain Testnet Deployment & Testing Guide

**Network:** ZigChain Testnet (zig-test-2)  
**Status:** All Contracts Deployed ✅

## 🚀 Quick Start - Test Everything in 5 Steps

### Prerequisites
```bash
# Make sure you have the wallet with funds
export WALLET="mynewwallet"  # Your deployer wallet
export NODE="https://public-zigchain-testnet-rpc.numia.xyz:443"
export CHAIN_ID="zig-test-2"
```

### Step 1: Verify Deployed Contracts

```bash
# Check all deployed contract code IDs
echo "CTR Code ID: 1416"
echo "TIR Code ID: 1417"
echo "ONID Code ID: 1418"
echo "IR Code ID: 1419"
echo "Compliance Code ID: 1420"
echo "Wrapper Code ID: 1426"

# Verify wrapper contract is deployed
zigchaind query wasm code-info 1426 --node $NODE --output json | jq
```

### Step 2: Instantiate TokenFactory Wrapper

```bash
# Create instantiation message
WRAPPER_INIT='{
  "owner": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92",
  "subdenom": "mytoken"
}'

# Instantiate the wrapper
zigchaind tx wasm instantiate 1426 "$WRAPPER_INIT" \
  --from $WALLET \
  --label "TokenFactory Wrapper" \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# Get the wrapper contract address (replace TX_HASH with actual hash from above)
TX_HASH="<your_tx_hash>"
zigchaind q tx ${TX_HASH} --node $NODE --chain-id $CHAIN_ID --output json | jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value'

# Save the address
export WRAPPER_ADDR="<contract_address_from_above>"
echo $WRAPPER_ADDR > scripts/vars/wrapper_addr
```

### Step 3: Create a New Denom

```bash
# Create denom message
CREATE_DENOM_MSG='{
  "create_denom": {
    "subdenom": "securitytoken"
  }
}'

# Execute denom creation
zigchaind tx wasm execute $WRAPPER_ADDR "$CREATE_DENOM_MSG" \
  --from $WALLET \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# Your new denom will be: factory/<wrapper_address>/securitytoken
export NEW_DENOM="factory/$WRAPPER_ADDR/securitytoken"
echo "New Denom Created: $NEW_DENOM"
```

### Step 4: Mint Tokens

```bash
# Mint tokens to an address
MINT_MSG='{
  "mint": {
    "denom": "'"$NEW_DENOM"'",
    "to": "zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq",
    "amount": "1000000"
  }
}'

zigchaind tx wasm execute $WRAPPER_ADDR "$MINT_MSG" \
  --from $WALLET \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# Check balance
zigchaind query bank balances zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq \
  --node $NODE \
  --output json | jq -r '.balances[] | select(.denom | contains("factory"))'
```

### Step 5: Test Full TREX Flow

```bash
# Use the automated testing script
cd /home/muneeb/Desktop/NewFolder/my_first_cw
./scripts/demo_complete_trex_workflow.sh
```

---

## 📋 Complete Testing Workflow

### A. Deploy Token Contract with TREX Integration

```bash
# 1. First, get all the TREX component addresses
export CTR_ADDR=$(cat scripts/vars/ctr_addr)
export TIR_ADDR=$(cat scripts/vars/tir_addr)
export IR_ADDR=$(cat scripts/vars/ir_addr)
export COMP_ADDR=$(cat scripts/vars/comp_addr)

# 2. Create token instantiation message
TOKEN_INIT='{
  "name": "My Security Token",
  "symbol": "MST",
  "decimals": 6,
  "initial_balances": [],
  "issuer": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92",
  "controller": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92",
  "owner": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92",
  "cap": "10000000",
  "identity_registry": "'"$IR_ADDR"'",
  "compliance": "'"$COMP_ADDR"'"
}'

# 3. Get the token code ID (you need to upload it first if not done)
# Upload token contract
zigchaind tx wasm store artifacts/cw3643_token.wasm \
  --from $WALLET \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# Get code ID from transaction (replace with actual)
export TOKEN_CODE_ID="<code_id>"

# 4. Instantiate token
zigchaind tx wasm instantiate $TOKEN_CODE_ID "$TOKEN_INIT" \
  --from $WALLET \
  --label "TREX Security Token" \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 5. Get token contract address
export TOKEN_ADDR="<token_contract_address>"
echo $TOKEN_ADDR > scripts/vars/token_addr
```

### B. Setup TREX Components

```bash
# 1. Configure Claim Topics Registry (require KYC and AML)
zigchaind tx wasm execute $CTR_ADDR \
  '{"set_required_topics": {"topics": [1, 2]}}' \
  --from $WALLET \
  --gas 200000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 2. Register OnChainID for users
export ALICE="zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq"
export BOB="zig1na0dxlypu042d3snpwjhw3lxakjg5h60daatla"
export ALICE_ONID=$(cat scripts/vars/onid_alice_addr)
export BOB_ONID=$(cat scripts/vars/onid_bob_addr)

# 3. Register identities in Identity Registry
zigchaind tx wasm execute $IR_ADDR \
  '{
    "register_identity": {
      "wallet": "'"$ALICE"'",
      "identity_addr": "'"$ALICE_ONID"'",
      "country": "US"
    }
  }' \
  --from $WALLET \
  --gas 200000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

zigchaind tx wasm execute $IR_ADDR \
  '{
    "register_identity": {
      "wallet": "'"$BOB"'",
      "identity_addr": "'"$BOB_ONID"'",
      "country": "US"
    }
  }' \
  --from $WALLET \
  --gas 200000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 4. Set KYC status for users (approved)
zigchaind tx wasm execute $TOKEN_ADDR \
  '{
    "set_kyc_status": {
      "address": "'"$ALICE"'",
      "status": "approved"
    }
  }' \
  --from $WALLET \
  --gas 200000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

zigchaind tx wasm execute $TOKEN_ADDR \
  '{
    "set_kyc_status": {
      "address": "'"$BOB"'",
      "status": "approved"
    }
  }' \
  --from $WALLET \
  --gas 200000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y
```

### C. Test Token Operations

```bash
# 1. Mint tokens to Alice
zigchaind tx wasm execute $TOKEN_ADDR \
  '{
    "mint": {
      "recipient": "'"$ALICE"'",
      "amount": "1000000"
    }
  }' \
  --from $WALLET \
  --gas 300000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 2. Check Alice's balance
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"balance": {"address": "'"$ALICE"'"}}' \
  --node $NODE \
  --output json | jq

# 3. Transfer tokens from Alice to Bob (requires Alice's key)
# First, make sure you have Alice's key in your keyring
zigchaind tx wasm execute $TOKEN_ADDR \
  '{
    "transfer": {
      "recipient": "'"$BOB"'",
      "amount": "100000"
    }
  }' \
  --from alice \
  --gas 400000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 4. Verify balances after transfer
echo "Alice's balance:"
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"balance": {"address": "'"$ALICE"'"}}' \
  --node $NODE | jq

echo "Bob's balance:"
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"balance": {"address": "'"$BOB"'"}}' \
  --node $NODE | jq
```

### D. Test Compliance Features

```bash
# 1. Add a compliance module
zigchaind tx wasm execute $COMP_ADDR \
  '{
    "add_module": {
      "module_id": "country_limit_module",
      "module_addr": "'"$COMP_ADDR"'"
    }
  }' \
  --from $WALLET \
  --gas 200000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 2. Query compliance modules
zigchaind query wasm contract-state smart $COMP_ADDR \
  '{"modules": {}}' \
  --node $NODE | jq

# 3. Query compliance state for an address
zigchaind query wasm contract-state smart $COMP_ADDR \
  '{
    "compliance_state": {
      "address": "'"$ALICE"'"
    }
  }' \
  --node $NODE | jq

# 4. Test transfer with compliance checks
# (This will automatically call compliance callbacks)
zigchaind tx wasm execute $TOKEN_ADDR \
  '{
    "transfer": {
      "recipient": "'"$BOB"'",
      "amount": "50000"
    }
  }' \
  --from alice \
  --gas 500000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y
```

### E. Test Agent Operations

```bash
# 1. Freeze an account (as controller)
zigchaind tx wasm execute $TOKEN_ADDR \
  '{
    "freeze_account": {
      "address": "'"$BOB"'"
    }
  }' \
  --from $WALLET \
  --gas 200000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 2. Verify account is frozen
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{
    "account_info": {
      "address": "'"$BOB"'"
    }
  }' \
  --node $NODE | jq

# 3. Try to transfer from frozen account (should fail)
zigchaind tx wasm execute $TOKEN_ADDR \
  '{
    "transfer": {
      "recipient": "'"$ALICE"'",
      "amount": "10000"
    }
  }' \
  --from bob \
  --gas 200000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 4. Unfreeze account
zigchaind tx wasm execute $TOKEN_ADDR \
  '{
    "unfreeze_account": {
      "address": "'"$BOB"'"
    }
  }' \
  --from $WALLET \
  --gas 200000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y

# 5. Force transfer (as recovery agent)
zigchaind tx wasm execute $TOKEN_ADDR \
  '{
    "forced_transfer": {
      "from": "'"$ALICE"'",
      "to": "'"$BOB"'",
      "amount": "25000"
    }
  }' \
  --from $WALLET \
  --gas 300000 \
  --gas-prices 0.025uzig \
  --chain-id $CHAIN_ID \
  --node $NODE \
  -y
```

---

## 🔍 Query Everything

### Check Contract States

```bash
# Token Info
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"token_info": {}}' --node $NODE | jq

# Total Supply
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"total_supply": {}}' --node $NODE | jq

# Identity Registry Status
zigchaind query wasm contract-state smart $IR_ADDR \
  '{
    "identity": {
      "wallet": "'"$ALICE"'"
    }
  }' --node $NODE | jq

# Compliance Config
zigchaind query wasm contract-state smart $COMP_ADDR \
  '{"config": {}}' --node $NODE | jq

# Wrapper Denom Info
zigchaind query wasm contract-state smart $WRAPPER_ADDR \
  '{
    "denom_info": {
      "denom": "'"$NEW_DENOM"'"
    }
  }' --node $NODE | jq
```

### Check Transaction History

```bash
# Get all transactions for a contract
zigchaind query txs --events "execute._contract_address=$TOKEN_ADDR" \
  --node $NODE \
  --limit 50 \
  --output json | jq

# Get specific transaction
zigchaind query tx <TX_HASH> --node $NODE --output json | jq
```

---

## 🎯 Complete Test Scenario

Here's a complete end-to-end test script you can run:

```bash
#!/bin/bash
# save as: test_complete_trex.sh

set -e

echo "🧪 Complete TREX Test Scenario"
echo "================================"

# Setup
export WALLET="mynewwallet"
export NODE="https://public-zigchain-testnet-rpc.numia.xyz:443"
export CHAIN_ID="zig-test-2"
export ALICE="zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq"
export BOB="zig1na0dxlypu042d3snpwjhw3lxakjg5h60daatla"

# Load contract addresses
export WRAPPER_ADDR=$(cat scripts/vars/wrapper_addr)
export TOKEN_ADDR=$(cat scripts/vars/token_addr)
export IR_ADDR=$(cat scripts/vars/ir_addr)
export COMP_ADDR=$(cat scripts/vars/comp_addr)

echo "📝 Step 1: Create new denom"
zigchaind tx wasm execute $WRAPPER_ADDR \
  '{"create_denom": {"subdenom": "test123"}}' \
  --from $WALLET --gas auto --gas-adjustment 1.5 \
  --gas-prices 0.025uzig --chain-id $CHAIN_ID --node $NODE -y
sleep 6

echo "✅ Step 2: Mint tokens to Alice"
NEW_DENOM="factory/$WRAPPER_ADDR/test123"
zigchaind tx wasm execute $WRAPPER_ADDR \
  '{"mint": {"denom": "'"$NEW_DENOM"'", "to": "'"$ALICE"'", "amount": "1000000"}}' \
  --from $WALLET --gas auto --gas-adjustment 1.5 \
  --gas-prices 0.025uzig --chain-id $CHAIN_ID --node $NODE -y
sleep 6

echo "💰 Step 3: Check Alice's balance"
zigchaind query bank balances $ALICE --node $NODE | grep factory

echo "🔄 Step 4: Test TREX transfer"
zigchaind tx wasm execute $TOKEN_ADDR \
  '{"transfer": {"recipient": "'"$BOB"'", "amount": "100000"}}' \
  --from alice --gas auto --gas-adjustment 1.5 \
  --gas-prices 0.025uzig --chain-id $CHAIN_ID --node $NODE -y
sleep 6

echo "📊 Step 5: Check balances"
echo "Alice:"
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"balance": {"address": "'"$ALICE"'"}}' --node $NODE
echo "Bob:"
zigchaind query wasm contract-state smart $TOKEN_ADDR \
  '{"balance": {"address": "'"$BOB"'"}}' --node $NODE

echo "🎉 Test Complete!"
```

---

## 📚 Reference Commands

### Useful Queries

```bash
# List all contracts for a code ID
zigchaind query wasm list-contract-by-code <CODE_ID> --node $NODE

# Get contract info
zigchaind query wasm contract <CONTRACT_ADDR> --node $NODE

# Get all contract state
zigchaind query wasm contract-state all <CONTRACT_ADDR> --node $NODE

# Get code info
zigchaind query wasm code-info <CODE_ID> --node $NODE

# Download WASM code
zigchaind query wasm code <CODE_ID> <OUTPUT_FILE> --node $NODE
```

### Transaction Utilities

```bash
# Simulate transaction (estimate gas)
zigchaind tx wasm execute <CONTRACT> '<MSG>' \
  --from $WALLET --dry-run

# Query transaction by hash
zigchaind query tx <TX_HASH> --node $NODE --output json | jq

# Get transaction events
# ZigChain-specific: events are in .events[] not .logs[].events[]
zigchaind query tx <TX_HASH> --node $NODE --output json | jq '.events[]'
```

---

## 🐛 Troubleshooting

### Common Issues

**1. Transaction not found / polling timeout**
```bash
# Wait longer and query manually
sleep 10
zigchaind query tx <TX_HASH> --node $NODE

# Or use alternative RPC
export NODE="https://testnet-rpc.zigchain.com:443"
```

**2. Out of gas**
```bash
# Increase gas limit
--gas 500000
# Or use auto with higher adjustment
--gas auto --gas-adjustment 2.0
```

**3. Insufficient funds**
```bash
# Check balance
zigchaind query bank balances $WALLET --node $NODE

# Get testnet tokens from faucet
# (Check ZigChain Discord for faucet)
```

**4. Contract execution failed**
```bash
# Check error in transaction
zigchaind query tx <TX_HASH> --node $NODE | jq '.raw_log'

# Query contract state to debug
zigchaind query wasm contract-state smart $CONTRACT_ADDR \
  '{"config": {}}' --node $NODE
```

---

## 🎓 Next Steps

1. **Test all TREX features** - Run the complete test scenario
2. **Add more compliance modules** - Test modular compliance
3. **Test with multiple users** - Create more identities
4. **Monitor events** - Track compliance callbacks
5. **Prepare for mainnet** - Document your deployment

---

**Happy Testing!** 🚀

For more details, see:
- `testcases.md` - All test cases
- `COMPLETE_TEST_RESULTS.md` - Test results
- `scripts/demo_complete_trex_workflow.sh` - Automated demo
