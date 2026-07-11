# CW-3643 Testing & Deployment Guide

## 📋 Overview

This guide provides a complete workflow for:
1. **Building optimized WASM** artifacts
2. **Deploying to ZigChain testnet** (zig-test-2)
3. **Running comprehensive test suite** (47 test cases from testcases.md)
4. **Validating production readiness**

---

## 🔨 Phase 1: Build Optimized WASM

### Step 1.1: Clean Previous Builds
```bash
cargo clean
rm -rf artifacts/*.wasm artifacts/checksums.txt
```

### Step 1.2: Build All Contracts
```bash
# Build optimized WASM for main contract + wrapper
bash scripts/build_all_wasm.sh

# Expected output in artifacts/:
# - cw3643_token.wasm (~652KB)
# - zig_tokenfactory_wrapper_cw.wasm
# - checksums.txt
```

### Step 1.3: Verify Integrity
```bash
cd artifacts
sha256sum --check checksums.txt
cd ..
```

**Expected:** All checksums match ✅

---

## 🚀 Phase 2: Deploy to Testnet

### Prerequisites
- `zigchaind` CLI installed and in PATH
- Funded wallet on zig-test-2: `mynewwallet` (or your key name)
- RPC endpoint: `https://public-zigchain-testnet-rpc.numia.xyz/`
- Minimum balance: ~10 ZIG for gas fees

### Step 2.1: Store Contracts
```bash
# Main contract
export WASM_PATH="./artifacts/cw3643_token.wasm"
export WALLET="mynewwallet"
export RPC="https://public-zigchain-testnet-rpc.numia.xyz/"
export CHAIN_ID="zig-test-2"

bash scripts/deploy_01_store.sh

# Save code_id (stored in .last_code_id)
CODE_ID=$(cat .last_code_id)
echo "Main contract code_id: $CODE_ID"
```

### Step 2.2: Instantiate Main Contract
```bash
# Get your wallet address
OWNER=$(zigchaind keys show mynewwallet -a --keyring-backend test)

# Set roles (for testing, can be same address)
export OWNER="$OWNER"
export ISSUER="$OWNER"
export CONTROLLER="$OWNER"
export INITIAL_HOLDER="$OWNER"
export INITIAL_AMOUNT="1000000"
export CODE_ID="$CODE_ID"
export LABEL="cw3643_token-v1"

bash scripts/deploy_02_instantiate.sh

# Save contract address
CONTRACT=$(cat .last_contract_address)
echo "Contract deployed at: $CONTRACT"
```

### Step 2.3: Post-Deployment Setup
```bash
export CONTRACT="$CONTRACT"
export TARGET_ADDR="$OWNER"
export LIMIT="100000"

bash scripts/deploy_03_post_instantiate.sh
```

### Step 2.4: Verify Deployment
```bash
# Check contract info
zigchaind query wasm contract $CONTRACT --node $RPC

# Query token info
zigchaind query wasm contract-state smart $CONTRACT \
  '{"token_info":{}}' \
  --node $RPC \
  --chain-id $CHAIN_ID

# Check your balance
zigchaind query wasm contract-state smart $CONTRACT \
  "{\"balance\":{\"address\":\"$OWNER\"}}" \
  --node $RPC \
  --chain-id $CHAIN_ID
```

---

## 🧪 Phase 3: Run Comprehensive Test Suite

### Test Categories (47 Total Test Cases)

#### **Core Tests (TC-01 to TC-05)**
- TC-01: Mint Token
- TC-02: Burn Token
- TC-03: Transfer Token
- TC-04: KYC Check
- TC-05: RWA Compliance Check

#### **TREX Tests (TC-06 to TC-07)**
- TC-06: TREX Token Validation
- TC-07: TREX Minting Compliance

#### **TokenFactory Tests (TC-08 to TC-11)**
- TC-08: Create Denomination
- TC-09: Mint Tokens for Denomination
- TC-10: Burn Tokens for Denomination
- TC-11: Set Token Metadata

