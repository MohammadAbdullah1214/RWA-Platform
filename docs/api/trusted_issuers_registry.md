# Trusted Issuers Registry (TIR) API

Contract: `trusted_issuers_registry`

Purpose: Registry of issuers and the claim topics they are allowed to issue.

## Instantiate
- owner: string

## Execute
- add_issuer { issuer, topics: [u32] }
- update_issuer_topics { issuer, topics: [u32] }
- remove_issuer { issuer }
- update_owner { owner }

## Query
- issuer_topics { issuer } -> { issuer, topics: [u32] }
- is_issuer_for_topic { issuer, topic } -> { issuer, topic, allowed: bool }
- all_issuers {} -> { issuers: [ { issuer, topics } ] }
