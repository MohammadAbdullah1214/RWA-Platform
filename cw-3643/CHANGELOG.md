# Changelog

All notable changes to the CW-3643 TREX Security Token Suite will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **5 pluggable compliance modules** in `contracts/`: `max_balance_module`, `max_holders_module`,
  `time_lock_module`, `transfer_window_module`, `conditional_transfer_module`. Each implements the
  existing `compliance_contract::module` wire interface (`ModuleQueryMsg`/`ModuleExecuteMsg`) and is
  wired into a deal via the hub's `AddModule`/`RemoveModule`.
- `SetToken` execute + `token` field on `compliance_contract`'s `InstantiateMsg`/`ConfigResponse`, to
  bind the token contract allowed to call the `Transferred`/`Created`/`Destroyed` settlement callbacks.
- `scripts/deploy_compliance_modules.sh` and `scripts/test_compliance_modules_e2e.sh` for storing and
  live-testing the new modules on ZigChain testnet.
- Compliance module management UI on the per-asset issuer page (view/add/remove modules, bind token).
- Compliance module attachment at asset-creation time: the owner dashboard's "Create New Asset
  Token" dialog now has an optional "Compliance Modules" section (deploys + registers modules
  right after the new token exists, in the same automated sequence as trusted-issuer/IRS/issuer
  setup). Shared module-type metadata was factored out to `frontend/src/lib/compliance-module-options.ts`
  so this and the per-asset panel can't drift apart.
- Multitest coverage in `contracts/compliance_contract/tests/modules.rs` for module registration,
  module-driven `CanTransfer` denial, and callback authentication; `tests/multi_module_composition.rs`
  additionally proves two independently-deployed modules (`transfer_window` + `max_balance`) governing
  the same hub's `CanTransfer` decision at once.
- `qa-runner/`: an onchain QA harness (plain CosmJS scripts, modeled on `defa-psp-frontend/qa-runner`)
  that deploys a full T-REX suite via a fresh factory and drives real token transfers/mints against it.
  8 phases, 66 checks, all passing on zig-test-2: KYC onboarding, compliant/non-compliant transfers,
  `time_lock_module` gating + `SetToken` callback-auth (phase3), `max_holders_module` +
  `conditional_transfer_module` composed together on one hub (phase4), a same-type module batch
  proving the frontend's auto-naming collision avoidance against a real hub (phase5), mint vs
  `max_holders_module` cap gating (phase6, added with the mint-compliance fix below), and a full
  `w1..w7` role-separation flow (phase7) proving issuer/whitelisting/compliance authority are three
  independently-transferable roles -- distinct KYC and AML claim-provider wallets, a distinct asset
  issuer wallet that receives minting *and* whitelisting authority via two separate transfers, the
  former issuer provably losing mint access once the role moves, and a 3rd investor whose onboarding
  succeeds but whose mint is denied by the same holder cap. Between this and the multitests, all 5
  modules now have direct proof of correctness, live or against the exact compiled contract code.

### Fixed
- **`compliance_contract`'s `CanTransfer` now actually consults registered modules.** Previously,
  modules registered via `AddModule` received post-settlement callbacks but were never queried during
  the allow/deny decision, making the module registry decorative.
