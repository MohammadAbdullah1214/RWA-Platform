# Compliance contract API

Contract: `compliance_contract_cw`

Purpose: Policy checks for transfers. Token queries this contract's `can_transfer`.

## Instantiate
- owner: string
- identity_registry: string | null

## Execute
- set_per_address_limit { address, limit: Uint128 | null }
- set_allowed_countries { countries: [string] | null }  # null means no restriction
- set_identity_registry { addr: string | null }
- update_owner { owner }

## Query
- can_transfer { token, from, to, amount } -> { allowed: bool, reason?: string }
- config {} -> { owner, identity_registry?: string, allowed_countries?: [string] }

Notes
- Country checks apply if both parties have identities with countries set in IR and allowed list is configured.
- Per-address limit applies to the "from" address if set.
