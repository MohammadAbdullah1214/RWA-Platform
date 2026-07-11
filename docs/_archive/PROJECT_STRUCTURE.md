# CW-3643 Project Structure

## Overview
This repository follows a **Cargo workspace structure** for professional multi-contract organization, adhering to Rust and CosmWasm best practices.

## Repository Layout

```
cw-3643/
├── Cargo.toml                  # Workspace configuration with shared dependencies
├── contracts/                  # All smart contracts (workspace members)
│   ├── cw3643-token/           # Main CW-3643 RWA security token
│   ├── onchainid/              # OnChainID identity contract  
│   ├── identity_registry/      # Address → OnChainID mapping
│   ├── compliance_contract/    # Transfer rules & compliance enforcement
│   ├── trusted_issuers_registry/  # Authorized claim issuers whitelist
│   ├── claim_topics_registry/     # Required claim topics definition
│   └── zig_tokenfactory_wrapper/  # ZigChain TokenFactory integration
├── packages/                   # Shared libraries (future use)
├── scripts/                    # Deployment & utility scripts
├── docs/                       # Documentation & guides
├── artifacts/                  # Compiled WASM binaries & checksums
├── proto/                      # Protocol buffer definitions
└── schema/                     # JSON schema exports
```

## 📦 Workspace Architecture

The repository uses a **Cargo workspace** to manage 7 contracts as a unified project:

### Benefits
- **Shared Dependencies:** Single version of cosmwasm-std, cw-storage-plus, etc.
- **Cross-Contract Testing:** Integration tests using cw-multi-test
- **Unified Builds:** `cargo build --workspace` builds all contracts
- **Version Management:** Centralized version control in workspace Cargo.toml

### Building

```bash
# Build all contracts
cargo build --workspace

# Build specific contract
cargo build -p cw3643_token

# Run all tests (14 tests across contracts)
cargo test --workspace

# Build optimized WASM for deployment
bash scripts/build_all_wasm.sh
```

## 🔒 Smart Contracts

### 1. Main Token Contract: `cw3643-token`
**Path:** `contracts/cw3643-token/`  
**Package Name:** `cw3643_token`  
**Purpose:** Core CW-3643 compliant security token (based on ERC-3643 standard)

**Features:**
- Compliant token transfers with identity/claim verification
- TokenFactory integration for native token minting
- Agent-based wallet freeze & recovery
- Transfer limits and country restrictions
- Governance pause/unpause mechanism

**Key Files:**
- `lib.rs` - Main contract logic (2110 lines - needs modularization)
- `tokenfactory.rs` - TokenFactory integration layer
- `compliance.rs` - Compliance rule enforcement
- `identity_registry.rs` - Identity verification
- `admin.rs` - Administrative functions
- `msg.rs` - Message definitions (Instantiate, Execute, Query)
- `state.rs` - Contract state management

**Tests:** 10 unit tests + integration tests

---

### 2. OnChainID: `onchainid`
**Path:** `contracts/onchainid/`  
**Package Name:** `onchainid_cw`  
**Purpose:** Manages on-chain identity with cryptographic claims

**Features:**
- Add/revoke claims with signatures
- Key-based claim verification
- Identity ownership transfer

---

### 3. Identity Registry: `identity_registry`
**Path:** `contracts/identity_registry/`  
**Package Name:** `identity_registry_cw`  
**Purpose:** Maps wallet addresses to verified OnChainID contracts

**Features:**
- Register identity for address
- Update identity contract link
- Verify identity existence

---

### 4. Compliance Contract: `compliance_contract`
**Path:** `contracts/compliance_contract/`  
**Package Name:** `compliance_contract_cw`  
**Purpose:** Enforces transfer rules and regulatory requirements

**Features:**
- Per-address transfer limits (daily/monthly)
- Country-based restrictions
- Automatic limit reset on time intervals

**Tests:** 1 integration test (per-address limits)

---

### 5. Trusted Issuers Registry: `trusted_issuers_registry`
**Path:** `contracts/trusted_issuers_registry/`  
**Package Name:** `trusted_issuers_registry_cw`  
**Purpose:** Maintains whitelist of authorized claim issuers

**Features:**
- Add/remove trusted issuers
- Verify issuer trust status
- Map claim topics to issuers

---

### 6. Claim Topics Registry: `claim_topics_registry`
**Path:** `contracts/claim_topics_registry/`  
**Package Name:** `claim_topics_registry_cw`  
**Purpose:** Defines required claim topics for token operations

**Features:**
- Add/remove required topics
- Query topic requirements
- Topic validation for transfers

---

### 7. ZigChain TokenFactory Wrapper: `zig_tokenfactory_wrapper`
**Path:** `contracts/zig_tokenfactory_wrapper/`  
**Package Name:** `zig_tokenfactory_wrapper_cw`  
**Purpose:** CosmWasm interface to native TokenFactory module

**Features:**
- Create denominations
- Mint/burn tokens via native module
- Metadata & admin management
- Policy enforcement (caps, freeze)
- Shadow admin delegation

**Tests:** 3 integration tests (metadata, mint cap, policy)

---

## 📚 Documentation

### Root Documentation
- `README.md` - Main project overview & setup
- `CHANGELOG.md` - Version history
- `CONTRIBUTING.md` - Contribution guidelines
- `AUDIT_GUIDE.md` - Security audit procedures
- `DEPLOYMENT_CHECKLIST.md` - Pre-deployment validation
- `DEPLOYMENT_VALIDATION.md` - Post-deployment checks
- `HANDOFF_GUIDE.md` - Knowledge transfer guide

