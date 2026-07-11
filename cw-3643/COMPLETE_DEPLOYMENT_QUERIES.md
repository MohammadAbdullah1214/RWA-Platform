# Complete T-REX Deployment Queries - Zamant Platform

## 🛡️ CRITICAL SECURITY UPDATE (Jan 12, 2026)

**Minting Cap Enforcement Now Required:**
- ✅ **FIXED**: Token contracts now enforce minting cap at the contract level
- ✅ **REQUIRED**: All `create_token` commands MUST include `minting_cap` parameter
- ✅ **FRONTEND**: Dashboard displays available mint capacity in real-time
- ⚠️ **BREAKING**: Old deployments without `minting_cap` will fail (redeployment required)

**What Changed:**
1. Token contract now validates minting cap BEFORE minting (prevents unlimited inflation)
2. Factory passes minting_cap to token during instantiation
3. Query `{"minting_cap":{}}` returns cap, current supply, and available capacity
4. Frontend warns if mint exceeds available capacity

**Security Impact:**
- **Before Fix**: Issuers could mint unlimited tokens beyond cap (critical vulnerability)
- **After Fix**: Contract rejects mints exceeding cap with detailed error message
- **For Securities**: Essential for regulatory compliance (prevents token dilution)

---

## 🎯 Key Features - IRS Integration

**NEW: Register Once, Trade Anywhere**
- ✅ Investors register **ONCE** in Identity Registry Storage (IRS)
- ✅ All tokens automatically verify via IRS fallback
- ✅ No per-token registration needed
- ✅ Lower gas costs for multi-token investors
- ✅ Better UX - instant access to new tokens

**How It Works:**
1. Factory creates token → IR gets IRS address automatically
2. Investor registers in IRS → Linked to OnChainID
3. Investor trades Token A → IR queries IRS ✓ verified
4. Investor trades Token B → IR queries IRS ✓ verified (no new registration!)
5. Token-specific blocks still possible (local IR overrides)

---

## Configuration

```bash
# Network Configuration
export NODE="https://public-zigchain-testnet-rpc.numia.xyz/"
export CHAIN_ID="zig-test-2"
export GAS_PRICES="0.025uzig"
export GAS_ADJUSTMENT="1.3"

# Platform Owner (Zamant)
export OWNER="zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"

# Asset 1: Real Estate
export ASSET1_ISSUER="zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j"

# Asset 2: Commodity
export ASSET2_ISSUER="zig1exqatgctkhw7pu9pyr8gqnttmsgcw5468tn6dn"

# KYC/AML/ABL Providers (Issuers)
export KYC_PROVIDER="zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"
export AML_PROVIDER="zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq"
export ABL_PROVIDER="zig1zk50k99wyz7g6mez3k3zrnygtejaa6ysv6td63"

# Investors
export INVESTOR1="zig19cjkl38hr04k6xnvfyh37kka9ad289yey7xaxj"
export INVESTOR2="zig1na0dxlypu042d3snpwjhw3lxakjg5h60daatla"

# Set your wallet for transactions
export WALLET="wallet1"
```

---

## Phase 1: Store All Contracts

### 1.1 Store OnChainID Contract
```bash
# Store OnChainID contract on blockchain
zigchaind tx wasm store artifacts/onchainid_cw.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Expected Output:**
```json
{
  "txhash": "ABC123...",
  "code": 0
}
```

**Extract Code ID from Transaction:**
```bash
# Wait 6 seconds for block confirmation
sleep 6

