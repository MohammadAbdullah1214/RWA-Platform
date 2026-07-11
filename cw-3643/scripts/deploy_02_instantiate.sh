#!/bin/bash
# Instantiate all TREX contracts in correct order
# Must run AFTER all contracts are uploaded (deploy_01_store.sh)

set -e

source scripts/last_deploy.env

echo "==============================================="
echo "  TREX Contract Instantiation"
echo "  Network: $ZIG_CHAIN_ID"
echo "  Deployer: $DEPLOYER_ADDR"
echo "==============================================="
echo ""

# Configuration
KEY=${KEY:-"mywallet_recovered"}
DEPLOYER_ADDR=${DEPLOYER_ADDR:-"zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"}
ZIG_NODE=${ZIG_NODE:-"https://public-zigchain-testnet-rpc.numia.xyz/"}
ZIG_CHAIN_ID=${ZIG_CHAIN_ID:-"zig-test-2"}
GAS_ADJ=${GAS_ADJ:-"1.5"}
KEYRING_BACKEND=${KEYRING_BACKEND:-"test"}

# Code IDs from upload phase
CODE_CTR=${CODE_CTR:-1562}
CODE_TIR=${CODE_TIR:-1563}
CODE_ONCHAINID=${CODE_ONCHAINID:-1566}
CODE_IR=${CODE_IR:-1567}
CODE_COMPLIANCE=${CODE_COMPLIANCE:-1568}
CODE_TOKEN=${CODE_TOKEN:-1570}

echo "📋 Using Code IDs:"
echo "  CTR: $CODE_CTR"
echo "  TIR: $CODE_TIR"
echo "  OnChainID: $CODE_ONCHAINID"
echo "  IR: $CODE_IR"
echo "  Compliance: $CODE_COMPLIANCE"
echo "  Token: $CODE_TOKEN"
echo ""

# Helper function to extract contract address from TX
get_contract_address() {
    local TX_HASH=$1
    sleep 10
    zigchaind query tx "$TX_HASH" --node "$ZIG_NODE" --output json 2>/dev/null | \
        jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value'
}

# Step 1: Instantiate ClaimTopicsRegistry
echo "1️⃣  Instantiating ClaimTopicsRegistry..."
INIT_CTR=$(cat <<EOF
{
  "owner": "$DEPLOYER_ADDR",
  "required_topics": []
}
EOF
)
TX_CTR=$(zigchaind tx wasm instantiate $CODE_CTR "$INIT_CTR" \
    --from $KEY --label "TREX-CTR-v1" \
    --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
    --gas auto --gas-adjustment $GAS_ADJ --fees 3000uzig \
    --keyring-backend $KEYRING_BACKEND --admin $DEPLOYER_ADDR \
    --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)
echo "   TX: $TX_CTR"

CTR_ADDR=$(get_contract_address "$TX_CTR")
if [ -z "$CTR_ADDR" ]; then
    echo "   ❌ Failed to get CTR address"
    exit 1
fi
echo "   ✅ CTR Address: $CTR_ADDR"
echo ""

# Step 2: Instantiate TrustedIssuersRegistry
echo "2️⃣  Instantiating TrustedIssuersRegistry..."
INIT_TIR=$(cat <<EOF
{
  "owner": "$DEPLOYER_ADDR"
}
EOF
)
TX_TIR=$(zigchaind tx wasm instantiate $CODE_TIR "$INIT_TIR" \
    --from $KEY --label "TREX-TIR-v1" \
    --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
    --gas auto --gas-adjustment $GAS_ADJ --fees 3000uzig \
    --keyring-backend $KEYRING_BACKEND --admin $DEPLOYER_ADDR \
    --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)
echo "   TX: $TX_TIR"

TIR_ADDR=$(get_contract_address "$TX_TIR")
if [ -z "$TIR_ADDR" ]; then
    echo "   ❌ Failed to get TIR address"
    exit 1
fi
echo "   ✅ TIR Address: $TIR_ADDR"
echo ""

