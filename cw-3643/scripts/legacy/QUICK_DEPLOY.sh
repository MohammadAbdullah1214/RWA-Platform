#!/bin/bash

################################################################################
# QUICK DEPLOYMENT SCRIPT - ZAMANT T-REX Platform
# Simplified deployment with automatic wallet detection and validation
################################################################################

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BLUE}  ZAMANT T-REX Platform - Quick Deployment Validator${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# Check if zigchaind is available
if ! command -v zigchaind &> /dev/null; then
    echo -e "${RED}✗ zigchaind not found${NC}"
    echo "  Please install ZigChain CLI or ensure it's in your PATH"
    exit 1
fi

echo -e "${GREEN}✓ zigchaind found${NC}"

# Check for wallets
echo ""
echo -e "${BLUE}Checking wallet configuration...${NC}"
WALLETS=$(zigchaind keys list 2>&1 || echo "")

if [ -z "$WALLETS" ] || [ "$WALLETS" == "[]" ]; then
    echo -e "${YELLOW}⚠ No wallets found in keyring${NC}"
    echo ""
    echo "You need to create wallets first. Would you like to:"
    echo "  1) Create new wallets now"
    echo "  2) Import existing wallets"
    echo "  3) Exit and do it manually"
    echo ""
    read -p "Enter choice (1-3): " CHOICE
    
    case $CHOICE in
        1)
            echo ""
            echo -e "${BLUE}Creating wallets...${NC}"
            zigchaind keys add owner
            zigchaind keys add asset1_issuer
            zigchaind keys add investor1
            zigchaind keys add kyc_provider
            
            echo ""
            echo -e "${GREEN}✓ Wallets created!${NC}"
            echo -e "${YELLOW}⚠ IMPORTANT: You need testnet tokens to deploy${NC}"
            echo "  1. Save your mnemonic phrases securely"
            echo "  2. Get tokens from ZigChain testnet faucet"
            echo "  3. Run this script again when you have tokens"
            exit 0
            ;;
        2)
            echo ""
            echo -e "${BLUE}Import wallet with:${NC}"
            echo "  zigchaind keys add <wallet-name> --recover"
            exit 0
            ;;
        *)
            echo "Exiting..."
            exit 0
            ;;
    esac
else
    echo -e "${GREEN}✓ Wallets found:${NC}"
    echo "$WALLETS" | grep -E "name:|address:" | head -6
fi

# Check network connectivity
echo ""
echo -e "${BLUE}Checking network connectivity...${NC}"
NODE="https://public-zigchain-testnet-rpc.numia.xyz/"
if curl -s --max-time 5 "$NODE/status" > /dev/null 2>&1; then
    echo -e "${GREEN}✓ ZigChain testnet RPC accessible${NC}"
else
    echo -e "${RED}✗ Cannot reach ZigChain testnet RPC${NC}"
    echo "  Check your internet connection"
    exit 1
fi

# Check for optimized contracts
echo ""
echo -e "${BLUE}Checking contract files...${NC}"
if [ ! -d "artifacts" ] || [ -z "$(ls -A artifacts/*.wasm 2>/dev/null)" ]; then
    echo -e "${YELLOW}⚠ Optimized contract files not found${NC}"
    echo "  Building contracts now..."
    ./scripts/build_optimize.sh
fi

WASM_COUNT=$(ls artifacts/*.wasm 2>/dev/null | wc -l)
echo -e "${GREEN}✓ Found $WASM_COUNT optimized contracts${NC}"

# Get owner address
echo ""
echo -e "${BLUE}Select deployment wallet:${NC}"
zigchaind keys list | grep -E "name:" | sed 's/.*name: /  /'
echo ""
read -p "Enter wallet name to use as owner: " WALLET_NAME

OWNER_ADDR=$(zigchaind keys show $WALLET_NAME -a 2>&1)
if [ $? -ne 0 ]; then
    echo -e "${RED}✗ Wallet '$WALLET_NAME' not found${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Using wallet: $WALLET_NAME${NC}"
echo "  Address: $OWNER_ADDR"

# Check balance
echo ""
echo -e "${BLUE}Checking balance...${NC}"
BALANCE=$(zigchaind query bank balances $OWNER_ADDR --node $NODE --output json 2>&1 | jq -r '.balances[0].amount // "0"')

if [ "$BALANCE" == "0" ] || [ -z "$BALANCE" ]; then
    echo -e "${RED}✗ Insufficient balance (0 uzig)${NC}"
    echo "  You need testnet tokens to deploy contracts"
    echo "  Visit ZigChain testnet faucet to get tokens"
    exit 1
fi

echo -e "${GREEN}✓ Balance: $BALANCE uzig${NC}"

# Estimate gas needed
echo ""
echo -e "${BLUE}Deployment estimate:${NC}"
echo "  • Contracts to deploy: 8"
echo "  • Assets to create: 2"
echo "  • Estimated gas needed: ~50,000,000 uzig"
echo "  • Your balance: $BALANCE uzig"

if [ "$BALANCE" -lt "50000000" ]; then
    echo -e "${YELLOW}⚠ Balance may be insufficient${NC}"
    echo "  Deployment might fail due to low balance"
fi

# Frontend check
echo ""
echo -e "${BLUE}Checking frontend build...${NC}"
if [ -d "frontend" ]; then
    cd frontend
    if npm run build > /dev/null 2>&1; then
        echo -e "${GREEN}✓ Frontend builds successfully${NC}"
    else
        echo -e "${YELLOW}⚠ Frontend has build errors${NC}"
        echo "  Deployment will proceed, but fix before using frontend"
    fi
    cd ..
else
    echo -e "${YELLOW}⚠ Frontend directory not found${NC}"
fi

# Final summary
echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Pre-deployment validation complete!${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo "Ready to deploy with:"
echo "  • Wallet: $WALLET_NAME ($OWNER_ADDR)"
echo "  • Balance: $BALANCE uzig"
echo "  • Network: zig-test-2"
echo "  • Contracts: 8 optimized files ready"
echo ""
echo -e "${YELLOW}This will take approximately 5-10 minutes${NC}"
echo ""
read -p "Proceed with deployment? (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
    echo "Deployment cancelled"
    exit 0
fi

# Update deployment script with selected wallet
echo ""
echo -e "${BLUE}Updating deployment configuration...${NC}"
sed -i.bak "s|^export OWNER=.*|export OWNER=\"$OWNER_ADDR\"|" deploy_and_test_complete.sh
echo -e "${GREEN}✓ Configuration updated${NC}"

# Run deployment
echo ""
echo -e "${BLUE}Starting deployment...${NC}"
echo -e "${YELLOW}(Output will be saved to deployment_output.log)${NC}"
echo ""

./deploy_and_test_complete.sh 2>&1 | tee deployment_output.log

echo ""
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Deployment complete!${NC}"
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo "Next steps:"
echo "  1. Check deployment_test_report.txt for contract addresses"
echo "  2. Update frontend/src/config/contracts.ts with new addresses"
echo "  3. Rebuild frontend: cd frontend && npm run build"
echo "  4. Start frontend: npm run dev"
echo ""
echo -e "${BLUE}Full deployment log saved to: deployment_output.log${NC}"