# Get OnChainID code ID
export ONCHAINID_CODE_ID=$(zigchaind query tx 285DBFCEF231E164F275A914F43C443530A58C7BCA8516D45E77D8426A04E5EE --node $NODE -o json | \
  jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')

echo "OnChainID Code ID: $ONCHAINID_CODE_ID"
```

### 1.2 Store ClaimTopicsRegistry Contract
```bash
# Store ClaimTopicsRegistry contract
zigchaind tx wasm store artifacts/claim_topics_registry_cw.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Extract Code ID:**
```bash
sleep 6
export CTR_CODE_ID=$(zigchaind query tx 9A19386F091E2BEBC474368E00B1CC77175E204A57AADA03212839E3EC6AE17D --node $NODE -o json | \
  jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')
echo "CTR Code ID: $CTR_CODE_ID"
```

### 1.3 Store TrustedIssuersRegistry Contract
```bash
# Store TrustedIssuersRegistry contract
zigchaind tx wasm store artifacts/trusted_issuers_registry_cw.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Extract Code ID:**
```bash
sleep 6
export TIR_CODE_ID=$(zigchaind query tx B7A85414EC40FA73785E868CC8EAFE0A0D0AF69D84CD2E460DCCAA487BC42B22 --node $NODE -o json | \
  jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')
echo "TIR Code ID: $TIR_CODE_ID"
```

### 1.4 Store Compliance Contract
```bash
# Store Compliance contract
zigchaind tx wasm store artifacts/compliance_contract_cw.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Extract Code ID:**
```bash
sleep 6
export COMPLIANCE_CODE_ID=$(zigchaind query tx B6AB7FE579E6AF6DBD6263C29A525A87F9017BB15E70FB304B56C8E35CEA1504 --node $NODE -o json | \
  jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')
echo "Compliance Code ID: $COMPLIANCE_CODE_ID"
```

### 1.5 Store Token Contract
```bash
# Store CW3643 Token contract
zigchaind tx wasm store artifacts/cw3643_token.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Extract Code ID:**
```bash
sleep 6
export TOKEN_CODE_ID=$(zigchaind query tx E7D536ECB1E83D56F9AEECD79D9CC8275AE835429964F961BBCF615E2E89DCB1 --node $NODE -o json | \
  jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')
echo "Token Code ID: $TOKEN_CODE_ID"
```

### 1.6 Store IdentityRegistryStorage Contract (NEW)
```bash
# Store IdentityRegistryStorage contract (centralized storage)
zigchaind tx wasm store artifacts/identity_registry_storage_cw.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Extract Code ID:**
```bash
sleep 6
export IRS_CODE_ID=$(zigchaind query tx 8839E61F523C9B82A6E4971D0D1AB0F94F066621386001DCF5087C75ABBCCD01 --node $NODE -o json | \
  jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')
echo "IdentityRegistryStorage Code ID: $IRS_CODE_ID"
```

### 1.7 Store IdentityRegistry Contract
```bash
# Store IdentityRegistry contract (per-token)
zigchaind tx wasm store artifacts/identity_registry_cw.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Extract Code ID:**
```bash
sleep 6
export IR_CODE_ID=$(zigchaind query tx C7162C789A9277E8B47E2264E2B4D85B26047C2361D52AF5C6A46FA67FC8D96F --node $NODE -o json | \
  jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')
echo "IdentityRegistry Code ID: $IR_CODE_ID"
```

### 1.8 Store Factory Contract
```bash
# Store Factory contract
zigchaind tx wasm store artifacts/trex_factory.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Extract Code ID:**
```bash
sleep 6
export FACTORY_CODE_ID=$(zigchaind query tx D00B012AE2625250B42D784E966F2E4A9E72A371CD4CB26E34CB9B27DC2E4900 --node $NODE -o json | \
  jq -r '.events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')
echo "Factory Code ID: $FACTORY_CODE_ID"
```

### 1.9 Save All Code IDs
```bash
# Save all code IDs to file for later use
cat > deployment_code_ids.env << EOF
export ONCHAINID_CODE_ID=$ONCHAINID_CODE_ID
export CTR_CODE_ID=$CTR_CODE_ID
export TIR_CODE_ID=$TIR_CODE_ID
export COMPLIANCE_CODE_ID=$COMPLIANCE_CODE_ID
export TOKEN_CODE_ID=$TOKEN_CODE_ID
export IRS_CODE_ID=$IRS_CODE_ID
export IR_CODE_ID=$IR_CODE_ID
export FACTORY_CODE_ID=$FACTORY_CODE_ID
EOF

echo "✅ All code IDs saved to deployment_code_ids.env"
```

---

## Phase 2: Instantiate Core Infrastructure

### 2.1 Instantiate IdentityRegistryStorage (IRS - Shared Storage)
```bash
# Deploy shared IdentityRegistryStorage for all tokens
zigchaind tx wasm instantiate $IRS_CODE_ID \
  '{
    "owner": "'$OWNER'"
  }' \
  --from $WALLET \
  --label "Zamant-IdentityRegistryStorage" \
  --admin $OWNER \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Expected Output:**
```json
{
  "txhash": "XYZ789...",
  "code": 0
}
```

**Extract Contract Address:**
```bash
sleep 6
export IDENTITY_REGISTRY_STORAGE=$(zigchaind query tx 3204D0BB181273B72F67FD865C582532B89A68C9207E75D4CC33FCB15B1FF758 --node $NODE -o json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
echo "IdentityRegistryStorage Address: $IDENTITY_REGISTRY_STORAGE"
```

**Verify Instantiation:**
```bash
# Query IRS owner
zigchaind query wasm contract-state smart $IDENTITY_REGISTRY_STORAGE \
  '{"owner":{}}' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "owner": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"
  }
}
```

**Query Linked Identity Registries:**
```bash
# Check which Identity Registries (IRs) are bound to this IRS
# This list will populate after tokens are created and IRs bind to IRS
zigchaind query wasm contract-state smart $IDENTITY_REGISTRY_STORAGE \
  '{"linked_registries":{}}' \
  --node $NODE \
  -o json
```

**Expected Output (Initially Empty, Populates After Token Creation):**
```json
{
  "data": {
    "registries": []
  }
}
```

**After Tokens Created:**
```json
{
  "data": {
    "registries": [
      "zig1abc...token1_ir_address",
      "zig1def...token2_ir_address"
    ]
  }
}
```

**Note:** Each time a token's IR binds to this IRS, it automatically registers itself in this list. This allows you to:
- Query all tokens using this shared IRS
- Audit which tokens share the same investor base
- Track platform growth (number of independent compliance regimes)

### 2.2 Instantiate Factory (with Per-Asset IR Support)
```bash
# Deploy Factory with all code IDs and IRS address
zigchaind tx wasm instantiate $FACTORY_CODE_ID \
  '{
    "token_code_id": '$TOKEN_CODE_ID',
    "ctr_code_id": '$CTR_CODE_ID',
    "tir_code_id": '$TIR_CODE_ID',
    "compliance_code_id": '$COMPLIANCE_CODE_ID',
    "ir_code_id": '$IR_CODE_ID',
    "identity_registry_storage": "'$IDENTITY_REGISTRY_STORAGE'",
    "onchainid_code_id": '$ONCHAINID_CODE_ID',
    "default_owner": "'$OWNER'",
    "default_issuer": "'$OWNER'",
    "default_controller": "'$OWNER'"
  }' \
  --from $WALLET \
  --label "Zamant-Factory-v1" \
  --admin $OWNER \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Extract Factory Address:**
```bash
sleep 6
export FACTORY_ADDRESS=$(zigchaind query tx FF3555988CBFEFA21E5F3128ED85FC0F7B586419C4647D96151549F8553ACEA8 --node $NODE -o json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
echo "Factory Address: $FACTORY_ADDRESS"
```

**Verify Factory Configuration:**
```bash
# Query factory config to verify all code IDs
zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"config":{}}' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "admin": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6",
    "token_code_id": 1598,
    "ctr_code_id": 1595,
    "tir_code_id": 1596,
    "compliance_code_id": 1597,
    "ir_code_id": 1599,
    "identity_registry_storage": "zig1k9tgxhx5u7ckk7fwsqnezpsavk6sxsnt2yzrslg00etng4pj7skqhdl9uy",
    "onchainid_code_id": 1594,
    "default_owner": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6",
    "default_issuer": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6",
    "default_controller": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"
  }
}
```

### 2.3 Save Core Addresses
```bash
# Save core infrastructure addresses
cat >> deployment_code_ids.env << EOF
export IDENTITY_REGISTRY_STORAGE=$IDENTITY_REGISTRY_STORAGE
export FACTORY_ADDRESS=$FACTORY_ADDRESS
EOF

echo "✅ Core infrastructure deployed successfully!"
echo "📝 Note: Each token will get its own IR, all bound to shared IRS"
```

---

## Phase 3: Asset 1 - Real Estate Token

### 3.1 Create Real Estate Token (from Owner/Admin)
```bash
# Change to Owner wallet (only admin can create tokens)
export WALLET="owner"  # Wallet for zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6

# Create Real Estate token with KYC + AML requirements
# legal_owner is set to Asset1 Issuer who will manage this specific token
# SECURITY: minting_cap is REQUIRED to prevent unlimited inflation
zigchaind tx wasm execute $FACTORY_ADDRESS \
  '{
    "create_token": {
      "reference_id": "RE-001",
      "name": "Manhattan Prime Real Estate",
      "symbol": "MPRE",
      "decimals": 6,
      "description": "Tokenized ownership of premium Manhattan commercial property",
      "legal_owner": "'$ASSET1_ISSUER'",
      "metadata": "{\"property_address\": \"123 Park Avenue, New York\", \"valuation\": \"$75M\", \"type\": \"commercial\"}",
      "initial_supply": null,
      "initial_holder": null,
      "minting_cap": "75000000000000",
      "claim_details": {
        "claim_topics": [1, 2],
        "issuers": [
          "'$KYC_PROVIDER'",
          "'$AML_PROVIDER'"
        ],
        "issuer_claims": [
          [1],
          [2]
        ]
      }
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas 2000000 \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Expected Output:**
```json
{
  "txhash": "DEF456...",
  "code": 0
}
```

**Verify Token Creation:**
```bash
sleep 10  # Wait for sub-deployments to complete

# Query token info (asset_id: 1)
zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":1}}' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "asset_id": 1,
    "contract_address": "zig1abc...",
    "name": "Manhattan Prime Real Estate",
    "symbol": "MPRE",
    "reference_id": "RE-001",
    "description": "Tokenized ownership of premium Manhattan commercial property",
    "legal_owner": "zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j",
    "metadata": "{\"property_address\": \"123 Park Avenue, New York\", \"valuation\": \"$75M\", \"type\": \"commercial\"}",
    "deployed_at": 12345,
    "identity_registry": "zig1asset1ir...",
    "trusted_issuers_registry": "zig1xyz...",
    "claim_topics_registry": "zig1def...",
    "compliance": "zig1ghi..."
  }
}
```

**Note:** The `identity_registry` address is unique for Asset 1, automatically created by Factory. TIR issuers and IR binding must be configured manually in next steps.

### 3.2 Save Asset 1 Addresses
```bash
# Extract token contract address
export ASSET1_TOKEN=$(zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":1}}' --node $NODE -o json | jq -r '.data.contract_address')

# Extract registry addresses
export ASSET1_IR=$(zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":1}}' --node $NODE -o json | jq -r '.data.identity_registry')

export ASSET1_CTR=$(zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":1}}' --node $NODE -o json | jq -r '.data.claim_topics_registry')

export ASSET1_TIR=$(zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":1}}' --node $NODE -o json | jq -r '.data.trusted_issuers_registry')

export ASSET1_COMPLIANCE=$(zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":1}}' --node $NODE -o json | jq -r '.data.compliance')

echo "Asset 1 Token: $ASSET1_TOKEN"
echo "Asset 1 IR (Per-Asset): $ASSET1_IR"
echo "Asset 1 CTR: $ASSET1_CTR"
echo "Asset 1 TIR: $ASSET1_TIR"
echo "Asset 1 Compliance: $ASSET1_COMPLIANCE"
```

### 3.3 Add Trusted Issuers to Asset 1 TIR (CRITICAL POST-DEPLOYMENT STEP)
```bash
# Switch to Owner wallet (only TIR owner can add issuers)
export WALLET="owner"

# Add KYC Provider as trusted issuer for topic 1
zigchaind tx wasm execute $ASSET1_TIR \
  '{
    "add_issuer": {
      "issuer": "'$KYC_PROVIDER'",
      "topics": [1]
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

```bash
sleep 6

# Add AML Provider as trusted issuer for topic 2
zigchaind tx wasm execute $ASSET1_TIR \
  '{
    "add_issuer": {
      "issuer": "'$AML_PROVIDER'",
      "topics": [2]
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

**Verify Trusted Issuers:**
```bash
sleep 6

# Query trusted issuers for Asset 1
zigchaind query wasm contract-state smart $ASSET1_TIR \
  '{"all_issuers":{}}' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "issuers": [
      {
        "issuer": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92",
        "claim_topics": [1]
      },
      {
        "issuer": "zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq",
        "claim_topics": [2]
      }
    ]
  }
}
```

### 3.4 Verify Asset 1 Identity Registry Configuration
```bash
# Verify Asset 1 IR is configured with IRS address (automatic via Factory)
zigchaind query wasm contract-state smart $ASSET1_IR \
  '{"config":{}}' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "owner": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6",
    "trusted_issuers": "zig1asset1tir...",
    "claim_topics": "zig1asset1ctr...",
    "identity_storage": "zig1irs..."
  }
}
```

**Note:** The `identity_storage` field confirms IR is linked to IRS. IR will automatically query IRS for investor data.

### 3.5 Verify Asset 1 Claim Topics
```bash
# Query required claim topics for Asset 1
zigchaind query wasm contract-state smart $ASSET1_CTR \
  '{"required_topics":{}}' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "topics": [1, 2]
  }
}
```

### 3.6 Transfer Issuer Role to Asset 1 Legal Owner (CRITICAL)
```bash
# ARCHITECTURAL FIX: Transfer minting authority from OWNER to Asset 1 Issuer
# This allows ASSET1_ISSUER to mint their own tokens
export WALLET="owner"

