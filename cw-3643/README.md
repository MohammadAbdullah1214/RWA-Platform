# CW-3643: CosmWasm Compliant Security Token Suite

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Rust](https://img.shields.io/badge/Rust-1.91%2B-orange.svg)](https://www.rust-lang.org/)
[![CosmWasm](https://img.shields.io/badge/CosmWasm-2.0-green.svg)](https://cosmwasm.com/)
[![Deployment](https://img.shields.io/badge/ZigChain-Testnet-yellow.svg)](https://zigchain.io/)

A **production-grade compliant security token implementation** for CosmWasm blockchains, implementing the ERC-3643 standard. This suite enables regulated asset tokenization with built-in identity verification, KYC/AML compliance, and modular compliance rules.

> **Technical Standard**: This implementation follows the ERC-3643 standard for permissioned tokens, adapted for CosmWasm. It provides on-chain identity verification, claim-based access control, and programmable compliance rules.

## Current Status

**TESTNET VALIDATED - Project 100% Complete**

**All 7 Contracts Deployed:**
- ClaimTopicsRegistry: Code 1562
- TrustedIssuersRegistry: Code 1480
- OnChainID: Code 1594 (Production with TIR Security)
- IdentityRegistry: Code 1567
- ComplianceContract: Code 1568
- CW3643Token: Code 1595
- TREXFactory: Code 1599 (Multi-token architecture)

**Testing Complete:** 20/20 test cases passing - Full TREX compliance validated  
**Documentation:** See [QA_VERIFICATION_REPORT.md](QA_VERIFICATION_REPORT.md) for complete test results  
**Network:** ZigChain zig-test-2 Testnet  
**Status:** Production-ready (pending external audit)

## Features

### Core Compliance Token
- **Standards Compliant**: Full ERC-3643 implementation for security tokens
- **CW20 Compatible**: Standard token interface (Transfer, Approve, TransferFrom, Mint, Burn)
- **Role-Based Access Control**: Owner, Issuer, Controller, and Agent roles with granular permissions
- **Identity & Compliance**: Integrated identity registry, KYC verification, and modular compliance rules
- **Advanced Operations**: Batch transfers, wallet recovery, forced transfers, freeze/pause mechanisms
- **Security Features**: Minting caps, transfer limits, country restrictions, claim-based verification

### Supporting Contracts
- **Identity Registry**: Manages investor identities and KYC status with country-based registration
- **Trusted Issuers Registry**: Whitelists authorized claim issuers with topic assignments
- **Claim Topics Registry**: Defines required claim types (KYC, AML, Accreditation) for compliance
- **OnChainID**: Decentralized identity with multi-topic claim support and verification
- **Compliance Contract**: Modular compliance framework with pluggable rules

## Contract Suite

This implementation consists of **7 core contracts**:

1. **cw3643-token** - Main compliance token contract
2. **onchainid** - Decentralized identity with claims
3. **identity_registry** - Maps addresses to OnChainID contracts
4. **compliance_contract** - Modular compliance rules engine
5. **trusted_issuers_registry** - Whitelisted claim issuers
6. **claim_topics_registry** - Required claim topics
7. **trex_factory** - Multi-token factory for per-asset token deployment

## Architecture

### Workspace Organization
- **6 Contracts**: Organized as Cargo workspace members
- **Shared Dependencies**: Centralized version management (v0.2.0)
- **Rust 2021 Edition**: Modern Rust features
- **Cross-Contract Testing**: Integration tests using cw-multi-test
- **Unified Builds**: `cargo build --workspace`

### Code Organization
- **Modular Structure**: Clean separation of concerns
- **Consistent Pattern**: All contracts follow same architecture
- **Error Handling**: Custom error types per contract
- **Type Safety**: Compile-time guarantees
- **CosmWasm Best Practices**: Official guidelines followed

## 🚀 Quick Start

### Prerequisites

- **Rust 1.91+**
  ```bash
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
  rustup default stable
  ```
- **Docker** (for optimized builds)
- **zigchaind CLI** (for testnet deployment)

### Build

```bash
# Build all contracts
cargo build --workspace

# Run tests
cargo test --workspace

# Optimize for deployment
bash scripts/build_all_wasm.sh
```

### Deploy to Testnet

```bash
# Deploy all contracts
bash scripts/deploy_full.sh

# Run integration tests
bash scripts/test_complete_integration.sh
```

## Key Operations

### Token Operations
- Mint/burn with compliance
- Transfer with identity verification
- Batch transfers
- Forced transfer (recovery)
- Freeze/unfreeze accounts
- Pause/unpause token

### Compliance Operations
- Set KYC status
- Register identities
- Add/verify claims
- Configure compliance rules
- Manage trusted issuers
- Define claim topics

### Administrative Operations
- Add/remove agents
- Update validators
- Set transfer limits
- Manage denylist
- Wallet recovery

## Configuration

### Token Instantiation

```json
{
  "name": "Compliant Asset Token",
  "symbol": "CAT",
  "decimals": 6,
  "initial_balances": [],
  "issuer": "zig1...",
  "controller": "zig1...",
  "owner": "zig1...",
  "cap": "1000000000000",
  "require_kyc_for_transfer": true,
  "identity_registry": "zig1...",
  "compliance": "zig1..."
}
```

## Documentation

- **[Technical Specification](docs/cw-3643.md)** - Complete technical documentation
- **[Frontend Guide](docs/frontend.md)** - Frontend integration details
- **[Quick Start](docs/QUICKSTART.md)** - Get started quickly
- **[Deployment Guide](docs/guides/TESTNET_DEPLOYMENT_GUIDE.md)** - Full deployment
- **[API Reference](docs/api/)** - Contract interfaces

## Security

- Authorization checks on all privileged operations
- Reentrancy protection
- Integer overflow guards
- Comprehensive state validation
- Event emission for auditability
- External audit recommended before mainnet

## Testing

```bash
# Run all tests
cargo test --workspace

# Test specific contract
cargo test -p cw3643_token

# Integration tests
bash scripts/test_complete_integration.sh
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## License

Apache 2.0 - see [LICENSE](LICENSE)

## Resources

- **ERC-3643 Standard**: [https://erc3643.org/](https://erc3643.org/)
- **CosmWasm**: [https://docs.cosmwasm.com/](https://docs.cosmwasm.com/)
- **ZigChain**: [https://zigchain.io/](https://zigchain.io/)

---

**Built with CosmWasm** | **Standards Compliant** | **Production Ready**
