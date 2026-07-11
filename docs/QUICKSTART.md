# Quickstart (ZigChain testnet)

Goal
- Build artifacts, run the live T‑REX test suite, verify state, and optionally deploy using the provided scripts.

Prereqs
- Docker (for optimizer)
- ZigChain CLI: zigchaind
- jq (optional but recommended)
- Testnet funds on your key

Paths
- Artifacts: artifacts/
- Scripts: scripts/
- Docs: docs/

1) Environment setup
```bash
# From repo root
cp scripts/validators_env.example scripts/validators.env
# Edit scripts/validators.env and set:
#   ZIG_NODE, ZIG_CHAIN_ID, KEYRING_BACKEND, KEY, GAS_PRICES, GAS_ADJ
```

2) Build optimized WASM (deterministic)
```bash
docker run --rm -v "$(pwd)":/code \
  --mount type=volume,source="$(basename "$(pwd)")_cache",target=/code/target \
  --mount type=volume,source=registry_cache,target=/usr/local/cargo/registry \
  cosmwasm/optimizer:0.17.0

# Verify checksums
cd artifacts && sha256sum --check checksums.txt && cd -
```

3) Run live T‑REX test suite (on-chain)
- FIXUP configures honest IR/compliance/kyc to match policy; no stubs.
```bash
FIXUP=1 bash scripts/validators_09_trex_compat.sh scripts/validators.env
# Subsequent runs without changing chain state
bash scripts/validators_09_trex_compat.sh scripts/validators.env
# Optional: revert setup
REVERT=1 FIXUP=0 bash scripts/validators_09_trex_compat.sh scripts/validators.env

Start from scratch — full test flow
- When you want to run everything from a clean slate (store, instantiate, post-init, FIXUP and test), follow these steps.

```bash
# 0) Prepare env file (create and edit values in scripts/validators.env)
cp scripts/validators_env.example scripts/validators.env
# Edit scripts/validators.env: set ZIG_NODE, ZIG_CHAIN_ID, KEYRING_BACKEND, KEY, GAS_PRICES, GAS_ADJ, and OUT_DIR if needed

# 1) Verify CLI/node and keys
bash scripts/status_check.sh scripts/validators.env

# 2) Build optimized WASM (if you modified code)
docker run --rm -v "$(pwd)":/code \
  --mount type=volume,source="$(basename "$(pwd)")_cache",target=/code/target \
  --mount type=volume,source=registry_cache,target=/usr/local/cargo/registry \
  cosmwasm/optimizer:0.17.0

# 3) Store + Instantiate + Post-init (deploy fresh)
# Store WASMs and write code_ids to scripts/vars
./scripts/deploy_01_store.sh

# Instantiate token and companion contracts (set OWNER/ISSUER/CONTROLLER/INITIAL holder)
OWNER=<addr> ISSUER=<addr> CONTROLLER=<addr> INITIAL_HOLDER=<addr> INITIAL_AMOUNT=1000000 \
  ./scripts/deploy_02_instantiate.sh

# Post-instantiate: set KYC limits, compliance config, sanity queries
CONTRACT=$(cat scripts/vars/token_addr) OWNER=<owner_addr> TARGET_ADDR=<user_addr> LIMIT=100000 \
  ./scripts/deploy_03_post_instantiate.sh

# (alternatively use the full wrapper)
./scripts/deploy_full.sh

# 4) Run FIXUP to configure IR/Compliance/KYC for honest PASS (optional but recommended)
FIXUP=1 bash scripts/validators_09_trex_compat.sh scripts/validators.env

# 5) Run the validator/test suite (idempotent checks)
bash scripts/validators_09_trex_compat.sh scripts/validators.env | tee /tmp/trex_compat_run.log

# 6) Verify on-chain snapshot/assertions
bash scripts/verify_onchain.sh scripts/validators.env
bash scripts/verify_assertions.sh

# 7) Optional: REVERT to undo FIXUP (if you want to leave chain in prior state)
REVERT=1 FIXUP=0 bash scripts/validators_09_trex_compat.sh scripts/validators.env
```
```

4) Verify snapshot and assertions
```bash
bash scripts/verify_onchain.sh scripts/validators.env
bash scripts/verify_assertions.sh
```

5) Optional: Deploy the token (modular scripts)
```bash
# 1) Store wasm and save .last_code_id
./scripts/deploy_01_store.sh

# 2) Instantiate (set params inline)
OWNER=<addr> ISSUER=<addr> CONTROLLER=<addr> INITIAL_HOLDER=<addr> INITIAL_AMOUNT=1000000 \
  ./scripts/deploy_02_instantiate.sh

# 3) Post-instantiate (set limits/kyc and sanity queries)
CONTRACT=<contract_addr> OWNER=<owner_addr> TARGET_ADDR=<user_addr> LIMIT=100000 \
  ./scripts/deploy_03_post_instantiate.sh

# Or use the guided wrapper:
./scripts/deploy_wrapper.sh
```