zigchaind tx wasm execute $ASSET1_TOKEN \
  '{
    "update_issuer": {
      "issuer": "'$ASSET1_ISSUER'"
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

**Verify Issuer Transfer:**
```bash
sleep 6

# Query token roles to confirm new issuer
zigchaind query wasm contract-state smart $ASSET1_TOKEN \
  '{"roles":{}}' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "owner": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6",
    "issuer": "zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j",
    "controller": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"
  }
}
```

**Note:** After this step, ASSET1_ISSUER can mint tokens. If you skip this, only OWNER can mint.

---

## Phase 4: Investor 1 Onboarding (Asset 1) - Simplified with IRS Integration

### 4.1 Create Investor 1 OnChainID
```bash
# Investor creates their own OnChainID (self-sovereign identity)
# No TIR address needed - validation happens at Identity Registry level
zigchaind tx wasm instantiate $ONCHAINID_CODE_ID \
  '{
    "owner": "'$INVESTOR1'"
  }' \
  --from investor1 \
  --label "Investor1-OnChainID" \
  --admin $INVESTOR1 \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Extract OnChainID Address:**
```bash
sleep 6
export INVESTOR1_IDENTITY=$(zigchaind query tx 63548F3B5733B49D020310649E45D5B53C1CC132091B8B53F95180C9B050E83D --node $NODE -o json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
echo "Investor 1 OnChainID: $INVESTOR1_IDENTITY"
```

### 4.2 Register Investor 1 in IdentityRegistryStorage (IRS)
```bash
# Switch back to Owner wallet to register investor
export WALLET="owner"

# Register Investor 1 with their OnChainID in shared IRS
zigchaind tx wasm execute $IDENTITY_REGISTRY_STORAGE \
  '{
    "add_identity": {
      "wallet": "'$INVESTOR1'",
      "identity": "'$INVESTOR1_IDENTITY'",
      "country": 840
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

**Verify Registration:**
```bash
sleep 6

# Query investor identity from IRS
zigchaind query wasm contract-state smart $IDENTITY_REGISTRY_STORAGE \
  '{
    "stored_identity": {
      "wallet": "'$INVESTOR1'"
    }
  }' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "identity": "zig1investor1identity...",
    "country": 840
  }
}
```

**Note:** Investor registration in IRS is now COMPLETE. Asset 1 IR will automatically query IRS to verify this investor.

### 4.3 Add KYC Claim for Investor 1
```bash
# Switch to KYC Provider wallet
 # Wallet for zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92

# KYC Provider adds claim to Investor 1's OnChainID
# NOTE: Issuer field must match the sender for anti-forgery protection
zigchaind tx wasm execute $INVESTOR1_IDENTITY \
  '{
    "add_claim": {
      "topic": 1,
      "scheme": 1,
      "issuer": "'$KYC_PROVIDER'",
      "data": "0x1234",
      "uri": "https://kyc.zamant.com/investor1"
    }
  }' \
  --from $KYC_PROVIDER \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

**Verify KYC Claim:**
```bash
sleep 6

# Query claims on Investor 1's OnChainID
zigchaind query wasm contract-state smart $INVESTOR1_IDENTITY \
  '{
    "claims_by_topic": {
      "topic": 1
    }
  }' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "topic": 1,
    "scheme": 1,
    "issuer": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92",
    "data": "0x1234",
    "uri": "https://kyc.zamant.com/investor1"
  }
}
```

### 4.4 Add AML Claim for Investor 1
```bash
# Switch to AML Provider wallet
  # Wallet for zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq

# AML Provider adds claim
zigchaind tx wasm execute $INVESTOR1_IDENTITY \
  '{
    "add_claim": {
      "topic": 2,
      "scheme": 1,
      "issuer": "'$AML_PROVIDER'",
      "data": "0x5678",
      "uri": "https://aml.zamant.com/investor1"
    }
  }' \
  --from $AML_PROVIDER \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

**Verify AML Claim:**
```bash
sleep 6

zigchaind query wasm contract-state smart $INVESTOR1_IDENTITY \
  '{
    "claims_by_topic": {
      "topic": 2
    }
  }' \
  --node $NODE \
  -o json
```

### 4.5 Verify Investor 1 is Automatically Verified by Asset 1 IR (via IRS)
```bash
# Verify Asset 1 IR can verify Investor 1 through IRS fallback
# Note: Investor 1 was NEVER registered in Asset 1 IR directly!
zigchaind query wasm contract-state smart $ASSET1_IR \
  '{
    "is_verified": {
      "wallet": "'$INVESTOR1'"
    }
  }' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "verified": true,
    "reason": null
  }
}
```

**🎉 SUCCESS: IR automatically queried IRS and verified investor!**
- Investor 1 registered ONCE in IRS (step 4.2)
- Asset 1 IR has NO local registration for Investor 1
- IR automatically queried IRS → Found investor → Validated claims → Verified ✓
- This is the power of IRS integration: register once, trade anywhere!

---

## Phase 5: Token Operations (Asset 1)

### 5.1 Mint Tokens to Investor 1
```bash
# Now mint from ASSET1_ISSUER (has minting permission after transfer in 3.7)
zigchaind tx wasm execute $ASSET1_TOKEN \
  '{
    "mint": {
      "recipient": "'$INVESTOR1'",
      "amount": "1000000000"
    }
  }' \
  --from $ASSET1_ISSUER \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

**Note:** This works because we transferred issuer role in step 3.7. If you skipped that step, use `--from owner` instead.

**Verify Balance:**
```bash
sleep 6

# Query Investor 1 balance
zigchaind query wasm contract-state smart $ASSET1_TOKEN \
  '{
    "balance": {
      "address": "'$INVESTOR1'"
    }
  }' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "balance": "1000000000"
  }
}
```

### 5.2 Check Transfer Eligibility for Investor 1
```bash
# Check if Investor 1 can receive tokens (should pass)
zigchaind query wasm contract-state smart $ASSET1_COMPLIANCE \
  '{
    "can_transfer": {
      "token": "'$ASSET1_TOKEN'",
      "from": "'$OWNER'",
      "to": "'$INVESTOR1'",
      "amount": "1000000000"
    }
  }' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "transferable": true
  }
}
```

### 5.3 Test Transfer from Investor 1 to Investor 2 (Should Fail)
```bash
# Switch to Investor 1 wallet


# Try to transfer to unverified Investor 2 (should fail)
zigchaind tx wasm execute $ASSET1_TOKEN \
  '{
    "transfer": {
      "recipient": "'$INVESTOR2'",
      "amount": "100000000"
    }
  }' \
  --from $INVESTOR1 \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Expected Output:**
```json
{
  "txhash": "...",
  "code": 5,
  "raw_log": "failed to execute message; message index: 0: Recipient not eligible"
}
```

### 5.4 Force Burn (Agent/Issuer Only - ERC-3643 Compliance)
```bash
# Agents can burn tokens from any address (for buybacks, redemptions, compliance enforcement)
# This is an ERC-3643 required feature for corporate actions and forced redemptions

# Force burn 100 tokens from Investor 1 (as issuer/agent)
zigchaind tx wasm execute $ASSET1_TOKEN \
  '{
    "force_burn": {
      "from": "'$INVESTOR1'",
      "amount": "100000000"
    }
  }' \
  --from $ASSET1_ISSUER \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

**Expected Output:**
```json
{
  "txhash": "...",
  "code": 0,
  "events": [
    {
      "type": "wasm",
      "attributes": [
        {"key": "action", "value": "force_burn"},
        {"key": "agent", "value": "zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j"},
        {"key": "from", "value": "zig19cjkl38hr04k6xnvfyh37kka9ad289yey7xaxj"},
        {"key": "amount", "value": "100000000"}
      ]
    },
    {
      "type": "wasm-post_force_burn",
      "attributes": [
        {"key": "token", "value": "$ASSET1_TOKEN"},
        {"key": "agent", "value": "zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j"},
        {"key": "from", "value": "zig19cjkl38hr04k6xnvfyh37kka9ad289yey7xaxj"},
        {"key": "amount", "value": "100000000"}
      ]
    }
  ]
}
```

**Verify Balance After Force Burn:**
```bash
sleep 6

# Query Investor 1 balance (should be 900 million, down from 1 billion)
zigchaind query wasm contract-state smart $ASSET1_TOKEN \
  '{
    "balance": {
      "address": "'$INVESTOR1'"
    }
  }' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "balance": "900000000"
  }
}
```

**Use Cases for Force Burn:**
- **Buyback Programs**: Issuer buys back tokens from market and burns them
- **Forced Redemptions**: Regulatory requirement to redeem certain token holders
- **Corporate Actions**: Share consolidation, reverse splits, liquidation events
- **Compliance Enforcement**: Removing tokens from non-compliant holders
- **Emergency Recovery**: Burning tokens from frozen wallets

**Security Notes:**
- Only owner or registered agents can execute force_burn
- Force burn bypasses frozen wallet status (for emergency compliance actions)
- Force burn calls compliance contract for audit trail
- Cannot burn more than holder's balance
- Reduces total token supply automatically

---

## Phase 6: Investor 2 Onboarding (Asset 1)

### 6.1 Create Investor 2 OnChainID
```bash
# Investor 2 creates their own OnChainID
zigchaind tx wasm instantiate $ONCHAINID_CODE_ID \
  '{
    "owner": "'$INVESTOR2'"
  }' \
  --from $INVESTOR2 \
  --label "Investor2-OnChainID" \
  --admin $INVESTOR2 \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Extract Address:**
```bash
sleep 6
export INVESTOR2_IDENTITY=$(zigchaind query tx 73B909DA32B256543A42E0712BE0C6010A65CC034630D9A1DC0193537E58255A --node $NODE -o json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
echo "Investor 2 OnChainID: $INVESTOR2_IDENTITY"
```

### 6.2 Register Investor 2 in IR (irs issue)
```bash
# Switch to Owner wallet
export WALLET="zamant-owner"

# Register Investor 2 in shared IRS
zigchaind tx wasm execute $ASSET1_IR \
  '{
    "register_identity": {
      "wallet": "'$INVESTOR2'",
      "identity_addr": "'$INVESTOR2_IDENTITY'",
      "country": "840"
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

### 6.3 Add KYC Claim for Investor 2
```bash
# Switch to KYC Provider


zigchaind tx wasm execute $INVESTOR2_IDENTITY \
  '{
    "add_claim": {
      "topic": 1,
      "scheme": 1,
      "issuer": "'$KYC_PROVIDER'",
      "data": "0x9abc",
      "uri": "https://kyc.zamant.com/investor2"
    }
  }' \
  --from $KYC_PROVIDER \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

### 6.4 Add AML Claim for Investor 2
```bash
# Switch to AML Provider


zigchaind tx wasm execute $INVESTOR2_IDENTITY \
  '{
    "add_claim": {
      "topic": 2,
      "scheme": 1,
      "issuer": "'$AML_PROVIDER'",
      "data": "0xdef0",
      "uri": "https://aml.zamant.com/investor2"
    }
  }' \
  --from $AML_PROVIDER \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

### 6.5 Test Transfer from Investor 1 to Investor 2 (Should Succeed)
```bash
# Switch to Investor 1 wallet
export WALLET="investor1"

