# 🎉 TREX DEPLOYMENT SUCCESS!

**Date:** December 5, 2024  
**Network:** ZigChain zig-test-2 Testnet  
**Deployer:** zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92

---

## ✅ All Contracts Deployed & Instantiated

### Contract Codes (Uploaded)

| Contract | Code ID | Size | Status |
|----------|---------|------|--------|
| ClaimTopicsRegistry | **1562** | 189 KB | ✅ Uploaded |
| TrustedIssuersRegistry | **1563** | 211 KB | ✅ Uploaded |
| OnChainID | **1566** | 218 KB | ✅ Uploaded |
| IdentityRegistry | **1567** | 239 KB | ✅ Uploaded |
| ComplianceContract | **1568** | 262 KB | ✅ Uploaded |
| CW3643Token | **1570** | 536 KB | ✅ Uploaded |

### Contract Instances (Instantiated)

| Contract | Address | TX Hash |
|----------|---------|---------|
| **ClaimTopicsRegistry** | `zig1395e2g3r027zkqzwzd80vndmry2mchmrqsfvlpe08klyhadvx7qsdksx60` | 314CD7DB41E48F47CABD0963D6873174BE7403FC46D89DFCF8D88C691E8A9873 |
| **TrustedIssuersRegistry** | `zig13n35tvz8xynq8sh8gnjf7yjg23ndem8fhhdw6uuwdm035anzsnkqh286at` | 247E78FDA4BB7654A09C4312E951CFD8F085B5100BC7413F8AD23C462B77B139 |
| **IdentityRegistry** | `zig1pjn4hd64fjms4tpuprfdct40cs67xhan4jjjs309rd3rkz7v3sdq2x3ply` | ABBE65254395A455D3EEFE738101F4F10D85849C92E02950C18407AF340C6C45 |
| **ComplianceContract** | `zig1ysn73dvppe782gedztkrm8lssupc42my6lfzjc6xadq5z6xyw05qhyk2y4` | EC8518664369C71EA7407A96757B5F31ED05A0D30C10987115AB7AB1A0E5DF1F |
| **CW3643Token** | `zig1wmaqftzcu3azfeazmsphgl6rn75drkye8dv4j7jdltrzxl23ex4st53f85` | 2A1BB848C92B349B22911235351F3C73D17F50CA70BCFB1CB1DB566277F3DC60 |

---

## 📋 Quick Reference

### Environment Variables
All addresses saved in `scripts/last_deploy.env`:
```bash
TREX_CTR_ADDR=zig1395e2g3r027zkqzwzd80vndmry2mchmrqsfvlpe08klyhadvx7qsdksx60
TREX_TIR_ADDR=zig13n35tvz8xynq8sh8gnjf7yjg23ndem8fhhdw6uuwdm035anzsnkqh286at
TREX_IR_ADDR=zig1pjn4hd64fjms4tpuprfdct40cs67xhan4jjjs309rd3rkz7v3sdq2x3ply
TREX_COMPLIANCE_ADDR=zig1ysn73dvppe782gedztkrm8lssupc42my6lfzjc6xadq5z6xyw05qhyk2y4
TREX_TOKEN_ADDR=zig1wmaqftzcu3azfeazmsphgl6rn75drkye8dv4j7jdltrzxl23ex4st53f85
```

### Query Token Info
```bash
source scripts/last_deploy.env

zigchaind query wasm contract-state smart $TREX_TOKEN_ADDR \
  '{"token_info":{}}' \
  --node $ZIG_NODE --output json | jq
```

### Query Balance
```bash
zigchaind query wasm contract-state smart $TREX_TOKEN_ADDR \
  "{\"balance\":{\"address\":\"$DEPLOYER_ADDR\"}}" \
  --node $ZIG_NODE --output json | jq
```

---

## 🎯 Next Steps

### 1. Set Claim Topics on CTR
```bash
source scripts/last_deploy.env

# Add KYC as required claim topic (topic ID = 1)
zigchaind tx wasm execute $TREX_CTR_ADDR \
  '{"set_required_topics":{"topics":[1]}}' \
  --from mywallet_recovered \
  --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
  --gas auto --gas-adjustment 1.5 --fees 2000uzig \
  --keyring-backend test --output json -y
```

### 2. Deploy Issuer OnChainID
```bash
# Instantiate an OnChainID for the trusted issuer
TX=$(zigchaind tx wasm instantiate 1566 \
  "{\"owner\":\"$DEPLOYER_ADDR\"}" \
  --from mywallet_recovered --label "Issuer-OnChainID" \
  --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
  --gas auto --gas-adjustment 1.5 --fees 3000uzig \
  --keyring-backend test --admin $DEPLOYER_ADDR \
  --output json -y | jq -r '.txhash')

# Wait and get address
sleep 10
ISSUER_IDENTITY=$(zigchaind query tx $TX --node $ZIG_NODE --output json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')

echo "Issuer Identity: $ISSUER_IDENTITY"
```

