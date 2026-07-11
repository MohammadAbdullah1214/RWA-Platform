# Identity Registry Storage (IRS) Integration - Complete Guide

## What Changed

The Identity Registry (IR) contract now supports **optional binding to a shared Identity Registry Storage (IRS)**. This provides a true "register once, use everywhere" experience for investors.

### Architecture

```
┌─────────────────────────────────────┐
│   Shared IRS (Platform Level)       │
│   - Investor identities              │
│   - OnChainID links                  │
│   - Country of residence             │
│   - Register ONCE                    │
└─────────────┬───────────────────────┘
              │ (IR queries IRS)
        ┌─────┴─────┬─────────┬──────────┐
        │           │         │          │
   ┌────▼───┐  ┌───▼────┐ ┌──▼─────┐ ┌──▼─────┐
   │Token A │  │Token B │ │Token C │ │Token D │
   │   IR   │  │   IR   │ │   IR   │ │   IR   │
   └────────┘  └────────┘ └────────┘ └────────┘
```

### How It Works

**Registration Lookup Priority:**
1. IR checks local registry first (for token-specific overrides/blocks)
2. If not found locally, IR queries IRS
3. If found in IRS, uses that identity data for verification

**Benefits:**
- ✅ Register investor once in IRS
- ✅ All bound IRs can verify that investor
- ✅ Token-specific allow/blocklists still work (local registry)
- ✅ Lower gas costs for multi-token investors
- ✅ Better UX

## Deployment Options

### Option 1: With Shared IRS (Recommended)

**Use this when:** Building a multi-token platform where investors hold multiple tokens.

**Workflow:**
1. Deploy IRS
2. Create tokens with IR (via factory or manual)
3. Bind each IR to IRS
4. Register investors ONCE in IRS
5. All bound IRs can verify those investors

### Option 2: Standalone IR (Simple)

**Use this when:** Single token or each token has completely different investor base.

**Workflow:**
1. Create token with IR
2. Don't bind to IRS (leave identity_storage = null)
3. Register each investor in that specific IR

## New Features

### 1. InstantiateMsg - New Field

```rust
pub struct InstantiateMsg {
    pub owner: String,
    pub trusted_issuers: Option<String>,
    pub claim_topics: Option<String>,
    pub identity_storage: Option<String>,  // NEW: IRS address
}
```

**Example (with IRS):**
```json
{
  "owner": "zig1...",
  "trusted_issuers": "zig1tir...",
  "claim_topics": "zig1ctr...",
  "identity_storage": "zig1irs..."
}
```

**Example (standalone):**
```json
{
  "owner": "zig1...",
  "trusted_issuers": "zig1tir...",
  "claim_topics": "zig1ctr...",
  "identity_storage": null
}
```

### 2. ExecuteMsg - New Message

```rust
BindIdentityStorage {
    addr: Option<String>,
}
```

**Bind IR to IRS after instantiation:**
```bash
zigchaind tx wasm execute $ASSET1_IR \
  '{
    "bind_identity_storage": {
      "addr": "'$IDENTITY_REGISTRY_STORAGE'"
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes
```

**Unbind (set to null):**
```bash
zigchaind tx wasm execute $ASSET1_IR \
  '{
    "bind_identity_storage": {
      "addr": null
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes
```

### 3. Query - Updated ConfigResponse

```rust
pub struct ConfigResponse {
    pub owner: String,
    pub trusted_issuers: Option<String>,
    pub claim_topics: Option<String>,
    pub identity_storage: Option<String>,  // NEW
}
```

**Check IRS binding:**
```bash
zigchaind query wasm contract-state smart $ASSET1_IR \
  '{"config": {}}' \
  --node $NODE \
  -o json
```

## Complete Deployment Example

### Step 1: Deploy IRS (Once)

```bash
# Store IRS code
IRS_CODE_ID=$(zigchaind tx wasm store artifacts/identity_registry_storage_cw.wasm \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  -o json | jq -r '.logs[0].events[] | select(.type=="store_code") | .attributes[] | select(.key=="code_id") | .value')

# Instantiate IRS
IDENTITY_REGISTRY_STORAGE=$(zigchaind tx wasm instantiate $IRS_CODE_ID \
  '{
    "owner": "'$OWNER'"
  }' \
  --from $WALLET \
  --label "Shared Identity Registry Storage" \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes \
  --admin $OWNER \
  -o json | jq -r '.logs[0].events[] | select(.type=="instantiate") | .attributes[] | select(.key=="_contract_address") | .value')

echo "IRS Address: $IDENTITY_REGISTRY_STORAGE"
```

### Step 2: Create Token with Factory (Auto-binds to IRS)

