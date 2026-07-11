# ONCHAINID (claims store) API

Contract: `onchainid`

Purpose: Minimal claims storage to emulate ONCHAINID: add/revoke claims, and query validity.

## Instantiate
- owner: string

## Execute
- add_claim { topic: u32, issuer: string, data?: string, expires_at?: u64 }
- revoke_claim { topic: u32, claim_id: u64 }
- update_owner { owner }

## Query
- claims_by_topic { topic } -> [ { id, topic, issuer, data?, issued_at, expires_at?, revoked } ]
- has_valid_claim { topic, issuer_whitelist?: [string], at_time?: u64 } -> { valid: bool }

Notes
- `issuer_whitelist` limits acceptable issuers for the check; defaults to all recorded issuers if omitted.
- `at_time` allows evaluating validity at a historical timestamp; defaults to current block time if omitted.
