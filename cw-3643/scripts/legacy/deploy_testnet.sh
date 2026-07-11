#!/bin/bash

# T-REX Factory Testnet Deployment Script
# This script deploys all contracts and sets up the factory on ZigChain testnet

set -e

# Color output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}T-REX Factory Testnet Deployment${NC}"
echo -e "${BLUE}========================================${NC}"

# Configuration
WALLET="${WALLET:-your-wallet-name}"
NODE="${NODE:-https://rpc.zigchain.xyz:443}"
CHAIN_ID="${CHAIN_ID:-zigchain-1}"
GAS_PRICES="${GAS_PRICES:-0.025uzigc}"
GAS_ADJUSTMENT="${GAS_ADJUSTMENT:-1.3}"

echo -e "\n${YELLOW}Configuration:${NC}"
echo "Wallet: $WALLET"
echo "Node: $NODE"
echo "Chain ID: $CHAIN_ID"
echo "Gas Prices: $GAS_PRICES"

# Check if wallet exists
if [ "$WALLET" = "your-wallet-name" ]; then
    echo -e "\n${RED}ERROR: Please set WALLET environment variable${NC}"
    echo "Example: export WALLET=my-wallet"
    exit 1
fi

# Check wallet balance
echo -e "\n${YELLOW}Checking wallet balance...${NC}"
BALANCE=$(zigchaind query bank balances $(zigchaind keys show $WALLET -a) --node $NODE -o json 2>/dev/null | jq -r '.balances[0].amount' || echo "0")
echo "Balance: $BALANCE uzigc"

if [ "$BALANCE" = "0" ] || [ -z "$BALANCE" ]; then
    echo -e "${RED}WARNING: Wallet has no balance!${NC}"
    echo "Please fund your wallet before continuing."
    read -p "Press Enter to continue anyway or Ctrl+C to abort..."
fi

