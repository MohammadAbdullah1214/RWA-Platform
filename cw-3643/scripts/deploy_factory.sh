#!/usr/bin/env bash
# Deploy TREX Factory Contract
# This script deploys the factory and creates the first token

set -e

# Load configuration
source scripts/last_deploy.env

echo "=========================================="
echo "  TREX Factory Deployment"
echo "  Network: $ZIG_CHAIN_ID"
echo "=========================================="
echo ""

# Configuration
KEY=${KEY:-"mywallet_recovered"}
ZIG_NODE=${ZIG_NODE:-"https://public-zigchain-testnet-rpc.numia.xyz/"}
ZIG_CHAIN_ID=${ZIG_CHAIN_ID:-"zig-test-2"}
KEYRING_BACKEND=${KEYRING_BACKEND:-"test"}
GAS_ADJ=${GAS_ADJ:-"1.5"}

# Get wallet address
WALLET_ADDR=$(zigchaind keys show $KEY -a --keyring-backend=$KEYRING_BACKEND)

echo "📋 Using existing contracts:"
echo "  Token Code ID: $TOKEN_CODE_ID"
echo "  Identity Registry: $IR_ADDR"
echo "  Compliance: $COMPLIANCE_ADDR"
echo "  Deployer: $WALLET_ADDR"
echo ""

# Step 1: Upload Factory Contract
echo "1️⃣  Uploading TREX Factory contract..."
TX_UPLOAD=$(zigchaind tx wasm store artifacts/trex_factory.wasm \
    --from $KEY \
    --node $ZIG_NODE \
    --chain-id $ZIG_CHAIN_ID \
    --gas auto \
    --gas-adjustment $GAS_ADJ \
    --fees 5000uzig \
    --keyring-backend $KEYRING_BACKEND \
    --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)

echo "   TX: $TX_UPLOAD"
echo "   Waiting for confirmation..."
sleep 8

FACTORY_CODE_ID=$(zigchaind query tx --type=hash "$TX_UPLOAD" --node "$ZIG_NODE" --output json 2>/dev/null | \
    jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value' || echo "")

if [ -z "$FACTORY_CODE_ID" ]; then
    echo "   ❌ Failed to get factory code_id"
    exit 1
fi

echo "   ✅ Factory Code ID: $FACTORY_CODE_ID"
echo ""

# Step 2: Instantiate Factory
echo "2️⃣  Instantiating TREX Factory..."
INIT_FACTORY=$(cat <<EOF
{
  "token_code_id": $TOKEN_CODE_ID,
  "identity_registry": "$IR_ADDR",
  "compliance": "$COMPLIANCE_ADDR",
  "default_owner": "$WALLET_ADDR",
  "default_issuer": "$WALLET_ADDR",
  "default_controller": "$WALLET_ADDR"
}
EOF
)

TX_INSTANTIATE=$(zigchaind tx wasm instantiate $FACTORY_CODE_ID "$INIT_FACTORY" \
    --from $KEY \
    --label "TREX-Factory-v1" \
    --node $ZIG_NODE \
    --chain-id $ZIG_CHAIN_ID \
    --gas auto \
    --gas-adjustment $GAS_ADJ \
    --fees 3000uzig \
    --keyring-backend $KEYRING_BACKEND \
    --admin $WALLET_ADDR \
    --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)

echo "   TX: $TX_INSTANTIATE"
echo "   Waiting for confirmation..."
sleep 10

FACTORY_ADDR=$(zigchaind query tx --type=hash "$TX_INSTANTIATE" --node "$ZIG_NODE" --output json 2>/dev/null | \
    jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value' || echo "")

if [ -z "$FACTORY_ADDR" ]; then
    echo "   ❌ Failed to get factory address"
    exit 1
fi

echo "   ✅ Factory Address: $FACTORY_ADDR"
echo ""

# Save to deployment file
cat >> scripts/last_deploy.env <<EOF

# TREX Factory (deployed $(date))
FACTORY_CODE_ID=$FACTORY_CODE_ID
FACTORY_ADDR=$FACTORY_ADDR
EOF

echo "=========================================="
echo "  ✅ Deployment Complete!"
echo "=========================================="
echo ""
echo "Factory Address: $FACTORY_ADDR"
echo "Factory Code ID: $FACTORY_CODE_ID"
echo ""
echo "Next steps:"
echo "1. Create your first asset token:"
echo "   ./scripts/create_asset_token.sh"
echo ""
echo "2. Or use the factory directly:"
echo "   zigchaind tx wasm execute $FACTORY_ADDR '{\"create_token\":{...}}' --from $KEY"
echo ""
