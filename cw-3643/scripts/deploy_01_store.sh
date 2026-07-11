#!/usr/bin/env bash
set -euo pipefail

# deploy_01_store.sh
# Upload optimized wasm to ZigChain and print/store the resulting code_id.
# Usage: edit variables below or set environment variables before running.

WASM_PATH=${WASM_PATH:-"artifacts/cw3643_token-tokenfactory_native.wasm"}
# Default wallet aligned with active testing context; override if needed.
WALLET=${WALLET:-"mywallet_recovered"}
KEYRING_BACKEND=${KEYRING_BACKEND:-"test"}
RPC=${RPC:-"https://public-zigchain-testnet-rpc.numia.xyz/"}
CHAIN_ID=${CHAIN_ID:-"zig-test-2"}
# Correct fee denom (uzig) per chain conventions.
GAS_PRICES=${GAS_PRICES:-"0.025uzig"}
GAS_ADJUST=${GAS_ADJUST:-1.3}
# Control behavior
TIMEOUT_SECS=${TIMEOUT_SECS:-90}
SYNC_BROADCAST=${SYNC_BROADCAST:-1}  # 1: --broadcast-mode sync, 0: async
SKIP_PARAM_CHECK=${SKIP_PARAM_CHECK:-0}

# Safety: compute local checksum
if [ ! -f "$WASM_PATH" ]; then
  echo "WASM not found at $WASM_PATH"
  exit 1
fi

LOCAL_SHA=$(sha256sum "$WASM_PATH" | awk '{print $1}')
echo "Local wasm sha256: $LOCAL_SHA"

echo "About to store wasm on-chain using wallet: $WALLET"

if [ "$SKIP_PARAM_CHECK" != "1" ]; then
  # Preflight: check code upload permission (if jq is present)
  if command -v jq >/dev/null 2>&1; then
    WALLET_ADDR=$(zigchaind keys show "$WALLET" -a 2>/dev/null || true)
    if [ -n "$WALLET_ADDR" ]; then
      PARAMS_JSON=$(zigchaind q wasm params --node "$RPC" --chain-id "$CHAIN_ID" -o json 2>/dev/null || true)
      PERM=$(echo "$PARAMS_JSON" | jq -r '.code_upload_access.permission // empty')
      if [ "$PERM" = "AnyOfAddresses" ]; then
        echo "Wasm upload is restricted to an allowlist. Checking $WALLET_ADDR..."
        ALLOWED=$(echo "$PARAMS_JSON" | jq -r '.code_upload_access.addresses[]?')
        if ! echo "$ALLOWED" | grep -q "^$WALLET_ADDR$"; then
          echo "ERROR: Wallet address $WALLET_ADDR is not in the chain's code upload allowlist." >&2
          echo "Allowed uploaders:" >&2
          echo "$ALLOWED" >&2
          echo "Use a listed address (set WALLET to that key name), or request upload permission from Zigchain." >&2
          exit 1
        fi
      fi
    fi
  fi
fi

# Ensure wallet exists in keyring before proceeding (fail fast if not).
if ! zigchaind keys show "$WALLET" -a --keyring-backend "$KEYRING_BACKEND" >/dev/null 2>&1; then
  echo "Wallet '$WALLET' not found in keyring. Set WALLET=<existing_key> and retry." >&2
  exit 1
fi

# Store the wasm. We output json and try to parse code_id with jq if available.
EXTRA_BCAST_ARGS=()
if [ "$SYNC_BROADCAST" = "1" ]; then
  EXTRA_BCAST_ARGS+=(--broadcast-mode sync)
fi

set +e
zigchaind tx wasm store "$WASM_PATH" \
  --from "$WALLET" \
  --keyring-backend "$KEYRING_BACKEND" \
  --gas auto --gas-adjustment "$GAS_ADJUST" --gas-prices "$GAS_PRICES" \
  --node "$RPC" --chain-id "$CHAIN_ID" -y --output json "${EXTRA_BCAST_ARGS[@]}" > .store_tx.json 2>&1
STATUS=$?
set -e

if [ $STATUS -ne 0 ]; then
  echo "Store command returned non-zero exit ($STATUS). Partial output:" >&2
  tail -n +1 .store_tx.json >&2 || true
  exit $STATUS
fi

