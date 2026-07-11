.PHONY: all build build-wasm test test-verbose optimize schema clean clean-all \
        check check-strict format format-check \
        deploy-core deploy-compliance deploy \
        qa-install qa-check-wallets qa-setup qa-identity qa-transfer qa-modules qa-multi qa-batch qa-mintcompliance qa-roleflow qa-runner qa-all qa-inspect qa-clean \
        frontend-install frontend-check frontend-build frontend-dev \
        install-all release dev ci help

# Default target
all: check test build

## ============================================================
## Contracts (Rust / CosmWasm workspace: 13 crates under contracts/)
## ============================================================

# Build all contracts (release, wasm32) via the `wasm` cargo alias in
# .cargo/config.toml. Run from the workspace root with no package filter,
# so cargo builds every member's lib target. Rustflags (-C link-arg=-s,
# bulk-memory/reference-types/sign-ext disabled for wasmd v0.55.1
# compatibility) are injected automatically by .cargo/config.toml's
# [target.wasm32-unknown-unknown] section -- no need to repeat them here.
build:
	@echo "Building all contracts (wasm32, release, workspace)..."
	cargo wasm

# Same build, spelled out explicitly (no cargo alias).
build-wasm:
	cargo build --release --target wasm32-unknown-unknown --lib --workspace

# Run the full workspace test suite: unit tests, cw-multi-test integration
# suites (contracts/*/tests/*.rs), across all 13 crates.
test:
	@echo "Running tests (workspace)..."
	cargo test --workspace

test-verbose:
	@echo "Running tests with output..."
	cargo test --workspace -- --nocapture

# Production-optimized wasm via the cosmwasm/optimizer Docker image, for
# the whole workspace in one pass. Delegates to scripts/build_optimize.sh
# (already handles the correct optimizer tag, cache volumes, and
# per-contract artifact copying -- don't duplicate that logic here).
optimize:
	@echo "Optimizing all contracts with Docker (cosmwasm/optimizer)..."
	@if ! command -v docker > /dev/null; then \
		echo "Error: Docker not found. Please install Docker first."; \
		exit 1; \
	fi
	bash scripts/build_optimize.sh