# Transfer 100 MPRE to Investor 2 (now verified)
zigchaind tx wasm execute $ASSET1_TOKEN \
  '{
    "transfer": {
      "recipient": "'$INVESTOR2'",
      "amount": "100000000"
    }
  }' \
  --from $INVESTOR1 \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

**Expected Output:**
```json
{
  "txhash": "...",
  "code": 0
}
```

**Verify Balances:**
```bash
sleep 6

# Check Investor 1 balance
zigchaind query wasm contract-state smart $ASSET1_TOKEN \
  '{"balance":{"address":"'$INVESTOR1'"}}' \
  --node $NODE -o json

# Check Investor 2 balance
zigchaind query wasm contract-state smart $ASSET1_TOKEN \
  '{"balance":{"address":"'$INVESTOR2'"}}' \
  --node $NODE -o json
```

**Expected Output:**
```json
// Investor 1
{"data": {"balance": "900000000"}}

// Investor 2
{"data": {"balance": "100000000"}}
```

---

## Phase 7: Asset 2 - Commodity Token (Different Compliance)

### 7.1 Create Commodity Token (from Owner/Admin)
```bash
# Switch to Owner wallet (only admin can create tokens)
export WALLET="owner"  # Wallet for zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6

# Create Commodity token with KYC + AML + ABL requirements
# legal_owner is set to Asset2 Issuer who will manage this specific token
# SECURITY: minting_cap is REQUIRED to prevent unlimited inflation
zigchaind tx wasm execute $FACTORY_ADDRESS \
  '{
    "create_token": {
      "reference_id": "COM-001",
      "name": "Gold Commodity Token",
      "symbol": "GOLD",
      "decimals": 6,
      "description": "Tokenized gold bullion reserves",
      "legal_owner": "'$ASSET2_ISSUER'",
      "metadata": "{\"commodity_type\": \"gold\", \"weight_grams\": 1000000, \"purity\": \"99.99%\"}",
      "initial_supply": null,
      "initial_holder": null,
      "minting_cap": "1000000000000",
      "claim_details": {
        "claim_topics": [1, 2, 5],
        "issuers": [
          "'$KYC_PROVIDER'",
          "'$AML_PROVIDER'",
          "'$ABL_PROVIDER'"
        ],
        "issuer_claims": [
          [1],
          [2],
          [5]
        ]
      }
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas 2000000 \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Verify Asset 2 Creation:**
```bash
sleep 10

# Query token info (asset_id: 2)
zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":2}}' \
  --node $NODE \
  -o json