# Step 3: Instantiate IdentityRegistry (needs CTR + TIR)
echo "3️⃣  Instantiating IdentityRegistry..."
INIT_IR=$(cat <<EOF
{
  "owner": "$DEPLOYER_ADDR",
  "claim_topics": "$CTR_ADDR",
  "trusted_issuers": "$TIR_ADDR"
}
EOF
)
TX_IR=$(zigchaind tx wasm instantiate $CODE_IR "$INIT_IR" \
    --from $KEY --label "TREX-IR-v1" \
    --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
    --gas auto --gas-adjustment $GAS_ADJ --fees 3000uzig \
    --keyring-backend $KEYRING_BACKEND --admin $DEPLOYER_ADDR \
    --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)
echo "   TX: $TX_IR"

IR_ADDR=$(get_contract_address "$TX_IR")
if [ -z "$IR_ADDR" ]; then
    echo "   ❌ Failed to get IR address"
    exit 1
fi
echo "   ✅ IR Address: $IR_ADDR"
echo ""

# Step 4: Instantiate ComplianceContract
echo "4️⃣  Instantiating ComplianceContract..."
INIT_COMP=$(cat <<EOF
{
  "owner": "$DEPLOYER_ADDR",
  "identity_registry": "$IR_ADDR"
}
EOF
)
TX_COMP=$(zigchaind tx wasm instantiate $CODE_COMPLIANCE "$INIT_COMP" \
    --from $KEY --label "TREX-Compliance-v1" \
    --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
    --gas auto --gas-adjustment $GAS_ADJ --fees 3000uzig \
    --keyring-backend $KEYRING_BACKEND --admin $DEPLOYER_ADDR \
    --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)
echo "   TX: $TX_COMP"f

COMPLIANCE_ADDR=$(get_contract_address "$TX_COMP")
if [ -z "$COMPLIANCE_ADDR" ]; then
    echo "   ❌ Failed to get Compliance address"
    exit 1
fi
echo "   ✅ Compliance Address: $COMPLIANCE_ADDR"
echo ""

# Step 5: Instantiate CW3643Token (needs IR + Compliance)
echo "5️⃣  Instantiating CW3643Token..."
INIT_TOKEN=$(cat <<EOF
{
  "name": "RWA Security Token",
  "symbol": "RWASEC",
  "decimals": 6,
  "initial_balances": [],
  "owner": "$DEPLOYER_ADDR",
  "identity_registry": "$IR_ADDR",
  "compliance": "$COMPLIANCE_ADDR",
  "token_version": "1.0.0"
}
EOF
)
TX_TOKEN=$(zigchaind tx wasm instantiate $CODE_TOKEN "$INIT_TOKEN" \
    --from $KEY --label "TREX-Token-v1" \
    --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
    --gas auto --gas-adjustment $GAS_ADJ --fees 5000uzig \
    --keyring-backend $KEYRING_BACKEND --admin $DEPLOYER_ADDR \
    --output json -y 2>&1 | grep -oP '(?<=txhash":")[^"]+' | head -1)
echo "   TX: $TX_TOKEN"

TOKEN_ADDR=$(get_contract_address "$TX_TOKEN")
if [ -z "$TOKEN_ADDR" ]; then
    echo "   ❌ Failed to get Token address"
    exit 1
fi
echo "   ✅ Token Address: $TOKEN_ADDR"
echo ""

# Save addresses to env file
echo "==============================================="
echo "✅ All Contracts Instantiated Successfully!"
echo "==============================================="
echo ""
echo "📋 Contract Addresses:"
echo "-------------------"
echo "ClaimTopicsRegistry:    $CTR_ADDR"
echo "TrustedIssuersRegistry: $TIR_ADDR"
echo "IdentityRegistry:       $IR_ADDR"
echo "ComplianceContract:     $COMPLIANCE_ADDR"
echo "CW3643Token:            $TOKEN_ADDR"
echo ""

# Update env file
cat >> scripts/last_deploy.env << EOF

# Contract Addresses (Instantiated $(date))
NEW_CTR_ADDR=$CTR_ADDR
NEW_TIR_ADDR=$TIR_ADDR
NEW_IR_ADDR=$IR_ADDR
NEW_COMPLIANCE_ADDR=$COMPLIANCE_ADDR
NEW_TOKEN_ADDR=$TOKEN_ADDR
EOF

echo "✅ Addresses saved to scripts/last_deploy.env"
echo ""
echo "Next Steps:"
echo "  1. Set claim topics: bash scripts/deploy_03_post_instantiate.sh"
echo "  2. Add trusted issuer"
echo "  3. Create test identities"
echo "  4. Run end-to-end tests"
echo "==============================================="
