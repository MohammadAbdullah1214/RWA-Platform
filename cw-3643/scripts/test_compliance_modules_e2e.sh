#!/usr/bin/env bash
set -euo pipefail

# test_compliance_modules_e2e.sh
# Live testnet proof that the patched compliance hub actually consults
# registered modules (previously it never did) and that the new
# only_token callback gating works. Instantiates a fresh compliance hub +
# time_lock_module using the code IDs from compliance_modules_code_ids.env.
#
# Usage:
#   source compliance_modules_code_ids.env
#   bash scripts/test_compliance_modules_e2e.sh

cd "$(dirname "$0")/.."

WALLET=${WALLET:-"test-wallet"}
KEYRING_BACKEND=${KEYRING_BACKEND:-"test"}
RPC=${RPC:-"https://public-zigchain-testnet-rpc.numia.xyz/"}
CHAIN_ID=${CHAIN_ID:-"zig-test-2"}
GAS_PRICES=${GAS_PRICES:-"0.025uzig"}
GAS_ADJUST=${GAS_ADJUST:-1.3}

: "${COMPLIANCE_CODE_ID:?source compliance_modules_code_ids.env first}"
: "${TIME_LOCK_MODULE_CODE_ID:?source compliance_modules_code_ids.env first}"

OWNER=$(zigchaind keys show "$WALLET" -a --keyring-backend "$KEYRING_BACKEND")
PEER=$(zigchaind keys show fund -a --keyring-backend "$KEYRING_BACKEND")
echo "Owner wallet ($WALLET): $OWNER"
echo "Peer wallet (fund):     $PEER"

tx() {
  zigchaind tx wasm execute "$1" "$2" \
    --from "$WALLET" --keyring-backend "$KEYRING_BACKEND" \
    --node "$RPC" --chain-id "$CHAIN_ID" \
    --gas auto --gas-adjustment "$GAS_ADJUST" --gas-prices "$GAS_PRICES" \
    --broadcast-mode sync -y --output json
}

wait_tx() {
  local hash=$1
  for _ in 1 2 3 4 5 6; do
    R=$(zigchaind query tx "$hash" --node "$RPC" -o json 2>/dev/null || true)
    if echo "$R" | jq -e '.height' >/dev/null 2>&1; then
      echo "$R"
      return 0
    fi
    sleep 3
  done
  echo "{}"
}

qy() {
  zigchaind query wasm contract-state smart "$1" "$2" --node "$RPC" --output json
}

echo ""
echo "==> Instantiating compliance hub (patched, code_id=$COMPLIANCE_CODE_ID)..."
INIT_MSG=$(jq -nc --arg owner "$OWNER" '{owner: $owner, identity_registry: null, token: null}')
OUT=$(zigchaind tx wasm instantiate "$COMPLIANCE_CODE_ID" "$INIT_MSG" \
  --from "$WALLET" --keyring-backend "$KEYRING_BACKEND" --label "e2e-compliance-hub" \
  --admin "$OWNER" --node "$RPC" --chain-id "$CHAIN_ID" \
  --gas auto --gas-adjustment "$GAS_ADJUST" --gas-prices "$GAS_PRICES" \
  --broadcast-mode sync -y --output json)
