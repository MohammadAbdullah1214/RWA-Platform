# Token contract API (cw-3643-like)

Contract: `cw3643_token`

Known deviation
- `force_transfer` enforces compliance and requires a verified receiver (controller/owner). It still ignores global pause for emergency recovery.

## Instantiate

Fields
- name: string
- symbol: string
- decimals: u8
- initial_balances: [{ address: string, amount: Uint128 }]
- issuer: string
- controller: string
- owner: string
- cap: Uint128 | null
- require_kyc_for_transfer: bool | null
- identity_registry: string | null (contract address)
- compliance: string | null (contract address)

## Execute messages

- transfer { recipient, amount }
- approve { spender, amount }
- transfer_from { owner, recipient, amount }
- mint { recipient, amount }
- burn { amount }
- force_transfer { from, to, amount, reason? }
- set_kyc_status { address, status: "pending"|"approved"|"revoked" }
- pause {}
- unpause {}
- update_owner { owner }
- update_issuer { issuer }
- update_controller { controller }
- update_validators { identity_registry?, compliance? }
- add_agent { address }
- remove_agent { address }
- freeze { address }
- unfreeze { address }
- freeze_many { addresses: [string] }
- batch_transfer { transfers: [{ recipient, amount }] }
- batch_set_kyc { updates: [{ address, status }] }
- replace_wallet { lost, new }
- update_rule_plugins { add: [string], remove: [string] }
- create_asset { reference_id, description, legal_owner, metadata? }
- issue_asset { asset_id, recipient, amount }
- request_redemption { asset_id, amount, reason? }
- approve_issue { request_id }
- approve_redemption { request_id }
- attach_attestation { subject, attestation }
- set_transfer_limit { address, limit: Uint128 | null }

Examples
- Transfer
  {
    "transfer": { "recipient": "wasm1...bob", "amount": "1000" }
  }
- Approve + transferFrom
  {
    "approve": { "spender": "wasm1...spend", "amount": "5000" }
  }
  {
    "transfer_from": { "owner": "wasm1...holder", "recipient": "wasm1...dest", "amount": "1200" }
  }
- Force transfer (controller)
  {
    "force_transfer": { "from": "wasm1...x", "to": "wasm1...y", "amount": "1", "reason": "court_order#123" }
  }

## Query messages

- token_info {} -> { name, symbol, decimals, total_supply }
- balance { address } -> Uint128
- allowance { owner, spender } -> Uint128
- total_supply {} -> Uint128
- kyc_status { address } -> { address, status }
- asset_info { asset_id } -> { asset_id, reference_id, description, legal_owner, metadata?, total_tokenized }
- redemption_requests { start_after?, limit? } -> [ { id, asset_id, requester, amount, approved, reason? } ]
- roles {} -> { owner, issuer, controller }
- paused {} -> bool
- transfer_limit { address } -> Uint128 | null
- cap {} -> Uint128 | null
- validators {} -> { identity_registry?: string, compliance?: string }
- agents {} -> { agents: [string] }
- frozen { address } -> bool
- rule_plugins {} -> { plugins: [string] }

