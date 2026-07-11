#!/usr/bin/env bash
set -euo pipefail

# deploy_compliance_modules.sh
# Stores the modular-compliance wasm artifacts (the patched compliance_contract
# plus the 5 new compliance modules) on ZigChain and records their code IDs.
#
# Usage:
#   bash scripts/deploy_compliance_modules.sh
#
# Env overrides (same conventions as scripts/deploy_01_store.sh):
#   WALLET, KEYRING_BACKEND, RPC, CHAIN_ID, GAS_PRICES, GAS_ADJUST

cd "$(dirname "$0")/.."

WALLET=${WALLET:-"fund"}
KEYRING_BACKEND=${KEYRING_BACKEND:-"test"}
RPC=${RPC:-"https://public-zigchain-testnet-rpc.numia.xyz/"}
CHAIN_ID=${CHAIN_ID:-"zig-test-2"}
GAS_PRICES=${GAS_PRICES:-"0.025uzig"}
GAS_ADJUST=${GAS_ADJUST:-1.3}

OUT_ENV="compliance_modules_code_ids.env"
echo "# Generated on $(date)" > "$OUT_ENV"
echo "# Modular compliance code IDs" >> "$OUT_ENV"
echo "" >> "$OUT_ENV"

store_contract() {
  local label=$1 wasm_file=$2 var_name=$3
  local wasm_path="artifacts/${wasm_file}"

  if [ ! -f "$wasm_path" ]; then
    echo "ERROR: $wasm_path not found. Run 'bash scripts/build_optimize.sh' first." >&2
    exit 1
  fi

  echo "==> Storing ${label} (${wasm_path})..."
  TX_OUTPUT=$(zigchaind tx wasm store "$wasm_path" \
    --from "$WALLET" --keyring-backend "$KEYRING_BACKEND" \
    --node "$RPC" --chain-id "$CHAIN_ID" \
    --gas auto --gas-adjustment "$GAS_ADJUST" --gas-prices "$GAS_PRICES" \
    --broadcast-mode sync -y --output json)

  TX_HASH=$(echo "$TX_OUTPUT" | jq -r '.txhash')
  echo "    tx: $TX_HASH — waiting for inclusion..."
  sleep 6

  CODE_ID=""
  for _ in 1 2 3 4 5; do
    RESULT=$(zigchaind query tx "$TX_HASH" --node "$RPC" -o json 2>/dev/null || true)
    CODE_ID=$(echo "$RESULT" | jq -r '.events[]? | select(.type=="store_code") | .attributes[]? | select(.key=="code_id") | .value' | head -n1)
    [ -n "$CODE_ID" ] && [ "$CODE_ID" != "null" ] && break
    sleep 3
  done

  if [ -z "$CODE_ID" ] || [ "$CODE_ID" = "null" ]; then
    echo "ERROR: could not determine code_id for ${label} (tx $TX_HASH)" >&2
    exit 1
  fi

  echo "    ${label} code_id: ${CODE_ID}"
  echo "export ${var_name}=${CODE_ID}" >> "$OUT_ENV"
}

# The patched hub (adds module gating + only_token auth) — safe to re-store
# as a new code ID; existing deployed instances can `MigrateMsg{}` to it.
store_contract "Compliance (patched hub)" "compliance_contract_cw.wasm" "COMPLIANCE_CODE_ID"
store_contract "MaxBalanceModule" "max_balance_module_cw.wasm" "MAX_BALANCE_MODULE_CODE_ID"
store_contract "MaxHoldersModule" "max_holders_module_cw.wasm" "MAX_HOLDERS_MODULE_CODE_ID"
store_contract "TimeLockModule" "time_lock_module_cw.wasm" "TIME_LOCK_MODULE_CODE_ID"
store_contract "TransferWindowModule" "transfer_window_module_cw.wasm" "TRANSFER_WINDOW_MODULE_CODE_ID"
store_contract "ConditionalTransferModule" "conditional_transfer_module_cw.wasm" "CONDITIONAL_TRANSFER_MODULE_CODE_ID"

echo ""
echo "All code IDs saved to ${OUT_ENV}"
echo "Source them with: source ${OUT_ENV}"
