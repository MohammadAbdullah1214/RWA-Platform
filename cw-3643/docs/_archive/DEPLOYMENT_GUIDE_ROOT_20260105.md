# T-REX Factory Deployment Guide

## Factory Build Complete ✅

- **Build Status**: Successfully compiled
- **Test Status**: All tests passing
- **WASM Location**: `artifacts/trex_factory.wasm` (329KB)
- **Compilation**: Bug-free, zero warnings

## Pre-Deployment Checklist

### 1. Build All Required Contracts

```bash
# Build all contracts in release mode
cd /home/muneeb/Desktop/NewFolder/my_first_cw

# Build ClaimTopicsRegistry
cargo build --release --target wasm32-unknown-unknown --lib --package claim_topics_registry

# Build TrustedIssuersRegistry
cargo build --release --target wasm32-unknown-unknown --lib --package trusted_issuers_registry

# Build Compliance
cargo build --release --target wasm32-unknown-unknown --lib --package compliance_contract

# Build Token (cw3643-token)
cargo build --release --target wasm32-unknown-unknown --lib --package cw3643-token

# Build IdentityRegistry
cargo build --release --target wasm32-unknown-unknown --lib --package identity_registry

# Build OnChainID
cargo build --release --target wasm32-unknown-unknown --lib --package onchainid

# Copy all WASMs to artifacts
cp target/wasm32-unknown-unknown/release/*.wasm artifacts/
```

### 2. Store Contracts on ZigChain

```bash
# Set your wallet and chain details
export WALLET="your-wallet-name"
export NODE="https://rpc.zigchain.xyz:443"
export CHAIN_ID="zigchain-1"
export GAS_PRICES="0.025uzigc"

# Store ClaimTopicsRegistry
zigchaind tx wasm store artifacts/claim_topics_registry.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.3 \
  --gas-prices $GAS_PRICES \
  --yes

# Get code ID from transaction
export CTR_CODE_ID=<code_id_from_above>

# Store TrustedIssuersRegistry
zigchaind tx wasm store artifacts/trusted_issuers_registry.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.3 \
  --gas-prices $GAS_PRICES \
  --yes

export TIR_CODE_ID=<code_id_from_above>

# Store Compliance
zigchaind tx wasm store artifacts/compliance_contract.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.3 \
  --gas-prices $GAS_PRICES \
  --yes

export COMPLIANCE_CODE_ID=<code_id_from_above>

# Store Token
zigchaind tx wasm store artifacts/cw3643_token.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.3 \
  --gas-prices $GAS_PRICES \
  --yes

export TOKEN_CODE_ID=<code_id_from_above>

# Store IdentityRegistry
zigchaind tx wasm store artifacts/identity_registry.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.3 \
  --gas-prices $GAS_PRICES \
  --yes

export IR_CODE_ID=<code_id_from_above>

# Store OnChainID
zigchaind tx wasm store artifacts/onchainid.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.3 \
  --gas-prices $GAS_PRICES \
  --yes

export ONCHAINID_CODE_ID=<code_id_from_above>

# Store Factory
zigchaind tx wasm store artifacts/trex_factory.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.3 \
  --gas-prices $GAS_PRICES \
  --yes

export FACTORY_CODE_ID=<code_id_from_above>
```

### 3. Deploy IdentityRegistry (Shared)

```bash
# Instantiate IdentityRegistry first (shared across all tokens)
zigchaind tx wasm instantiate $IR_CODE_ID \
  '{
    "owner": "zig1...",
    "onchainid_code_id": '$ONCHAINID_CODE_ID'
  }' \
  --from $WALLET \
  --label "TREX-IdentityRegistry" \
  --admin "zig1..." \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.3 \
  --gas-prices $GAS_PRICES \
  --yes

export IDENTITY_REGISTRY="zig1..."  # Get from instantiate response
```

### 4. Deploy Factory

```bash
# Instantiate Factory with all code IDs
zigchaind tx wasm instantiate $FACTORY_CODE_ID \
  '{
    "token_code_id": '$TOKEN_CODE_ID',
    "ctr_code_id": '$CTR_CODE_ID',
    "tir_code_id": '$TIR_CODE_ID',
    "compliance_code_id": '$COMPLIANCE_CODE_ID',
    "identity_registry": "'$IDENTITY_REGISTRY'",
    "default_owner": "zig1...",
    "default_issuer": "zig1...",
    "default_controller": "zig1..."
  }' \
  --from $WALLET \
  --label "TREX-Factory-v1" \
  --admin "zig1..." \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.3 \
  --gas-prices $GAS_PRICES \
  --yes

export FACTORY_ADDRESS="zig1..."  # Get from instantiate response
```

### 5. Verify Factory Configuration

```bash
zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"config":{}}' \
  --node $NODE \
  --output json | jq
```

