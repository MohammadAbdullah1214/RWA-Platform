# Identity Registry (IR) API

Contract: `identity_registry`

Purpose: Maintain mapping wallet -> identity contract and country; perform verification using TIR/CTR and optional ONCHAINID claims.

## Instantiate
- owner: string
- trusted_issuers: string | null (contract address)
- claim_topics: string | null (contract address)

## Execute
- register_identity { wallet, identity_addr, country? }
- unregister_identity { wallet }
- update_owner { owner }
- update_trusted_issuers { addr: string | null }
- update_claim_topics { addr: string | null }

## Query
- is_verified { wallet } -> { verified: bool, reason?: string }
- identity { wallet } -> { wallet, identity_addr?: string, country?: string }
- config {} -> { owner, trusted_issuers?: string, claim_topics?: string }

Example
{
  "register_identity": { "wallet": "wasm1...alice", "identity_addr": "wasm1...onid", "country": "FR" }
}