HASH=$(echo "$OUT" | jq -r '.txhash')
sleep 6
RES=$(wait_tx "$HASH")
COMPLIANCE_ADDR=$(echo "$RES" | jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value' | head -n1)
echo "    compliance hub: $COMPLIANCE_ADDR"

echo ""
echo "==> Instantiating time_lock_module (code_id=$TIME_LOCK_MODULE_CODE_ID) locked for 1h..."
UNLOCK=$(( $(date +%s) + 3600 ))
INIT_MSG=$(jq -nc --arg owner "$OWNER" --arg hub "$COMPLIANCE_ADDR" --argjson unlock "$UNLOCK" \
  '{owner: $owner, compliance_hub: $hub, unlock_time: $unlock}')
OUT=$(zigchaind tx wasm instantiate "$TIME_LOCK_MODULE_CODE_ID" "$INIT_MSG" \
  --from "$WALLET" --keyring-backend "$KEYRING_BACKEND" --label "e2e-time-lock" \
  --admin "$OWNER" --node "$RPC" --chain-id "$CHAIN_ID" \
  --gas auto --gas-adjustment "$GAS_ADJUST" --gas-prices "$GAS_PRICES" \
  --broadcast-mode sync -y --output json)
HASH=$(echo "$OUT" | jq -r '.txhash')
sleep 6
RES=$(wait_tx "$HASH")
TIME_LOCK_ADDR=$(echo "$RES" | jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value' | head -n1)
echo "    time_lock_module: $TIME_LOCK_ADDR"

echo ""
echo "==> [1/6] CanTransfer BEFORE registering the module (only legacy checks run)..."
Q=$(jq -nc --arg from "$OWNER" --arg to "$PEER" '{can_transfer: {token: "token", from: $from, to: $to, amount: "10"}}')
qy "$COMPLIANCE_ADDR" "$Q" | jq '.data'

echo ""
echo "==> [2/6] AddModule { time_lock } on the hub..."
MSG=$(jq -nc --arg m "$TIME_LOCK_ADDR" '{add_module: {module: $m, name: "time_lock"}}')
HASH=$(tx "$COMPLIANCE_ADDR" "$MSG" | jq -r '.txhash')
sleep 6
wait_tx "$HASH" | jq '{code, raw_log}'

echo ""
echo "==> [3/6] CanTransfer AFTER registering — hub must now consult the module and DENY..."
qy "$COMPLIANCE_ADDR" "$Q" | jq '.data'

echo ""
echo "==> [4/6] SetExempt on the module for the owner wallet, then CanTransfer should ALLOW..."
MSG=$(jq -nc --arg a "$OWNER" '{set_exempt: {address: $a, exempt: true}}')
HASH=$(zigchaind tx wasm execute "$TIME_LOCK_ADDR" "$MSG" \
  --from "$WALLET" --keyring-backend "$KEYRING_BACKEND" \
  --node "$RPC" --chain-id "$CHAIN_ID" \
  --gas auto --gas-adjustment "$GAS_ADJUST" --gas-prices "$GAS_PRICES" \
  --broadcast-mode sync -y --output json | jq -r '.txhash')
sleep 6
wait_tx "$HASH" | jq '{code, raw_log}'
qy "$COMPLIANCE_ADDR" "$Q" | jq '.data'

echo ""
echo "==> [5/6] Callback auth: before SetToken, an arbitrary sender CAN call Created (legacy/back-compat)..."
MSG=$(jq -nc --arg to "$PEER" '{created: {to: $to, amount: "1"}}')
zigchaind tx wasm execute "$COMPLIANCE_ADDR" "$MSG" \
  --from fund --keyring-backend "$KEYRING_BACKEND" \
  --node "$RPC" --chain-id "$CHAIN_ID" \
  --gas auto --gas-adjustment "$GAS_ADJUST" --gas-prices "$GAS_PRICES" \
  --broadcast-mode sync -y --output json | jq '{txhash, raw_log}'
sleep 6

echo ""
echo "==> [6/6] SetToken to bind a token address, then the SAME arbitrary sender must be REJECTED..."
FAKE_TOKEN="$PEER"
MSG=$(jq -nc --arg a "$FAKE_TOKEN" '{set_token: {addr: $a}}')
HASH=$(tx "$COMPLIANCE_ADDR" "$MSG" | jq -r '.txhash')
sleep 6
wait_tx "$HASH" | jq '{code, raw_log}'
qy "$COMPLIANCE_ADDR" '{"config":{}}' | jq '.data'

echo "    Re-attempting Created callback from a non-bound sender (expect failure)..."
MSG=$(jq -nc --arg to "$PEER" '{created: {to: $to, amount: "1"}}')
set +e
zigchaind tx wasm execute "$COMPLIANCE_ADDR" "$MSG" \
  --from "$WALLET" --keyring-backend "$KEYRING_BACKEND" \
  --node "$RPC" --chain-id "$CHAIN_ID" \
  --gas auto --gas-adjustment "$GAS_ADJUST" --gas-prices "$GAS_PRICES" \
  --broadcast-mode sync -y --output json | jq '{txhash, raw_log}'
set -e

echo ""
echo "Done. compliance hub=$COMPLIANCE_ADDR time_lock_module=$TIME_LOCK_ADDR"
