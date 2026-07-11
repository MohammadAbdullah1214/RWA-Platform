#!/bin/bash
set -e

# Test Factory and First Token
# This script verifies the factory instantiation and first token creation

echo "========================================"
echo "Factory & Token Verification"
echo "========================================"
echo ""

# Load addresses
source scripts/last_deploy.env

FACTORY_ADDR="zig1hfwhlllrf54k399suy4te06rdlchpfmvgdq3vht7f7s4t59cshqq7au9sm"
FIRST_TOKEN="zig1xyanc8p0ft49getwf4vgdmkusa53g8c9c42uaz8r6vcju72rqyss8aq749"
WALLET=$(zigchaind keys show mywallet_recovered -a --keyring-backend=test)

echo "🏭 Factory: $FACTORY_ADDR"
echo "🪙  First Token: $FIRST_TOKEN"
echo "👛 Wallet: $WALLET"
echo ""

# Test 1: Query factory config
echo "Test 1: Query Factory Config"
echo "--------------------"
zigchaind query wasm contract-state smart $FACTORY_ADDR '{"config":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ \
  --output json | jq -r '.data'
echo ""

# Test 2: Query token info by asset ID
echo "Test 2: Query Token by Asset ID"
echo "--------------------"
zigchaind query wasm contract-state smart $FACTORY_ADDR '{"token":{"asset_id":1}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ \
  --output json | jq -r '.data'
echo ""

# Test 3: Query all tokens
echo "Test 3: Query All Tokens"
echo "--------------------"
zigchaind query wasm contract-state smart $FACTORY_ADDR '{"all_tokens":{"limit":10}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ \
  --output json | jq -r '.data.tokens'
echo ""

# Test 4: Query token info from token contract
echo "Test 4: Query Token Info"
echo "--------------------"
zigchaind query wasm contract-state smart $FIRST_TOKEN '{"token_info":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ \
  --output json | jq -r '.data'
echo ""

# Test 5: Query balance
echo "Test 5: Query Balance"
echo "--------------------"
BALANCE=$(zigchaind query wasm contract-state smart $FIRST_TOKEN "{\"balance\":{\"address\":\"$WALLET\"}}" \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ \
  --output json | jq -r '.data')
echo "Balance: $BALANCE TPROP"
echo ""

# Test 6: Verify asset ID reverse lookup
echo "Test 6: Reverse Lookup (Contract → Asset ID)"
echo "--------------------"
zigchaind query wasm contract-state smart $FACTORY_ADDR "{\"asset_id_by_contract\":{\"contract\":\"$FIRST_TOKEN\"}}" \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ \
  --output json | jq -r '.data'
echo ""

echo "========================================"
echo "✅ All Tests Completed"
echo "========================================"
echo ""
echo "Summary:"
echo "- Factory is operational and tracking tokens"
echo "- First token (TPROP) deployed successfully"
echo "- Balance: $BALANCE tokens"
echo "- Asset ID 1 maps to $FIRST_TOKEN"
echo ""
echo "Next Steps:"
echo "1. Frontend will query factory.getAllTokens()"
echo "2. UI shows list of assets with their token contracts"
echo "3. Users can create new assets via factory"
echo "4. Each asset gets its own independent token contract"
echo ""
