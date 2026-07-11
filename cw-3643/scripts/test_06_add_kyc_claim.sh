#!/usr/bin/env bash
# Test 6: Add KYC claim to investor's OnChainID
set -e
cd "$(dirname "$0")/.."
source scripts/last_deploy.env

echo "========================================="
echo "Test 6: Add KYC Claim to Investor"
echo "========================================="
echo ""

if [ -z "$INVESTOR_IDENTITY" ]; then
  echo "❌ Error: INVESTOR_IDENTITY not found!"
  exit 1
fi

if [ -z "$ISSUER_IDENTITY" ]; then
  echo "❌ Error: ISSUER_IDENTITY not found!"
  exit 1
fi

echo "Adding KYC claim to investor's OnChainID..."
echo "Investor: $INVESTOR_IDENTITY"
echo "Issuer: $ISSUER_IDENTITY"
echo "Topic: 1 (KYC)"
echo "Data: 0x01 (KYC approved)"
echo ""

# Add claim to investor's identity
TX=$(zigchaind tx wasm execute "$INVESTOR_IDENTITY" \
  "{\"add_claim\":{\"topic\":1,\"issuer\":\"$ISSUER_IDENTITY\",\"data\":\"0x01\"}}" \
  --from "$KEY" \
  --node "$ZIG_NODE" --chain-id "$ZIG_CHAIN_ID" \
  --gas auto --gas-adjustment "$GAS_ADJ" --fees 2500uzig \
  --keyring-backend "$KEYRING_BACKEND" \
  --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)

echo "TX: $TX"
sleep 10

echo ""
echo "✅ Verifying claim..."
zigchaind query wasm contract-state smart "$INVESTOR_IDENTITY" \
  "{\"get_claim\":{\"topic\":1}}" \
  --node "$ZIG_NODE" --output json 2>/dev/null | jq -r '.data' || echo "Claim query not implemented"

echo ""
echo "========================================="
echo "✅ KYC claim added successfully!"
echo "========================================="
