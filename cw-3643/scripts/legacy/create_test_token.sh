#!/bin/bash

# Example script to create a token after factory is deployed
# Make sure to source deployment_addresses.env first: source deployment_addresses.env

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

if [ -z "$FACTORY_ADDRESS" ]; then
    echo -e "${YELLOW}Loading deployment addresses...${NC}"
    source deployment_addresses.env
fi

WALLET="${WALLET:-your-wallet-name}"
NODE="${NODE:-https://rpc.zigchain.xyz:443}"
CHAIN_ID="${CHAIN_ID:-zigchain-1}"
GAS_PRICES="${GAS_PRICES:-0.025uzigc}"

echo -e "${BLUE}Creating Test Asset Token${NC}"
echo "Factory: $FACTORY_ADDRESS"
echo "Wallet: $WALLET"

# Example: Real Estate Token with KYC + AML requirements
echo -e "\n${YELLOW}Creating Manhattan Apartment Complex token...${NC}"

zigchaind tx wasm execute $FACTORY_ADDRESS \
  '{
    "create_token": {
      "reference_id": "PROP-001",
      "name": "Manhattan Apartment Complex",
      "symbol": "MAC",
      "decimals": 6,
      "description": "Tokenized ownership of Manhattan property at 123 Park Ave",
      "legal_owner": "'$WALLET_ADDR'",
      "metadata": "{\"address\": \"123 Park Ave, NY\", \"valuation\": \"$50M\", \"units\": 100}",
      "initial_supply": null,
      "initial_holder": null,
      "claim_details": {
        "claim_topics": [1, 2],
        "issuers": [
          "'$WALLET_ADDR'"
        ],
        "issuer_claims": [
          [1, 2]
        ]
      }
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment 1.5 \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json | jq

sleep 6

echo -e "\n${GREEN}Querying token info...${NC}"
zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":1}}' \
  --node $NODE \
  -o json | jq

echo -e "\n${GREEN}✅ Token created successfully!${NC}"
