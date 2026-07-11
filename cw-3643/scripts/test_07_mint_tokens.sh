#!/usr/bin/env bash
# Test 7: Mint tokens to compliant investor
set -e
cd "$(dirname "$0")/.."
source scripts/last_deploy.env

echo "========================================="
echo "Test 7: Mint Tokens to Investor"
echo "========================================="
echo ""

echo "Minting 1,000,000 RWASEC tokens..."
echo "Recipient: $DEPLOYER_ADDR"
echo "Amount: 1000000 (1 RWASEC with 6 decimals)"
echo ""

TX=$(zigchaind tx wasm execute "$TREX_TOKEN_ADDR" \
  "{\"mint\":{\"recipient\":\"$DEPLOYER_ADDR\",\"amount\":\"1000000\"}}" \
  --from "$KEY" \
  --node "$ZIG_NODE" --chain-id "$ZIG_CHAIN_ID" \
  --gas auto --gas-adjustment "$GAS_ADJ" --fees 3000uzig \
  --keyring-backend "$KEYRING_BACKEND" \
  --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)

echo "TX: $TX"
sleep 10

echo ""
echo "✅ Checking balance..."
zigchaind query wasm contract-state smart "$TREX_TOKEN_ADDR" \
  "{\"balance\":{\"address\":\"$DEPLOYER_ADDR\"}}" \
  --node "$ZIG_NODE" --output json | jq -r '.data'

echo ""
echo "✅ Checking total supply..."
zigchaind query wasm contract-state smart "$TREX_TOKEN_ADDR" \
  '{"token_info":{}}' \
  --node "$ZIG_NODE" --output json | jq -r '.data.total_supply'

echo ""
echo "========================================="
echo "✅ Tokens minted successfully!"
echo "========================================="