#### **Edge Cases (TC-12 to TC-17)**
- TC-12: Invalid Token Minting (Exceeding Max Supply)
- TC-13: Invalid Token Burn (Negative Amount)
- TC-14: Permission Check for Minting
- TC-15: Invalid Token Transfer (Insufficient Balance)
- TC-16: Query Token Balance
- TC-17: Wrapper Type URL Handling

#### **Governance (TC-18 to TC-19)** - Planned
- TC-18: Governance Proposal Lifecycle
- TC-19: Governance Threshold Failure

#### **TREX Compliance (TC-20 to TC-26)**
- TC-20: Identity Registry Lookup (CRITICAL)
- TC-21: Multi-Claim Validation (CRITICAL)
- TC-22: Country Restriction Enforcement (CRITICAL)
- TC-23: Daily Transfer Limit Enforcement (HIGH)
- TC-24: Forced Transfer by Recovery Agent (CRITICAL)
- TC-25: Account Freeze/Unfreeze (CRITICAL)
- TC-26: Whitelist Transfer Bypass (HIGH)

#### **RWA Specific (TC-27 to TC-30)**
- TC-27: Complete Asset Lifecycle (CRITICAL)
- TC-28: Decimal Precision Edge Cases (HIGH)
- TC-29: Oracle-Driven Revaluation (MEDIUM)
- TC-30: Token-to-Asset Redemption Flow (CRITICAL)

#### **Security (TC-31 to TC-35)**
- TC-31: Cross-Contract Reentrancy (CRITICAL)
- TC-32: Supply Arithmetic Overflow (CRITICAL)
- TC-33: Privilege Escalation Attempt (CRITICAL)
- TC-34: MEV Front-Running Mitigation (HIGH)
- TC-35: Gas Exhaustion via Batch Operations (HIGH)

#### **TokenFactory Edge Cases (TC-36 to TC-38)**
- TC-36: Duplicate Denom Creation Prevention (MEDIUM)
- TC-37: Prevent Transfer Between Incompatible Denoms (HIGH)
- TC-38: Lock Metadata After Initial Distribution (MEDIUM)

#### **Governance & Emergency (TC-39 to TC-41)**
- TC-39: Circuit Breaker Activation (CRITICAL)
- TC-40: Parameter Update via Governance (HIGH)
- TC-41: Migrate Contract to New Version (CRITICAL)

#### **Cross-Module Integration (TC-42 to TC-43)**
- TC-42: Cross-Chain Transfer with TREX Validation (HIGH)
- TC-43: Wrap Native Tokens into Custom Denom (MEDIUM)

#### **State Consistency (TC-44 to TC-45)**
- TC-44: Simultaneous Transfers from Same Account (HIGH)
- TC-45: Total Supply Consistency Check (CRITICAL)

#### **Observability (TC-46 to TC-47)**
- TC-46: Event Sequence Correctness (MEDIUM)
- TC-47: Required Fields in Events (MEDIUM)

### Step 3.1: Run Automated Test Suite
```bash
# Run all automated tests on deployed contract
bash scripts/run_test_suite.sh \
  --contract $CONTRACT \
  --key mynewwallet \
  --chain zig-test-2 \
  --node $RPC \
  --factory-create-fee 100000000 \
  --run all \
  --report

# This generates: test_run_summary.jsonl and TEST_RESULTS.md
```

### Step 3.2: Manual Test Cases (Critical Path)

#### TC-01: Mint Token
```bash
# Mint 1000 tokens to recipient
zigchaind tx wasm execute $CONTRACT \
  "{\"mint\":{\"recipient\":\"$OWNER\",\"amount\":\"1000\"}}" \
  --from mynewwallet \
  --keyring-backend test \
  --chain-id $CHAIN_ID \
  --node $RPC \
  --gas auto \
  --gas-adjustment 1.3 \
  --gas-prices 0.025uzig \
  -y

# Verify balance increased
zigchaind query wasm contract-state smart $CONTRACT \
  "{\"balance\":{\"address\":\"$OWNER\"}}" \
  --node $RPC
```