### 3. Add Trusted Issuer to TIR
```bash
# Add the issuer's OnChainID as trusted for KYC claims (topic 1)
zigchaind tx wasm execute $TREX_TIR_ADDR \
  "{\"add_issuer\":{\"issuer\":\"$ISSUER_IDENTITY\",\"topics\":[1]}}" \
  --from mywallet_recovered \
  --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
  --gas auto --gas-adjustment 1.5 --fees 2000uzig \
  --keyring-backend test --output json -y
```

### 4. Create Test Investor Identity
```bash
# Instantiate OnChainID for test investor
TX=$(zigchaind tx wasm instantiate 1566 \
  "{\"owner\":\"$DEPLOYER_ADDR\"}" \
  --from mywallet_recovered --label "Investor-OnChainID" \
  --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
  --gas auto --gas-adjustment 1.5 --fees 3000uzig \
  --keyring-backend test --admin $DEPLOYER_ADDR \
  --output json -y | jq -r '.txhash')

sleep 10
INVESTOR_IDENTITY=$(zigchaind query tx $TX --node $ZIG_NODE --output json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')

echo "Investor Identity: $INVESTOR_IDENTITY"
```

### 5. Register Investor in IR
```bash
# Map investor wallet to their OnChainID
zigchaind tx wasm execute $TREX_IR_ADDR \
  "{\"register_identity\":{\"wallet\":\"$DEPLOYER_ADDR\",\"identity\":\"$INVESTOR_IDENTITY\",\"country\":840}}" \
  --from mywallet_recovered \
  --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
  --gas auto --gas-adjustment 1.5 --fees 2000uzig \
  --keyring-backend test --output json -y
```

### 6. Add KYC Claim to Investor
```bash
# Add KYC claim (topic 1) signed by trusted issuer
zigchaind tx wasm execute $INVESTOR_IDENTITY \
  '{"add_claim":{"topic":1,"issuer":"'$ISSUER_IDENTITY'","data":"0x..."}}' \
  --from mywallet_recovered \
  --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
  --gas auto --gas-adjustment 1.5 --fees 2000uzig \
  --keyring-backend test --output json -y
```

### 7. Mint Tokens
```bash
# Mint tokens to compliant investor
zigchaind tx wasm execute $TREX_TOKEN_ADDR \
  "{\"mint\":{\"recipient\":\"$DEPLOYER_ADDR\",\"amount\":\"1000000\"}}" \
  --from mywallet_recovered \
  --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
  --gas auto --gas-adjustment 1.5 --fees 3000uzig \
  --keyring-backend test --output json -y
```

### 8. Test Transfer
```bash
# Transfer tokens (should succeed if compliant)
RECIPIENT="zig1..."  # Another registered, KYC'd wallet

zigchaind tx wasm execute $TREX_TOKEN_ADDR \
  "{\"transfer\":{\"recipient\":\"$RECIPIENT\",\"amount\":\"100000\"}}" \
  --from mywallet_recovered \
  --node $ZIG_NODE --chain-id $ZIG_CHAIN_ID \
  --gas auto --gas-adjustment 1.5 --fees 3000uzig \
  --keyring-backend test --output json -y
```

---

## 📊 Deployment Statistics

### Total Costs
- **Upload fees:** 54,500 uzig (~0.0545 ZIG)
- **Instantiation fees:** 17,000 uzig (~0.017 ZIG)
- **Total:** 71,500 uzig (~0.0715 ZIG or ~$0.007 USD)

### Gas Usage
- Total upload gas: ~15.6M
- Total instantiation gas: ~2.8M
- Total gas: ~18.4M

### Deployment Time
- Upload phase: ~15 minutes (including retries)
- Instantiation phase: ~3 minutes
- Total: ~18 minutes

---

## ✅ Verification

Verify all contracts are live:

```bash
source scripts/last_deploy.env

echo "ClaimTopicsRegistry:"
zigchaind query wasm contract-state smart $TREX_CTR_ADDR '{"required_topics":{}}' --node $ZIG_NODE

echo -e "\nTrustedIssuersRegistry:"  
zigchaind query wasm contract-state smart $TREX_TIR_ADDR '{"get_issuers":{}}' --node $ZIG_NODE

echo -e "\nIdentityRegistry:"
zigchaind query wasm contract-state smart $TREX_IR_ADDR '{"get_identity":{"wallet":"'$DEPLOYER_ADDR'"}}' --node $ZIG_NODE

echo -e "\nCW3643Token:"
zigchaind query wasm contract-state smart $TREX_TOKEN_ADDR '{"token_info":{}}' --node $ZIG_NODE
```

---

## 🎉 Success!

All TREX contracts successfully deployed and instantiated on ZigChain testnet!

**Status:** 🟢 **READY FOR TESTING**

Next: Complete post-instantiation setup and run end-to-end TREX workflow tests.
