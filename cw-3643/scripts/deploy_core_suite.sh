#!/usr/bin/env bash
set -euo pipefail

# deploy_core_suite.sh
# Stores fresh code IDs for the 7 core T-REX contracts (matching the current
# source tree exactly) using the `test` keyring backend, which this chain's
# code-upload allowlist actually recognizes (unlike the older
# scripts/store_all_contracts.sh, which hardcodes the `os` backend).
#
# Usage:
#   bash scripts/deploy_core_suite.sh
#
# Env overrides: WALLET, KEYRING_BACKEND, RPC, CHAIN_ID, GAS_PRICES, GAS_ADJUST

cd "$(dirname "$0")/.."

WALLET=${WALLET:-"test-wallet"}
KEYRING_BACKEND=${KEYRING_BACKEND:-"test"}
RPC=${RPC:-"https://public-zigchain-testnet-rpc.numia.xyz/"}
CHAIN_ID=${CHAIN_ID:-"zig-test-2"}
GAS_PRICES=${GAS_PRICES:-"0.025uzig"}
GAS_ADJUST=${GAS_ADJUST:-1.3}

OUT_ENV="core_suite_code_ids.env"
echo "# Generated on $(date)" > "$OUT_ENV"
echo "# Core T-REX contract code IDs (fresh, matches current source tree)" >> "$OUT_ENV"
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

store_contract "OnChainID" "onchainid_cw.wasm" "ONCHAINID_CODE_ID"
store_contract "ClaimTopicsRegistry" "claim_topics_registry_cw.wasm" "CTR_CODE_ID"
store_contract "TrustedIssuersRegistry" "trusted_issuers_registry_cw.wasm" "TIR_CODE_ID"
store_contract "IdentityRegistryStorage" "identity_registry_storage_cw.wasm" "IRS_CODE_ID"
store_contract "IdentityRegistry" "identity_registry_cw.wasm" "IR_CODE_ID"
store_contract "Token (CW3643)" "cw3643_token.wasm" "TOKEN_CODE_ID"
store_contract "Factory" "trex_factory.wasm" "FACTORY_CODE_ID"

echo ""
echo "All code IDs saved to ${OUT_ENV}"
echo "Source them with: source ${OUT_ENV}"