# Function to store contract
store_contract() {
    local contract_name=$1
    local wasm_file=$2
    
    echo -e "\n${GREEN}Storing $contract_name...${NC}"
    
    TX_HASH=$(zigchaind tx wasm store "$wasm_file" \
        --from $WALLET \
        --node $NODE \
        --chain-id $CHAIN_ID \
        --gas auto \
        --gas-adjustment $GAS_ADJUSTMENT \
        --gas-prices $GAS_PRICES \
        --yes \
        -o json | jq -r '.txhash')
    
    echo "Transaction hash: $TX_HASH"
    echo "Waiting for transaction to be included in block..."
    sleep 6
    
    CODE_ID=$(zigchaind query tx $TX_HASH --node $NODE -o json | jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')
    
    if [ -z "$CODE_ID" ] || [ "$CODE_ID" = "null" ]; then
        echo -e "${RED}Failed to get code ID for $contract_name${NC}"
        exit 1
    fi
    
    echo -e "${GREEN}✓ $contract_name stored with code ID: $CODE_ID${NC}"
    echo "$CODE_ID"
}

# Store all contracts
echo -e "\n${BLUE}========================================${NC}"
echo -e "${BLUE}Step 1: Storing Contracts${NC}"
echo -e "${BLUE}========================================${NC}"

CTR_CODE_ID=$(store_contract "ClaimTopicsRegistry" "artifacts/claim_topics_registry.wasm")
export CTR_CODE_ID

TIR_CODE_ID=$(store_contract "TrustedIssuersRegistry" "artifacts/trusted_issuers_registry.wasm")
export TIR_CODE_ID

COMPLIANCE_CODE_ID=$(store_contract "Compliance" "artifacts/compliance_contract.wasm")
export COMPLIANCE_CODE_ID

TOKEN_CODE_ID=$(store_contract "Token" "artifacts/cw3643_token.wasm")
export TOKEN_CODE_ID

IR_CODE_ID=$(store_contract "IdentityRegistry" "artifacts/identity_registry.wasm")
export IR_CODE_ID

ONCHAINID_CODE_ID=$(store_contract "OnChainID" "artifacts/onchainid.wasm")
export ONCHAINID_CODE_ID

FACTORY_CODE_ID=$(store_contract "Factory" "artifacts/trex_factory.wasm")
export FACTORY_CODE_ID

# Save code IDs
echo -e "\n${YELLOW}Saving code IDs to deployment_addresses.env...${NC}"
cat > deployment_addresses.env << EOF
# T-REX Factory Deployment - $(date)
export CTR_CODE_ID=$CTR_CODE_ID
export TIR_CODE_ID=$TIR_CODE_ID
export COMPLIANCE_CODE_ID=$COMPLIANCE_CODE_ID
export TOKEN_CODE_ID=$TOKEN_CODE_ID
export IR_CODE_ID=$IR_CODE_ID
export ONCHAINID_CODE_ID=$ONCHAINID_CODE_ID
export FACTORY_CODE_ID=$FACTORY_CODE_ID
EOF

echo -e "${GREEN}✓ Code IDs saved${NC}"

# Deploy IdentityRegistry
echo -e "\n${BLUE}========================================${NC}"
echo -e "${BLUE}Step 2: Deploying IdentityRegistry${NC}"
echo -e "${BLUE}========================================${NC}"

WALLET_ADDR=$(zigchaind keys show $WALLET -a)

echo "Instantiating IdentityRegistry..."
TX_HASH=$(zigchaind tx wasm instantiate $IR_CODE_ID \
    "{\"owner\":\"$WALLET_ADDR\",\"onchainid_code_id\":$ONCHAINID_CODE_ID}" \
    --from $WALLET \
    --label "TREX-IdentityRegistry" \
    --admin $WALLET_ADDR \
    --node $NODE \
    --chain-id $CHAIN_ID \
    --gas auto \
    --gas-adjustment $GAS_ADJUSTMENT \
    --gas-prices $GAS_PRICES \
    --yes \
    -o json | jq -r '.txhash')

echo "Transaction hash: $TX_HASH"
sleep 6

IDENTITY_REGISTRY=$(zigchaind query tx $TX_HASH --node $NODE -o json | jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')

if [ -z "$IDENTITY_REGISTRY" ] || [ "$IDENTITY_REGISTRY" = "null" ]; then
    echo -e "${RED}Failed to instantiate IdentityRegistry${NC}"
    exit 1
fi

echo -e "${GREEN}✓ IdentityRegistry deployed at: $IDENTITY_REGISTRY${NC}"
export IDENTITY_REGISTRY

# Deploy Factory
echo -e "\n${BLUE}========================================${NC}"
echo -e "${BLUE}Step 3: Deploying Factory${NC}"
echo -e "${BLUE}========================================${NC}"

echo "Instantiating Factory..."
TX_HASH=$(zigchaind tx wasm instantiate $FACTORY_CODE_ID \
    "{\"token_code_id\":$TOKEN_CODE_ID,\"ctr_code_id\":$CTR_CODE_ID,\"tir_code_id\":$TIR_CODE_ID,\"compliance_code_id\":$COMPLIANCE_CODE_ID,\"identity_registry\":\"$IDENTITY_REGISTRY\",\"default_owner\":\"$WALLET_ADDR\",\"default_issuer\":\"$WALLET_ADDR\",\"default_controller\":\"$WALLET_ADDR\"}" \
    --from $WALLET \
    --label "TREX-Factory-v1" \
    --admin $WALLET_ADDR \
    --node $NODE \
    --chain-id $CHAIN_ID \
    --gas auto \
    --gas-adjustment $GAS_ADJUSTMENT \
    --gas-prices $GAS_PRICES \
    --yes \
    -o json | jq -r '.txhash')

echo "Transaction hash: $TX_HASH"
sleep 6

FACTORY_ADDRESS=$(zigchaind query tx $TX_HASH --node $NODE -o json | jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')

if [ -z "$FACTORY_ADDRESS" ] || [ "$FACTORY_ADDRESS" = "null" ]; then
    echo -e "${RED}Failed to instantiate Factory${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Factory deployed at: $FACTORY_ADDRESS${NC}"
export FACTORY_ADDRESS

# Append addresses to env file
cat >> deployment_addresses.env << EOF
export IDENTITY_REGISTRY=$IDENTITY_REGISTRY
export FACTORY_ADDRESS=$FACTORY_ADDRESS
export WALLET_ADDR=$WALLET_ADDR
EOF

# Verify deployment
echo -e "\n${BLUE}========================================${NC}"
echo -e "${BLUE}Step 4: Verifying Deployment${NC}"
echo -e "${BLUE}========================================${NC}"

echo "Querying factory config..."
CONFIG=$(zigchaind query wasm contract-state smart $FACTORY_ADDRESS '{"config":{}}' --node $NODE -o json)

echo -e "\n${GREEN}Factory Configuration:${NC}"
echo "$CONFIG" | jq

# Summary
echo -e "\n${BLUE}========================================${NC}"
echo -e "${BLUE}Deployment Complete!${NC}"
echo -e "${BLUE}========================================${NC}"

echo -e "\n${GREEN}Contract Addresses:${NC}"
echo "Identity Registry: $IDENTITY_REGISTRY"
echo "Factory: $FACTORY_ADDRESS"

echo -e "\n${GREEN}Code IDs:${NC}"
echo "ClaimTopicsRegistry: $CTR_CODE_ID"
echo "TrustedIssuersRegistry: $TIR_CODE_ID"
echo "Compliance: $COMPLIANCE_CODE_ID"
echo "Token: $TOKEN_CODE_ID"
echo "IdentityRegistry: $IR_CODE_ID"
echo "OnChainID: $ONCHAINID_CODE_ID"
echo "Factory: $FACTORY_CODE_ID"

echo -e "\n${YELLOW}All deployment details saved to: deployment_addresses.env${NC}"
echo -e "${YELLOW}Source this file in your terminal: source deployment_addresses.env${NC}"

echo -e "\n${GREEN}Next steps:${NC}"
echo "1. Create your first asset token:"
echo "   zigchaind tx wasm execute $FACTORY_ADDRESS '{\"create_token\":{...}}' --from $WALLET ..."
echo ""
echo "2. See example token creation in: DEPLOYMENT_GUIDE.md"
echo ""
echo "3. Integrate with frontend using addresses above"

echo -e "\n${GREEN}✅ All done!${NC}"
