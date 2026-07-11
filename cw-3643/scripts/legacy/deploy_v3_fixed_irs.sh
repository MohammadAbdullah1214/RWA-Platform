#!/bin/bash

# Deployment v3 - Fixed IRS notification
# Code IDs with IR notification fix

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}=====================================${NC}"
echo -e "${BLUE}Deployment v3 - Fixed IRS Notification${NC}"
echo -e "${BLUE}=====================================${NC}"

WALLET="controller"
NODE="https://public-zigchain-testnet-rpc.numia.xyz/"
CHAIN_ID="zig-test-2"

# New Code IDs
ONCHAINID_CODE_ID=1890
CTR_CODE_ID=1891
TIR_CODE_ID=1892
COMPLIANCE_CODE_ID=1893
IRS_CODE_ID=1894
FACTORY_CODE_ID=1895
IR_CODE_ID=1889  # Fixed IR with IRS notification

echo -e "\n${YELLOW}Step 1: Deploy Identity Registry Storage (IRS)${NC}"
IRS_INIT='{
  "owner": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"
}'

TXHASH=$(zigchaind tx wasm instantiate $IRS_CODE_ID "$IRS_INIT" \
  --from $WALLET \
  --label "IRS-v3" \
  --admin zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92 \
  --chain-id $CHAIN_ID \
  --gas-prices 0.025uzig \
  --gas auto \
  --gas-adjustment 1.3 \
  --node $NODE \
  -y -o json | jq -r '.txhash')

echo "TX: $TXHASH"
sleep 8

IRS_ADDRESS=$(zigchaind query tx $TXHASH --node $NODE -o json | jq -r '.events[] | select(.type=="_instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
echo -e "${GREEN}IRS Address: $IRS_ADDRESS${NC}"

echo -e "\n${YELLOW}Step 2: Deploy Factory${NC}"
FACTORY_INIT='{
  "owner": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92",
  "onchainid_code_id": '$ONCHAINID_CODE_ID',
  "claim_topics_registry_code_id": '$CTR_CODE_ID',
  "trusted_issuers_registry_code_id": '$TIR_CODE_ID',
  "compliance_contract_code_id": '$COMPLIANCE_CODE_ID',
  "identity_registry_code_id": '$IR_CODE_ID',
  "identity_registry_storage": "'$IRS_ADDRESS'"
}'

TXHASH=$(zigchaind tx wasm instantiate $FACTORY_CODE_ID "$FACTORY_INIT" \
  --from $WALLET \
  --label "TREXFactory-v3" \
  --admin zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92 \
  --chain-id $CHAIN_ID \
  --gas-prices 0.025uzig \
  --gas auto \
  --gas-adjustment 1.3 \
  --node $NODE \
  -y -o json | jq -r '.txhash')

echo "TX: $TXHASH"
sleep 8

FACTORY_ADDRESS=$(zigchaind query tx $TXHASH --node $NODE -o json | jq -r '.events[] | select(.type=="_instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
echo -e "${GREEN}Factory Address: $FACTORY_ADDRESS${NC}"

echo -e "\n${YELLOW}Step 3: Create Test Token${NC}"
TOKEN_INIT='{
  "create_token": {
    "token_name": "TestAsset1",
    "token_symbol": "TST1",
    "token_decimals": 6,
    "token_owner": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92",
    "compliance_modules": [],
    "compliance_settings": []
  }
}'

TXHASH=$(zigchaind tx wasm execute $FACTORY_ADDRESS "$TOKEN_INIT" \
  --from $WALLET \
  --chain-id $CHAIN_ID \
  --gas-prices 0.025uzig \
  --gas auto \
  --gas-adjustment 1.3 \
  --node $NODE \
  -y -o json | jq -r '.txhash')

echo "TX: $TXHASH"
sleep 8

# Get token and IR addresses from events
TX_RESULT=$(zigchaind query tx $TXHASH --node $NODE -o json)
TOKEN_ADDRESS=$(echo "$TX_RESULT" | jq -r '.events[] | select(.type=="wasm-token_created") | .attributes[] | select(.key=="token_address") | .value')
IR_ADDRESS=$(echo "$TX_RESULT" | jq -r '.events[] | select(.type=="wasm-token_created") | .attributes[] | select(.key=="identity_registry") | .value')

echo -e "${GREEN}Token Address: $TOKEN_ADDRESS${NC}"
echo -e "${GREEN}IR Address: $IR_ADDRESS${NC}"

echo -e "\n${YELLOW}Step 4: Verify IRS Linked Registries${NC}"
echo "Querying IRS linked_registries..."
zigchaind query wasm contract-state smart $IRS_ADDRESS '{"linked_registries":{}}' --node $NODE -o json | jq '.data'

echo -e "\n${BLUE}=====================================${NC}"
echo -e "${GREEN}Deployment Complete!${NC}"
echo -e "${BLUE}=====================================${NC}"

cat > deployment_v3.env << EOF
# Deployment v3 - Jan 14, 2026 - Fixed IRS Notification
export IRS_ADDRESS="$IRS_ADDRESS"
export FACTORY_ADDRESS="$FACTORY_ADDRESS"
export TOKEN_ADDRESS="$TOKEN_ADDRESS"
export IR_ADDRESS="$IR_ADDRESS"

# Code IDs
export ONCHAINID_CODE_ID=$ONCHAINID_CODE_ID
export CTR_CODE_ID=$CTR_CODE_ID
export TIR_CODE_ID=$TIR_CODE_ID
export COMPLIANCE_CODE_ID=$COMPLIANCE_CODE_ID
export IRS_CODE_ID=$IRS_CODE_ID
export IR_CODE_ID=$IR_CODE_ID
export FACTORY_CODE_ID=$FACTORY_CODE_ID
EOF

echo -e "\n${GREEN}Addresses saved to deployment_v3.env${NC}"