### docs/ Directory
- `QUICKSTART.md` - Quick start guide
- `README_DEPLOY.md` - Deployment instructions
- `README_TREX.md` - T-REX/ERC-3643 implementation
- `README_ZIGCHAIN.md` - ZigChain integration
- `TOKEN_FACTORY.md` - TokenFactory guide
- `SECURITY.md` - Security policy
- `Developing.md` - Development workflows
- `Publishing.md` - Crates.io publishing

### Test Reports
- `FINAL_TEST_REPORT.md` - Comprehensive test results
- `TEST_RESULTS.md` - Latest test runs
- `testcases.md` - Test case specifications

---

## 🛠️ Scripts

### Build Scripts
- `build_all_wasm.sh` - Build optimized WASM for all contracts
- `build_optimize.sh` - Docker-based optimizer (cosmwasm/optimizer:0.17.0)
- `cleanup_repo.sh` - Clean temporary build artifacts

### Deployment Scripts
- `deploy_full.sh` - Full deployment workflow
- `deploy_01_store.sh` - Store contract code on-chain
- `deploy_02_instantiate.sh` - Instantiate contracts
- `deploy_03_post_instantiate.sh` - Post-deployment setup
- `deploy_wrapper.sh` - Deploy TokenFactory wrapper

### Testing Scripts
- `run_test_suite.sh` - Execute full test suite
- `demo_transfer.sh` - Demo compliant transfer flow
- `full_onchain_check.sh` - Query deployed contracts

### Utility Scripts
- `query_contract.sh` - Generic contract query tool
- `find_working_rpc.sh` - Discover available RPC endpoints
- `status_check.sh` - Check deployment status

---

## 📊 Artifacts

**Path:** `artifacts/`

Contains compiled WASM binaries ready for deployment:
- `cw3643_token.wasm` (652KB optimized)
- `zig_tokenfactory_wrapper_cw.wasm`
- `checksums.txt` - SHA256 checksums for verification

---

## 🧪 Testing

### Test Coverage
- **Total Tests:** 14 passing
- **Main Contract:** 10 unit tests
- **Compliance Contract:** 1 integration test
- **Wrapper Contract:** 3 integration tests

### Running Tests

```bash
# All tests
cargo test --workspace

# Specific contract tests
cargo test -p cw3643_token
cargo test -p compliance_contract_cw

# With output
cargo test --workspace -- --nocapture
```

---

## 🚀 Development Workflow

### 1. Setup
```bash
git clone https://github.com/Shahnilsharma/cw-3643.git
cd cw-3643
cargo build --workspace
```

### 2. Make Changes
Edit contract code in `contracts/*/src/`

### 3. Test
```bash
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
cargo fmt --all
```

### 4. Build WASM
```bash
bash scripts/build_all_wasm.sh
```

### 5. Deploy
```bash
# Configure network in scripts/validators_00_env.sh
bash scripts/deploy_full.sh
```

---

## 📐 Architecture Patterns

### Workspace Dependencies
All contracts use shared dependencies from workspace:
```toml
[dependencies]
cosmwasm-std.workspace = true
cw-storage-plus.workspace = true
```

### Cross-Contract References
Contracts can reference each other for testing:
```toml
[dev-dependencies]
identity_registry_cw.workspace = true
compliance_contract_cw.workspace = true
```

### Module Organization

**✅ All contracts now follow best practices modular structure:**

```
contract/src/
├── contract.rs     # Entry points (instantiate, execute, query, migrate)
├── lib.rs          # Business logic and handler functions
├── msg.rs          # Message definitions
├── state.rs        # State storage
├── error.rs        # Custom error types
└── bin/schema.rs   # JSON schema export
```

**Benefits of this structure:**
- **Clear separation**: Entry points in contract.rs, logic in lib.rs
- **Testability**: Business logic can be tested independently
- **Maintainability**: Easier to navigate and modify
- **Standards compliance**: Follows CosmWasm best practices

**Main Contract (cw3643-token) Additional Modules:**
```
contracts/cw3643-token/src/
├── contract.rs           # Entry points
├── lib.rs                # Core implementation (2100+ lines)
├── msg.rs                # Message types
├── state.rs              # State definitions
├── error.rs              # Errors
├── admin.rs              # Admin helpers
├── compliance.rs         # Compliance utilities
├── identity_registry.rs  # Identity helpers
├── tokenfactory.rs       # TokenFactory integration (1400+ lines)
├── tokenfactory_native.rs
├── tokenfactory_prost.rs
└── interfaces.rs         # External contract interfaces
```

**Future Improvement Opportunities:**
- Split large lib.rs into execute.rs and query.rs modules
- Extract helper functions into dedicated utilities module
- Consider breaking tokenfactory.rs into smaller sub-modules

---

## 🔍 Key Files Reference

| File | Purpose |
|------|---------|
| `Cargo.toml` (root) | Workspace configuration |
| `contracts/cw3643-token/Cargo.toml` | Main contract manifest |
| `contracts/cw3643-token/src/lib.rs` | Core token logic (2110 LOC) |
| `scripts/build_all_wasm.sh` | Production build script |
| `artifacts/cw3643_token.wasm` | Deployable binary |
| `docs/README_DEPLOY.md` | Deployment guide |
| `FINAL_TEST_REPORT.md` | Audit-ready test results |

---

## 📝 Next Steps

### Planned Improvements
1. **Modularize Main Contract:** Split `lib.rs` (2110 lines) into logical modules
2. **Add Shared Packages:** Create `packages/` libraries for common code
3. **Enhanced Testing:** Add more integration tests for cross-contract flows
4. **Schema Fixes:** Resolve schema binary name collisions
5. **Documentation:** Add inline code documentation for all public APIs

---

## 📞 Support

- **Repository:** https://github.com/Shahnilsharma/cw-3643
- **License:** Apache 2.0
- **Authors:** Shahnilsharma <muneeb>

For security disclosures, see `docs/SECURITY.md`.
