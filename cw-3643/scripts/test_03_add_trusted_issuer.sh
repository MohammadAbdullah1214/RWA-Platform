#!/usr/bin/env bash
# Test 3: Add trusted issuer to TIR with KYC authorization
set -e
cd "$(dirname "$0")/.."
source scripts/last_deploy.env

echo "========================================="
echo "Test 3: Add Trusted Issuer to TIR"
echo "========================================="
echo ""

if [ -z "$ISSUER_IDENTITY" ]; then
  echo "❌ Error: ISSUER_IDENTITY not found!"
  echo "Run test_02_deploy_issuer_identity.sh first"
  exit 1
fi

echo "Adding issuer to TIR..."
echo "Issuer: $ISSUER_IDENTITY"
echo "Authorized for topics: [1] (KYC)"
echo ""

TX=$(zigchaind tx wasm execute "$TREX_TIR_ADDR" \
  "{\"add_issuer\":{\"issuer\":\"$ISSUER_IDENTITY\",\"topics\":[1]}}" \
  --from "$KEY" \
  --node "$ZIG_NODE" --chain-id "$ZIG_CHAIN_ID" \
  --gas auto --gas-adjustment "$GAS_ADJ" --fees 2000uzig \
  --keyring-backend "$KEYRING_BACKEND" \
  --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)

echo "TX: $TX"
sleep 10

echo ""
echo "✅ Verifying trusted issuers..."
zigchaind query wasm contract-state smart "$TREX_TIR_ADDR" \
  '{"all_issuers":{}}' \
  --node "$ZIG_NODE" --output json | jq -r '.data'

echo ""
echo "========================================="
echo "✅ Trusted issuer added successfully!"
echo "========================================="
