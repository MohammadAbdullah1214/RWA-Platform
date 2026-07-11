# Release v0.1.1

Scope: Tighten `force_transfer` to enforce compliance while retaining emergency recovery.

Changes:
- Token: `force_transfer` now requires the receiver to be verified and passes full compliance checks (can_transfer). It still ignores global pause.
- Docs: Updated Quickstart, Audit Guide, and API notes accordingly.
- Test runner: Logs reflect compliant forceTransfer.

Artifacts:
- Only `artifacts/my_first_cw.wasm` changed relative to v0.1.0.
- Checksums updated in `artifacts/checksums.txt`.
- JSON schemas unchanged from v0.1.0.

Integrity:
- Verify with: `cd artifacts && sha256sum --check checksums.txt`

Links:
- Previous Release (v0.1.0): https://github.com/Shahnilsharma/cw-3643/releases/tag/v0.1.0
- Docs hub: ./docs/README.md
