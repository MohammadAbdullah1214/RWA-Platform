#!/usr/bin/env bash
set -euo pipefail

# Build optimized Wasm for core and wrapper contracts.
# Usage:
#   bash scripts/build_all_wasm.sh
# Env:
#   OPTIMIZER_TAG=0.17.0       # override optimizer image tag

ROOT=$(cd "$(dirname "$0")/.." && pwd)
OPTIMIZER_TAG=${OPTIMIZER_TAG:-0.17.0}

echo "Building core (cw3643_token) default + tokenfactory_native"
FEATURE_SETS=";tokenfactory_native" OPTIMIZER_TAG="$OPTIMIZER_TAG" CONTRACT_DIR="$ROOT/contracts/cw3643-token" \
  bash "$ROOT/scripts/build_optimize.sh"

echo "\nBuilding wrapper (zig_tokenfactory_wrapper) default + tokenfactory_native"
FEATURE_SETS=";tokenfactory_native" OPTIMIZER_TAG="$OPTIMIZER_TAG" CONTRACT_DIR="$ROOT/contracts/zig_tokenfactory_wrapper" \
  bash "$ROOT/scripts/build_optimize.sh"

echo "\nDone. Combined artifacts in $ROOT/artifacts"
