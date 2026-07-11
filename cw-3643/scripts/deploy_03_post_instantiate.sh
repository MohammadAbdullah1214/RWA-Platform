#!/usr/bin/env bash
set -euo pipefail

# deploy_03_post_instantiate.sh
# Simple post-instantiate actions: set KYC, set transfer limits, and sanity queries.
# Usage: set environment variables below or export them before running.

CONTRACT=${CONTRACT:-$(cat .last_contract_address 2>/dev/null || true)}
OWNER=${OWNER:-""}
CONTROLLER=${CONTROLLER:-""}
TARGET_ADDR=${TARGET_ADDR:-""}
LIMIT=${LIMIT:-"1000000"}
RPC=${RPC:-"https://public-zigchain-testnet-rpc.numia.xyz/"}
CHAIN_ID=${CHAIN_ID:-"zig-test-2"}
GAS_PRICES=${GAS_PRICES:-"0.025uwhale"}
GAS_ADJUST=${GAS_ADJUST:-1.3}

if [ -z "$CONTRACT" ]; then
  echo "Contract address not provided and .last_contract_address not found. Run deploy_02_instantiate.sh first or set CONTRACT env var." >&2
  exit 1
fi

if [ -z "$TARGET_ADDR" ]; then
  echo "TARGET_ADDR not set; nothing to do for post-instantiate actions. Set TARGET_ADDR and re-run to set KYC/limits and run queries." >&2
  exit 0
fi

# set KYC Approved (owner or controller)
if [ -n "$OWNER" ]; then
  echo "Setting KYC Approved for $TARGET_ADDR using $OWNER"
  zigchaind tx wasm execute "$CONTRACT" '{"set_kyc_status":{"address":"'"$TARGET_ADDR"'","status":"Approved"}}' \
    --from "$OWNER" --gas auto --gas-adjustment "$GAS_ADJUST" --gas-prices "$GAS_PRICES" --node "$RPC" --chain-id "$CHAIN_ID" -y || true
fi

# set transfer limit (owner or controller)
if [ -n "$OWNER" ] || [ -n "$CONTROLLER" ]; then
  ACTOR=${OWNER:-$CONTROLLER}
  echo "Setting transfer limit for $TARGET_ADDR => $LIMIT by $ACTOR"
  zigchaind tx wasm execute "$CONTRACT" '{"set_transfer_limit":{"address":"'"$TARGET_ADDR"'","limit":"'"$LIMIT"'"}}' \
    --from "$ACTOR" --gas auto --gas-adjustment "$GAS_ADJUST" --gas-prices "$GAS_PRICES" --node "$RPC" --chain-id "$CHAIN_ID" -y || true
fi

echo "Sanity queries: balance, transfer_limit"
echo "Balance for $TARGET_ADDR:"
zigchaind q wasm contract-state smart "$CONTRACT" '{"balance":{"address":"'"$TARGET_ADDR"'"}}' --node "$RPC" --chain-id "$CHAIN_ID" -o json || true

echo "Transfer limit for $TARGET_ADDR:"
zigchaind q wasm contract-state smart "$CONTRACT" '{"transfer_limit":{"address":"'"$TARGET_ADDR"'"}}' --node "$RPC" --chain-id "$CHAIN_ID" -o json || true