#!/usr/bin/env bash
# Test 5: Register investor in Identity Registry
set -e
cd "$(dirname "$0")/.."
source scripts/last_deploy.env

echo "========================================="
echo "Test 5: Register Investor in IR"
echo "========================================="
echo ""

if [ -z "$INVESTOR_IDENTITY" ]; then
  echo "❌ Error: INVESTOR_IDENTITY not found!"
  echo "Run test_04_create_investor_identity.sh first"
  exit 1
fi

echo "Registering investor wallet with identity..."
echo "Wallet: $DEPLOYER_ADDR"
echo "Identity: $INVESTOR_IDENTITY"
echo "Country: US"
echo ""

TX=$(zigchaind tx wasm execute "$TREX_IR_ADDR" \
  "{\"register_identity\":{\"wallet\":\"$DEPLOYER_ADDR\",\"identity_addr\":\"$INVESTOR_IDENTITY\",\"country\":\"US\"}}" \
  --from "$KEY" \
  --node "$ZIG_NODE" --chain-id "$ZIG_CHAIN_ID" \
  --gas auto --gas-adjustment "$GAS_ADJ" --fees 2500uzig \
  --keyring-backend "$KEYRING_BACKEND" \
  --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)

echo "TX: $TX"
sleep 10

echo ""
echo "✅ Verifying registration..."
zigchaind query wasm contract-state smart "$TREX_IR_ADDR" \
  "{\"identity\":{\"wallet\":\"$DEPLOYER_ADDR\"}}" \
  --node "$ZIG_NODE" --output json | jq -r '.data'

echo ""
echo "========================================="
echo "✅ Investor registered successfully!"
echo "========================================="
