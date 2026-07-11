#!/usr/bin/env bash
# Test 1: Set up required claim topics (KYC, AML, etc.)
set -e
cd "$(dirname "$0")/.."
source scripts/last_deploy.env

echo "========================================="
echo "Test 1: Set Required Claim Topics"
echo "========================================="
echo ""

# KYC = topic 1, AML = topic 2, AccreditedInvestor = topic 3
echo "Setting required claim topics on CTR..."
echo "Required topics: [1] (KYC only for initial test)"
echo ""

TX=$(zigchaind tx wasm execute "$TREX_CTR_ADDR" \
  '{"set_required_topics":{"topics":[1]}}' \
  --from "$KEY" \
  --node "$ZIG_NODE" --chain-id "$ZIG_CHAIN_ID" \
  --gas auto --gas-adjustment "$GAS_ADJ" --fees 2000uzig \
  --keyring-backend "$KEYRING_BACKEND" \
  --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)

echo "TX: $TX"
sleep 10

echo ""
echo "✅ Verifying claim topics..."
zigchaind query wasm contract-state smart "$TREX_CTR_ADDR" \
  '{"required_topics":{}}' \
  --node "$ZIG_NODE" --output json | jq -r '.data'

echo ""
echo "========================================="
echo "✅ Claim topics configured successfully!"
echo "========================================="
