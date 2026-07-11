# Release v0.1.0

This release ships a complete ERC‑3643 (T‑REX‑style) RWA token suite for CosmWasm, validated on ZigChain testnet with an on‑chain compatibility runner.

Highlights:
- Token with roles (OWNER, AGENT, CONTROLLER), KYC/compliance enforcement, pause/freeze, batch ops, ReplaceWallet, rule plugins
- Compliance engine with per‑address limit and allowed‑countries controls
- Identity Registry (IR), Trusted Issuers Registry (TIR), Claim Topics Registry (CTR), and ONCHAINID claims store
- Deterministic, optimized WASM artifacts built with cosmwasm/optimizer:0.17.0
- Comprehensive docs under `docs/` and per‑contract API references under `docs/api/`

Known deviation:
- forceTransfer is controller/owner‑only and bypasses compliance checks intentionally (documented in docs/README_TREX.md). This matches operational recovery needs and is flagged in the Audit Guide.

Artifacts included:
- artifacts/*.wasm (6 contracts)
- artifacts/checksums.txt (sha256)
- artifacts/schema/cw3643_token.json (token API)
- artifacts/schema/sub/*.json (IR, Compliance, TIR, CTR, ONCHAINID)

Integrity:
- Verify with: `cd artifacts && sha256sum --check checksums.txt`

Docs & guides:
- CHANGELOG: ./CHANGELOG.md
- Docs hub: ./docs/README.md
- Deploy guide: ./docs/README_DEPLOY.md
- T‑REX overview: ./docs/README_TREX.md
- Audit guide: ./docs/AUDIT_GUIDE.md

Provenance:
- Built with Rust/CosmWasm 2.2.x; optimizer 0.17.0
- Testnet demo and scripts under `scripts/` (see `validators_09_trex_compat.sh`)

Notes:
- JSON schemas for sub‑crates export instantiate/execute/migrate. Query responses are documented in `docs/api/`.