- **Settlement callback spoofing**: `Transferred`/`Created`/`Destroyed` had no sender check, so any
  address could call them directly and corrupt module state (e.g. mirrored balances). Now gated by
  `only_token` once a token is bound via `SetToken` (opt-in, backward compatible for instances that
  haven't bound a token yet).
- **`execute_mint` bypassed the compliance hub entirely** (reported live: minting a 3rd holder
  succeeded despite `max_holders_module` capped at 2). `execute_mint` previously only ran
  `check_mint_compliance` (a local, unrelated per-recipient transfer-limit check) and never queried
  `CanTransfer` on the hub, so no registered module -- `max_balance_module`, `max_holders_module`,
  `time_lock_module`, `transfer_window_module`, or `conditional_transfer_module` -- was ever consulted
  during minting. Fixed by having `execute_mint` (and the legacy RWA `execute_approve_issue` mint path,
  which was also missing `verify_wallet`/compliance checks entirely) additionally call `check_compliance`
  with the token contract's own address as `from`. `compliance_contract::query_can_transfer` recognizes
  `from == token` as a mint sentinel and skips its own legacy per-address-limit/country checks (which
  don't apply to issuance) while still consulting every registered module unconditionally --
  capacity-style modules (`max_balance_module`, `max_holders_module`) enforce their caps on mint the
  same as on transfer; movement-style modules (`time_lock_module`, `transfer_window_module`,
  `conditional_transfer_module`) now also gate minting unless the token's own address is explicitly
  exempted/pre-approved on that module. Covered by new multitests in
  `contracts/cw3643-token/tests/mint_compliance.rs` and live by `qa-runner` phase6, which reproduces
  the exact reported scenario against real testnet state.
- **`execute_batch_transfer` never notified the compliance hub.** `transfer_core` (used by
  `BatchTransfer`) called `check_compliance` correctly but never fired the `Transferred` settlement
  callback afterward, so any module tracking balances/holder counts via that callback
  (`max_balance_module`, `max_holders_module`) silently drifted out of sync with real balances after a
  batch transfer. Fixed: `transfer_core` now returns the same callback message `execute_transfer` sends.
  Covered by `mint_compliance.rs`'s `batch_transfer_keeps_max_holders_module_state_in_sync` test.
- **`execute_replace_wallet` (lost-key recovery) had the identical staleness bug as `BatchTransfer`.**
  It moves a holder's entire balance from the lost wallet to the new one directly in `BALANCES`, with
  no `CanTransfer` gate (recovery must succeed unconditionally, even if e.g. `time_lock_module` would
  otherwise deny a transfer right now) -- but it never notified the hub either, so
  `max_balance_module`/`max_holders_module`'s mirrored balances and holder counts kept pointing at the
  lost address forever. Fixed: fires the same `Transferred` callback as `transfer_core`, still with no
  compliance gate. Found during a full re-audit of every `BALANCES`-mutating code path in
  `cw3643-token` (not just the two paths already known to be broken) after being asked to check for
  this class of bug more broadly, rather than stopping at the one instance that had been reported.
  Covered by `mint_compliance.rs`'s `replace_wallet_keeps_max_holders_module_state_in_sync` test.
- Re-stored the fixed `compliance_contract` (code **2434**, was 2394) and `cw3643_token` (code
  **2436**, was 2405 -- passed through an intermediate 2435 before the `replace_wallet` fix above
  landed) on zig-test-2. Also added direct multitest coverage for `max_balance_module` on the mint
  path (`mint_respects_max_balance_module_cap`), not just `max_holders_module`, since both are
  capacity-style modules reachable through the same new `check_compliance` call in `execute_mint`.
- **Redeployed fresh rather than migrating MPRE/GOLD in place.** A full audit of the previous
  deployment's admin wiring found that MPRE/GOLD's token and compliance sub-contracts had their
  wasm-level `contract_info.admin` set to `test-wallet`, not `OWNER` as `FRESH_DEPLOYMENT_GUIDE.md`
  previously (incorrectly) assumed -- the factory's admin was only transferred to `OWNER` *after*
  those two tokens were created, so their own sub-contracts baked in the old admin at instantiate
  time and could never actually have been migrated by the user. This new deployment transfers both
  the wasm-level admin (for `migrate()`) and the factory's internal `config.admin` (for
  `CreateToken`/`UpdateConfig`) to `OWNER` immediately after creating MPRE/GOLD, and both are
  confirmed by querying `contract_info` on each address rather than assumed. See
  `fresh_deployment_2026.env` and `FRESH_DEPLOYMENT_GUIDE.md` for the new addresses; the previous
  deployment's MPRE/GOLD/Pikachu/BULB instances are deprecated/orphaned, not migrated.

No changes to existing message shapes are breaking: `token` fields are additive and optional, and
unbound/no-module hub instances behave exactly as before. The mint-gating fix **is** a behavior change
for any hub with `time_lock_module`/`transfer_window_module`/`conditional_transfer_module` registered:
minting while locked/closed/unapproved now correctly denies, where it previously (incorrectly) always
succeeded.

## [0.2.0] - 2025-12-05

### 🎉 Major Transformation - Pure TREX Implementation

This release represents a complete transformation to a pure TREX/ERC-3643 compliant security token suite.

### Added
- **Complete TREX Suite**: 6 fully functional CosmWasm contracts deployed to ZigChain testnet
  - `cw3643-token`: Main security token contract (Code 1570)
  - `identity-registry`: Investor identity management (Code 1567)
  - `onchainid`: Self-sovereign identity storage (Code 1566)
  - `claim-topics-registry`: KYC/AML claim topic definitions (Code 1562)
  - `trusted-issuers-registry`: Authorized claim issuers (Code 1563)
  - `compliance-contract`: Modular compliance rules engine (Code 1568)

- **ZigChain Testnet Deployment**: All contracts deployed and validated
  - Complete deployment at block height ~9.8M
  - 8/8 on-chain integration tests passing (100% success rate)
  - Total deployment cost: ~0.0715 ZIG (~$0.007 USD)

- **Comprehensive Testing Infrastructure**
  - 8 sequential test scripts validating complete TREX workflow
  - Test reports with transaction hashes and gas costs
  - Reproducible deployment and test procedures
  - See `ONCHAIN_TEST_RESULTS.md` and `DEPLOYMENT_SUCCESS.md`

- **Production Documentation**
  - Complete deployment guides with real contract addresses
  - On-chain test results and validation reports
  - API schemas and integration examples
  - Cleanup and final status reports
  - Professional README and project structure

### Changed
- **Rust Toolchain**: Updated from 1.78.0 to 1.91.1
- **CosmWasm**: Upgraded to 2.0 with latest dependencies
- **Build System**: Optimized with cosmwasm/optimizer:0.16.0
- **Architecture**: Simplified to pure CosmWasm implementation
- **Repository Structure**: Cleaned and organized for production
  - 13 essential documentation files (down from 28)
  - 23 working scripts (down from 48+)
  - Zero legacy/obsolete files

### Removed
- **TokenFactory Wrapper** (~1,500 lines)
  - Deleted `contracts/zig_tokenfactory_wrapper/` entirely
  - Removed all TokenFactory message types and handlers
  - Eliminated native token integration code

- **Vault Features** (~500 lines)
  - Removed deposit/withdraw functionality
  - Deleted vault state management
  - Removed bank module integration

- **Proto/Prost Dependencies** (~500 lines)
  - Deleted entire `proto/` directory
  - Removed prost 0.13, prost-types, prost-build
  - Eliminated all build.rs files using protobuf codegen
  - Removed 252 lines of codec/encoding logic

- **Repository Cleanup** (45+ files)
  - 15 obsolete documentation files
  - 25+ obsolete scripts (demo, wrapper, validator)
  - 8 backup and temporary files
  - All legacy deployment and test reports

### Security
- **Cargo Audit**: Passed with 0 vulnerabilities
  - 2 warnings for unmaintained dependencies in CosmWasm's crypto stack (non-critical)
  - All project dependencies up-to-date and secure

- **Code Quality**
  - Zero TokenFactory/Vault references in production code
  - Optimal comment density (5.7%)
  - Clean compilation with only 2 cosmetic warnings (unused imports)

### Migration Notes

**Breaking Change**: v0.2.0 is a complete reimplementation. No migration path from v0.1.x.

**Before (v0.1.x)**: Hybrid TokenFactory + TREX with native Cosmos SDK integration  
**After (v0.2.0)**: Pure TREX/ERC-3643 implementation with CosmWasm 2.0

Deploy fresh contracts for v0.2.0.
- Cleaned up temporary files (*.out, *.log, runtime artifacts)
- Organized example JSON messages into `examples/instantiate_messages/`
- Updated .gitignore for production use
- Enhanced test suite with retry logic for sequence mismatch handling

### Security
- ✅ Zero amount validation across all monetary operations
- ✅ Minting cap enforcement validated
- ✅ Role-based access control validated
- ✅ Balance checks preventing overdrafts
- ✅ Proper authorization for mint (issuer) and KYC (controller)

## [0.1.1] - 2025-11-04

### Changed
- Upgraded to cosmwasm-optimizer 0.17.0
- Updated `.gitpod.Dockerfile`
- Embedded optimize script in `Cargo.toml`
- Enhanced `docs/Developing.md` with arm64 variant
- Confirmed CI and scripts on 0.17.0

### Fixed
- Resolved `force_transfer` compliance bypass issue from v0.1.0

### Notes
- Live test suite and on-chain runner docs included (`docs/README_TREX.md`)

## [0.1.0] - 2025-11-03

### Added
- **Token Factory wrapper (hybrid)** with denom registry, per-denom compliance overlay, and audit events
- New ExecuteMsg operations:
  - FactoryCreateDenom
  - FactoryMint
  - FactoryBurn
  - FactorySetMetadata
  - FactoryUpdateUri
  - FactoryUpdateMintingCap
  - FactoryProposeAdmin
  - FactoryClaimAdmin
  - FactoryDisableBankAdmin
  - SetDenomCompliance
- New QueryMsg operations:
  - DenomRegistry
  - DenomInfo
  - DenomAdmins
  - DenomCompliance
- Standardized factory events: `post_factory_*`
- ERC-3643 verification and compliance in factory mint path
- Initial tests and documentation (`docs/TOKEN_FACTORY.md`)

### Notes
- Known issue: `force_transfer` bypassed compliance (resolved in v0.1.1)

---

## Legend

- **Added**: New features
- **Changed**: Changes in existing functionality
- **Deprecated**: Soon-to-be removed features
- **Removed**: Removed features
- **Fixed**: Bug fixes
- **Security**: Security improvements

