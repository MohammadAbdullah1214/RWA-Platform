#!/bin/bash
set -e

# Transfer tokens from deployer wallet to frontend wallet
# This allows you to use the wallet currently connected in your frontend

cd "$(dirname "$0")/.."
source scripts/last_deploy.env

FROM_WALLET="zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"  # Has tokens
TO_WALLET="zig1pdqjgxn8gxvyy8dqchtzd8qm33z82uj2zwcq8l"    # Frontend wallet
AMOUNT="1000000000000"  # 1M RWASEC tokens (1,000,000 * 10^6)

echo "========================================="
echo "TRANSFERRING TOKENS TO FRONTEND WALLET"
echo "========================================="
echo "From: $FROM_WALLET (deployer)"
echo "To: $TO_WALLET (frontend)"
echo "Amount: 1,000,000 RWASEC"
echo ""

# First, verify the recipient has an identity
echo "Step 1: Checking if recipient has OnChainID..."
IDENTITY_CHECK=$(zigchaind query wasm contract-state smart "$TREX_IR_ADDR" \
  "{\"get_identity\":{\"wallet_address\":\"$TO_WALLET\"}}" \
  --node "$ZIG_NODE" \
  --output json 2>&1 || echo "NO_IDENTITY")

if [[ "$IDENTITY_CHECK" == *"NO_IDENTITY"* ]] || [[ "$IDENTITY_CHECK" == *"not found"* ]]; then
  echo "❌ Recipient doesn't have an OnChainID identity!"
  echo ""
  echo "You need to create an identity for this wallet first:"
  echo "1. Go to frontend → Identity tab"
  echo "2. Click 'Create OnChainID'"
  echo "3. Then come back and run this script"
  exit 1
fi

echo "✅ Recipient has OnChainID"
echo ""

# Check if recipient is verified
echo "Step 2: Checking if recipient is verified..."
VERIFIED_CHECK=$(zigchaind query wasm contract-state smart "$TREX_TOKEN_ADDR" \
  "{\"is_verified\":{\"address\":\"$TO_WALLET\"}}" \
  --node "$ZIG_NODE" \
  --output json 2>&1 | jq -r '.data.is_verified')

if [[ "$VERIFIED_CHECK" != "true" ]]; then
  echo "⚠️  Recipient is not verified yet"
  echo "You should verify this wallet first to receive tokens"
  echo ""
  read -p "Continue anyway? (y/n) " -n 1 -r
  echo
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    exit 1
  fi
else
  echo "✅ Recipient is verified"
fi

echo ""
echo "Step 3: Executing transfer..."

# Execute transfer
TX_HASH=$(zigchaind tx wasm execute "$TREX_TOKEN_ADDR" \
  "{\"transfer\":{\"recipient\":\"$TO_WALLET\",\"amount\":\"$AMOUNT\"}}" \
  --from "$KEY" \
  --gas-prices 0.025uzig \
  --gas auto \
  --gas-adjustment "$GAS_ADJ" \
  --chain-id "$ZIG_CHAIN_ID" \
  --node "$ZIG_NODE" \
  --keyring-backend "$KEYRING_BACKEND" \
  --output json \
  -y | jq -r '.txhash')

echo "✅ Transfer submitted!"
echo "TX Hash: $TX_HASH"
echo ""
echo "Waiting for transaction confirmation..."
sleep 6

# Check transaction result
TX_RESULT=$(zigchaind query tx "$TX_HASH" --node "$ZIG_NODE" --output json 2>&1 || echo "PENDING")

if [[ "$TX_RESULT" == *"PENDING"* ]]; then
  echo "⏳ Transaction still pending..."
  echo "Check status: zigchaind query tx $TX_HASH --node $ZIG_NODE"
elif [[ "$TX_RESULT" == *"code: 0"* ]]; then
  echo "✅ Transfer successful!"
  
  # Query new balance
  echo ""
  echo "New balance for $TO_WALLET:"
  zigchaind query wasm contract-state smart "$TREX_TOKEN_ADDR" \
    "{\"balance\":{\"address\":\"$TO_WALLET\"}}" \
    --node "$ZIG_NODE" \
    --output json | jq -r '.data' | awk '{printf "%'\''d micro-RWASEC = %'\''f RWASEC\n", $1, $1/1000000}'
else
  echo "❌ Transfer failed!"
  echo "$TX_RESULT" | jq
fi

echo ""
echo "========================================="
echo "DONE!"
echo "========================================="
echo ""
echo "Now refresh your frontend to see the tokens!"
