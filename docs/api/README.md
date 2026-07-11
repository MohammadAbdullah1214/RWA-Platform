# API reference

Quick links to per-contract message schemas and example payloads:

- Token (cw-3643-like): ./token.md
- Identity Registry (IR): ./identity_registry.md
- Compliance contract: ./compliance_contract.md
- Trusted Issuers Registry (TIR): ./trusted_issuers_registry.md
- Claim Topics Registry (CTR): ./claim_topics_registry.md
- ONCHAINID (claims store): ./onchainid.md

Notes
- All messages use snake_case variants on-chain.
- Amounts are strings in JSON when sent via CLI; examples below use plain numbers for readability.
- Responses show shapes; actual JSON will contain strings for Uint128 and be base64-encoded in CLI wrappers.
- Note: token `force_transfer` enforces compliance and requires a verified receiver.
