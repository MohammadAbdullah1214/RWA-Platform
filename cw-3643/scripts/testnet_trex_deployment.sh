#!/bin/bash

# Testnet TREX Deployment and Testing Script
# Deploys CW-3643 TREX contracts to testnet, creates denom with wrapper, and runs TREX suite

set -e

echo "🚀 CW-3643 TREX Testnet Deployment & Testing"
echo "=========================================="

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
ZIG_NODE=${ZIG_NODE:-"https://public-zigchain-testnet-rpc.numia.xyz/"}
ZIG_CHAIN_ID=${ZIG_CHAIN_ID:-"zig-test-2"}
WALLET=${WALLET:-"testwallet"}
GAS_PRICES=${GAS_PRICES:-"0.025uzig"}
GAS_ADJ=${GAS_ADJ:-1.3}
KEYRING_BACKEND=${KEYRING_BACKEND:-"test"}

log_step() {
    echo -e "${BLUE}[$1]${NC} $2"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

log_info() {
    echo -e "${YELLOW}ℹ️  $1${NC}"
}

# Check prerequisites
check_prerequisites() {
    log_step "1" "Checking prerequisites..."
    
    # Check if zigchaind is installed
    if ! command -v zigchaind &> /dev/null; then
        log_error "zigchaind not found. Please install zigchaind CLI"
        exit 1
    fi
    
    # Check if wallet exists
    if ! zigchaind keys show "$WALLET" --keyring-backend "$KEYRING_BACKEND" &> /dev/null; then
        log_error "Wallet '$WALLET' not found. Please create it first:"
        echo "zigchaind keys add $WALLET --keyring-backend $KEYRING_BACKEND"
        exit 1
    fi
    
    # Check WASM artifacts
    required_wasms=(
        "artifacts/cw3643_token.wasm"
        "artifacts/compliance_contract_cw.wasm"
        "artifacts/identity_registry_cw.wasm"
        "artifacts/trusted_issuers_registry_cw.wasm"
        "artifacts/claim_topics_registry_cw.wasm"
        "artifacts/onchainid_cw.wasm"
        "artifacts/zig_tokenfactory_wrapper_cw.wasm"
    )
    
    for wasm in "${required_wasms[@]}"; do
        if [ ! -f "$wasm" ]; then
            log_error "Missing WASM artifact: $wasm"
            exit 1
        fi
    done
    
    # Get wallet address
    WALLET_ADDR=$(zigchaind keys show "$WALLET" --keyring-backend "$KEYRING_BACKEND" -a)
    log_info "Using wallet: $WALLET ($WALLET_ADDR)"
    
    # Check balance
    BALANCE=$(zigchaind query bank balances "$WALLET_ADDR" --node "$ZIG_NODE" -o json | jq -r '.balances[0].amount // "0"')
    if [ "$BALANCE" -lt 1000000 ]; then
        log_error "Insufficient balance: $BALANCE uzig. Need at least 1000000 uzig for deployment"
        exit 1
    fi
    log_info "Wallet balance: $BALANCE uzig"
    
    log_success "Prerequisites check passed"
}

# Deploy all TREX contracts
deploy_contracts() {
    log_step "2" "Deploying TREX contracts to testnet..."
    
    # Create validators.env if it doesn't exist
    if [ ! -f "scripts/validators.env" ]; then
        log_info "Creating validators.env configuration..."
        cat > scripts/validators.env << EOF
#!/usr/bin/env bash
export ZIG_NODE="$ZIG_NODE"
export ZIG_CHAIN_ID="$ZIG_CHAIN_ID"
export FEE_DENOM="uzig"
export GAS_PRICES="$GAS_PRICES"
export GAS_ADJ="$GAS_ADJ"
export KEYRING_BACKEND="$KEYRING_BACKEND"
export KEY="$WALLET"
export DEPLOY_KEY="$WALLET"
export ISSUER1_KEY="$WALLET"

# Artifacts
export CTR_WASM="artifacts/claim_topics_registry_cw.wasm"
export TIR_WASM="artifacts/trusted_issuers_registry_cw.wasm"
export ONID_WASM="artifacts/onchainid_cw.wasm"
export IR_WASM="artifacts/identity_registry_cw.wasm"
export COMP_WASM="artifacts/compliance_contract_cw.wasm"
export TOKEN_WASM="artifacts/cw3643_token.wasm"

# Identities
export ADMIN_ADDR="$WALLET_ADDR"
export ISSUER1_ADDR="$WALLET_ADDR"
export ALICE_ADDR="$WALLET_ADDR"
export BOB_ADDR="$WALLET_ADDR"
export ALICE2_ADDR="$WALLET_ADDR"

# Compliance defaults
export COUNTRY_ALLOW_LIST="US"
export ALICE_LIMIT="50"

# Output dir
export OUT_DIR="scripts/vars"
export STORE_PAUSE="10"
export BROADCAST_NODE="$ZIG_NODE"
export INSTANTIATE_FAST=1
export STORE_WAIT_INIT="8"
export STORE_ATTEMPTS_TX="180"
export STORE_ATTEMPTS_LIST="300"
export STORE_SLEEP="3"
export INSTANTIATE_WAIT_INIT="6"
export INSTANTIATE_ATTEMPTS_TX="180"
export INSTANTIATE_PAUSE="6"
export INSTANTIATE_SLEEP="3"

# Test runner behavior
export FIXUP=1
export REVERT=0
