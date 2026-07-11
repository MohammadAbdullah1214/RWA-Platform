# Deployment Guide (Developer)

This is the technical step-by-step record of how the current demo was deployed,
from storing code to minting tokens. It mirrors the executed flow and captures
the key addresses and contract wiring.

Reference data:
- `docs/DEPLOYED_CODEIDS_LATEST.md` (code IDs + addresses)
- `scripts/last_deploy.env` (single source of truth for env values)

## 0) Environment

Runtime variables used for most tx:
```bash
export KEY=mywallet_recovered
export KEYRING_BACKEND=test
export ZIG_NODE=https://rpc.zigscan.net
export ZIG_CHAIN_ID=zig-test-2
export GAS_ADJ=1.5
export GAS_PRICES=0.025uzig
```

Store-only key (upload permissions):
```bash
export STORE_KEY=rwa
export KEYRING_BACKEND=file
export ZIG_NODE=https://rpc.zigscan.net
export ZIG_CHAIN_ID=zig-test-2
export GAS_ADJ=1.4
export GAS_PRICES=0.025uzig
```

## 1) Store all contracts (rwa key)

WASM files stored (optimized):
- `artifacts/onchainid_optimized.wasm`
- `artifacts/claim_topics_registry_optimized.wasm`
- `artifacts/trusted_issuers_registry_optimized.wasm`
- `artifacts/identity_registry_optimized.wasm`
- `artifacts/compliance_contract_optimized.wasm`
- `artifacts/cw3643_token_optimized.wasm`
- `artifacts/trex_factory.wasm`

Each store used:
```bash
zigchaind tx wasm store <WASM_PATH> \
  --from $STORE_KEY --keyring-backend file \
  --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
  --gas auto --gas-adjustment $GAS_ADJ --gas-prices $GAS_PRICES \
  --output json -y
```

Code IDs (stored):
- OnchainID: 1668
- ClaimTopicsRegistry: 1669
- TrustedIssuersRegistry: 1670
- IdentityRegistry: 1671
- ComplianceContract: 1672
- CW3643 Token: 1673
- TREX Factory: 1674

## 2) Instantiate core infrastructure

All contracts below were instantiated by the platform owner and wired together.

1) ClaimTopicsRegistry (CTR)
```bash
{"owner":"<platform_owner>","required_topics":[1]}
```

2) TrustedIssuersRegistry (TIR)
```bash
{"owner":"<kyc_issuer>"}
```

3) IdentityRegistry (IR)
```bash
{"owner":"<platform_owner>","trusted_issuers":"<TIR_ADDR>","claim_topics":"<CTR_ADDR>"}
```

4) ComplianceContract
```bash
{"owner":"<platform_owner>","identity_registry":"<IR_ADDR>"}
```

5) TREX Factory
```bash
{"token_code_id":1673,"identity_registry":"<IR_ADDR>","compliance":"<COMPLIANCE_ADDR>","default_owner":"<platform_owner>","default_issuer":"<platform_owner>","default_controller":"<platform_owner>"}
```

Core addresses:
- CTR: `zig1t0ragkey8dxnzacmy2pd8w5255qg23v7t5g9f06d88ty79wgzd6spw7m60`
- TIR: `zig1mk83hyfjq0nr2q3ej44j6zd8wwappr50zpa87s74r7mx7tu824cqfnsg5v`
- IR: `zig1vth88kets72vp8zwj28uqe4zkzthavcsnjg4ce407sw2mudkdcjqc2fh5m`
- Compliance: `zig1zxwtghu2t98z7dryecjxmlqr75rus7sjzvcyz9hhlcs6vwdcn4nsx96gkg`
- Factory: `zig14f2w4p9gdgkdh66qg55cs6mlf0ya9grl7uytnc4aw8wz8keh6g9q6sxd7k`

## 3) Add KYC issuer to TIR (topic 1)

```bash
zigchaind tx wasm execute $TIR_ADDR \
  "{\"add_issuer\":{\"issuer\":\"$KYC_ISSUER\",\"topics\":[1]}}" \
  --from issuer_kyc ...
```

## 4) Create OnchainID instances

OnchainID is per wallet:
- Investors 1-3
- Fund RealEstate
- Fund Stocks

Instantiate message:
```bash
{"owner":"<wallet_addr>","trusted_issuers":"<TIR_ADDR>"}
```

OnchainID addresses:
- Investor 1: `zig1xdn3yevwn4txsfswjh2lnk8mu7srgaamgc8rd5nsq9gkvw3nxj9snhqhnd`
- Investor 2: `zig1fxvxrgxfg2wa4edpx6f6thwne43fcxk7t8vynndd6h0s5f2we2ks63gvwk`
- Investor 3: `zig13c4udfgypn2gdg6jsa7j90gsun9962gg36nma0wmtl3avy3rg0lqmlq40w`
- Fund RealEstate: `zig1nuvq66l5yj9tnjs00ns9k2xgda2h62lcaaqazdewx0xt7agfw7xq5x492s`
- Fund Stocks: `zig1j4uk0wywn9xna4kkqd3uyztyr46km8cc2w5lep6dv2ctz9j96zusx9v8pl`

## 5) Register investors in IR

Each investor is linked to their OnchainID:
```bash
{"register_identity":{"wallet":"<investor>","identity_addr":"<investor_onid>","country":"US"}}
```

## 6) Add KYC claims to investors

Issuer adds topic 1 claim to each investor OnchainID:
```bash
{"add_claim":{"topic":1,"issuer":"<kyc_issuer>","data":"KYC_OK","expires_at":null}}
```

## 7) Create fund tokens via Factory

Use Factory update + create:
```bash
{"update_config":{"default_issuer":"<fund_wallet>"}}
{"create_token":{"reference_id":"FUND-RE-001","name":"RealEstate Fund Token","symbol":"REFT","decimals":6,"description":"RealEstate Fund Token","legal_owner":"<fund_wallet>"}}
```

```bash
{"update_config":{"default_issuer":"<fund_wallet>"}}
{"create_token":{"reference_id":"FUND-STK-001","name":"Stocks Fund Token","symbol":"STKT","decimals":6,"description":"Stocks Fund Token","legal_owner":"<fund_wallet>"}}
```

Tokens (factory-created):
- RealEstate (REFT): `zig1stejrmcpjw8y707cdeqa9t4yta0asrzy4ahu8v4fe9uv843rywss56sw6h`
- Stocks (STKT): `zig1534ffnjjgdtthasgwgxtlhtjgvajrwr826tul5wqff4gkppd2lmqj248qj`

## 8) Minting status

Minted:
- REFT -> Investor 1
- REFT -> Investor 2

Pending:
- REFT -> Investor 3
- STKT -> Investors 1, 2, 3

## Notes / Gotchas

- Store permissions are restricted. Use `rwa` for code uploads.
- Use `sleep 6-8` between txs to avoid account sequence mismatches.
- Factory creates token contracts; do not instantiate the CW3643 token directly.