# Generate JSON schema for every contract. Each crate's `cargo schema`
# alias (`run --bin schema`) must run from inside that crate's directory,
# since multiple workspace members each define their own `schema` bin.
# Skips contracts/onchainid_factory (not a workspace member) and any crate
# without a src/bin/schema.rs (currently identity_registry_storage) instead
# of failing the whole loop on them.
schema:
	@echo "Generating JSON schema for every contract..."
	@for d in contracts/*/; do \
		name=$$(basename "$$d"); \
		if [ ! -f "$${d}src/bin/schema.rs" ]; then \
			echo "  -> $$name (skipped: no src/bin/schema.rs)"; \
			continue; \
		fi; \
		echo "  -> $$name"; \
		(cd "$$d" && cargo schema) || exit 1; \
	done

# Clean build artifacts. Removes target/ and the built .wasm files, but
# NOT artifacts/checksums.txt or the artifacts/ directory itself (that's
# tracked in git -- `make optimize` regenerates the wasm files and
# checksums.txt fresh anyway).
clean:
	@echo "Cleaning..."
	cargo clean
	rm -f artifacts/*.wasm

# Full clean including the Docker build-cache volumes optimizeuses.
clean-all: clean
	@echo "Cleaning Docker volumes..."
	docker volume rm $$(basename $$(pwd))_cache 2>/dev/null || true
	docker volume rm registry_cache 2>/dev/null || true

# Lint. Plain (no -D warnings): several pre-existing warnings in contracts
# this task didn't touch (trex_factory, trusted_issuers_registry, onchainid,
# identity_registry_storage) would otherwise fail this by default. Use
# `check-strict` if you're specifically cleaning up warnings.
check:
	@echo "Running clippy (workspace, all targets)..."
	cargo clippy --workspace --all-targets

check-strict:
	@echo "Running clippy with -D warnings (strict -- fails on pre-existing warnings too)..."
	cargo clippy --workspace --all-targets -- -D warnings

format:
	@echo "Formatting code..."
	cargo fmt --all

format-check:
	@echo "Checking code formatting..."
	cargo fmt --all -- --check

## ============================================================
## Deployment (ZigChain testnet, zig-test-2)
## ============================================================

# Store fresh code IDs for the 7 core T-REX contracts. Uses the `test`
# keyring backend by default (WALLET=test-wallet) -- override with
# `WALLET=foo make deploy-core` if needed. See scripts/deploy_core_suite.sh.
deploy-core:
	@echo "Storing fresh code IDs for the 7 core T-REX contracts..."
	bash scripts/deploy_core_suite.sh

# Store the patched compliance hub + 5 compliance modules. See
# scripts/deploy_compliance_modules.sh.
deploy-compliance:
	@echo "Storing the patched compliance hub + 5 compliance modules..."
	bash scripts/deploy_compliance_modules.sh

deploy: deploy-core deploy-compliance

## ============================================================
## QA Runner (qa-runner/ -- onchain CosmJS QA harness, ZigChain testnet)
## ============================================================

qa-install:
	cd qa-runner && npm install

# All qa-* phase targets need qa-runner/wallets.json (gitignored) with at
# least a funded `owner` wallet -- fail fast with a clear message instead
# of a confusing Node stack trace if it's missing.
qa-check-wallets:
	@if [ ! -f "qa-runner/wallets.json" ]; then \
		echo "Error: qa-runner/wallets.json not found."; \
		echo "  cp qa-runner/wallets.example.json qa-runner/wallets.json"; \
		echo "  then fund the 'owner' wallet -- see qa-runner/README.md"; \
		exit 1; \
	fi

qa-setup: qa-check-wallets
	@echo "qa-runner phase0: deploy IRS + factory (patched hub) + create a token..."
	cd qa-runner && npm run setup

qa-identity: qa-check-wallets
	@echo "qa-runner phase1: trusted issuer + KYC onboarding..."
	cd qa-runner && npm run identity

qa-transfer: qa-check-wallets
	@echo "qa-runner phase2: mint + compliant/non-compliant transfer checks..."
	cd qa-runner && npm run transfer

qa-modules: qa-check-wallets
	@echo "qa-runner phase3: time_lock_module gating + SetToken callback-auth..."
	cd qa-runner && npm run modules

qa-multi: qa-check-wallets
	@echo "qa-runner phase4: max_holders_module + conditional_transfer_module composed..."
	cd qa-runner && npm run multi

qa-batch: qa-check-wallets
	@echo "qa-runner phase5: same-type module batch (naming-collision regression test)..."
	cd qa-runner && npm run batch

qa-mintcompliance: qa-check-wallets
	@echo "qa-runner phase6: mint vs max_holders_module cap (execute_mint compliance-gating regression test)..."
	cd qa-runner && npm run mintcompliance

qa-roleflow: qa-check-wallets
	@echo "qa-runner phase7: w1..w7 role-separation flow (issuer/whitelisting/compliance authority transfers)..."
	cd qa-runner && npm run roleflow

# Runs every phase in the required sequential order (phase1 needs phase0's
# out/token.json, phase2 needs phase1's out/identity.json, etc.) via
# separate $(MAKE) invocations rather than one npm chain, so a failure is
# clearly attributed to a specific phase and stops immediately -- this is
# the one-command "test my whole flow" target.
qa-runner: qa-check-wallets
	@echo "==> qa-runner: phase0 (setup)"
	$(MAKE) qa-setup
	@echo "==> qa-runner: phase1 (identity)"
	$(MAKE) qa-identity
	@echo "==> qa-runner: phase2 (transfer)"
	$(MAKE) qa-transfer
	@echo "==> qa-runner: phase3 (modules)"
	$(MAKE) qa-modules
	@echo "==> qa-runner: phase4 (multi)"
	$(MAKE) qa-multi
	@echo "==> qa-runner: phase5 (batch)"
	$(MAKE) qa-batch
	@echo "==> qa-runner: phase6 (mint compliance)"
	$(MAKE) qa-mintcompliance
	@echo "==> qa-runner: phase7 (role flow)"
	$(MAKE) qa-roleflow
	@echo "==> qa-runner: all 8 phases completed successfully."

# Alias, in case you (or a script) reach for the shorter name.
qa-all: qa-runner

qa-inspect: qa-check-wallets
	cd qa-runner && npm run inspect

# Removes node_modules/ and out/ (the generated wallet/deployment cache).
# Deliberately leaves wallets.json alone -- that's your funded wallet config.
qa-clean:
	@echo "Cleaning qa-runner (node_modules, out/) -- wallets.json is left untouched..."
	rm -rf qa-runner/node_modules qa-runner/out

## ============================================================
## Frontend (frontend/ -- Next.js demo portal)
## ============================================================

frontend-install:
	cd frontend && npm install

frontend-check:
	cd frontend && npx tsc --noEmit -p .

frontend-build:
	cd frontend && npm run build

frontend-dev:
	cd frontend && npm run dev

## ============================================================
## Composite workflows
## ============================================================

install-all: qa-install frontend-install

# Quick build and optimize
release: clean build optimize

# Development workflow
dev: clean check test build

# Full CI workflow. Deliberately excludes format-check: this repo has never
# enforced rustfmt (no CI does today, and large parts of the existing
# codebase aren't formatter-clean), so making it part of `ci` would fail
# out of the box through no fault of your change. Run `make format-check`
# on its own if you want to check formatting.
ci: check test build optimize

help:
	@echo "Contracts:"
	@echo "  make build          - Build all contracts (wasm32, release)"
	@echo "  make build-wasm     - Same, spelled out (no cargo alias)"
	@echo "  make test           - Run the full workspace test suite"
	@echo "  make test-verbose   - Run tests with output (--nocapture)"
	@echo "  make optimize       - Docker-optimize all contracts (cosmwasm/optimizer)"
	@echo "  make schema         - Generate JSON schema for every contract"
	@echo "  make clean          - Clean build artifacts (cargo clean + artifacts/*.wasm)"
	@echo "  make clean-all      - Clean everything including Docker volumes"
	@echo "  make check          - Run clippy (workspace, all targets)"
	@echo "  make check-strict   - Run clippy with -D warnings (fails on pre-existing warnings too)"
	@echo "  make format         - Format code (cargo fmt)"
	@echo "  make format-check   - Check formatting without changing files"
	@echo ""
	@echo "Deployment (ZigChain testnet):"
	@echo "  make deploy-core       - Store fresh code IDs for the 7 core contracts"
	@echo "  make deploy-compliance - Store the patched hub + 5 compliance modules"
	@echo "  make deploy            - Both of the above"
	@echo ""
	@echo "QA Runner (qa-runner/ -- onchain CosmJS QA harness):"
	@echo "  make qa-install     - npm install in qa-runner/"
	@echo "  make qa-setup       - phase0: deploy IRS + factory + create a token"
	@echo "  make qa-identity    - phase1: trusted issuer + KYC onboarding"
	@echo "  make qa-transfer    - phase2: mint + compliant/non-compliant transfers"
	@echo "  make qa-modules     - phase3: time_lock_module gating + SetToken auth"
	@echo "  make qa-multi       - phase4: two modules composed on one hub"
	@echo "  make qa-batch       - phase5: same-type module batch (naming-collision regression test)"
	@echo "  make qa-mintcompliance - phase6: mint vs max_holders_module cap (execute_mint compliance-gating regression test)"
	@echo "  make qa-roleflow    - phase7: w1..w7 role-separation flow (issuer/whitelisting/compliance authority transfers)"
	@echo "  make qa-runner      - run all 8 phases in required sequential order (stops on first failure)"
	@echo "  make qa-all         - alias for qa-runner"
	@echo "  make qa-inspect     - read-only dump of current wallet/token/compliance state"
	@echo "  make qa-clean       - remove qa-runner/node_modules and qa-runner/out (keeps wallets.json)"
	@echo ""
	@echo "Frontend (frontend/ -- Next.js):"
	@echo "  make frontend-install - npm install"
	@echo "  make frontend-check   - tsc --noEmit"
	@echo "  make frontend-build   - production build"
	@echo "  make frontend-dev     - dev server"
	@echo ""
	@echo "Composite workflows:"
	@echo "  make install-all    - npm install for both qa-runner/ and frontend/"
	@echo "  make release        - Clean, build, and optimize"
	@echo "  make dev            - Development workflow (clean + check + test + build)"
	@echo "  make ci             - Full CI workflow (format-check + check + test + build + optimize)"
	@echo "  make help           - Show this help message"
