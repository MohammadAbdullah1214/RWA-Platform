# Demo Deployment Scenario

This guide shows how to instantiate TREX contracts for a demo platform:

Actors:
- Platform owner (deployer)
- Trusted KYC issuer
- 3 investors
- 2 funds (RealEstate and Stocks)

Goals:
1. Instantiate core contracts (ClaimTopicsRegistry, TrustedIssuersRegistry, IdentityRegistry, Compliance, Factory) — use existing scripts.
2. Create a KYC issuer and add them to TIR for KYC topic (topic id: 1).
3. Instantiate OnchainID per investor and fund (each identity is a contract instance).
4. Issuer issues a KYC claim to each investor (so they can hold/receive tokens).
5. Create two asset tokens via TREX Factory for each fund.
6. Funds mint tokens to investors (simulate purchases).

Prerequisites:
- Chain node, `zigchaind` CLI installed and configured
- Keys funded for: deployer (KEY), issuer (ISSUER_KEY), investor1..3 (INV1_KEY..), fund keys (FUND1_KEY, FUND2_KEY)
- Code IDs stored and contracts uploaded; `scripts/last_deploy.env` should contain `CODE_ONCHAINID`, `CODE_TIR`, `CODE_CTR`, `FACTORY_ADDR`, etc.

Quick commands (high level):

1) Run base instantiation (if not yet done):

   ./scripts/deploy_02_instantiate.sh

2) Deploy factory (if not done):

   ./scripts/deploy_factory.sh

3) Run the demo script (non-interactive, uses keys in keyring):

   ./scripts/deploy_demo_scenario.sh

What the script does in detail:
- Adds `ISSUER_KEY` address to TrustedIssuersRegistry (topic 1 = KYC).
- Creates OnchainID instances for each investor and fund (owner set to respective address, trusted_issuers set to TIR address).
- The issuer (`ISSUER_KEY`) adds a KYC claim to each investor's OnchainID contract.
- Uses the TREX Factory to create two tokens for funds and sets an initial supply for fund owners.
- Mints tokens from each fund to each investor to simulate purchases.

Manual verification examples:
- Check that issuer is added to TIR:
  zigchaind query wasm contract-state smart $TIR_ADDR '{"is_issuer_for_topic":{"issuer":"<issuer_addr>","topic":1}}' --node $ZIG_NODE

- Check investor has a valid claim:
  zigchaind query wasm contract-state smart $INV1_ONCHAIN_ADDR '{"has_valid_claim":{"topic":1}}' --node $ZIG_NODE

- Check token balance:
  zigchaind query wasm contract-state smart $FUND1_TOKEN_ADDR '{"balance":{"address":"<investor_addr>"}}' --node $ZIG_NODE

Notes & tips:
- All keys must be present in keyring and have enough test funds to pay fees.
- The demo script is non-destructive but it executes transactions; run on a testnet/local chain only.
- For more complex sale flows (order book, escrow), integrate with your frontend or implement a marketplace contract.

If you want, I can:
- Make the demo script more robust (create keys if missing, mint faucet funds).
- Add automated checks / assertions that verify balances and claims at the end.