Expected output:
```json
{
  "admin": "zig1...",
  "token_code_id": 126,
  "ctr_code_id": 123,
  "tir_code_id": 124,
  "compliance_code_id": 125,
  "identity_registry": "zig1...",
  "default_owner": "zig1...",
  "default_issuer": "zig1...",
  "default_controller": "zig1..."
}
```

## Creating Your First Asset Token

### Example: Real Estate Token with KYC + AML Requirements

```bash
zigchaind tx wasm execute $FACTORY_ADDRESS \
  '{
    "create_token": {
      "reference_id": "PROP-001",
      "name": "Manhattan Apartment Complex",
      "symbol": "MAC",
      "decimals": 6,
      "description": "Tokenized ownership of Manhattan property",
      "legal_owner": "zig1...",
      "metadata": "{\"address\": \"123 Park Ave, NY\", \"valuation\": \"$50M\"}",
      "initial_supply": null,
      "initial_holder": null,
      "claim_details": {
        "claim_topics": [1, 2],
        "issuers": [
          "zig1kyc_provider_address",
          "zig1aml_provider_address"
        ],
        "issuer_claims": [
          [1],
          [2]
        ]
      }
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.5 \
  --gas-prices $GAS_PRICES \
  --yes
```

**Claim Topics Legend:**
- `1` = KYC (Know Your Customer)
- `2` = AML (Anti-Money Laundering)
- `3` = Accredited Investor
- `4` = Credit Score
- `5` = Country/Jurisdiction

### Query Token Info

```bash
zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":1}}' \
  --node $NODE \
  --output json | jq
```

Expected output:
```json
{
  "asset_id": 1,
  "contract_address": "zig1token_address",
  "name": "Manhattan Apartment Complex",
  "symbol": "MAC",
  "reference_id": "PROP-001",
  "description": "Tokenized ownership of Manhattan property",
  "legal_owner": "zig1...",
  "metadata": "{\"address\": \"123 Park Ave, NY\", \"valuation\": \"$50M\"}",
  "deployed_at": 12345678,
  "identity_registry": "zig1...",
  "trusted_issuers_registry": "zig1...",
  "claim_topics_registry": "zig1...",
  "compliance": "zig1..."
}
```

## Verification Tests

### Test 1: Verify Per-Token Registries

```bash
# Create two tokens with different compliance
zigchaind tx wasm execute $FACTORY_ADDRESS \
  '{"create_token": {..., "claim_details": {"claim_topics": [1], ...}}}' ...

zigchaind tx wasm execute $FACTORY_ADDRESS \
  '{"create_token": {..., "claim_details": {"claim_topics": [1, 2, 3], ...}}}' ...

# Query both tokens
zigchaind query wasm contract-state smart $FACTORY_ADDRESS '{"token":{"asset_id":1}}' ...
zigchaind query wasm contract-state smart $FACTORY_ADDRESS '{"token":{"asset_id":2}}' ...

# Verify they have DIFFERENT registry addresses
# token1.claim_topics_registry != token2.claim_topics_registry ✓
```

### Test 2: Verify CTR Contains Correct Topics

```bash
TOKEN1_CTR="zig1..."  # From token query above

zigchaind query wasm contract-state smart $TOKEN1_CTR \
  '{"required_topics":{}}' \
  --node $NODE \
  --output json
```

Expected: `{"topics": [1]}`

### Test 3: Verify TIR Contains Correct Issuers

```bash
TOKEN1_TIR="zig1..."  # From token query above

zigchaind query wasm contract-state smart $TOKEN1_TIR \
  '{"issuers":{}}' \
  --node $NODE \
  --output json
```

Expected: List of issuers with their authorized claim topics

## Frontend Integration

See [FRONTEND_INTEGRATION_GUIDE.md](FRONTEND_INTEGRATION_GUIDE.md) for:
- React component updates
- TrexClient modifications
- Compliance configuration UI
- Asset creation flow

## Troubleshooting

### Issue: Transaction runs out of gas

**Solution**: Increase gas limit
```bash
--gas 3000000
```

### Issue: Code ID not found

**Solution**: Verify code was stored successfully
```bash
zigchaind query wasm list-code --node $NODE
```

### Issue: Factory deployment fails

**Solution**: Check all code IDs are valid and wallet has funds
```bash
zigchaind query wasm code $CODE_ID --node $NODE
zigchaind query bank balances $WALLET_ADDRESS --node $NODE
```

## Support

For issues or questions:
- Check [PHASE_4_IMPLEMENTATION.md](PHASE_4_IMPLEMENTATION.md) for architecture details
- Review [TREX_ROLES_AND_WORKFLOW.md](TREX_ROLES_AND_WORKFLOW.md) for role explanations
- See [COMPLETE_WORKFLOW_GUIDE.md](COMPLETE_WORKFLOW_GUIDE.md) for full workflow

## Next Steps

1. ✅ Factory deployed and verified
2. ⏳ Frontend integration (compliance configuration UI)
3. ⏳ KYC provider integration
4. ⏳ Investor onboarding flow
5. ⏳ Token issuance and trading