```bash
# Create token via factory
zigchaind tx wasm execute $FACTORY \
  '{
    "create_token": {
      "name": "Security Token A",
      "symbol": "STA",
      "decimals": 6,
      "initial_supply": "1000000000000",
      "legal_owner": "'$ASSET1_ISSUER'",
      "identity_storage": "'$IDENTITY_REGISTRY_STORAGE'"
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes
```

**OR** Update Factory's default IRS:
```bash
zigchaind tx wasm execute $FACTORY \
  '{
    "update_default_identity_storage": {
      "addr": "'$IDENTITY_REGISTRY_STORAGE'"
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes
```

### Step 3: Register Investor in IRS (Once)

```bash
# Register investor in shared IRS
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
  --yes
```

### Step 4: Verify Investor Across All Tokens

```bash
# Check if investor is verified for Token A
zigchaind query wasm contract-state smart $ASSET1_IR \
  '{
    "is_verified": {
      "wallet": "'$INVESTOR1'"
    }
  }' \
  --node $NODE \
  -o json

# Check if investor is verified for Token B (no additional registration needed!)
zigchaind query wasm contract-state smart $ASSET2_IR \
  '{
    "is_verified": {
      "wallet": "'$INVESTOR1'"
    }
  }' \
  --node $NODE \
  -o json
```

Both queries return `{"data": {"verified": true, "reason": null}}` because IR queries IRS!

## Token-Specific Blocklist Example

You can still block specific investors for specific tokens:

```bash
# Register investor with empty identity in local IR (blocks them)
zigchaind tx wasm execute $ASSET1_IR \
  '{
    "register_identity": {
      "wallet": "'$BLOCKED_INVESTOR'",
      "identity_addr": "",
      "country": null
    }
  }' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes
```

Now `BLOCKED_INVESTOR`:
- ✅ Can trade Token B (verified via IRS)
- ❌ Cannot trade Token A (blocked in local registry)

## Migration Path

If you already deployed without IRS:

**Option A: Bind existing IRs**
```bash
# For each deployed token
for IR in $ASSET1_IR $ASSET2_IR $ASSET3_IR; do
  zigchaind tx wasm execute $IR \
    '{
      "bind_identity_storage": {
        "addr": "'$IDENTITY_REGISTRY_STORAGE'"
      }
    }' \
    --from $WALLET \
    --node $NODE \
    --chain-id $CHAIN_ID \
    --gas auto \
    --gas-prices $GAS_PRICES \
    --gas-adjustment $GAS_ADJUSTMENT \
    --yes
done

# Migrate existing registrations to IRS
# (Investors remain registered in IR, but new investors only need IRS)
```

**Option B: Keep standalone**
- Do nothing
- Each IR continues working independently

## Factory Integration

Update factory contract to pass `identity_storage` when creating tokens:

```rust
// In factory's create_token handler
let ir_init = IdentityRegistryInstantiateMsg {
    owner: config.owner.to_string(),
    trusted_issuers: None,  // Set during reply
    claim_topics: None,      // Set during reply
    identity_storage: config.default_identity_storage.as_ref()
        .map(|addr| addr.to_string()),
};
```

## Best Practices

1. **Use IRS for multi-token platforms** - Register once, use everywhere
2. **Standalone IR for single tokens** - Simpler if only one token
3. **Local registry for overrides** - Block specific investors per token
4. **IRS binding is optional** - Backward compatible with existing deployments
5. **Verify IRS binding** - Check `config` query after deployment

## Troubleshooting

**Q: Investor not verified even though registered in IRS?**
- Check IR is bound: `query config` on IR, verify `identity_storage` field
- Verify IRS registration: Query IRS directly
- Check claims are valid (if using TIR/CTR)

**Q: Want to un-bind from IRS?**
```bash
zigchaind tx wasm execute $IR \
  '{"bind_identity_storage": {"addr": null}}' \
  --from $WALLET \
  --node $NODE \
  --chain-id $CHAIN_ID \
  --gas auto \
  --gas-prices $GAS_PRICES \
  --gas-adjustment $GAS_ADJUSTMENT \
  --yes
```

**Q: Can I use both local registration and IRS?**
- Yes! Local registry takes priority (for overrides/blocks)
- If not in local, falls back to IRS

## Summary

- ✅ **Backward compatible** - existing deployments work unchanged
- ✅ **Optional** - use IRS or standalone IR
- ✅ **Flexible** - token-specific overrides still possible
- ✅ **Better UX** - register once, trade any token
- ✅ **Lower costs** - fewer registration transactions

**Recommendation:** Deploy new platform with IRS for best user experience.
