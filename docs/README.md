# CW-3643 Documentation

Complete documentation for the TREX-compliant security token implementation on CosmWasm.

## Core Documentation

### Technical Specifications
- **[cw-3643.md](cw-3643.md)** - Complete technical specification and deployment guide
  - Architecture overview
  - Contract specifications
  - Deployment procedures
  - Query and execute references
  - Security considerations

### Frontend Integration
- **[frontend.md](frontend.md)** - Complete frontend application guide
  - Technology stack
  - Installation and setup
  - Component architecture
  - User workflows
  - Deployment guide

### Quick Start
- **[QUICKSTART.md](QUICKSTART.md)** - Get started quickly
  - Prerequisites
  - Build and deploy
  - Basic operations
  - Testing procedures

## Guides

### Deployment
- **[guides/TESTNET_DEPLOYMENT_GUIDE.md](guides/TESTNET_DEPLOYMENT_GUIDE.md)** - Complete testnet deployment walkthrough
- **[guides/TESTING_DEPLOYMENT_GUIDE.md](guides/TESTING_DEPLOYMENT_GUIDE.md)** - Testing procedures after deployment
- **[guides/MANUAL_TESTING_GUIDE.md](guides/MANUAL_TESTING_GUIDE.md)** - Manual testing workflows

### Implementation
- **[implementation/ZIGCHAIN_IMPLEMENTATION_GUIDE.md](implementation/ZIGCHAIN_IMPLEMENTATION_GUIDE.md)** - ZigChain-specific implementation details

## API Reference

Detailed contract interfaces and message specifications:

- **[api/token.md](api/token.md)** - CW3643 token contract API
- **[api/identity_registry.md](api/identity_registry.md)** - Identity registry API
- **[api/onchainid.md](api/onchainid.md)** - OnchainID contract API
- **[api/trusted_issuers_registry.md](api/trusted_issuers_registry.md)** - Trusted issuers API
- **[api/claim_topics_registry.md](api/claim_topics_registry.md)** - Claim topics API
- **[api/compliance_contract.md](api/compliance_contract.md)** - Compliance contract API

## Security & Auditing

- **[AUDIT_GUIDE.md](AUDIT_GUIDE.md)** - Guidelines for security audits
  - Code review checklist
  - Security considerations
  - Test coverage requirements

## Releases

- **[releases/](releases/)** - Release notes and changelogs
  - Version history
  - Breaking changes
  - Migration guides

## Archive

Historical documentation and implementation notes are preserved in:
- **[_archive/](_archive/)** - Archived implementation reports
- **[_archive_old_guides/](_archive_old_guides/)** - Previous implementation guides

## Project Status

- **Current Version**: 2.0
- **Network**: ZigChain Testnet (zig-test-2)
- **Status**: Production-ready (pending external audit)
- **Test Coverage**: 20/20 test cases passing (100%)
- **Architecture**: Multi-token factory pattern

## Getting Help

For questions or issues:
1. Check the relevant documentation section above
2. Review the [QA Verification Report](../QA_VERIFICATION_REPORT.md)
3. See [CONTRIBUTING.md](../CONTRIBUTING.md) for contribution guidelines

## Standards Compliance

This implementation follows:
- ERC-3643 standard for permissioned security tokens
- T-REX framework by TokenySolutions
- CosmWasm best practices
- Rust security guidelines
