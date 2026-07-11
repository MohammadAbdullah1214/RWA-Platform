#!/bin/bash

# ==============================================================================
# COMPLETE MISSING CONTRACTS DEPLOYMENT
# ==============================================================================
# This script completes the deployment by deploying the missing contracts:
# - TIR (Trusted Issuers Registry)
# - Compliance Contract
# - CW-3643 Token
#
# CTR and IR are already deployed successfully
# ==============================================================================

set -e

# Chain configuration
CHAIN_ID="zig-test-2"
NODE="https://public-zigchain-testnet-rpc.numia.xyz:443"
GAS_PRICES="0.025uzig"
GAS_ADJUSTMENT="1.5"

# Wallet roles
DEPLOYER="zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"
ISSUER="zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"
TOKEN_ISSUER="zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j"
INVESTOR="zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq"

# Code IDs (verified from existing contracts)
ONCHAINID_CODE_ID="1594"
TIR_CODE_ID="1563"  # Verified from existing TIR contract
COMPLIANCE_CODE_ID="1547"  # Verified from existing compliance contract
TOKEN_CODE_ID="1595"

# Already deployed contracts (from previous run)
CTR_ADDRESS="zig1z47k5f09afk7sr46rg7zkzj70xhsvu9eu95hmsjsf5c9rfvvqh0sejrlvh"
IR_ADDRESS="zig1k9tgxhx5u7ckk7fwsqnezpsavk6sxsnt2yzrslg00etng4pj7skqhdl9uy"

# Output file for addresses
OUTPUT_FILE="deployment_addresses.env"

echo "=========================================="
echo "COMPLETING TREX DEPLOYMENT"
echo "=========================================="
echo ""
echo "Roles:"
echo "  DEPLOYER:     $DEPLOYER"
echo "  ISSUER:       $ISSUER"
echo "  TOKEN_ISSUER: $TOKEN_ISSUER"
echo ""
echo "Already Deployed:"
echo "  CTR: $CTR_ADDRESS"
echo "  IR:  $IR_ADDRESS"
echo ""

# ==============================================================================
# STEP 1: Deploy Trusted Issuers Registry (TIR)
# ==============================================================================
echo "STEP 1: Deploying Trusted Issuers Registry..."
TIR_INIT="{\"owner\":\"$ISSUER\"}"

TIR_TX=$(zigchaind tx wasm instantiate $TIR_CODE_ID "$TIR_INIT" \
  --label "TrustedIssuersRegistry-$(date +%s)" \
  --from "$DEPLOYER" \
  --chain-id "$CHAIN_ID" \
  --node "$NODE" \
  --gas-prices "$GAS_PRICES" \
  --gas-adjustment "$GAS_ADJUSTMENT" \
  --admin "$ISSUER" \
  --yes \
  --output json)

echo "Transaction submitted. Waiting for confirmation..."
sleep 8

