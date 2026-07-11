#!/bin/bash
# Quick deployment with IR-IRS binding

set -e

NODE="https://public-zigchain-testnet-rpc.numia.xyz/"
CHAIN_ID="zig-test-2"
PASSWORD='$#@#N!L*'
OWNER="zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"
ASSET1_ISSUER="zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j"
KYC_PROVIDER="zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"
AML_PROVIDER="zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq"

# Code IDs
ONCHAINID_CODE_ID=1904
CTR_CODE_ID=1905
TIR_CODE_ID=1906
COMPLIANCE_CODE_ID=1907
TOKEN_CODE_ID=1908
IRS_CODE_ID=1909
IR_CODE_ID=1913
FACTORY_CODE_ID=1912

echo "=== Deploying IRS ==="
TXHASH=$(echo "$PASSWORD" | zigchaind tx wasm instantiate $IRS_CODE_ID \
  '{"owner":"'$OWNER'"}' \
  --from owner \
  --label "IRS-Final" \
  --admin "$OWNER" \
  --chain-id "$CHAIN_ID" \
  --gas-prices 0.025uzig \
  --gas auto \
  --gas-adjustment 1.3 \
  --node "$NODE" \
  -y -o json | jq -r '.txhash')
echo "TX: $TXHASH"
sleep 10

IRS_ADDRESS=$(zigchaind query tx $TXHASH --node "$NODE" -o json 2>/dev/null | jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address" or .key=="contract_address") | .value' | head -1)

if [ -z "$IRS_ADDRESS" ] || [ "$IRS_ADDRESS" = "null" ]; then
  echo "Failed to get IRS address, trying alternate method..."
  IRS_ADDRESS=$(zigchaind query tx $TXHASH --node "$NODE" -o json 2>/dev/null | jq -r '.logs[0].events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
fi

echo "IRS: $IRS_ADDRESS"

if [ -z "$IRS_ADDRESS" ] || [ "$IRS_ADDRESS" = "null" ]; then
  echo "ERROR: Could not extract IRS address"
  exit 1
fi

echo ""
echo "=== Deploying Factory ==="
TXHASH=$(echo "$PASSWORD" | zigchaind tx wasm instantiate $FACTORY_CODE_ID \
  '{
    "token_code_id": '$TOKEN_CODE_ID',
    "ctr_code_id": '$CTR_CODE_ID',
    "tir_code_id": '$TIR_CODE_ID',
    "compliance_code_id": '$COMPLIANCE_CODE_ID',
    "ir_code_id": '$IR_CODE_ID',
    "identity_registry_storage": "'$IRS_ADDRESS'",
    "onchainid_code_id": '$ONCHAINID_CODE_ID',
    "default_owner": "'$OWNER'",
    "default_issuer": "'$OWNER'",
    "default_controller": "'$OWNER'"
  }' \
  --from owner \
  --label "Factory-Final" \
  --admin "$OWNER" \
  --chain-id "$CHAIN_ID" \
  --gas-prices 0.025uzig \
  --gas auto \
  --gas-adjustment 1.3 \
  --node "$NODE" \
  -y -o json | jq -r '.txhash')
echo "TX: $TXHASH"
sleep 10

FACTORY_ADDRESS=$(zigchaind query tx $TXHASH --node "$NODE" -o json 2>/dev/null | jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address" or .key=="contract_address") | .value' | head -1)

if [ -z "$FACTORY_ADDRESS" ] || [ "$FACTORY_ADDRESS" = "null" ]; then
  echo "Failed to get Factory address, trying alternate method..."
  FACTORY_ADDRESS=$(zigchaind query tx $TXHASH --node "$NODE" -o json 2>/dev/null | jq -r '.logs[0].events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
fi

echo "Factory: $FACTORY_ADDRESS"

if [ -z "$FACTORY_ADDRESS" ] || [ "$FACTORY_ADDRESS" = "null" ]; then
  echo "ERROR: Could not extract Factory address"
  exit 1
fi

echo ""
echo "=== Creating Token ==="
TXHASH=$(echo "$PASSWORD" | zigchaind tx wasm execute "$FACTORY_ADDRESS" \
  '{
    "create_token": {
      "reference_id": "TEST-001",
      "name": "TestToken",
      "symbol": "TEST",
      "decimals": 6,
      "description": "Test token",
      "legal_owner": "'$ASSET1_ISSUER'",
      "metadata": "{}",
      "initial_supply": "1000000000",
      "initial_holder": "'$OWNER'",
      "minting_cap": "10000000000",
      "claim_details": {
        "claim_topics": [1, 2],
        "issuers": ["'$KYC_PROVIDER'", "'$AML_PROVIDER'"],
        "issuer_claims": [[1], [2]]
      }
    }
  }' \
  --from owner \
  --node "$NODE" \
  --chain-id "$CHAIN_ID" \
  --gas 2000000 \
  --gas-prices 0.025uzig \
  --yes \
  -o json | jq -r '.txhash')
echo "TX: $TXHASH"
sleep 12

echo ""
echo "=== Checking Token Creation ==="
zigchaind query tx $TXHASH --node "$NODE" -o json | jq '{code: .code, raw_log: .raw_log}' | head -20

if zigchaind query tx $TXHASH --node "$NODE" -o json | jq '.code' | grep -q "^0$"; then
  echo "✓ Token created successfully!"
  
  echo ""
  echo "=== Getting Token Info ==="
  TOKEN_INFO=$(zigchaind query wasm contract-state smart "$FACTORY_ADDRESS" '{"token":{"asset_id":1}}' --node "$NODE" -o json)
  TOKEN_ADDRESS=$(echo "$TOKEN_INFO" | jq -r '.data.contract_address')
  IR_ADDRESS=$(echo "$TOKEN_INFO" | jq -r '.data.identity_registry')
  
  echo "Token: $TOKEN_ADDRESS"
  echo "IR: $IR_ADDRESS"
  
  echo ""
  echo "=== Binding IR to IRS ==="
  TXHASH=$(echo "$PASSWORD" | zigchaind tx wasm execute "$IRS_ADDRESS" \
    '{
      "bind_identity_registry": {
        "registry": "'$IR_ADDRESS'"
      }
    }' \
    --from owner \
    --node "$NODE" \
    --chain-id "$CHAIN_ID" \
    --gas auto \
    --gas-adjustment 1.3 \
    --gas-prices 0.025uzig \
    --yes \
    -o json | jq -r '.txhash')
  echo "TX: $TXHASH"
  sleep 8
  
  echo ""
  echo "=== Verifying IRS Linked Registries ==="
  zigchaind query wasm contract-state smart "$IRS_ADDRESS" '{"linked_registries":{}}' --node "$NODE" -o json | jq '.data'
  
  echo ""
  echo "=== DEPLOYMENT COMPLETE ==="
  echo "IRS: $IRS_ADDRESS"
  echo "Factory: $FACTORY_ADDRESS"
  echo "Token: $TOKEN_ADDRESS"
  echo "IR: $IR_ADDRESS"
  
  # Save addresses
  cat > deployment_final.env << EOF
export IRS_ADDRESS="$IRS_ADDRESS"
export FACTORY_ADDRESS="$FACTORY_ADDRESS"
export TOKEN_ADDRESS="$TOKEN_ADDRESS"
export IR_ADDRESS="$IR_ADDRESS"
EOF
  echo "Addresses saved to deployment_final.env"
else
  echo "✗ Token creation failed!"
  exit 1
fi
