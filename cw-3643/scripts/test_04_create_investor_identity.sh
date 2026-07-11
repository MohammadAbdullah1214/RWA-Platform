#!/usr/bin/env bash
# Test 4: Create OnChainID for test investor
set -e
cd "$(dirname "$0")/.."
source scripts/last_deploy.env

echo "========================================="
echo "Test 4: Create Investor OnChainID"
echo "========================================="
echo ""

echo "Instantiating OnChainID for test investor..."
echo "Owner: $DEPLOYER_ADDR"
echo ""

TX=$(zigchaind tx wasm instantiate "$CODE_ONCHAINID" \
  "{\"owner\":\"$DEPLOYER_ADDR\"}" \
  --from "$KEY" --label "Test-Investor-OnChainID" \
  --node "$ZIG_NODE" --chain-id "$ZIG_CHAIN_ID" \
  --gas auto --gas-adjustment "$GAS_ADJ" --fees 3000uzig \
  --keyring-backend "$KEYRING_BACKEND" --admin "$DEPLOYER_ADDR" \
  --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)

echo "TX: $TX"
sleep 12

INVESTOR_IDENTITY=$(zigchaind query tx "$TX" --node "$ZIG_NODE" --output json 2>/dev/null | \
    jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')

echo ""
echo "✅ Investor OnChainID Address: $INVESTOR_IDENTITY"
echo ""

# Save to env
echo "INVESTOR_IDENTITY=$INVESTOR_IDENTITY" >> scripts/last_deploy.env

echo "========================================="
echo "✅ Investor identity created successfully!"
echo "========================================="