TIR_ADDRESS=$(zigchaind query tx --type=hash "$(echo "$TIR_TX" | jq -r '.txhash')" \
  --node "$NODE" --output json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')

if [ -z "$TIR_ADDRESS" ] || [ "$TIR_ADDRESS" == "null" ]; then
  echo "❌ Failed to get TIR address. Checking transaction..."
  zigchaind query tx --type=hash "$(echo "$TIR_TX" | jq -r '.txhash')" --node "$NODE" --output json | jq '.raw_log'
  exit 1
fi

echo "✅ TIR Address: $TIR_ADDRESS"
echo ""

# ==============================================================================
# STEP 2: Deploy Compliance Contract
# ==============================================================================
echo "STEP 2: Deploying Compliance Contract..."
COMPLIANCE_INIT="{\"owner\":\"$ISSUER\",\"identity_registry\":\"$IR_ADDRESS\"}"

COMPLIANCE_TX=$(zigchaind tx wasm instantiate $COMPLIANCE_CODE_ID "$COMPLIANCE_INIT" \
  --label "ComplianceContract-$(date +%s)" \
  --from "$DEPLOYER" \
  --chain-id "$CHAIN_ID" \
  --node "$NODE" \
  --gas-prices "$GAS_PRICES" \
  --gas-adjustment "$GAS_ADJUSTMENT" \
  --admin "$ISSUER" \
  --yes \
  --output json)

echo "Transaction submitted. Waiting for confirmation..."
sleep 8

COMPLIANCE_ADDRESS=$(zigchaind query tx --type=hash "$(echo "$COMPLIANCE_TX" | jq -r '.txhash')" \
  --node "$NODE" --output json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')

if [ -z "$COMPLIANCE_ADDRESS" ] || [ "$COMPLIANCE_ADDRESS" == "null" ]; then
  echo "❌ Failed to get Compliance address. Checking transaction..."
  zigchaind query tx --type=hash "$(echo "$COMPLIANCE_TX" | jq -r '.txhash')" --node "$NODE" --output json | jq '.raw_log'
  exit 1
fi

echo "✅ Compliance Address: $COMPLIANCE_ADDRESS"
echo ""

# ==============================================================================
# STEP 3: Deploy CW-3643 Token
# ==============================================================================
echo "STEP 3: Deploying CW-3643 Token..."
TOKEN_INIT="{\"name\":\"Security Token\",\"symbol\":\"SECT\",\"decimals\":6,\"initial_balances\":[],\"issuer\":\"$TOKEN_ISSUER\",\"controller\":\"$TOKEN_ISSUER\",\"owner\":\"$TOKEN_ISSUER\",\"identity_registry\":\"$IR_ADDRESS\",\"compliance\":\"$COMPLIANCE_ADDRESS\"}"

TOKEN_TX=$(zigchaind tx wasm instantiate $TOKEN_CODE_ID "$TOKEN_INIT" \
  --label "CW3643SecurityToken-$(date +%s)" \
  --from "$DEPLOYER" \
  --chain-id "$CHAIN_ID" \
  --node "$NODE" \
  --gas-prices "$GAS_PRICES" \
  --gas-adjustment "$GAS_ADJUSTMENT" \
  --admin "$TOKEN_ISSUER" \
  --yes \
  --output json)

echo "Transaction submitted. Waiting for confirmation..."
sleep 8

TOKEN_ADDRESS=$(zigchaind query tx --type=hash "$(echo "$TOKEN_TX" | jq -r '.txhash')" \
  --node "$NODE" --output json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')

if [ -z "$TOKEN_ADDRESS" ] || [ "$TOKEN_ADDRESS" == "null" ]; then
  echo "❌ Failed to get Token address. Checking transaction..."
  zigchaind query tx --type=hash "$(echo "$TOKEN_TX" | jq -r '.txhash')" --node "$NODE" --output json | jq '.raw_log'
  exit 1
fi

echo "✅ Token Address: $TOKEN_ADDRESS"
echo ""

# ==============================================================================
# STEP 4: Write all addresses to output file
# ==============================================================================
cat > "$OUTPUT_FILE" << EOF
# TREX System Deployment Addresses
# Generated: $(date)

ONCHAINID_CODE_ID=$ONCHAINID_CODE_ID
TIR_ADDRESS=$TIR_ADDRESS
CTR_ADDRESS=$CTR_ADDRESS
IR_ADDRESS=$IR_ADDRESS
COMPLIANCE_ADDRESS=$COMPLIANCE_ADDRESS
TOKEN_ADDRESS=$TOKEN_ADDRESS

# Frontend Environment Variables (copy to frontend/.env.local)
NEXT_PUBLIC_ONCHAINID_CODE_ID=$ONCHAINID_CODE_ID
NEXT_PUBLIC_TREX_TIR=$TIR_ADDRESS
NEXT_PUBLIC_TREX_CTR=$CTR_ADDRESS
NEXT_PUBLIC_TREX_IR=$IR_ADDRESS
NEXT_PUBLIC_TREX_COMPLIANCE=$COMPLIANCE_ADDRESS
NEXT_PUBLIC_TREX_TOKEN=$TOKEN_ADDRESS
EOF

echo "=========================================="
echo "DEPLOYMENT COMPLETE!"
echo "=========================================="
echo ""
echo "Contract Addresses:"
echo "  OnchainID Code ID: $ONCHAINID_CODE_ID"
echo "  TIR:               $TIR_ADDRESS"
echo "  CTR:               $CTR_ADDRESS"
echo "  IR:                $IR_ADDRESS"
echo "  Compliance:        $COMPLIANCE_ADDRESS"
echo "  Token:             $TOKEN_ADDRESS"
echo ""
echo "✅ All addresses saved to: $OUTPUT_FILE"
echo ""
echo "Next Steps:"
echo "1. Update frontend/.env.local with these addresses"
echo "2. Use ISSUER wallet ($ISSUER) to:"
echo "   - Add trusted issuers to TIR"
echo "   - Set required claim topics in CTR"
echo "   - Configure compliance rules"
echo "3. Use TOKEN_ISSUER wallet ($TOKEN_ISSUER) to:"
echo "   - Mint tokens to investors"
echo "4. Use INVESTOR wallet ($INVESTOR) for testing"
