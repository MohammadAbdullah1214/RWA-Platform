# ZigChain TokenFactory Wrapper - Complete Implementation Guide

**Last Updated:** November 25, 2025  
**Status:** ✅ Production Ready  
**Implementation:** Prost-based Protobuf Encoding  

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Critical Challenges & Solutions](#critical-challenges--solutions)
3. [Architecture](#architecture)
4. [ZigChain-Specific Syntax](#zigchain-specific-syntax)
5. [Deployment Guide](#deployment-guide)
6. [Testing Guide](#testing-guide)
7. [Troubleshooting](#troubleshooting)

---

## Overview

This implementation provides a CosmWasm wrapper for ZigChain's native TokenFactory module using **prost-based protobuf encoding**. The wrapper enables TREX-compliant security tokens to leverage ZigChain's native denomination system while maintaining full compliance capabilities.

### Key Features
- ✅ Complete 7-field MsgCreateDenom implementation
- ✅ Prost-based protobuf encoding (proven working)
- ✅ ZigChain-specific type URLs
- ✅ Bank module integration verified
- ✅ Proper minting_cap validation
- ✅ Fee handling (100 ZIG denom creation fee)

---

## Critical Challenges & Solutions

### Challenge 1: Manual Protobuf Encoding Failure ❌

**Problem:**
- Initial implementation used manual byte encoding
- Transactions returned `code: 0` (success)
- **But tokens NEVER appeared in bank module**
- Silent failure - no error messages

**Root Cause:**
Manual protobuf encoding was incorrect, producing malformed messages that blockchain accepted but didn't execute properly.

**Solution:** ✅
Migrated to `prost` crate for proper protobuf encoding:
```rust
use prost::Message;

pub fn msg_create_denom_prost(
    sender: &str,
    subdenom: &str,
    minting_cap: Option<&str>,
    can_change_minting_cap: bool,
    uri: Option<&str>,
    uri_hash: Option<&str>,
    description: Option<&str>,
) -> Vec<u8> {
    let cap = minting_cap.map(|s| s.to_string())
        .unwrap_or_else(|| "1000000000000000000000000000000".to_string());
    
    let msg = MsgCreateDenom {
        sender: sender.to_string(),
        subdenom: subdenom.to_string(),
        minting_cap: Some(cap),
        can_change_minting_cap,
        uri: uri.map(|s| s.to_string()),
        uri_hash: uri_hash.map(|s| s.to_string()),
        description: description.map(|s| s.to_string()),
    };
    
    encode_any("/zigchain.factory.MsgCreateDenom", msg)
}
```

**Validation:**
```bash
# Query bank balances - TOKENS NOW APPEAR!
zigchaind query bank balances <ADDRESS> --node $NODE
# Result: 500,000 prost tokens ✅
```

---

### Challenge 2: Incomplete Proto Definition ❌

**Problem:**
- Initial proto had only 2 fields (sender, subdenom)
- Missing 5 critical fields ZigChain expects
- Led to validation errors

**Root Cause:**
Used Osmosis TokenFactory spec instead of ZigChain's extended spec.

**Solution:** ✅
Complete 7-field proto definition:

```protobuf
// proto/zigchain/factory/tokenfactory.proto
syntax = "proto3";
package zigchain.factory;

message MsgCreateDenom {
  string sender = 1;
  string subdenom = 2;
  optional string minting_cap = 3;       // ← MUST be > 0
  bool can_change_minting_cap = 4;
  optional string uri = 5;
  optional string uri_hash = 6;
  optional string description = 7;
}
```

**Key Learning:**
Always check the actual blockchain's proto definitions, not assume compatibility with other chains.

---

### Challenge 3: minting_cap Validation ❌

**Problem:**
ZigChain validates `minting_cap > 0` at source code line 54-55:

```go
// /go/zigchain/x/factory/types/msg_create_denom.go:54-55
if mintingCap.IsZero() {
    return errors.New("Minting Cap must be greater than 0")
}
```

**Attempts & Failures:**
1. ❌ Empty string → Panic (nil pointer dereference)
2. ❌ `"0"` → Rejected: "Minting Cap 0 must be greater than 0"
3. ❌ `None` with optional → Still encoded as empty, validated as 0
4. ✅ `"1000000000000000000000000000000"` (10^30) → SUCCESS

**Solution:** ✅
Default to very large number for "unlimited" minting:

```rust
let cap = minting_cap.map(|s| s.to_string())
    .unwrap_or_else(|| "1000000000000000000000000000000".to_string());
```

**Why 10^30?**
- Large enough to be effectively unlimited
- Avoids overflow issues
- Passes ZigChain's > 0 validation

---

### Challenge 4: Type URL Mismatch ❌

**Problem:**
Used Osmosis type URLs which ZigChain doesn't recognize.

**Wrong URLs:**
```
/osmosis.tokenfactory.v1beta1.MsgCreateDenom    ← WRONG
/cosmos.bank.v1beta1.MsgSend                    ← WRONG
```

**Correct ZigChain URLs:** ✅
```
/zigchain.factory.MsgCreateDenom
/zigchain.factory.MsgMintAndSendTokens
/zigchain.factory.MsgBurnTokens
/zigchain.factory.MsgProposeDenomAdmin
/zigchain.factory.MsgSetDenomMetadata
```

**Key Learning:**
Each blockchain has its own module paths. Always verify the exact type URLs from the chain's proto definitions.

---

### Challenge 5: Denom Creation Fee Discovery 💰

**Problem:**
Denom creation failed with error:
```
Error: not enough balance to pay for denom creation fee: 100000000uzig: insufficient funds
Location: /go/zigchain/x/factory/keeper/msg_server_create_denom.go:66
```

**Discovery:**
ZigChain charges **100 ZIG (100000000uzig)** upfront fee for creating denoms.

**Solution:** ✅
Fund wrapper contract BEFORE creating denoms:

```bash
# Send 110 ZIG to wrapper contract (100 fee + 10 buffer)
zigchaind tx bank send <YOUR_KEY> <WRAPPER_ADDRESS> 110000000uzig \
  --from <YOUR_KEY> \
  --keyring-backend test \
  --chain-id zig-test-2 \
  --node $NODE \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  -y
```

**Important:**
- Fee is paid FROM contract balance, not message sender
- Must fund contract in advance
- Fee amount is hardcoded in ZigChain source

---

### Challenge 6: ZigChain-Specific Query Syntax ⚠️

**Problem:**
Many examples use `.logs[0].events[]` which doesn't work on ZigChain.

**ZigChain Differences:**

1. **Events Structure:**
```bash
# ❌ WRONG (common Cosmos SDK pattern)
jq '.logs[0].events[]'

# ✅ CORRECT (ZigChain)
jq '.events[]'
```

2. **Transaction Queries:**
```bash
# ❌ WRONG
zigchaind query tx $TXHASH --node $NODE -o json | jq '.logs[0].events[]'

# ✅ CORRECT
zigchaind query tx $TXHASH --node $NODE -o json | jq '.events[]'
```

3. **Extracting Code ID:**
```bash
# ❌ WRONG
jq -r '.logs[0].events[] | select(.type=="store_code") | .attributes[]'

# ✅ CORRECT
jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value'
```

4. **Extracting Contract Address:**
```bash
# ❌ WRONG
jq -r '.logs[0].events[] | select(.type=="instantiate")'

# ✅ CORRECT
jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value'
```

**Key Difference:**
ZigChain returns events directly in `.events[]`, not nested under `.logs[0].events[]`.

---

## Architecture

### Component Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     CosmWasm Contract                       │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │            contract.rs (Entry Points)               │   │
│  └─────────────────────────────────────────────────────┘   │
│                           │                                 │
│                           ▼                                 │
│  ┌─────────────────────────────────────────────────────┐   │
│  │         encode_prost.rs (Protobuf Encoding)         │   │
│  │                                                       │   │
│  │  • msg_create_denom_prost()                          │   │
│  │  • msg_mint_and_send_prost()                         │   │
│  │  • msg_burn_prost()                                  │   │
│  │  • encode_any() - wraps in Any type                  │   │
│  └─────────────────────────────────────────────────────┘   │
│                           │                                 │
│                           ▼                                 │
│  ┌─────────────────────────────────────────────────────┐   │
│  │   Generated Proto Structs (build.rs + prost)        │   │
│  │                                                       │   │
│  │  • MsgCreateDenom (7 fields)                         │   │
│  │  • MsgMintAndSendTokens                              │   │
│  │  • MsgBurnTokens                                     │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                           │
                           ▼ CosmosMsg::Stargate
┌─────────────────────────────────────────────────────────────┐
│              ZigChain TokenFactory Module                   │
│                                                             │
│  • Validates minting_cap > 0                                │
│  • Charges 100 ZIG denom creation fee                       │
│  • Creates denom: coin.{contract}.{subdenom}                │
│  • Mints tokens to bank module                              │
└─────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    ZigChain Bank Module                     │
│                                                             │
│  • Stores token balances                                    │
│  • Handles transfers                                        │
│  • Query: zigchaind query bank balances                     │
└─────────────────────────────────────────────────────────────┘
```

### File Structure

```
contracts/zig_tokenfactory_wrapper/
├── src/
│   ├── contract.rs           # Entry points, message handling
│   ├── encode_prost.rs       # ✅ Prost-based protobuf encoding
│   ├── encode.rs             # ❌ Old manual encoding (deprecated)
│   ├── msg.rs                # Message definitions
│   ├── state.rs              # Contract state
│   └── lib.rs                # Library exports
├── proto/
│   └── zigchain/
│       └── factory/
│           └── tokenfactory.proto  # ZigChain proto definitions
├── build.rs                  # Proto compilation via prost-build
└── Cargo.toml                # Dependencies: prost 0.13, prost-build 0.13
```

---

## ZigChain-Specific Syntax

### Environment Setup

```bash
# Export common variables
export NODE="https://public-zigchain-testnet-rpc.numia.xyz:443"
export CHAIN_ID="zig-test-2"
export KEY="deploy"  # Your key name
export KEYRING="test"  # or "os" for production

# Get your address
export MYADDR=$(zigchaind keys show $KEY -a --keyring-backend $KEYRING)
echo "Address: $MYADDR"
```

### Querying Transactions (CORRECT SYNTAX)

```bash
# Query transaction by hash
TXHASH="53F2BC9D7F666D9B56962DABFBCD100EA5EA3D6E1984D7B8290E0F71E6F4A9D3"

# ✅ CORRECT: ZigChain returns events directly
zigchaind query tx $TXHASH --node $NODE -o json | jq '.events[]'

# Extract specific event type
zigchaind query tx $TXHASH --node $NODE -o json | \
  jq '.events[] | select(.type=="wasm")'

# Extract attributes
zigchaind query tx $TXHASH --node $NODE -o json | \
  jq '.events[] | select(.type=="wasm") | .attributes[]'

# ❌ WRONG: Don't use .logs[0].events[]
# This pattern is for other Cosmos chains, NOT ZigChain
```

### Extracting Code ID

```bash
# Upload contract
STORE_TX=$(zigchaind tx wasm store artifacts/zig_tokenfactory_wrapper_cw.wasm \
  --from $KEY \
  --keyring-backend $KEYRING \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  --node $NODE \
  --chain-id $CHAIN_ID \
  -y -o json)

# Extract txhash
TXHASH=$(echo "$STORE_TX" | jq -r '.txhash')

# Wait for confirmation
sleep 6

# ✅ CORRECT: Extract code_id from events
CODE_ID=$(zigchaind query tx $TXHASH --node $NODE -o json | \
  jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')

echo "Code ID: $CODE_ID"
```

### Extracting Contract Address

```bash
# Instantiate contract
INIT_TX=$(zigchaind tx wasm instantiate $CODE_ID \
  '{"owner":"'$MYADDR'"}' \
  --from $KEY \
  --keyring-backend $KEYRING \
  --label "Wrapper" \
  --no-admin \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  --node $NODE \
  --chain-id $CHAIN_ID \
  -y -o json)

TXHASH=$(echo "$INIT_TX" | jq -r '.txhash')
sleep 6

# ✅ CORRECT: Extract contract address from events
CONTRACT=$(zigchaind query tx $TXHASH --node $NODE -o json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')

echo "Contract: $CONTRACT"
```

### Querying Contract State

```bash
# ✅ CORRECT: ZigChain returns data directly (not base64)
zigchaind query wasm contract-state smart $CONTRACT \
  '{"config":{}}' \
  --node $NODE \
  -o json | jq -r '.data'

# Query denom registry
zigchaind query wasm contract-state smart $CONTRACT \
  '{"denom_registry":{}}' \
  --node $NODE \
  -o json | jq -r '.data.denoms[]'
```

### Bank Balance Queries

```bash
# Query all balances
zigchaind query bank balances $MYADDR --node $NODE

# Query specific denom
DENOM="coin.zig1r669vyh2uaevj6k5taus07zsvrxsjd4vdjpyfy2u9qf64398xhksy3mrh2.prost"
zigchaind query bank balances $MYADDR --node $NODE -o json | \
  jq -r '.balances[] | select(.denom=="'$DENOM'")'

# Extract amount only
zigchaind query bank balances $MYADDR --node $NODE -o json | \
  jq -r '.balances[] | select(.denom | contains("prost")) | .amount'
```

---

## Deployment Guide

### Prerequisites

1. **Install Dependencies:**
```bash
# Rust 1.78 (avoids bulk memory operations)
rustup install 1.78.0
rustup override set 1.78.0

# Protobuf compiler
sudo apt-get install protobuf-compiler

# ZigChain CLI
# (Follow ZigChain documentation)
```

2. **Verify versions:**
```bash
rustc --version  # Should be 1.78.0
protoc --version  # Should be 3.21.12 or higher
zigchaind version
```

### Build Process

```bash
# Navigate to wrapper directory
cd contracts/zig_tokenfactory_wrapper

# Build with optimizations
cargo build --release --target wasm32-unknown-unknown

# Optimize WASM
wasm-opt -Oz \
  ../../target/wasm32-unknown-unknown/release/zig_tokenfactory_wrapper_cw.wasm \
  -o ../../artifacts/zig_tokenfactory_wrapper_cw.wasm

# Verify size (should be ~256KB)
ls -lh ../../artifacts/zig_tokenfactory_wrapper_cw.wasm
```

### Deployment Steps

**Step 1: Upload Contract**

```bash
zigchaind tx wasm store artifacts/zig_tokenfactory_wrapper_cw.wasm \
  --from $KEY \
  --keyring-backend $KEYRING \
  --gas 15000000 \
  --gas-prices 0.025uzig \
  --node $NODE \
  --chain-id $CHAIN_ID \
  -y -o json | tee /tmp/store_tx.json

STORE_TXHASH=$(jq -r '.txhash' /tmp/store_tx.json)
echo "Store TX: $STORE_TXHASH"

sleep 8

CODE_ID=$(zigchaind query tx $STORE_TXHASH --node $NODE -o json | \
  jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')
echo "Code ID: $CODE_ID"
```

**Step 2: Instantiate Contract**

```bash
zigchaind tx wasm instantiate $CODE_ID \
  '{"owner":"'$MYADDR'"}' \
  --from $KEY \
  --keyring-backend $KEYRING \
  --label "TokenFactory-Wrapper-Prost" \
  --no-admin \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  --node $NODE \
  --chain-id $CHAIN_ID \
  -y -o json | tee /tmp/init_tx.json

INIT_TXHASH=$(jq -r '.txhash' /tmp/init_tx.json)
sleep 8

WRAPPER=$(zigchaind query tx $INIT_TXHASH --node $NODE -o json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
echo "Wrapper Contract: $WRAPPER"
```

**Step 3: Configure TokenFactory**

```bash
zigchaind tx wasm execute $WRAPPER \
  '{
    "configure_token_factory": {
      "type_url_create": "/zigchain.factory.MsgCreateDenom",
      "type_url_mint": "/zigchain.factory.MsgMintAndSendTokens",
      "type_url_burn": "/zigchain.factory.MsgBurnTokens",
      "type_url_change_admin": "/zigchain.factory.MsgProposeDenomAdmin",
      "type_url_set_metadata": "/zigchain.factory.MsgSetDenomMetadata"
    }
  }' \
  --from $KEY \
  --keyring-backend $KEYRING \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  --node $NODE \
  --chain-id $CHAIN_ID \
  -y

sleep 6
echo "✅ TokenFactory configured"
```

**Step 4: Fund Contract for Denom Creation**

```bash
# Send 110 ZIG (100 fee + 10 buffer)
zigchaind tx bank send $KEY $WRAPPER 110000000uzig \
  --from $KEY \
  --keyring-backend $KEYRING \
  --gas auto \
  --gas-adjustment 1.3 \
  --gas-prices 0.025uzig \
  --node $NODE \
  --chain-id $CHAIN_ID \
  -y

sleep 6
echo "✅ Contract funded"
```

---

## Testing Guide

### Test 1: Create Denom

```bash
zigchaind tx wasm execute $WRAPPER \
  '{
    "create_denom": {
      "subdenom": "test",
      "denom_info": {
        "can_change_minting_cap": true,
        "description": "Test token"
      }
    }
  }' \
  --from $KEY \
  --keyring-backend $KEYRING \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  --node $NODE \
  --chain-id $CHAIN_ID \
  -y -o json | tee /tmp/create_tx.json

CREATE_TXHASH=$(jq -r '.txhash' /tmp/create_tx.json)
sleep 8

# Check result
zigchaind query tx $CREATE_TXHASH --node $NODE -o json | jq '.code, .events[]'
```

**Expected Result:**
```json
{
  "code": 0,
  "events": [
    {
      "type": "wasm",
      "attributes": [
        {"key": "action", "value": "create_denom"},
        {"key": "subdenom", "value": "test"}
      ]
    }
  ]
}
```

### Test 2: Mint Tokens

```bash
# Full denom format
FULL_DENOM="coin.$WRAPPER.test"

zigchaind tx wasm execute $WRAPPER \
  '{
    "mint": {
      "denom": "'$FULL_DENOM'",
      "amount": "1000000",
      "to": "'$MYADDR'"
    }
  }' \
  --from $KEY \
  --keyring-backend $KEYRING \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  --node $NODE \
  --chain-id $CHAIN_ID \
  -y -o json | tee /tmp/mint_tx.json

MINT_TXHASH=$(jq -r '.txhash' /tmp/mint_tx.json)
sleep 8

# ✅ CRITICAL TEST: Verify tokens in bank
zigchaind query bank balances $MYADDR --node $NODE | grep test
```

**Expected Result:**
```yaml
- amount: "1000000"
  denom: coin.zig1r669vyh2uaevj6k5taus07zsvrxsjd4vdjpyfy2u9qf64398xhksy3mrh2.test
```

### Test 3: Burn Tokens

```bash
zigchaind tx wasm execute $WRAPPER \
  '{
    "burn": {
      "denom": "'$FULL_DENOM'",
      "amount": "500000"
    }
  }' \
  --from $KEY \
  --keyring-backend $KEYRING \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices 0.025uzig \
  --node $NODE \
  --chain-id $CHAIN_ID \
  -y

sleep 6

# Verify reduced balance
zigchaind query bank balances $MYADDR --node $NODE | grep test
```

**Expected Result:**
```yaml
- amount: "500000"  # Reduced by burn amount
  denom: coin.zig1r669vyh2uaevj6k5taus07zsvrxsjd4vdjpyfy2u9qf64398xhksy3mrh2.test
```

---

## Troubleshooting

### Issue 1: Tokens Not Appearing in Bank

**Symptom:**
- Transaction succeeds (code: 0)
- No error messages
- Bank balance remains 0

**Cause:**
Using manual protobuf encoding instead of prost.

**Solution:**
Verify you're using the prost-based wrapper (code 1432+). Check:
```bash
# Should show prost implementation
zigchaind query wasm code-info $CODE_ID --node $NODE
```

If using old code, redeploy with prost version.

---

### Issue 2: "Minting Cap must be greater than 0"

**Symptom:**
```
Error: failed to execute message: Minting Cap 0 must be greater than 0
```

**Cause:**
minting_cap set to "0", empty string, or None.

**Solution:**
Always provide a positive value or let it default to 10^30:
```json
{
  "create_denom": {
    "subdenom": "mytoken",
    "denom_info": {
      "can_change_minting_cap": true
      // minting_cap will default to 10^30
    }
  }
}
```

---

### Issue 3: "not enough balance to pay for denom creation fee"

**Symptom:**
```
Error: not enough balance to pay for denom creation fee: 100000000uzig: insufficient funds
```

**Cause:**
Contract has insufficient balance to pay 100 ZIG fee.

**Solution:**
Fund the contract:
```bash
zigchaind tx bank send $KEY $WRAPPER 110000000uzig \
  --from $KEY \
  --keyring-backend $KEYRING \
  --node $NODE \
  --chain-id $CHAIN_ID \
  -y
```

---

### Issue 4: "error parsing into type"

**Symptom:**
```
Error: error parsing into type zigchain.factory.MsgCreateDenom
```

**Cause:**
Wrong type URL or incorrect proto definition.

**Solution:**
Verify using correct ZigChain type URLs:
- `/zigchain.factory.MsgCreateDenom` (NOT osmosis)
- Check proto package name matches

---

### Issue 5: Empty Query Results

**Symptom:**
```bash
jq: error (at <stdin>:1): Cannot index array with string "logs"
```

**Cause:**
Using `.logs[0].events[]` syntax on ZigChain.

**Solution:**
Use correct ZigChain syntax:
```bash
# ✅ CORRECT
jq '.events[]'

# ❌ WRONG
jq '.logs[0].events[]'
```

---

## Best Practices

### 1. Always Verify in Bank Module

Don't trust transaction success alone. Always verify:
```bash
zigchaind query bank balances $ADDRESS --node $NODE | grep $DENOM
```

### 2. Use Keyring Backend Consistently

```bash
# For testnet (keys stored unencrypted)
--keyring-backend test

# For production (use OS keyring)
--keyring-backend os
```

### 3. Wait for Block Confirmations

```bash
# After transaction
sleep 6  # Wait ~2 blocks
```

### 4. Check Contract Balance Before Operations

```bash
zigchaind query bank balances $CONTRACT --node $NODE
```

### 5. Use Gas Estimation

```bash
--gas auto --gas-adjustment 1.5
```

Avoid fixed gas values as they may be insufficient.

---

## References

### Documentation
- [COMPREHENSIVE_TEST_REPORT.md](../COMPREHENSIVE_TEST_REPORT.md) - Full test results
- [TEST_EXECUTION_SUMMARY.md](../TEST_EXECUTION_SUMMARY.md) - Quick summary
- [testcases.md](../testcases.md) - All 47 test cases
- [PROJECT_TEST_STATUS.md](../PROJECT_TEST_STATUS.md) - Overall status

### Source Files
- `contracts/zig_tokenfactory_wrapper/src/encode_prost.rs` - Prost implementation
- `proto/zigchain/factory/tokenfactory.proto` - Proto definitions
- `contracts/zig_tokenfactory_wrapper/build.rs` - Proto compilation

### Deployed Contracts
- **Network:** zig-test-2
- **RPC:** https://public-zigchain-testnet-rpc.numia.xyz:443
- **Wrapper (Prost):** zig1r669vyh2uaevj6k5taus07zsvrxsjd4vdjpyfy2u9qf64398xhksy3mrh2
- **Code ID:** 1432

---

**Last Updated:** November 25, 2025  
**Status:** ✅ Production Ready  
**Maintainer:** Shahnilsharma/cw-3643
