#!/bin/bash
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Network Configuration
NODE="${NODE:-https://public-zigchain-testnet-rpc.numia.xyz/}"
CHAIN_ID="${CHAIN_ID:-zig-test-2}"
GAS_PRICES="${GAS_PRICES:-0.025uzig}"
GAS_ADJUSTMENT="${GAS_ADJUSTMENT:-1.3}"
WALLET="${WALLET:-owner}"
WALLET_PASSWORD="${WALLET_PASSWORD:-\$#@#N!L*}"

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}   T-REX Contract Storage Script${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""
echo -e "${YELLOW}Network:${NC} $NODE"
echo -e "${YELLOW}Chain ID:${NC} $CHAIN_ID"
echo -e "${YELLOW}Wallet:${NC} $WALLET"
echo ""

# Function to store contract and extract code ID
store_contract() {
    local contract_name=$1
    local wasm_file=$2
    local var_name=$3
    
    echo -e "${BLUE}[1/3]${NC} Storing ${GREEN}$contract_name${NC}..."
    
    # Store the contract with password
    TX_OUTPUT=$(echo "$WALLET_PASSWORD" | zigchaind tx wasm store artifacts/$wasm_file \
        --from $WALLET \
        --node $NODE \
        --chain-id $CHAIN_ID \
        --gas auto \
        --gas-adjustment $GAS_ADJUSTMENT \
        --gas-prices $GAS_PRICES \
        --yes \
        -o json 2>&1)
    
    # Extract only the JSON line (last line that starts with {)
    TX_RESULT=$(echo "$TX_OUTPUT" | grep -E '^\{' | tail -n 1)
    
    # Check if we got valid JSON
    if [ -z "$TX_RESULT" ]; then
        echo -e "${RED}❌ Failed to store $contract_name${NC}"
        echo -e "${RED}Raw output:${NC}"
        echo "$TX_OUTPUT"
        exit 1
    fi
    
    # Extract transaction hash
    TX_HASH=$(echo "$TX_RESULT" | jq -r '.txhash' 2>/dev/null)
    
    if [ -z "$TX_HASH" ] || [ "$TX_HASH" = "null" ]; then
        echo -e "${RED}❌ Failed to get transaction hash for $contract_name${NC}"
        echo -e "${RED}Parsed JSON:${NC}"
        echo "$TX_RESULT"
        exit 1
    fi
    
    echo -e "${BLUE}[2/3]${NC} TX Hash: ${YELLOW}$TX_HASH${NC}"
    echo -e "${BLUE}[2/3]${NC} Waiting for block confirmation..."
    
    # Wait for transaction to be included in a block
    sleep 6
    
    # Query transaction to get code_id
    echo -e "${BLUE}[3/3]${NC} Extracting code ID..."
    CODE_ID=$(zigchaind query tx $TX_HASH --node $NODE -o json 2>/dev/null | \
        jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')
    
    # Retry if code_id is empty (transaction might not be confirmed yet)
    RETRY_COUNT=0
    MAX_RETRIES=5
    while [ -z "$CODE_ID" ] || [ "$CODE_ID" = "null" ]; do
        if [ $RETRY_COUNT -ge $MAX_RETRIES ]; then
            echo -e "${RED}❌ Failed to extract code ID after $MAX_RETRIES retries${NC}"
            exit 1
        fi
        
        echo -e "${YELLOW}⏳ Retrying... ($((RETRY_COUNT+1))/$MAX_RETRIES)${NC}"
        sleep 3
        CODE_ID=$(zigchaind query tx $TX_HASH --node $NODE -o json 2>/dev/null | \
            jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')
        RETRY_COUNT=$((RETRY_COUNT+1))
    done
    
    echo -e "${GREEN}✅ $contract_name stored successfully!${NC}"
    echo -e "   ${YELLOW}Code ID:${NC} $CODE_ID"
    echo ""
    
    # Export the variable
    export $var_name=$CODE_ID
    
    # Save to file
    echo "export $var_name=$CODE_ID" >> deployment_code_ids.env
}

# Create/clear the deployment file
echo "# Generated on $(date)" > deployment_code_ids.env
echo "# T-REX Contract Code IDs" >> deployment_code_ids.env
echo "" >> deployment_code_ids.env

echo -e "${BLUE}Starting contract storage process...${NC}"
echo ""

# Store all contracts
store_contract "OnChainID" "onchainid_cw.wasm" "ONCHAINID_CODE_ID"
store_contract "ClaimTopicsRegistry" "claim_topics_registry_cw.wasm" "CTR_CODE_ID"
store_contract "TrustedIssuersRegistry" "trusted_issuers_registry_cw.wasm" "TIR_CODE_ID"
store_contract "Compliance" "compliance_contract_cw.wasm" "COMPLIANCE_CODE_ID"
store_contract "Token (CW3643)" "cw3643_token.wasm" "TOKEN_CODE_ID"
store_contract "IdentityRegistryStorage" "identity_registry_storage_cw.wasm" "IRS_CODE_ID"
store_contract "IdentityRegistry" "identity_registry_cw.wasm" "IR_CODE_ID"
store_contract "Factory" "trex_factory.wasm" "FACTORY_CODE_ID"

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}   ✅ All contracts stored!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${YELLOW}Code IDs saved to:${NC} deployment_code_ids.env"
echo ""
echo -e "${BLUE}📋 Summary:${NC}"
echo -e "   ONCHAINID_CODE_ID=$ONCHAINID_CODE_ID"
echo -e "   CTR_CODE_ID=$CTR_CODE_ID"
echo -e "   TIR_CODE_ID=$TIR_CODE_ID"
echo -e "   COMPLIANCE_CODE_ID=$COMPLIANCE_CODE_ID"
echo -e "   TOKEN_CODE_ID=$TOKEN_CODE_ID"
echo -e "   IRS_CODE_ID=$IRS_CODE_ID"
echo -e "   IR_CODE_ID=$IR_CODE_ID"
echo -e "   FACTORY_CODE_ID=$FACTORY_CODE_ID"
echo ""
echo -e "${YELLOW}To use these code IDs in your terminal, run:${NC}"
echo -e "${GREEN}source deployment_code_ids.env${NC}"
echo ""
echo -e "${BLUE}Next steps:${NC}"
echo "1. Source the code IDs: ${GREEN}source deployment_code_ids.env${NC}"
echo "2. Proceed to Phase 2 (Instantiate Core Infrastructure) in COMPLETE_DEPLOYMENT_QUERIES.md"
echo ""
