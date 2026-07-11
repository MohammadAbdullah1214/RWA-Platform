# TREX Deployment & Test Scripts

Complete automation scripts for CW-3643 TREX security token deployment and testing on ZigChain.

---

## 🚀 Quick Start

### 1. Build Contracts
```bash
# Standard build for development
bash scripts/build_contracts.sh

# Optimized build for deployment
bash scripts/build_optimize.sh
```

### 2. Pre-Deployment Check
```bash
bash scripts/check_deployment_ready.sh
```

### 3. Deploy Contracts
```bash
# Upload all 6 contracts
bash scripts/deploy_01_store.sh

# Instantiate all contracts
bash scripts/deploy_02_instantiate.sh

# Post-instantiation setup
bash scripts/deploy_03_post_instantiate.sh
```

### 4. Run Complete Test Suite
```bash
# Run all 8 tests in sequence
bash scripts/test_01_setup_claim_topics.sh
bash scripts/test_02_deploy_issuer_identity.sh
bash scripts/test_03_add_trusted_issuer.sh
bash scripts/test_04_create_investor_identity.sh
bash scripts/test_05_register_investor.sh
bash scripts/test_06_add_kyc_claim.sh
bash scripts/test_07_mint_tokens.sh
bash scripts/test_08_verify_compliance.sh
```

---

## 📁 Script Organization

### Build Scripts
| Script | Purpose |
|--------|---------|
| `build_all_wasm.sh` | Standard build all contracts |
| `build_optimize.sh` | **Production** - Docker optimizer (recommended) |
| `build_optimized.sh` | Alternative optimizer |
| `build_contracts.sh` | Quick dev build |

### Deployment Scripts
| Script | Purpose |
|--------|---------|
| `deploy_01_store.sh` | Upload all 6 contracts to chain |
| `deploy_02_instantiate.sh` | Instantiate all contracts |
| `deploy_03_post_instantiate.sh` | Post-setup configuration |
| `check_deployment_ready.sh` | Pre-deployment verification |
| `check_pending_uploads.sh` | Check upload status |

### Test Scripts (Complete TREX Workflow)
| Script | Purpose |
|--------|---------|
| `test_01_setup_claim_topics.sh` | Configure required KYC claims |
| `test_02_deploy_issuer_identity.sh` | Deploy KYC issuer OnChainID |
| `test_03_add_trusted_issuer.sh` | Register issuer in TIR |
| `test_04_create_investor_identity.sh` | Create investor OnChainID |
| `test_05_register_investor.sh` | Register investor in IR |
| `test_06_add_kyc_claim.sh` | Add KYC claim to investor |
| `test_07_mint_tokens.sh` | Mint tokens to compliant investor |
| `test_08_verify_compliance.sh` | Verify TREX compliance system |

### Modular Compliance Scripts
| Script | Purpose |
|--------|---------|
| `deploy_core_suite.sh` | Store fresh code IDs for the 7 core T-REX contracts (`test` keyring backend) |
| `deploy_compliance_modules.sh` | Store the patched compliance hub + 5 compliance modules, record code IDs |
| `test_compliance_modules_e2e.sh` | Instantiate a hub + `time_lock_module` and live-test registration/gating/callback-auth |

### Legacy Scripts (`legacy/`)

Earlier one-off deployment/test scripts (Dec 2025 – Jan 2026), superseded by the numbered scripts
above and by `qa-runner/`. Moved here (not deleted) during a repo cleanup so root stays
uncluttered — none of these are referenced by the main `README.md` or any active build/deploy
flow. Kept for historical reference only.

---

## 🔧 Configuration

All scripts use these environment files:

- **`scripts/last_deploy.env`** - Deployment results (addresses, code IDs)
- **`scripts/validators.env`** - Network configuration

---

## 📊 Typical Workflow

```bash
# 1. Build optimized contracts
bash scripts/build_optimize.sh

# 2. Verify pre-deployment
bash scripts/check_deployment_ready.sh

# 3. Upload contracts
bash scripts/deploy_01_store.sh

# 4. Check upload status
bash scripts/check_pending_uploads.sh

# 5. Instantiate contracts
bash scripts/deploy_02_instantiate.sh

# 6. Run complete test suite
for test in scripts/test_*.sh; do bash "$test"; done
```

---

## ✅ Expected Results

After running all scripts:
- 6 contracts deployed (codes 1562, 1563, 1566, 1567, 1568, 1570)
- 5 contracts instantiated (OnChainID is library)
- 8/8 tests passed
- Complete TREX workflow validated
- Total cost: ~$0.009 USD

---

## 📋 Environment Variables

### Required in `last_deploy.env`:
```bash
DEPLOYER_ADDR=zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92
KEY=mywallet_recovered
ZIG_NODE=https://public-zigchain-testnet-rpc.numia.xyz/
ZIG_CHAIN_ID=zig-test-2
KEYRING_BACKEND=test
GAS_ADJ=1.5

# Contract Code IDs (after upload)
CODE_CTR=1562
CODE_TIR=1563
CODE_ONCHAINID=1566
CODE_IR=1567
CODE_COMPLIANCE=1568
CODE_TOKEN=1570

# Contract Addresses (after instantiation)
TREX_CTR_ADDR=...
TREX_TIR_ADDR=...
TREX_IR_ADDR=...
TREX_COMPLIANCE_ADDR=...
TREX_TOKEN_ADDR=...
```

---

## 🚨 Troubleshooting

### Deployment Issues
- **TX not found:** Wait 10-15s for indexing
- **Insufficient fees:** Increase fees (6K-22K uzig based on contract size)
- **Gas estimation:** Use `--gas auto --gas-adjustment 1.5`

### Test Failures
- **Contract not found:** Ensure deployment completed
- **Query errors:** Check query message names (snake_case)
- **Missing fields:** Verify InstantiateMsg has all required fields

---

## 📖 Documentation

- **Deployment Guide:** [DEPLOYMENT_SUCCESS.md](../DEPLOYMENT_SUCCESS.md)
- **Test Results:** [ONCHAIN_TEST_RESULTS.md](../ONCHAIN_TEST_RESULTS.md)
- **Project Status:** [PROJECT_COMPLETE.md](../PROJECT_COMPLETE.md)
- **Progress Tracking:** [DYNAMIC_TODO.md](../DYNAMIC_TODO.md)

---

**Last Updated:** December 5, 2025  
**Network:** ZigChain zig-test-2 Testnet  
**Status:** ✅ All scripts tested and working
