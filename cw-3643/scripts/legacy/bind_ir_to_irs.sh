#!/bin/bash

# Bind Identity Registry to Identity Registry Storage
# This script must be run by the IRS owner after each token creation

set -e

# Check required environment variables
if [ -z "$FACTORY_ADDRESS" ] || [ -z "$IDENTITY_REGISTRY_STORAGE" ] || [ -z "$NODE" ] || [ -z "$CHAIN_ID" ] || [ -z "$GAS_PRICES" ]; then
    echo "❌ Error: Required environment variables not set"
    echo ""
    echo "Please set:"
    echo "  export FACTORY_ADDRESS=..."
    echo "  export IDENTITY_REGISTRY_STORAGE=..."
    echo "  export NODE=..."
    echo "  export CHAIN_ID=..."
    echo "  export GAS_PRICES=..."
    exit 1
fi

# Get asset ID from user
read -p "Enter Asset ID to bind (e.g., 1, 2, 3...): " ASSET_ID

if [ -z "$ASSET_ID" ]; then
    echo "❌ Error: Asset ID is required"
    exit 1
fi

echo ""
echo "🔍 Querying Factory for Asset $ASSET_ID IR address..."

# Query Factory for the IR address
IR_ADDRESS=$(zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  "{\"token\":{\"asset_id\":$ASSET_ID}}" \
  --node $NODE \
  -o json | jq -r '.data.identity_registry')

if [ "$IR_ADDRESS" == "null" ] || [ -z "$IR_ADDRESS" ]; then
    echo "❌ Error: Could not find Identity Registry for Asset ID $ASSET_ID"
    echo "   Make sure the token has been created via the Factory"
    exit 1
fi

echo "✅ Found Identity Registry: $IR_ADDRESS"
echo ""

# Check if already bound
echo "🔍 Checking if IR is already bound to IRS..."
LINKED=$(zigchaind query wasm contract-state smart $IDENTITY_REGISTRY_STORAGE \
  '{"linked_registries":{}}' \
  --node $NODE \
  -o json | jq -r ".data.registries[] | select(. == \"$IR_ADDRESS\")")

if [ ! -z "$LINKED" ]; then
    echo "✅ Identity Registry $IR_ADDRESS is already bound to IRS"
    echo "   No action needed."
    exit 0
fi

echo "⚠️  Identity Registry is NOT bound to IRS"
echo ""

# Confirm with user
read -p "Bind $IR_ADDRESS to IRS? (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
    echo "❌ Binding cancelled"
    exit 0
fi

echo ""
echo "📝 Binding Identity Registry to IRS..."
echo "   IR: $IR_ADDRESS"
echo "   IRS: $IDENTITY_REGISTRY_STORAGE"
echo ""

# Execute binding (must be run by IRS owner)
TX_HASH=$(zigchaind tx wasm execute $IDENTITY_REGISTRY_STORAGE \
  "{
    \"bind_identity_registry\": {
      \"registry\": \"$IR_ADDRESS\"
    }
  }" \
  --from owner \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json | jq -r '.txhash')

if [ -z "$TX_HASH" ]; then
    echo "❌ Error: Failed to submit transaction"
    exit 1
fi

echo "✅ Transaction submitted: $TX_HASH"
echo "   Waiting 6 seconds for confirmation..."
sleep 6

# Verify transaction
TX_CODE=$(zigchaind query tx $TX_HASH --node $NODE -o json | jq -r '.code')

if [ "$TX_CODE" != "0" ]; then
    echo "❌ Transaction failed with code $TX_CODE"
    zigchaind query tx $TX_HASH --node $NODE -o json | jq -r '.raw_log'
    exit 1
fi

echo ""
echo "✅ Successfully bound Identity Registry to IRS!"
echo ""

# Show all linked registries
echo "📋 All linked registries in IRS:"
zigchaind query wasm contract-state smart $IDENTITY_REGISTRY_STORAGE \
  '{"linked_registries":{}}' \
  --node $NODE \
  -o json | jq '.data.registries'

echo ""
echo "🎉 Done! Asset $ASSET_ID IR is now bound to IRS"