# Some chain CLIs print a leading "gas estimate: ..." line before the JSON and
# may hard-wrap long JSON strings. Build a clean JSON string by taking the
# first line that starts with '{' and concatenating the rest without newlines.
if grep -q '^{"' .store_tx.json 2>/dev/null; then
  START_LINE=$(grep -n '^{"' .store_tx.json | head -n1 | cut -d: -f1)
  TX_JSON=$(tail -n +"$START_LINE" .store_tx.json | tr -d '\n')
else
  TX_JSON=$(cat .store_tx.json)
fi

echo "Store TX result (truncated):"
if command -v jq >/dev/null 2>&1; then
  echo "$TX_JSON" | jq '. | {code: .code, codespace: .codespace, txhash: .txhash, raw_log: .raw_log}'
else
  echo "$TX_JSON"
fi

# Try to extract code_id from tx logs; poll for inclusion if needed
if command -v jq >/dev/null 2>&1; then
  # Prefer top-level events array (Cosmos SDK >= v0.50 style); fallback polling also uses .events.
  CODE_ID=$(echo "$TX_JSON" | jq -r '.events[]? | select(.type=="store_code") | .attributes[]? | select(.key=="code_id") | .value' | head -n1)
  if [ -n "$CODE_ID" ]; then
    echo "Detected code_id: $CODE_ID"
    echo "$CODE_ID" > .last_code_id
  else
    TXHASH=$(echo "$TX_JSON" | jq -r '.txhash // empty')
    echo "No code_id in immediate response. Will poll tx $TXHASH for up to $TIMEOUT_SECS seconds..." >&2
    if [ -n "$TXHASH" ]; then
      END=$(( $(date +%s) + TIMEOUT_SECS ))
      while [ $(date +%s) -lt $END ]; do
        Q=$(zigchaind q tx "$TXHASH" --node "$RPC" -o json 2>/dev/null || true)
        if echo "$Q" | jq -e '.height | tonumber' >/dev/null 2>&1; then
          CODE=$(echo "$Q" | jq -r '.code // 0')
          if [ "$CODE" = "0" ]; then
              CID=$(echo "$Q" | jq -r '.events[]? | select(.type=="store_code") | .attributes[]? | select(.key=="code_id") | .value' | head -n1)
            if [ -n "$CID" ]; then
              echo "Detected code_id after inclusion: $CID"
              echo "$CID" > .last_code_id
              CODE_ID="$CID"
              break
            fi
          else
            echo "Tx failed with code=$CODE. Raw log:" >&2
            echo "$Q" | jq -r '.raw_log' >&2
            break
          fi
        fi
        sleep 3
      done
    fi
    if [ -z "${CODE_ID:-}" ]; then
      echo "Could not auto-detect code_id. Inspect raw_log above and consider increasing TIMEOUT_SECS or using an allowed uploader address." >&2
    fi
  fi
else
  echo "jq not installed: cannot auto-parse tx JSON. Install jq or inspect the tx output above to find code_id." >&2
fi

# Optional: query chain for code checksum (may vary by chain tooling)
if [ -n "${CODE_ID:-}" ]; then
  echo "Querying chain for code info..."
  # This query format may differ; adjust if your chain exposes a different field name
  QUERY=$(zigchaind q wasm code-info "$CODE_ID" --node "$RPC" --chain-id "$CHAIN_ID" -o json 2>/dev/null || true)
  if [ -n "$QUERY" ]; then
    echo "Code info (partial):"
    echo "$QUERY" | jq '.'
  else
    echo "Could not query code-info for code_id=$CODE_ID (chain may not support code-info query or RPC unreachable)."
  fi
else
  # If code != 0, suggest inspecting tx via hash
  if command -v jq >/dev/null 2>&1; then
    TXHASH=$(echo "$TX_JSON" | jq -r '.txhash // empty')
    CODE=$(echo "$TX_JSON" | jq -r '.code // 0')
    if [ "$CODE" != "0" ] && [ -n "$TXHASH" ]; then
      echo "Non-zero code ($CODE). You can inspect the tx via:"
      echo "  zigchaind q tx $TXHASH --node $RPC -o json | jq ." >&2
      echo "Also verify: CHAIN_ID ($CHAIN_ID), fee denom ($GAS_PRICES), wallet funds, and wasm upload permission (zigchaind q wasm params)." >&2
    fi
  fi
fi

echo "Done. If a code_id was found it is saved to .last_code_id in the current directory."
