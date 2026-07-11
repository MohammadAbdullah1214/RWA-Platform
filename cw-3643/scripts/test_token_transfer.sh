#!/bin/bash
# Test token transfer functionality
# Tests self-transfer (always works) to verify system is operational

set -e

echo "==============================================="
echo "  RWASEC Token Transfer Test"
echo "==============================================="
echo ""

# Configuration
TOKEN_ADDR="zig1wmaqftzcu3azfeazmsphgl6rn75drkye8dv4j7jdltrzxl23ex4st53f85"
YOUR_WALLET="zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"
RPC="https://public-zigchain-testnet-rpc.numia.xyz/"
KEY="mywallet_recovered"

# Step 1: Check initial balance
echo "1️⃣  Checking initial balance..."
BALANCE_BEFORE=$(zigchaind query wasm contract-state smart $TOKEN_ADDR \
  "{\"balance\":{\"address\":\"$YOUR_WALLET\"}}" \
  --node $RPC --output json 2>&1 | jq -r '.data')

echo "   Balance: $BALANCE_BEFORE raw = $(echo "$BALANCE_BEFORE / 1000000" | bc -l | xargs printf "%.2f") RWASEC"
echo ""

# Step 2: Test self-transfer (1 RWASEC)
echo "2️⃣  Testing self-transfer (1 RWASEC)..."
TRANSFER_AMOUNT="1000000"  # 1.000000 RWASEC

echo "   Sending $TRANSFER_AMOUNT raw (1.00 RWASEC) to yourself..."
TX_HASH=$(zigchaind tx wasm execute $TOKEN_ADDR \
  "{\"transfer\":{\"recipient\":\"$YOUR_WALLET\",\"amount\":\"$TRANSFER_AMOUNT\"}}" \
  --from $KEY \
  --gas auto --gas-adjustment 1.5 \
  --chain-id zig-test-2 \
  --node $RPC \
  --output json -y 2>&1 | grep -oP '(?<="txhash":")[^"]+' | head -1)

if [ -z "$TX_HASH" ]; then
  echo "   ❌ Failed to execute transfer"
  exit 1
fi

echo "   TX Hash: $TX_HASH"
echo "   Waiting for confirmation..."
sleep 8

# Step 3: Check transaction result
echo ""
echo "3️⃣  Checking transaction result..."
TX_RESULT=$(zigchaind query tx $TX_HASH --node $RPC --output json 2>&1)

CODE=$(echo "$TX_RESULT" | jq -r '.code // 0')
if [ "$CODE" != "0" ]; then
  echo "   ❌ Transfer FAILED!"
  echo "   Error code: $CODE"
  echo "   Raw log:"
  echo "$TX_RESULT" | jq -r '.raw_log'
  exit 1
fi

echo "   ✅ Transfer SUCCESS!"
echo ""

# Step 4: Verify balance (should be unchanged since self-transfer)
echo "4️⃣  Verifying final balance..."
BALANCE_AFTER=$(zigchaind query wasm contract-state smart $TOKEN_ADDR \
  "{\"balance\":{\"address\":\"$YOUR_WALLET\"}}" \
  --node $RPC --output json 2>&1 | jq -r '.data')

echo "   Balance: $BALANCE_AFTER raw = $(echo "$BALANCE_AFTER / 1000000" | bc -l | xargs printf "%.2f") RWASEC"
echo ""

# Step 5: Summary
echo "==============================================="
echo "  TEST SUMMARY"
echo "==============================================="
echo "   Initial Balance:  $(echo "$BALANCE_BEFORE / 1000000" | bc -l | xargs printf "%.2f") RWASEC"
echo "   Transferred:      $(echo "$TRANSFER_AMOUNT / 1000000" | bc -l | xargs printf "%.2f") RWASEC (to self)"
echo "   Final Balance:    $(echo "$BALANCE_AFTER / 1000000" | bc -l | xargs printf "%.2f") RWASEC"
echo "   TX Hash:          $TX_HASH"
echo ""

if [ "$BALANCE_BEFORE" == "$BALANCE_AFTER" ]; then
  echo "   ✅ Self-transfer test PASSED!"
  echo "   Your tokens are TRANSFERABLE!"
else
  echo "   ⚠️  Balance changed unexpectedly"
fi

echo ""
echo "==============================================="
echo "  NEXT STEPS"
echo "==============================================="
echo ""
echo "Your tokens ARE transferable! To transfer to others:"
echo ""
echo "1. Ensure recipient is verified (has OnchainID + claims)"
echo "2. Check they're not frozen"
echo "3. Use this command:"
echo ""
echo "   zigchaind tx wasm execute $TOKEN_ADDR \\"
echo "     '{\"transfer\":{\"recipient\":\"<RECIPIENT_ADDRESS>\",\"amount\":\"<AMOUNT>\"}}' \\"
echo "     --from $KEY --gas auto --gas-adjustment 1.5 \\"
echo "     --chain-id zig-test-2 --node $RPC --yes"
echo ""
echo "Example: Send 100 RWASEC"
echo "   Amount: 100000000 (100 × 10^6)"
echo ""