#### TC-02: Burn Token
```bash
# Burn 500 tokens
zigchaind tx wasm execute $CONTRACT \
  '{"burn":{"amount":"500"}}' \
  --from mynewwallet \
  --keyring-backend test \
  --chain-id $CHAIN_ID \
  --node $RPC \
  --gas auto \
  --gas-adjustment 1.3 \
  --gas-prices 0.025uzig \
  -y

# Verify balance decreased
zigchaind query wasm contract-state smart $CONTRACT \
  "{\"balance\":{\"address\":\"$OWNER\"}}" \
  --node $RPC
```

#### TC-03: Transfer Token
```bash
# Create second wallet for recipient
RECIPIENT=$(zigchaind keys show testwallet2 -a --keyring-backend test 2>/dev/null || \
  zigchaind keys add testwallet2 --keyring-backend test --output json | jq -r '.address')

# Transfer 100 tokens
zigchaind tx wasm execute $CONTRACT \
  "{\"transfer\":{\"recipient\":\"$RECIPIENT\",\"amount\":\"100\"}}" \
  --from mynewwallet \
  --keyring-backend test \
  --chain-id $CHAIN_ID \
  --node $RPC \
  --gas auto \
  --gas-adjustment 1.3 \
  --gas-prices 0.025uzig \
  -y

# Verify both balances
zigchaind query wasm contract-state smart $CONTRACT \
  "{\"balance\":{\"address\":\"$OWNER\"}}" \
  --node $RPC

zigchaind query wasm contract-state smart $CONTRACT \
  "{\"balance\":{\"address\":\"$RECIPIENT\"}}" \
  --node $RPC
```

#### TC-04: KYC Check
```bash
# Set KYC status to Approved
zigchaind tx wasm execute $CONTRACT \
  "{\"set_kyc_status\":{\"address\":\"$RECIPIENT\",\"status\":\"Approved\"}}" \
  --from mynewwallet \
  --keyring-backend test \
  --chain-id $CHAIN_ID \
  --node $RPC \
  --gas auto \
  --gas-adjustment 1.3 \
  --gas-prices 0.025uzig \
  -y

# Query KYC status
zigchaind query wasm contract-state smart $CONTRACT \
  "{\"kyc_status\":{\"address\":\"$RECIPIENT\"}}" \
  --node $RPC

# Try transfer with non-KYC user (should fail if compliance enabled)
```

#### TC-08: Create Denomination (TokenFactory)
```bash
# Create new denom via TokenFactory
zigchaind tx wasm execute $CONTRACT \
  "{\"factory_create_denom\":{\"subdenom\":\"usd\",\"minting_cap\":\"1000000000\",\"can_change_minting_cap\":true,\"uri\":\"https://example.com/usd\",\"uri_hash\":\"\",\"description\":\"USD Stablecoin\"}}" \
  --from mynewwallet \
  --keyring-backend test \
  --chain-id $CHAIN_ID \
  --node $RPC \
  --amount 100000000uzig \
  --gas auto \
  --gas-adjustment 1.3 \
  --gas-prices 0.025uzig \
  -y

# Query denom registry
zigchaind query wasm contract-state smart $CONTRACT \
  '{"denom_registry":{}}' \
  --node $RPC
```

### Step 3.3: Security Test Cases

#### TC-14: Permission Check for Minting (Negative Test)
```bash
# Try minting from unauthorized account (should fail)
zigchaind tx wasm execute $CONTRACT \
  '{"mint":{"recipient":"zig1...",\"amount\":\"1000\"}}' \
  --from testwallet2 \
  --keyring-backend test \
  --chain-id $CHAIN_ID \
  --node $RPC \
  --gas auto \
  --gas-adjustment 1.3 \
  --gas-prices 0.025uzig \
  -y

# Expected: Error "Unauthorized"
```

#### TC-15: Invalid Token Transfer (Insufficient Balance)
```bash
# Try transferring more than balance (should fail)
zigchaind tx wasm execute $CONTRACT \
  "{\"transfer\":{\"recipient\":\"$RECIPIENT\",\"amount\":\"9999999999\"}}" \
  --from testwallet2 \
  --keyring-backend test \
  --chain-id $CHAIN_ID \
  --node $RPC \
  --gas auto \
  --gas-adjustment 1.3 \
  --gas-prices 0.025uzig \
  -y

# Expected: Error "Insufficient balance"
```