```

### 7.2 Save Asset 2 Addresses
```bash
# Extract Asset 2 addresses
export ASSET2_TOKEN=$(zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":2}}' --node $NODE -o json | jq -r '.data.contract_address')

export ASSET2_IR=$(zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":2}}' --node $NODE -o json | jq -r '.data.identity_registry')

export ASSET2_CTR=$(zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":2}}' --node $NODE -o json | jq -r '.data.claim_topics_registry')

export ASSET2_TIR=$(zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":2}}' --node $NODE -o json | jq -r '.data.trusted_issuers_registry')

export ASSET2_COMPLIANCE=$(zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":2}}' --node $NODE -o json | jq -r '.data.compliance')

echo "Asset 2 Token: $ASSET2_TOKEN"
echo "Asset 2 IR (Per-Asset): $ASSET2_IR"
echo "Asset 2 CTR: $ASSET2_CTR"
echo "Asset 2 TIR: $ASSET2_TIR"
echo "Asset 2 Compliance: $ASSET2_COMPLIANCE"
```

### 7.3 Add Trusted Issuers to Asset 2 TIR (CRITICAL POST-DEPLOYMENT STEP)
```bash
# Switch to Owner wallet (only TIR owner can add issuers)
export WALLET="owner"

# Add KYC Provider as trusted issuer for topic 1
zigchaind tx wasm execute $ASSET2_TIR \
  '{
    "add_issuer": {
      "issuer": "'$KYC_PROVIDER'",
      "topics": [1]
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

```bash
sleep 6

# Add AML Provider as trusted issuer for topic 2
zigchaind tx wasm execute $ASSET2_TIR \
  '{
    "add_issuer": {
      "issuer": "'$AML_PROVIDER'",
      "topics": [2]
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

```bash
sleep 6

# Add ABL Provider as trusted issuer for topic 5
zigchaind tx wasm execute $ASSET2_TIR \
  '{
    "add_issuer": {
      "issuer": "'$ABL_PROVIDER'",
      "topics": [5]
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Verify Trusted Issuers:**
```bash
sleep 6

# Query trusted issuers for Asset 2
zigchaind query wasm contract-state smart $ASSET2_TIR \
  '{"issuers":{}}' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "issuers": [
      {
        "issuer": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92",
        "claim_topics": [1]
      },
      {
        "issuer": "zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq",
        "claim_topics": [2]
      },
      {
        "issuer": "zig1zk50k99wyz7g6mez3k3zrnygtejaa6ysv6td63",
        "claim_topics": [5]
      }
    ]
  }
}
```

### 7.4 Verify Asset 2 Identity Registry Configuration
```bash
# Verify Asset 2 IR is configured with IRS address (automatic via Factory)
zigchaind query wasm contract-state smart $ASSET2_IR \
  '{"config":{}}' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "owner": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6",
    "trusted_issuers": "zig1asset2tir...",
    "claim_topics": "zig1asset2ctr...",
    "identity_storage": "zig1irs..."
  }
}
```

**Note:** Asset 2 IR is automatically linked to IRS. It will query IRS for investor data.

### 7.5 Verify Asset 2 Has Different Registries
```bash
# Verify Asset 2 IR is different from Asset 1 (per-asset IR architecture)
if [ "$ASSET1_IR" != "$ASSET2_IR" ]; then
  echo "✅ Asset 2 has independent IR (per-asset IR architecture)"
else
  echo "❌ ERROR: Assets share same IR"
fi

# Verify Asset 2 CTR is different from Asset 1
if [ "$ASSET1_CTR" != "$ASSET2_CTR" ]; then
  echo "✅ Asset 2 has independent CTR"
else
  echo "❌ ERROR: Assets share same CTR"
fi

# Query Asset 2 required topics (should be 1, 2, 5)
zigchaind query wasm contract-state smart $ASSET2_CTR \
  '{"required_topics":{}}' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "topics": [1, 2, 5]
  }
}
```

### 7.6 Transfer Issuer Role to Asset 2 Legal Owner (CRITICAL)
```bash
# ARCHITECTURAL FIX: Transfer minting authority from OWNER to Asset 2 Issuer
export WALLET="owner"

zigchaind tx wasm execute $ASSET2_TOKEN \
  '{
    "update_issuer": {
      "issuer": "'$ASSET2_ISSUER'"
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

**Verify Issuer Transfer:**
```bash
sleep 6

zigchaind query wasm contract-state smart $ASSET2_TOKEN \
  '{"roles":{}}' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "owner": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6",
    "issuer": "zig1exqatgctkhw7pu9pyr8gqnttmsgcw5468tn6dn",
    "controller": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"
  }
}
```

### 7.7 Verify Investor 1 Automatically Works on Asset 2 (No New Registration!)
```bash
# Check if Asset 2 IR can verify Investor 1 (already has KYC+AML, needs ABL)
# Note: Investor 1 was NEVER registered in Asset 2 IR!
zigchaind query wasm contract-state smart $ASSET2_IR \
  '{
    "is_verified": {
      "wallet": "'$INVESTOR1'"
    }
  }' \
  --node $NODE \
  -o json
```

**Expected Output (before ABL claim):**
```json
{
  "data": {
    "verified": false,
    "reason": "missing required claim for topic 5"
  }
}
```

**Note:** IR found investor via IRS (has KYC+AML), but Asset 2 requires ABL (topic 5) which is missing.

### 7.8 Add ABL Claim for Investor 1 (Asset 2)
```bash
# Switch to ABL Provider wallet
export WALLET="abl-provider"  # Wallet for zig1zk50k99wyz7g6mez3k3zrnygtejaa6ysv6td63

# Add ABL claim to Investor 1's OnChainID
zigchaind tx wasm execute $INVESTOR1_IDENTITY \
  '{
    "add_claim": {
      "topic": 5,
      "scheme": 1,
      "issuer": "'$ABL_PROVIDER'",
      "data": "0xabl1",
      "uri": "https://abl.zamant.com/investor1"
    }
  }' \
  --from $ABL_PROVIDER \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

**Verify Investor 1 Now Passes Asset 2 Verification:**
```bash
sleep 6

zigchaind query wasm contract-state smart $ASSET2_IR \
  '{
    "is_verified": {
      "wallet": "'$INVESTOR1'"
    }
  }' \
  --node $NODE \
  -o json
```

**Expected Output (after ABL claim):**
```json
{
  "data": {
    "verified": true,
    "reason": null
  }
}
```

**🎉 SUCCESS: Investor 1 now verified for BOTH tokens!**
- Registered ONCE in IRS (step 4.2)
- Asset 1 IR verified automatically (KYC+AML) ✓
- Asset 2 IR verified automatically (KYC+AML+ABL) ✓
- No per-token registration needed!

### 7.9 Mint Asset 2 Tokens to Investor 1
```bash
# Now mint from ASSET2_ISSUER (has minting permission after transfer in 7.6)
zigchaind tx wasm execute $ASSET2_TOKEN \
  '{
    "mint": {
      "recipient": "'$INVESTOR1'",
      "amount": "5000000000"
    }
  }' \
  --from $ASSET2_ISSUER \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Note:** This works because we transferred issuer role in step 7.6.

**Verify Balance:**
```bash
sleep 6

zigchaind query wasm contract-state smart $ASSET2_TOKEN \
  '{"balance":{"address":"'$INVESTOR1'"}}' \
  --node $NODE -o json
```

### 7.10 Test Asset 2 Transfer to Investor 2 (Should Fail - No ABL)
```bash
# Switch to Investor 1 wallet
export WALLET="investor1"

# Try to transfer GOLD to Investor 2 (no ABL claim)
zigchaind tx wasm execute $ASSET2_TOKEN \
  '{
    "transfer": {
      "recipient": "'$INVESTOR2'",
      "amount": "100000000"
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Expected Output:**
```json
{
  "code": 5,
  "raw_log": "Recipient does not have required claim topic 5"
}
```

### 7.11 Add ABL Claim for Investor 2
```bash
# Switch to ABL Provider wallet
export WALLET="abl-provider"

# Add ABL claim to Investor 2
zigchaind tx wasm execute $INVESTOR2_IDENTITY \
  '{
    "add_claim": {
      "topic": 5,
      "scheme": 1,
      "issuer": "'$ABL_PROVIDER'",
      "data": "0xabl2",
      "uri": "https://abl.zamant.com/investor2"
    }
  }' \
  --from $ABL_PROVIDER \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json
```

### 7.12 Test Asset 2 Transfer to Investor 2 (Should Succeed)
```bash
# Switch back to Investor 1 wallet
export WALLET="investor1"

# Transfer GOLD to Investor 2 (now has ABL)
zigchaind tx wasm execute $ASSET2_TOKEN \
  '{
    "transfer": {
      "recipient": "'$INVESTOR2'",
      "amount": "100000000"
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --yes \
  -o json
```

**Expected Output:**
```json
{
  "code": 0
}
```

---

## Phase 8: Final Verification

### 8.1 List All Tokens
```bash
# Query all tokens from factory
zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{
    "all_tokens": {
      "start_after": null,
      "limit": 10
    }
  }' \
  --node $NODE \
  -o json
```

**Expected Output:**
```json
{
  "data": {
    "tokens": [
      {
        "asset_id": 1,
        "name": "Manhattan Prime Real Estate",
        "symbol": "MPRE",
        ...
      },
      {
        "asset_id": 2,
        "name": "Gold Commodity Token",
        "symbol": "GOLD",
        ...
      }
    ]
  }
}
```

### 8.2 Check Investor 1 Holdings (Both Assets)
```bash
# Asset 1 (MPRE) balance
zigchaind query wasm contract-state smart $ASSET1_TOKEN \
  '{"balance":{"address":"'$INVESTOR1'"}}' \
  --node $NODE -o json

# Asset 2 (GOLD) balance
zigchaind query wasm contract-state smart $ASSET2_TOKEN \
  '{"balance":{"address":"'$INVESTOR1'"}}' \
  --node $NODE -o json
```

### 8.3 Check Investor 2 Holdings (Both Assets)
```bash
# Asset 1 balance
zigchaind query wasm contract-state smart $ASSET1_TOKEN \
  '{"balance":{"address":"'$INVESTOR2'"}}' \
  --node $NODE -o json

# Asset 2 balance
zigchaind query wasm contract-state smart $ASSET2_TOKEN \
  '{"balance":{"address":"'$INVESTOR2'"}}' \
  --node $NODE -o json
```

### 8.4 Verify Independent Compliance Rules
```bash
# Verify Asset 1 requires topics 1, 2
zigchaind query wasm contract-state smart $ASSET1_CTR \
  '{"required_topics":{}}' --node $NODE -o json

# Verify Asset 2 requires topics 1, 2, 5
zigchaind query wasm contract-state smart $ASSET2_CTR \
  '{"required_topics":{}}' --node $NODE -o json
```

---

## Phase 9: Modular Compliance System (NEW — 2026-07-10)

**What this adds:** `compliance_contract` (the "hub" every asset already has — `$ASSET1_COMPLIANCE` /
`$ASSET2_COMPLIANCE` above) can now have pluggable **compliance modules** registered on it. Previously
`AddModule` only registered a module's address for post-settlement callbacks; it never affected the
actual `CanTransfer` allow/deny decision, so registering a module did nothing to real transfers. That's
now fixed. Five ready-made modules ship in `contracts/`: `max_balance_module`, `max_holders_module`,
`time_lock_module`, `transfer_window_module`, `conditional_transfer_module`. Full design rationale in
`docs/cw-3643.md` § "Compliance Contract"; this phase is the CLI walkthrough, mirroring the
`qa-runner/` phases that verified all of this live (`qa-runner/phase3_compliance_modules.mjs`,
`qa-runner/phase4_multi_module.mjs` — 40/40 checks passed).

**Important — code ID compatibility:** existing assets deployed against the older `COMPLIANCE` code ID
(1917, per `CODE_IDS` in the frontend / earlier phases of this doc) run the **unpatched** hub — they
accept `AddModule` but it has no effect on `CanTransfer`, and they have no `SetToken` message at all.
Only a hub instantiated from code ID **2394** (see below) or migrated to it (`MigrateMsg{}`, since the
hub's cw-wasm admin is the factory's admin — see § "Architecture Notes") gets the new behavior.

```bash
# New code IDs (stored on zig-test-2, verified to match the current contracts/ source tree
# by checksum — see `scripts/deploy_compliance_modules.sh` / `scripts/deploy_core_suite.sh`)
export COMPLIANCE_CODE_ID=2394              # patched hub (module-consulting CanTransfer + SetToken)
export MAX_BALANCE_MODULE_CODE_ID=2395
export MAX_HOLDERS_MODULE_CODE_ID=2396
export TIME_LOCK_MODULE_CODE_ID=2397
export TRANSFER_WINDOW_MODULE_CODE_ID=2398
export CONDITIONAL_TRANSFER_MODULE_CODE_ID=2399
```

### 9.1 New Hub Messages

```bash
# Register a module (owner only) -- unchanged shape, but now actually enforced
zigchaind tx wasm execute $ASSET1_COMPLIANCE \
  '{"add_module":{"module":"'$MODULE_ADDR'","name":"time_lock"}}' \
  --from $WALLET --node $NODE --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes

# Unregister a module (owner only)
zigchaind tx wasm execute $ASSET1_COMPLIANCE \
  '{"remove_module":{"module":"'$MODULE_ADDR'"}}' \
  --from $WALLET --node $NODE --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes

# Bind the token so settlement callbacks (Transferred/Created/Destroyed) can't be spoofed
# by a third party calling the hub directly. Owner only. Pass "addr": null to unbind.
zigchaind tx wasm execute $ASSET1_COMPLIANCE \
  '{"set_token":{"addr":"'$ASSET1_TOKEN'"}}' \
  --from $WALLET --node $NODE --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes
```

### 9.2 Deploy a Module and Wire It to a Hub

```bash
# Deploy time_lock_module bound to Asset 1's hub, locked for 1 hour from now
export UNLOCK_TIME=$(($(date +%s) + 3600))
zigchaind tx wasm instantiate $TIME_LOCK_MODULE_CODE_ID \
  '{"owner":"'$OWNER'","compliance_hub":"'$ASSET1_COMPLIANCE'","unlock_time":'$UNLOCK_TIME'}' \
  --from $WALLET --label "time-lock-asset1" --admin $OWNER \
  --node $NODE --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes -o json
```

**Extract Contract Address** (same pattern as every other instantiate in this doc):
```bash
sleep 6
export TIME_LOCK_MODULE=$(zigchaind query tx <txhash from above> --node $NODE -o json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
echo "time_lock_module address: $TIME_LOCK_MODULE"

# Register it on the hub
zigchaind tx wasm execute $ASSET1_COMPLIANCE \
  '{"add_module":{"module":"'$TIME_LOCK_MODULE'","name":"time_lock"}}' \
  --from $WALLET --node $NODE --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes
```

### 9.3 Verify the Module Actually Gates Transfers (this is the bug fix)

```bash
# Before registering: CanTransfer only runs the legacy per-address-limit/country checks
zigchaind query wasm contract-state smart $ASSET1_COMPLIANCE \
  '{"can_transfer":{"token":"'$ASSET1_TOKEN'","from":"'$INVESTOR1'","to":"'$INVESTOR2'","amount":"10000"}}' \
  --node $NODE -o json
```
**Expected Output (no modules registered yet):**
```json
{"data": {"allowed": true, "reason": null}}
```

```bash
# After AddModule (see 9.2): the hub now consults the module too
zigchaind query wasm contract-state smart $ASSET1_COMPLIANCE \
  '{"can_transfer":{"token":"'$ASSET1_TOKEN'","from":"'$INVESTOR1'","to":"'$INVESTOR2'","amount":"10000"}}' \
  --node $NODE -o json
```
**Expected Output (time_lock_module registered, still locked) — verbatim from a live run:**
```json
{"data": {"allowed": false, "reason": "tokens are locked until 1783677488 (now 1783676897)"}}
```

```bash
# A real Transfer execute (not just the query) now reverts too:
zigchaind tx wasm execute $ASSET1_TOKEN \
  '{"transfer":{"recipient":"'$INVESTOR2'","amount":"10000"}}' \
  --from investor1_key --node $NODE --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes
```
**Expected Output (verbatim, this is the actual wasmd revert text seen on zig-test-2):**
```
rpc error: code = Unknown desc = failed to execute message; message index: 0:
Not compliant: tokens are locked until 1783677488 (now 1783676897):
execute wasm contract failed [!cosm!wasm/wasmd@v0.55.1/x/wasm/keeper/keeper.go:444]: unknown request
```

### 9.4 Exempt an Address, Then Remove the Module

```bash
# Exempt investor1 so ops-mediated transfers work during the lock (owner only, on the MODULE not the hub)
zigchaind tx wasm execute $TIME_LOCK_MODULE \
  '{"set_exempt":{"address":"'$INVESTOR1'","exempt":true}}' \
  --from $WALLET --node $NODE --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes

# CanTransfer now allows it despite the lock
zigchaind query wasm contract-state smart $ASSET1_COMPLIANCE \
  '{"can_transfer":{"token":"'$ASSET1_TOKEN'","from":"'$INVESTOR1'","to":"'$INVESTOR2'","amount":"10000"}}' \
  --node $NODE -o json
# Expected: {"data": {"allowed": true, "reason": null}}

# Remove the module -- normal operation resumes for everyone
zigchaind tx wasm execute $ASSET1_COMPLIANCE \
  '{"remove_module":{"module":"'$TIME_LOCK_MODULE'"}}' \
  --from $WALLET --node $NODE --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes

zigchaind query wasm contract-state smart $ASSET1_COMPLIANCE '{"modules":{}}' --node $NODE -o json
# Expected: {"data": {"modules": []}}
```

### 9.5 Callback-Auth Hardening (`SetToken`)

```bash
# Before SetToken: ANY address can call the settlement callbacks directly on the hub
# (legacy/back-compat behavior -- this is the gap SetToken closes)
zigchaind tx wasm execute $ASSET1_COMPLIANCE \
  '{"created":{"to":"'$INVESTOR1'","amount":"1"}}' \
  --from anyone_key --node $NODE --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes
# Succeeds (code: 0) -- this is the spoofing gap.

# Bind the token (see 9.1), then retry the same call from a non-token sender
zigchaind tx wasm execute $ASSET1_COMPLIANCE \
  '{"created":{"to":"'$INVESTOR1'","amount":"1"}}' \
  --from anyone_key --node $NODE --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes
```
**Expected Output (verbatim, after SetToken):**
```
rpc error: code = Unknown desc = failed to execute message; message index: 0:
Unauthorized: execute wasm contract failed [!cosm!wasm/wasmd@v0.55.1/x/wasm/keeper/keeper.go:444]: unknown request
```
The real token contract's own mint/transfer/burn (which fire the same callback internally) are
completely unaffected by this -- `info.sender` for those is the token contract itself, which matches
the bound address.

### 9.6 Multiple Modules Composed on One Hub

Modules compose: register more than one and the hub denies on the **first** one that says no. Verified
live with `max_holders_module` (cap=2) + `conditional_transfer_module` (needs pre-approval) registered
together on the same hub — a transfer between two *existing* holders doesn't add a new holder, so
`max_holders_module` allows it, but `conditional_transfer_module` still denies it for lack of
pre-approval:

```bash
zigchaind tx wasm instantiate $MAX_HOLDERS_MODULE_CODE_ID \
  '{"owner":"'$OWNER'","compliance_hub":"'$ASSET1_COMPLIANCE'","max_holders":2}' \
  --from $WALLET --label "max-holders-asset1" --admin $OWNER \
  --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes -o json
sleep 6
export MAX_HOLDERS_MODULE=$(zigchaind query tx <txhash from above> --node $NODE -o json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')
# Seed today's actual holder balances so the holder count starts correct:
zigchaind tx wasm execute $MAX_HOLDERS_MODULE \
  '{"bootstrap_balances":{"balances":[["'$INVESTOR1'","900000000"],["'$INVESTOR2'","100000000"]]}}' \
  --from $WALLET --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes

zigchaind tx wasm instantiate $CONDITIONAL_TRANSFER_MODULE_CODE_ID \
  '{"owner":"'$OWNER'","compliance_hub":"'$ASSET1_COMPLIANCE'"}' \
  --from $WALLET --label "conditional-transfer-asset1" --admin $OWNER \
  --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes -o json
sleep 6
export CONDITIONAL_TRANSFER_MODULE=$(zigchaind query tx <txhash from above> --node $NODE -o json | \
  jq -r '.events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')

zigchaind tx wasm execute $ASSET1_COMPLIANCE '{"add_module":{"module":"'$MAX_HOLDERS_MODULE'","name":"max_holders"}}' \
  --from $WALLET --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes
zigchaind tx wasm execute $ASSET1_COMPLIANCE '{"add_module":{"module":"'$CONDITIONAL_TRANSFER_MODULE'","name":"conditional_transfer"}}' \
  --from $WALLET --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes

# Transfer investor1 -> investor2 with no pre-approval
zigchaind tx wasm execute $ASSET1_TOKEN \
  '{"transfer":{"recipient":"'$INVESTOR2'","amount":"5000"}}' \
  --from investor1_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes
```
**Expected Output (verbatim):**
```
rpc error: code = Unknown desc = failed to execute message; message index: 0:
Not compliant: transfer has not been pre-approved by the platform:
execute wasm contract failed [!cosm!wasm/wasmd@v0.55.1/x/wasm/keeper/keeper.go:444]: unknown request
```

```bash
# Pre-approve it, then retry -- both modules now allow it
zigchaind tx wasm execute $CONDITIONAL_TRANSFER_MODULE \
  '{"approve_transfer":{"from":"'$INVESTOR1'","to":"'$INVESTOR2'","amount":"5000"}}' \
  --from $WALLET --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes

zigchaind tx wasm execute $ASSET1_TOKEN \
  '{"transfer":{"recipient":"'$INVESTOR2'","amount":"5000"}}' \
  --from investor1_key --node $NODE --chain-id $CHAIN_ID --gas auto --gas-adjustment $GAS_ADJUSTMENT --gas-prices $GAS_PRICES --yes
# Expected: succeeds (code: 0), balances move by 5000.
```

### 9.7 Live Deployment Used to Verify All of the Above (2026-07-10)

A dedicated, fresh factory + token suite (via `qa-runner/`, not one of Asset 1/2 above) was used to
verify every command in this phase end-to-end on zig-test-2:

```bash
export QA_IRS="zig149tyqxy4wt3n399jgsg5z8ad3ll9w7kzy3tmexp9fxcm57pfffestjt500"
export QA_FACTORY="zig142g3u5cyd0j6yuqx6v27g9ucnucgvjcs2zcjz462llqe0n2l5uts96xdp9"
export QA_TOKEN="zig15ekgl6v4dandrgtrxwd78c77jsrm8ezn7hwt45dp3t2rc8jslwvsphxhqr"
export QA_IR="zig1gyj0huzdvy96tky8ny2dv7hg9a2p9vdy2qysgms3fhz8ag2836cqe6js5w"
export QA_TIR="zig12y625fgs2yhfz8zdccxku3r9l5hjsssu4gqy0kk38rlpk8j9dj8qjf6daq"
export QA_CTR="zig13y7mrwqgrgc0jz38pltx8wy0qj5lhn7vrv4waz8t2fe8d8qhmu2qsnwahd"
export QA_COMPLIANCE="zig1lrgmt4mw57kcpsa6zl8h54ms0wf8xa8q0h8tckn5fg6m7gyhl2fs0wx4m3"
export QA_OWNER="zig1phydccxux4yehc94xgepsl39kvc25scn4nz8mq"
export QA_ISSUER="zig18trcnst0agxhqtphyhs8uataqac2x7wturu4ts"
export QA_INVESTOR1="zig1q2t457xn2uruweejsweg5u4runlme74hdrld6u"
export QA_INVESTOR2="zig1vukcdc4sjajt52ntcgeh5tn224ck70475q4x5y"
```

You can query these directly right now to confirm they're real and live:
```bash
zigchaind query wasm contract-state smart $QA_COMPLIANCE '{"config":{}}' --node $NODE -o json
# {"data": {"owner": "zig1phy...", "identity_registry": "zig1gyj...", "allowed_countries": null,
#           "module_count": 0, "token": "zig15ekgl..."}}   <- token IS bound, 0 modules currently
#                                                              (this phase's modules were cleaned up
#                                                              by the qa-runner's own test teardown)
```

To re-run the full flow yourself (fresh addresses each time): `cd qa-runner && npm install && cp
wallets.example.json wallets.json`, fund an `owner` wallet with ~10 testnet ZIG, then
`npm run all`. See `qa-runner/README.md`.

---

## Summary of Addresses

```bash
# Save all addresses to final deployment file
cat > zamant_production_addresses.env << EOF
# Zamant Platform - Production Deployment (Per-Asset IR Architecture)

# Network
export NODE="https://public-zigchain-testnet-rpc.numia.xyz/"
export CHAIN_ID="zig-test-2"

# Platform
export OWNER="zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"
export IDENTITY_REGISTRY_STORAGE="$IDENTITY_REGISTRY_STORAGE"
export FACTORY_ADDRESS="$FACTORY_ADDRESS"

# Asset 1: Real Estate
export ASSET1_ISSUER="zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j"
export ASSET1_TOKEN="$ASSET1_TOKEN"
export ASSET1_IR="$ASSET1_IR"
export ASSET1_CTR="$ASSET1_CTR"
export ASSET1_TIR="$ASSET1_TIR"
export ASSET1_COMPLIANCE="$ASSET1_COMPLIANCE"

# Asset 2: Commodity
export ASSET2_ISSUER="zig1exqatgctkhw7pu9pyr8gqnttmsgcw5468tn6dn"
export ASSET2_TOKEN="$ASSET2_TOKEN"
export ASSET2_IR="$ASSET2_IR"
export ASSET2_CTR="$ASSET2_CTR"
export ASSET2_TIR="$ASSET2_TIR"
export ASSET2_COMPLIANCE="$ASSET2_COMPLIANCE"

# Providers
export KYC_PROVIDER="zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"
export AML_PROVIDER="zig1jkdwa6a5yjur950nvg3t4n6xh4dau4t4sphckq"
export ABL_PROVIDER="zig1zk50k99wyz7g6mez3k3zrnygtejaa6ysv6td63"

# Investors
export INVESTOR1="zig19cjkl38hr04k6xnvfyh37kka9ad289yey7xaxj"
export INVESTOR1_IDENTITY="$INVESTOR1_IDENTITY"
export INVESTOR2="zig1na0dxlypu042d3snpwjhw3lxakjg5h60daatla"
export INVESTOR2_IDENTITY="$INVESTOR2_IDENTITY"
EOF

echo "✅ All addresses saved to zamant_production_addresses.env"
```

---

## Claim Topics Reference

- **1** = KYC (Know Your Customer)
- **2** = AML (Anti-Money Laundering)
- **3** = Accredited Investor
- **4** = Credit Score
- **5** = ABL (Asset-Backed Lending)

## Country Codes

- **840** = United States

---

## Query Message Reference

### Identity Registry Storage (IRS) Queries

```bash
# Query owner
zigchaind query wasm contract-state smart $IDENTITY_REGISTRY_STORAGE \
  '{"owner":{}}' --node $NODE -o json

# Query investor identity
zigchaind query wasm contract-state smart $IDENTITY_REGISTRY_STORAGE \
  '{"stored_identity":{"wallet":"zig1..."}}' --node $NODE -o json

# Query investor country
zigchaind query wasm contract-state smart $IDENTITY_REGISTRY_STORAGE \
  '{"stored_country":{"wallet":"zig1..."}}' --node $NODE -o json

# Query linked registries (all bound IRs)
zigchaind query wasm contract-state smart $IDENTITY_REGISTRY_STORAGE \
  '{"linked_registries":{}}' --node $NODE -o json
```

### Identity Registry (IR) Queries

```bash
# Query config
zigchaind query wasm contract-state smart $ASSET1_IR \
  '{"config":{}}' --node $NODE -o json

# Query identity
zigchaind query wasm contract-state smart $ASSET1_IR \
  '{"identity":{"wallet":"zig1..."}}' --node $NODE -o json
```

### Factory Queries

```bash
# Query config
zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"config":{}}' --node $NODE -o json

# Query specific token
zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"token":{"asset_id":1}}' --node $NODE -o json

# Query all tokens
zigchaind query wasm contract-state smart $FACTORY_ADDRESS \
  '{"all_tokens":{"start_after":null,"limit":10}}' --node $NODE -o json
```

### Token Queries

```bash
# Query balance
zigchaind query wasm contract-state smart $ASSET1_TOKEN \
  '{"balance":{"address":"zig1..."}}' --node $NODE -o json

# Query token info
zigchaind query wasm contract-state smart $ASSET1_TOKEN \
  '{"token_info":{}}' --node $NODE -o json

# Query minting cap (SECURITY: Check remaining mint capacity)
zigchaind query wasm contract-state smart $ASSET1_TOKEN \
  '{"minting_cap":{}}' --node $NODE -o json

# Expected Response:
# {
#   "data": {
#     "minting_cap": "75000000000000",
#     "current_supply": "1000000000",
#     "available_to_mint": "74999000000000"
#   }
# }
```

### OnChainID Queries

```bash
# Query claim by ID
zigchaind query wasm contract-state smart $INVESTOR1_IDENTITY \
  '{"get_claim":{"claim_id":"1"}}' --node $NODE -o json

# Query claims by topic
zigchaind query wasm contract-state smart $INVESTOR1_IDENTITY \
  '{"claims_by_topic":{"topic":1}}' --node $NODE -o json
```

### Compliance Hub Queries (see Phase 9)

```bash
# Config -- owner, linked IR, allowed countries, module count, bound token
zigchaind query wasm contract-state smart $ASSET1_COMPLIANCE \
  '{"config":{}}' --node $NODE -o json

# CanTransfer -- runs legacy checks AND every registered module (first denial wins)
zigchaind query wasm contract-state smart $ASSET1_COMPLIANCE \
  '{"can_transfer":{"token":"'$ASSET1_TOKEN'","from":"zig1...","to":"zig1...","amount":"1000"}}' \
  --node $NODE -o json

# List registered modules
zigchaind query wasm contract-state smart $ASSET1_COMPLIANCE \
  '{"modules":{}}' --node $NODE -o json

# Single module's registration info on the hub (address + name)
zigchaind query wasm contract-state smart $ASSET1_COMPLIANCE \
  '{"module_info":{"module":"zig1..."}}' --node $NODE -o json
```

### Compliance Module Queries

```bash
# Every module: type + description + version (use this to detect which of the 5 types an
# unknown module address is, e.g. for a frontend rendering type-specific config)
zigchaind query wasm contract-state smart $MODULE_ADDR '{"module_info":{}}' --node $NODE -o json

# max_balance_module / max_holders_module / time_lock_module / transfer_window_module: Config
zigchaind query wasm contract-state smart $MODULE_ADDR '{"config":{}}' --node $NODE -o json

# max_balance_module only: a wallet's mirrored tracked balance
zigchaind query wasm contract-state smart $MAX_BALANCE_MODULE \
  '{"tracked_balance":{"address":"zig1..."}}' --node $NODE -o json

# conditional_transfer_module only: remaining pre-approved amount for a (from, to) pair
zigchaind query wasm contract-state smart $CONDITIONAL_TRANSFER_MODULE \
  '{"approval":{"from":"zig1...","to":"zig1..."}}' --node $NODE -o json
```

---

## Testing Checklist

- [x] Store all contracts (8 total: OnChainID, CTR, TIR, Compliance, Token, IRS, IR, Factory)
- [x] Deploy IdentityRegistryStorage (IRS - shared storage)
- [x] Deploy Factory (with IRS integration)
- [x] Create Asset 1 with KYC+AML requirements (admin/owner creates token)
- [x] **CRITICAL: Add KYC and AML issuers to Asset 1 TIR manually (owner only)**
- [x] **AUTOMATIC: Asset 1 IR linked to IRS (configured by Factory)**
- [x] Onboard Investor 1 with KYC+AML (registered ONCE in IRS, accessible to all tokens)
- [x] **AUTOMATIC: Asset 1 IR verifies Investor 1 via IRS query**
- [x] Mint Asset 1 tokens (asset issuer mints)
- [x] Test transfer to unverified investor (fails)
- [x] Onboard Investor 2 with KYC+AML (registered ONCE in IRS)
- [x] Test transfer to verified investor (succeeds)
- [x] Create Asset 2 with KYC+AML+ABL requirements (admin/owner creates token, gets own IR)
- [x] **CRITICAL: Add KYC, AML, and ABL issuers to Asset 2 TIR manually (owner only)**
- [x] **AUTOMATIC: Asset 2 IR linked to IRS (configured by Factory)**
- [x] **AUTOMATIC: Asset 2 IR verifies Investor 1 and 2 via IRS (no additional registration)**
- [x] Add ABL claim to Investor 1 (only new requirement for Asset 2)
- [x] Mint Asset 2 tokens (asset issuer mints)
- [x] Test Asset 2 transfer without ABL (fails)
- [x] Add ABL claim to Investor 2
- [x] Test Asset 2 transfer with ABL (succeeds)
- [x] Verify independent registries per asset (Asset1 IR ≠ Asset2 IR)
- [x] Verify shared IRS integration (IR→IRS automatic fallback, register once, trade anywhere)
- [x] **NEW (Phase 9):** Store patched compliance hub (2394) + 5 compliance modules (2395-2399)
- [x] **NEW:** Deploy `time_lock_module`, `AddModule` it -- confirm `CanTransfer` denies while locked
      (previously `AddModule` had zero effect on `CanTransfer` -- this was the bug being fixed)
- [x] **NEW:** Confirm a real token `Transfer` execute (not just the query) reverts while locked
- [x] **NEW:** `SetExempt` on the module -- confirm the same transfer now succeeds
- [x] **NEW:** `RemoveModule` -- confirm `Modules{}` is empty and normal operation resumes
- [x] **NEW:** `SetToken` -- confirm a non-token sender calling `Created`/`Transferred`/`Destroyed`
      directly on the hub is rejected `Unauthorized`, while the real token's own mint/transfer/burn
      (which fire the same callback) are unaffected
- [x] **NEW:** Two modules registered together (`max_holders_module` + `conditional_transfer_module`)
      -- confirm composition (first denial wins) on a real token transfer
- [x] **NEW:** All 5 module types have direct proof of correctness: 3 live on testnet (this phase +
      `qa-runner/phase3`, `phase4`), 2 via multitest against the identical compiled code
      (`contracts/compliance_contract/tests/multi_module_composition.rs`)

---

## ERC-3643 v4.0 New Features

### Update Identity (Without Re-registration)

Update an investor's OnChainID address without removing their registration:

```bash
# Update identity address for existing investor
zigchaind tx wasm execute $ASSET1_IR \
  '{
    "update_identity": {
      "wallet": "'"$INVESTOR1"'",
      "identity_addr": "zig1new_identity_address..."
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes
```

**Use Case:** Investor migrates to new OnChainID without losing compliance status.

### Update Country (Without Re-registration)

Update an investor's country code without full re-registration:

```bash
# Update country for existing investor
zigchaind tx wasm execute $ASSET1_IR \
  '{
    "update_country": {
      "wallet": "'"$INVESTOR1"'",
      "country": "826"
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes
```

**Country Codes (ISO 3166-1 numeric):**
- `840` = United States
- `826` = United Kingdom
- `124` = Canada
- `276` = Germany
- `392` = Japan

### Query Trusted Issuers for Specific Topic (v4.0 Optimization)

Get only issuers authorized for a specific claim topic (faster than fetching all):

```bash
# Query trusted issuers for KYC topic (1)
zigchaind query wasm contract-state smart $ASSET1_TIR \
  '{
    "trusted_issuers_for_topic": {
      "topic": 1
    }
  }' \
  --node $NODE \
  -o json | jq
```

**Expected Response:**
```json
{
  "data": {
    "issuers": [
      "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"
    ]
  }
}
```

**Common Topics:**
- `1` = KYC (Know Your Customer)
- `2` = AML (Anti-Money Laundering)
- `3` = ABL (Accredited Business License)

### Check if Wallet is Registered

Quickly check if a wallet is registered in the Identity Registry:

```bash
# Check if investor1 is registered in Asset 1 IR
zigchaind query wasm contract-state smart $ASSET1_IR \
  '{
    "contains": {
      "wallet": "'"$INVESTOR1"'"
    }
  }' \
  --node $NODE \
  -o json | jq
```

**Expected Response:**
```json
{
  "data": {
    "registered": true
  }
}
```

### Discover Registry Addresses (Frontend Integration)

Query an Identity Registry to discover its linked registries:

```bash
# Get Trusted Issuers Registry address
zigchaind query wasm contract-state smart $ASSET1_IR \
  '{"trusted_issuers_registry":{}}' \
  --node $NODE \
  -o json | jq -r '.data.address'

# Get Claim Topics Registry address
zigchaind query wasm contract-state smart $ASSET1_IR \
  '{"claim_topics_registry":{}}' \
  --node $NODE \
  -o json | jq -r '.data.address'
```

**Use Case:** Frontend applications can dynamically discover compliance infrastructure without hardcoding addresses.

---

## ERC-3643 Constraints (Enforced)

The following constraints are enforced at the contract level to prevent gas limit issues:

### Trusted Issuers Registry (TIR)
- **Maximum 50 trusted issuers** per TIR
- **Maximum 15 topics per issuer** (prevents unbounded iteration)
- **Cannot set empty topics array** (must specify at least one topic)

```bash
# Example: Add issuer with topics
zigchaind tx wasm execute $ASSET1_TIR \
  '{
    "add_issuer": {
      "issuer": "'"$KYC_PROVIDER"'",
      "topics": [1, 2]
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes

# Error if exceeding limits:
# - "Cannot add more issuers: maximum 50 reached"
# - "Cannot add more than 15 topics per issuer"
# - "Topics array cannot be empty"
```

### Claim Topics Registry (CTR)
- **Maximum 15 total claim topics** per token

```bash
# Example: Set required claim topics
zigchaind tx wasm execute $ASSET1_CTR \
  '{
    "set_required_topics": {
      "topics": [1, 2]
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-adjustment $GAS_ADJUSTMENT \
  --gas-prices $GAS_PRICES \
  --yes

# Error if exceeding limit:
# - "Cannot set more than 15 claim topics"
```

**Why these limits?**
These constraints match the official Solidity ERC-3643 implementation and prevent unbounded loops that could exceed blockchain gas limits during transfer validation.

---

## Architecture Notes

**⚠️ CRITICAL: Minting Authority**
- **Factory uses `default_issuer` (OWNER) when creating tokens** - this is an architectural limitation
- **legal_owner field is metadata only** - it does NOT grant minting rights
- **SOLUTION**: After creating each token, OWNER must execute `update_issuer` to transfer minting authority
- See steps 3.6 (Asset 1) and 7.6 (Asset 2) for the transfer commands
- Without this transfer, only OWNER can mint; with it, the intended issuer (legal_owner) can mint

**Why this architecture exists:**
The Factory uses a global `default_issuer` setting for security - all tokens start with a known, trusted issuer. The platform owner then explicitly delegates minting authority to each asset's legal owner. This prevents unauthorized minting during the complex multi-contract deployment process.

**Per-Asset IR + Shared IRS (NEW - Automatic Fallback):**
- Each token gets its own Identity Registry (IR) for independent compliance
- Each IR is configured with IRS address during instantiation
- **Automatic Fallback**: IR queries IRS when investor not found locally
- **Register Once**: Investors register ONLY in IRS, all IRs can verify them automatically
- **Local Overrides**: IR can still register investors locally for token-specific blocks/overrides
- Different compliance rules per token (Real Estate vs Commodity)

**How IR Verification Works Now:**
1. IR checks local registry first (for token-specific overrides/blocks)
2. If not found locally, IR automatically queries IRS
3. If found in IRS, verification proceeds with those identity details
4. If not in IRS either, verification fails

This means investors registered in IRS are automatically verified across ALL tokens without per-token registration!

**Deployment Flow:**
1. Store all 8 contracts → Get code IDs
2. Instantiate IRS (shared storage) → Get IRS address
3. Instantiate Factory with IRS address → Factory ready
4. **Admin/Owner creates token** → Factory automatically:
   - Instantiates CTR, TIR
   - Instantiates IR (per-token)
   - Instantiates Compliance + Token
5. **MANUAL STEP: Owner must add trusted issuers to TIR**
   - `TIR.execute(AddIssuer { issuer: ADDRESS, topics: [1, 2] })`
   - Only TIR owner can perform this action
   - Required for compliance to recognize claim issuers
6. **NEW: IR automatically queries IRS**
   - Factory sets identity_storage (IRS address) during IR instantiation
   - IR automatically falls back to IRS when investor not found locally
   - No manual binding needed (IR ← IRS integration is automatic)
   - IRS can optionally track linked IRs via `IRS.bind_identity_registry()` (for admin purposes only)

**Investor Onboarding Flow (Simplified with IRS Integration):**
1. **Investor creates OnChainID** (self-sovereign identity, no TIR needed)
   - Command: `instantiate OnChainID { owner: INVESTOR_WALLET }`
   - Investor owns their identity and controls private keys
2. **Platform registers investor ONCE in IRS** (NO per-token registration needed!)
   - Command: `IRS.add_identity(wallet, identity, country)`
   - Links investor wallet to their OnChainID address
   - **All tokens can now verify this investor automatically**
3. **Trusted issuers add claims** (KYC/AML/ABL)
   - Command: `OnChainID.add_claim(topic, issuer, data, ...)`
   - Must be called by issuer wallet (anti-forgery protection)
   - Issuer field must match sender address
4. **Token transfers validate automatically across ALL tokens**
   - IR checks local registry (for overrides/blocks)
   - IR automatically queries IRS if not found locally
   - IR queries OnChainID for claims
   - Validates claims against TIR (trusted issuers)
   - Checks required topics from CTR
   - Transfer succeeds only if all requirements met

**Key Benefit**: Register investor once in IRS, they can immediately trade ANY token on the platform!

**OnChainID Security Model:**
- OnChainID = Pure claim storage (like a digital passport)
- Anti-forgery: Only issuer can add claims with their address
- No TIR validation at OnChainID level (portable across platforms)
- All validation happens at Identity Registry level during transfers

**Why ONE OnChainID works across multiple tokens:**
- If all tokens use same KYC/AML/ABL providers, one identity is sufficient
- Example: Investor1 OnChainID has KYC + AML claims
  - Can hold Asset1 tokens (requires KYC + AML) ✅
  - Can hold Asset2 tokens (requires KYC + AML + ABL) if ABL claim added ✅
- Each token's IR validates against its own TIR
- Investor adds more claims as needed for different assets

**Authority Model:**
- **Platform Owner/Admin (OWNER)**: Creates tokens via Factory, manages infrastructure (IRS, TIR, IR bindings), initially has minting permission for all tokens, transfers issuer role to legal owners
- **Asset Issuer (legal_owner)**: Gains minting rights AFTER owner transfers issuer role via `update_issuer` command (see steps 3.7 and 7.6)
- **Claim Issuers (KYC/AML/ABL)**: Add claims to investor OnChainIDs
- **Token Owner**: Governance and settings (set by Factory to default_owner)
- **Token Controller**: Can freeze/unfreeze wallets (set by Factory to default_controller)

**Token Creation Flow:**
1. OWNER creates token via Factory → Token deployed with OWNER as issuer
2. OWNER executes `update_issuer` → Transfers minting authority to legal_owner
3. Legal owner can now mint tokens independently

---

**Deployment Complete! 🎉**

The platform now supports multiple assets with independent compliance requirements and **shared investor storage with automatic verification**, following the ERC-3643 protocol with enhanced UX.

**Key Achievements:**
- ✅ **Register Once, Trade Anywhere**: Investors register in IRS once, all tokens verify automatically
- ✅ **Lower Gas Costs**: No per-token registration = fewer transactions
- ✅ **Better UX**: Instant access to new tokens without additional onboarding
- ✅ **Token Independence**: Each token has own IR for independent compliance rules
- ✅ **Smart Fallback**: IR checks local registry first, then queries IRS automatically
- ✅ **Backward Compatible**: Local IR registration still works for token-specific overrides/blocks

**What This Means for Your Platform:**
- Add new tokens → Existing investors can trade immediately (no re-registration)
- Scale to 100+ tokens → Still just 1 registration per investor
- Token-specific compliance → Different rules per asset while sharing investor base
- Competitive advantage → Lower barriers to entry = higher adoption
