#!/usr/bin/env bash
# Create a new asset token using TREX Factory
# Usage: ./create_asset_token.sh

set -e

# Load configuration
source scripts/last_deploy.env

if [ -z "$FACTORY_ADDR" ]; then
    echo "❌ Factory not deployed. Run ./scripts/deploy_factory.sh first"
    exit 1
fi

echo "=========================================="
echo "  Create New Asset Token"
echo "=========================================="
echo ""

# Get input from user
read -p "Asset Reference ID (e.g., PROP-001): " REFERENCE_ID
read -p "Token Name (e.g., Property Token 001): " TOKEN_NAME
read -p "Token Symbol (e.g., PROP001): " TOKEN_SYMBOL
read -p "Token Decimals [6]: " DECIMALS
DECIMALS=${DECIMALS:-6}
read -p "Asset Description: " DESCRIPTION
read -p "Legal Owner Address [$OWNER]: " LEGAL_OWNER
LEGAL_OWNER=${LEGAL_OWNER:-$OWNER}
read -p "Asset Type (real-estate/commodity/equity/debt/art/intellectual-property) [real-estate]: " ASSET_TYPE
ASSET_TYPE=${ASSET_TYPE:-real-estate}
read -p "Asset Location: " LOCATION
read -p "Underlying Value (USD): " VALUE
read -p "Initial Supply (optional, press enter to skip): " INITIAL_SUPPLY

# Build metadata JSON
METADATA=$(cat <<EOF
{
  "name": "$TOKEN_NAME",
  "type": "$ASSET_TYPE",
  "location": "$LOCATION",
  "underlyingValue": $VALUE,
  "currency": "USD"
}
EOF
)

# Build create_token message
if [ -z "$INITIAL_SUPPLY" ]; then
    CREATE_MSG=$(cat <<EOF
{
  "create_token": {
    "reference_id": "$REFERENCE_ID",
    "name": "$TOKEN_NAME",
    "symbol": "$TOKEN_SYMBOL",
    "decimals": $DECIMALS,
    "description": "$DESCRIPTION",
    "legal_owner": "$LEGAL_OWNER",
    "metadata": "$(echo "$METADATA" | tr -d '\n' | sed 's/"/\\"/g')"
  }
}
EOF
)
else
    CREATE_MSG=$(cat <<EOF
{
  "create_token": {
    "reference_id": "$REFERENCE_ID",
    "name": "$TOKEN_NAME",
    "symbol": "$TOKEN_SYMBOL",
    "decimals": $DECIMALS,
    "description": "$DESCRIPTION",
    "legal_owner": "$LEGAL_OWNER",
    "metadata": "$(echo "$METADATA" | tr -d '\n' | sed 's/"/\\"/g')",
    "initial_supply": "$INITIAL_SUPPLY",
    "initial_holder": "$OWNER"
  }
}
EOF
)
fi

echo ""
echo "Creating token..."
echo ""

# Execute create_token
KEY=${KEY:-"mywallet_recovered"}
ZIG_NODE=${ZIG_NODE:-"https://public-zigchain-testnet-rpc.numia.xyz/"}
ZIG_CHAIN_ID=${ZIG_CHAIN_ID:-"zig-test-2"}
KEYRING_BACKEND=${KEYRING_BACKEND:-"test"}
GAS_ADJ=${GAS_ADJ:-"1.5"}

TX_CREATE=$(zigchaind tx wasm execute $FACTORY_ADDR "$CREATE_MSG" \
    --from $KEY \
    --node $ZIG_NODE \
    --chain-id $ZIG_CHAIN_ID \
    --gas auto \
    --gas-adjustment $GAS_ADJ \
    --fees 5000uzig \
    --keyring-backend $KEYRING_BACKEND \
    --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)

echo "TX: $TX_CREATE"
echo "Waiting for confirmation..."
sleep 12

# Query the token info
echo ""
echo "Querying created token..."

# Get asset_id from events
ASSET_ID=$(zigchaind query tx "$TX_CREATE" --node "$ZIG_NODE" --output json 2>/dev/null | \
    jq -r '.events[] | select(.type=="wasm") | .attributes[] | select(.key=="asset_id") | .value')

if [ -z "$ASSET_ID" ]; then
    echo "❌ Failed to get asset_id from transaction"
    exit 1
fi

# Query token info from factory
TOKEN_INFO=$(zigchaind query wasm contract-state smart $FACTORY_ADDR \
    "{\"token\":{\"asset_id\":$ASSET_ID}}" \
    --node $ZIG_NODE --output json 2>/dev/null)

TOKEN_ADDR=$(echo "$TOKEN_INFO" | jq -r '.data.contract_address')

echo ""
echo "=========================================="
echo "  ✅ Token Created Successfully!"
echo "=========================================="
echo ""
echo "Asset ID: $ASSET_ID"
echo "Token Contract: $TOKEN_ADDR"
echo "Token Name: $TOKEN_NAME"
echo "Token Symbol: $TOKEN_SYMBOL"
echo "Reference ID: $REFERENCE_ID"
echo ""
echo "You can now:"
echo "1. Mint tokens: zigchaind tx wasm execute $TOKEN_ADDR '{\"mint\":{\"recipient\":\"...\",\"amount\":\"1000000\"}}' --from $KEY"
echo "2. Transfer tokens: zigchaind tx wasm execute $TOKEN_ADDR '{\"transfer\":{\"recipient\":\"...\",\"amount\":\"100\"}}' --from $KEY"
echo "3. Query balance: zigchaind query wasm contract-state smart $TOKEN_ADDR '{\"balance\":{\"address\":\"...\"}}' --node $ZIG_NODE"
echo ""