---

## ✅ Phase 4: Validation Checklist

### Deployment Validation
- [ ] WASM artifact checksums verified
- [ ] Contract stored successfully (code_id obtained)
- [ ] Contract instantiated (contract address obtained)
- [ ] Initial balance minted to holder
- [ ] Token info query returns correct metadata
- [ ] Roles (owner/issuer/controller) set correctly

### Functional Validation
- [ ] Mint operation works (TC-01)
- [ ] Burn operation works (TC-02)
- [ ] Transfer operation works (TC-03)
- [ ] KYC status management works (TC-04)
- [ ] Balance queries accurate (TC-16)

### TokenFactory Validation
- [ ] Denom creation works (TC-08)
- [ ] Denom minting works (TC-09)
- [ ] Denom metadata settable (TC-11)
- [ ] Denom registry queryable

### Security Validation
- [ ] Unauthorized minting blocked (TC-14)
- [ ] Insufficient balance transfers blocked (TC-15)
- [ ] Owner-only functions protected
- [ ] Gas limits enforced

### TREX/Compliance Validation (If Configured)
- [ ] Identity registry integration working (TC-20)
- [ ] Country restrictions enforced (TC-22)
- [ ] Transfer limits enforced (TC-23)
- [ ] Agent operations functional (TC-24, TC-25)

---

## 📊 Test Results Format

### Expected Output Files
1. **test_run_summary.jsonl** - Machine-readable test results
2. **TEST_RESULTS.md** - Human-readable report
3. **test_evidence/** - Transaction hashes and query results

### Sample Test Result Entry
```json
{
  "timestamp": "2025-11-22T20:00:00Z",
  "section": "core",
  "case": "TC-01-Mint",
  "status": "success",
  "tx_hash": "ABC123...",
  "gas_used": 140000
}
```

---

## 🔄 CI/CD Integration (Future)

### Automated Testing Pipeline
```yaml
# .github/workflows/testnet-deploy.yml
name: Testnet Deploy & Test
on: [push]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Build WASM
        run: bash scripts/build_all_wasm.sh
      - name: Deploy to Testnet
        run: bash scripts/deploy_full.sh
        env:
          WALLET: ${{ secrets.TESTNET_KEY }}
      - name: Run Test Suite
        run: bash scripts/run_test_suite.sh --report
      - name: Upload Results
        uses: actions/upload-artifact@v2
        with:
          name: test-results
          path: TEST_RESULTS.md
```

---

## 🐛 Troubleshooting

### Issue: "account sequence mismatch"
**Solution:** The test suite includes automatic retry logic. If persistent, increase `TX_DELAY` in run_test_suite.sh

### Issue: "out of gas"
**Solution:** Increase `--gas-adjustment` from 1.3 to 1.5 or higher

### Issue: "insufficient funds"
**Solution:** Fund your wallet with testnet tokens from faucet

### Issue: Contract not responding
**Solution:** Check RPC endpoint health:
```bash
curl https://public-zigchain-testnet-rpc.numia.xyz/status
```

---

## 📞 Support & Resources

- **Deployment Guide:** `docs/README_DEPLOY.md`
- **Test Cases:** `testcases.md`
- **Quick Start:** `docs/QUICKSTART.md`
- **Security Audit:** `AUDIT_GUIDE.md`
- **Test Automation:** `scripts/run_test_suite.sh`

---

## 🎯 Success Criteria

**Ready for Production When:**
- ✅ All P0 (Blocker) tests passing (TC-20, TC-21, TC-24, TC-27, TC-31, TC-33, TC-39, TC-45)
- ✅ All P1 (Critical) tests passing
- ✅ Security audit completed
- ✅ Gas optimization validated
- ✅ Multi-sig admin configured
- ✅ Upgrade path tested (TC-41)
- ✅ Cross-chain integration validated (TC-42)

---

**Last Updated:** November 22, 2025  
**Version:** 1.0.0  
**Testnet:** zig-test-2