6) Manual execute cheatsheet (common actions)
```bash
# Export addresses (written by scripts into scripts/vars/*)
export TOKEN=$(cat scripts/vars/token_addr)
export IR=$(cat scripts/vars/ir_addr)
export CTR=$(cat scripts/vars/ctr_addr)
export TIR=$(cat scripts/vars/tir_addr)
export COMP=$(cat scripts/vars/comp_addr)

# Token
zigchaind tx wasm execute "$TOKEN" '{"transfer":{"recipient":"<to>","amount":"1"}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

zigchaind tx wasm execute "$TOKEN" '{"approve":{"spender":"<bob>","amount":"1"}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

# transfer_from must be sent by spender (<bob>) and <bob> must be verified + funded for gas
zigchaind tx wasm execute "$TOKEN" '{"transfer_from":{"owner":"<owner>","recipient":"<to>","amount":"1"}}' \
  --from "<bob_key>" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

zigchaind tx wasm execute "$TOKEN" '{"mint":{"recipient":"<to>","amount":"5"}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

zigchaind tx wasm execute "$TOKEN" '{"burn":{"amount":"2"}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

zigchaind tx wasm execute "$TOKEN" '{"pause":{}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

zigchaind tx wasm execute "$TOKEN" '{"unpause":{}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

zigchaind tx wasm execute "$TOKEN" '{"freeze":{"address":"<addr>"}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

zigchaind tx wasm execute "$TOKEN" '{"unfreeze":{"address":"<addr>"}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

zigchaind tx wasm execute "$TOKEN" '{"replace_wallet":{"lost":"<old>","new":"<new>"}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

# controller-only; now enforces compliance and requires verified receiver
zigchaind tx wasm execute "$TOKEN" '{"force_transfer":{"from":"<from>","to":"<to>","amount":"1"}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

# Compliance
zigchaind tx wasm execute "$COMP" '{"set_allowed_countries":{"countries":["US"]}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

zigchaind tx wasm execute "$COMP" '{"set_per_address_limit":{"address":"<addr>","limit":"50"}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

zigchaind query wasm contract-state smart "$COMP" '{"can_transfer":{"token":"'"$TOKEN"'","from":"<from>","to":"<to>","amount":"25"}}' \
  --node "$ZIG_NODE"

# IR / CTR / TIR
zigchaind tx wasm execute "$CTR" '{"set_required_topics":{"topics":[1,2]}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

zigchaind tx wasm execute "$TIR" '{"add_issuer":{"issuer":"<issuer_addr>","topics":[1,2]}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y

zigchaind tx wasm execute "$IR" '{"register_identity":{"wallet":"<addr>","identity_addr":"<onchainid_addr>","country":"US"}}' \
  --from "$KEY" --gas-prices 0.0025uzig --gas auto --gas-adjustment 1.3 \
  --chain-id "$ZIG_CHAIN_ID" --node "$ZIG_NODE" -y
```

7) Manual query cheatsheet (verification)
```bash
# Token
zigchaind query wasm contract-state smart "$TOKEN" '{"token_info":{}}' --node "$ZIG_NODE"
zigchaind query wasm contract-state smart "$TOKEN" '{"total_supply":{}}' --node "$ZIG_NODE"
zigchaind query wasm contract-state smart "$TOKEN" '{"balance":{"address":"<addr>"}}' --node "$ZIG_NODE"
zigchaind query wasm contract-state smart "$TOKEN" '{"allowance":{"owner":"<owner>","spender":"<spender>"}}' --node "$ZIG_NODE"
zigchaind query wasm contract-state smart "$TOKEN" '{"paused":{}}' --node "$ZIG_NODE"
zigchaind query wasm contract-state smart "$TOKEN" '{"frozen":{"address":"<addr>"}}' --node "$ZIG_NODE"
zigchaind query wasm contract-state smart "$TOKEN" '{"validators":{}}' --node "$ZIG_NODE"
zigchaind query wasm contract-state smart "$TOKEN" '{"agents":{}}' --node "$ZIG_NODE"
zigchaind query wasm contract-state smart "$TOKEN" '{"rule_plugins":{}}' --node "$ZIG_NODE"

# Compliance / IR / CTR / TIR
zigchaind query wasm contract-state smart "$COMP" '{"config":{}}' --node "$ZIG_NODE"
zigchaind query wasm contract-state smart "$COMP" '{"can_transfer":{"token":"'"$TOKEN"'","from":"<from>","to":"<to>","amount":"100"}}' --node "$ZIG_NODE"
zigchaind query wasm contract-state smart "$IR"  '{"is_verified":{"wallet":"<addr>"}}' --node "$ZIG_NODE"
zigchaind query wasm contract-state smart "$CTR" '{"required_topics":{}}' --node "$ZIG_NODE"
zigchaind query wasm contract-state smart "$TIR" '{"all_issuers":{}}' --node "$ZIG_NODE"
```

Notes
- Optimizer version is unified at cosmwasm/optimizer:0.17.0 (see .gitpod.Dockerfile and docs).
- Tightened: force_transfer enforces compliance and requires the receiver to be verified.
- Full docs and API reference: see docs/README.md and docs/api/.
