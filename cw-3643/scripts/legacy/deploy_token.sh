#!/bin/bash

# ==============================================================================
# DEPLOY TOKEN ONLY (with higher gas limit)
# ==============================================================================

set -e

# Chain configuration
CHAIN_ID="zig-test-2"
NODE="https://public-zigchain-testnet-rpc.numia.xyz:443"
GAS_PRICES="0.025uzig"
GAS_AMOUNT="500000"  # Increased gas limit

# Wallet roles
DEPLOYER="zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"
TOKEN_ISSUER="zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j"

# Code ID
TOKEN_CODE_ID="1595"

# Already deployed contracts
IR_ADDRESS="zig1k9tgxhx5u7ckk7fwsqnezpsavk6sxsnt2yzrslg00etng4pj7skqhdl9uy"
COMPLIANCE_ADDRESS="zig1mch49ad7hrtn0y3aq6958tfckrju0l2lq66hvfh74lsjmeu56xusjkehgp"

echo "=========================================="
echo "Deploying CW-3643 Token"
echo "=========================================="
echo ""
echo "Using IR:         $IR_ADDRESS"
echo "Using Compliance: $COMPLIANCE_ADDRESS"
echo "Gas Limit:        $GAS_AMOUNT"
echo ""

TOKEN_INIT="{\"name\":\"Security Token\",\"symbol\":\"SECT\",\"decimals\":6,\"initial_balances\":[],\"issuer\":\"$TOKEN_ISSUER\",\"controller\":\"$TOKEN_ISSUER\",\"owner\":\"$TOKEN_ISSUER\",\"identity_registry\":\"$IR_ADDRESS\",\"compliance\":\"$COMPLIANCE_ADDRESS\"}"

TOKEN_TX=$(zigchaind tx wasm instantiate $TOKEN_CODE_ID "$TOKEN_INIT" \
  --label "CW3643SecurityToken-$(date +%s)" \
  --from "$DEPLOYER" \
  --chain-id "$CHAIN_ID" \
  --node "$NODE" \
  --gas "$GAS_AMOUNT" \
  --gas-prices "$GAS_PRICES" \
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

# Update deployment file with all addresses
TIR_ADDRESS="zig1g7rx34vu76ckdupyclf7s0nq0rrtje6elrj5s6jl8htndm4xhc0sffnsrw"
CTR_ADDRESS="zig1z47k5f09afk7sr46rg7zkzj70xhsvu9eu95hmsjsf5c9rfvvqh0sejrlvh"

cat > "deployment_addresses.env" << EOF
# TREX System Deployment Addresses
# Generated: $(date)

ONCHAINID_CODE_ID=1594
TIR_ADDRESS=$TIR_ADDRESS
CTR_ADDRESS=$CTR_ADDRESS
IR_ADDRESS=$IR_ADDRESS
COMPLIANCE_ADDRESS=$COMPLIANCE_ADDRESS
TOKEN_ADDRESS=$TOKEN_ADDRESS

# Frontend Environment Variables (copy to frontend/.env.local)
NEXT_PUBLIC_ONCHAINID_CODE_ID=1594
NEXT_PUBLIC_TREX_TIR=$TIR_ADDRESS
NEXT_PUBLIC_TREX_CTR=$CTR_ADDRESS
NEXT_PUBLIC_TREX_IR=$IR_ADDRESS
NEXT_PUBLIC_TREX_COMPLIANCE=$COMPLIANCE_ADDRESS
NEXT_PUBLIC_TREX_TOKEN=$TOKEN_ADDRESS
EOF

echo "=========================================="
echo "ALL CONTRACTS DEPLOYED!"
echo "=========================================="
echo ""
echo "  OnchainID Code: 1594"
echo "  TIR:            $TIR_ADDRESS"
echo "  CTR:            $CTR_ADDRESS"
echo "  IR:             $IR_ADDRESS"
echo "  Compliance:     $COMPLIANCE_ADDRESS"
echo "  Token:          $TOKEN_ADDRESS"
echo ""
echo "✅ Addresses saved to: deployment_addresses.env"
