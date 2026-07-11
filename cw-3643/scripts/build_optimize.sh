#!/usr/bin/env bash
set -euo pipefail

# Build and optimize the contract Wasm using the CosmWasm optimizer container.
# Supports building multiple feature sets sequentially so you get distinct artifacts.
#
# Usage examples:
#   # default features only
#   bash scripts/build_optimize.sh
#
#   # two builds: default, and tokenfactory_native
#   FEATURE_SETS=";tokenfactory_native" bash scripts/build_optimize.sh
#
#   # explicit contract dir (if not root) and optimizer tag
#   CONTRACT_DIR=./ bash scripts/build_optimize.sh
#   OPTIMIZER_TAG=0.17.0 bash scripts/build_optimize.sh
#
# Notes:
# - This script tries to pass cargo flags via CARGO_FLAGS to the optimizer image.
#   Most recent cosmwasm/optimizer images support this; if your image ignores it,
#   only the default-feature build will be produced.
# - Artifacts are copied into ./artifacts with a suffix indicating the feature set.

ROOT=$(cd "$(dirname "$0")/.." && pwd)
CONTRACT_DIR=${CONTRACT_DIR:-"$ROOT"}
OPTIMIZER_TAG=${OPTIMIZER_TAG:-0.17.0}

# FEATURE_SETS is a semicolon-separated list of cargo feature lists.
# Each entry represents one build. Empty entry means default features.
# Example: FEATURE_SETS=";tokenfactory_native;featureA,featureB"
FEATURE_SETS=${FEATURE_SETS:-""}

if [ ! -f "$CONTRACT_DIR/Cargo.toml" ]; then
	echo "No Cargo.toml found in CONTRACT_DIR=$CONTRACT_DIR" >&2
	exit 1
fi

mkdir -p "$ROOT/artifacts"

# Start a full-workspace run from a clean slate. Because CONTRACT_DIR
# defaults to $ROOT, the Docker mount below (-v "$CONTRACT_DIR":/code) puts
# the optimizer's own artifacts/ output directly at $ROOT/artifacts -- the
# optimizer only ever adds/overwrites files matching packages it just
# built, it never deletes a leftover .wasm from a contract that was since
# renamed or removed from the workspace. Without this, artifacts/
# accumulates stale duplicates forever (this happened in practice: 5
# pre-_cw-suffix wasm files sat alongside their current replacements for
# months). Only do this for a full-workspace run -- a scoped single-contract
# build (CONTRACT_DIR=./contracts/foo, e.g. for a quick dev iteration)
# should not wipe out every other contract's already-built artifact.
if [ "$(realpath "$CONTRACT_DIR")" = "$(realpath "$ROOT")" ]; then
	rm -f "$ROOT"/artifacts/*.wasm "$ROOT"/artifacts/checksums.txt
fi

build_one() {
	local feat_list="$1"   # comma-separated cargo features or empty
	local label suffix cargo_flags

	if [ -z "$feat_list" ]; then
		label="default"
		suffix=""
		cargo_flags=""
	else
		# Normalize suffix-friendly label (replace commas with '+')
		label=$(echo "$feat_list" | tr ',' '+')
		suffix="-$label"
		cargo_flags="--no-default-features --features $feat_list"
	fi

	echo "\n== Building ($label) in $CONTRACT_DIR with cosmwasm/optimizer:$OPTIMIZER_TAG =="
	docker run --rm \
		-e "CARGO_FLAGS=$cargo_flags" \
		-e "CARGO_ARGS=$cargo_flags" \
		-e "FEATURES=$feat_list" \
		-v "$CONTRACT_DIR":/code \
		--mount type=volume,source="$(basename "$CONTRACT_DIR")_cache",target=/code/target \
		--mount type=volume,source=registry_cache,target=/usr/local/cargo/registry \
		cosmwasm/optimizer:${OPTIMIZER_TAG}

	# Copy and suffix artifacts
	shopt -s nullglob
	for f in "$CONTRACT_DIR"/artifacts/*.wasm; do
		base=$(basename "$f")
		name="${base%.wasm}"
		out="$ROOT/artifacts/${name}${suffix}.wasm"
		if [ "$(realpath "$f")" = "$(realpath "$out")" ]; then
            continue
        fi
        cp -v "$f" "$out"
    done
}

# Split FEATURE_SETS by semicolon into array (empty entries allowed)
IFS=';' read -r -a sets <<< "$FEATURE_SETS"
if [ ${#sets[@]} -eq 0 ]; then
	sets=("")
fi

for s in "${sets[@]}"; do
	build_one "$s"
done

echo "\nAll optimized artifacts are in $ROOT/artifacts"

