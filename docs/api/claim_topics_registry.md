# Claim Topics Registry (CTR) API

Contract: `claim_topics_registry`

Purpose: Define the set of required claim topics for verification.

## Instantiate
- owner: string
- required_topics: [u32]

## Execute
- set_required_topics { topics: [u32] }
- update_owner { owner }

## Query
- required_topics {} -> { topics: [u32] }
- owner {} -> { owner: string }
