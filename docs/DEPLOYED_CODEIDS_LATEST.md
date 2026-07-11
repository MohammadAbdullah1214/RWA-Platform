# Deployed Code IDs (Latest)

These code IDs were stored on ZigChain testnet using the `rwa` key and the
optimized wasm artifacts in `artifacts/`.

Network:
- Chain ID: zig-test-2
- RPC: https://rpc.zigscan.net
- Store key: rwa
- Keyring backend: file
- Gas adjustment: 1.4
- Gas prices: 0.025uzig

## Code IDs

| Contract | WASM | Code ID |
| --- | --- | --- |
| OnchainID | artifacts/onchainid_optimized.wasm | 1668 |
| ClaimTopicsRegistry | artifacts/claim_topics_registry_optimized.wasm | 1669 |
| TrustedIssuersRegistry | artifacts/trusted_issuers_registry_optimized.wasm | 1670 |
| IdentityRegistry | artifacts/identity_registry_optimized.wasm | 1671 |
| ComplianceContract | artifacts/compliance_contract_optimized.wasm | 1672 |
| CW3643 Token | artifacts/cw3643_token_optimized.wasm | 1673 |
| TREX Factory | artifacts/trex_factory.wasm | 1674 |

## Scenario Wallets

| Role | Key name | Address |
| --- | --- | --- |
| Platform owner | mywallet_recovered | zig1rtrnuyh5s3y367az3600sy4ujheyccq70vjps2 |
| KYC issuer | issuer_kyc | zig1mfs7e8ut85g8fcxw4lr49d3404usljwxpk4nm2 |
| Investor 1 | investor1 | zig1hgjnxhu9cssclk7g0wakpanz7ax2ns0cg7syk9 |
| Investor 2 | investor2 | zig1kx04nprflu0vq5erqnh7nyx9xk0h4wneky6mja |
| Investor 3 | investor3 | zig1lan7tcfkhpau22ajwswwc0fx58k838kmyavzum |
| Fund (RealEstate) | fund_realestate | zig1sr7sla9prdzgyf453ywrc9hue4za0kut7jmeqm |
| Fund (Stocks) | fund_stocks | zig19cffmzhul8fqvyqk4wxqwmvj85el0vr0kefctn |

## Instantiated Addresses

| Contract | Address |
| --- | --- |
| ClaimTopicsRegistry | zig1t0ragkey8dxnzacmy2pd8w5255qg23v7t5g9f06d88ty79wgzd6spw7m60 |
| TrustedIssuersRegistry | zig1mk83hyfjq0nr2q3ej44j6zd8wwappr50zpa87s74r7mx7tu824cqfnsg5v |
| IdentityRegistry | zig1vth88kets72vp8zwj28uqe4zkzthavcsnjg4ce407sw2mudkdcjqc2fh5m |
| ComplianceContract | zig1zxwtghu2t98z7dryecjxmlqr75rus7sjzvcyz9hhlcs6vwdcn4nsx96gkg |
| TREX Factory | zig14f2w4p9gdgkdh66qg55cs6mlf0ya9grl7uytnc4aw8wz8keh6g9q6sxd7k |

## OnchainID Instances

| Owner | OnchainID Address |
| --- | --- |
| Investor 1 | zig1xdn3yevwn4txsfswjh2lnk8mu7srgaamgc8rd5nsq9gkvw3nxj9snhqhnd |
| Investor 2 | zig1fxvxrgxfg2wa4edpx6f6thwne43fcxk7t8vynndd6h0s5f2we2ks63gvwk |
| Investor 3 | zig13c4udfgypn2gdg6jsa7j90gsun9962gg36nma0wmtl3avy3rg0lqmlq40w |
| Fund RealEstate | zig1nuvq66l5yj9tnjs00ns9k2xgda2h62lcaaqazdewx0xt7agfw7xq5x492s |
| Fund Stocks | zig1j4uk0wywn9xna4kkqd3uyztyr46km8cc2w5lep6dv2ctz9j96zusx9v8pl |

## Token Instances (Factory Created)

| Token | Address | Issuer |
| --- | --- | --- |
| RealEstate Fund (REFT) | zig1stejrmcpjw8y707cdeqa9t4yta0asrzy4ahu8v4fe9uv843rywss56sw6h | fund_realestate |
| Stocks Fund (STKT) | zig1534ffnjjgdtthasgwgxtlhtjgvajrwr826tul5wqff4gkppd2lmqj248qj | fund_stocks |

## Actions Completed

- TIR: KYC issuer added for topic 1.
- IR: Investors 1-3 registered with their OnchainID addresses.
- OnchainID: KYC claims added for Investors 1-3 (topic 1).
- Factory: Created RealEstate and Stocks fund tokens.
- Mint: RealEstate tokens minted to Investor 1 and Investor 2.

## Pending

- Mint remaining tokens (RealEstate to Investor 3, Stocks to all investors).
