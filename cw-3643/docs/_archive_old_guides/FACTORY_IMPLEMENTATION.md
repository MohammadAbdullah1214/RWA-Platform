# TREX Multi-Token Factory - Implementation Complete ✅

## Overview
Implemented proper ERC-3643 compliant multi-token architecture where **each asset gets its own CW3643 token contract**, replacing the previous single-token-multi-asset approach.

## Architecture

### Factory Pattern
- **Factory Contract**: Creates new token instances using code_id reuse
- **Shared Compliance**: All tokens use same IR/TIR/CTR/Compliance infrastructure
- **Independent Balances**: Each token has its own state and balances
- **Asset Tracking**: Factory maintains registry of all deployed tokens

### Contract Addresses (ZigChain Testnet)

```bash
# Factory
FACTORY_CODE_ID=1599
FACTORY_ADDR="zig1hfwhlllrf54k399suy4te06rdlchpfmvgdq3vht7f7s4t59cshqq7au9sm"

# Token Template
TOKEN_CODE_ID=1542

# Shared Infrastructure
IR_ADDR="zig1z4426wyxpj27yakpgaer6876v8798pvkhlr2948r07pkr8ju40qqw2rvgm"
COMPLIANCE_ADDR="zig12sandkmd08pzr7cvwmn4faetqu40263vaf88secezyu37kgrfrms4g2mv6"
CTR_ADDR="zig1jwru8gxeqv3pf60yvxr3dncz89jksyx6qh2y29r445aqfsc9gq6qdvpgl8"
TIR_ADDR="zig1697s82dq63gpdhw2xw6q5r35m6u634gexyezq4nv8h4ezn3eqhrspgxpfj"

# Example Token (Asset ID 1)
TPROP_ADDR="zig1xyanc8p0ft49getwf4vgdmkusa53g8c9c42uaz8r6vcju72rqyss8aq749"
```

## Backend Implementation

### Factory Contract Structure
```
contracts/trex_factory/
├── Cargo.toml
└── src/
    ├── lib.rs          # Module exports
    ├── error.rs        # ContractError types
    ├── state.rs        # State structures (Config, TokenInfo, TOKENS map)
    ├── msg.rs          # Messages (InstantiateMsg, ExecuteMsg, QueryMsg)
    └── contract.rs     # Entry points (instantiate, execute, query, reply)
```

### Key Features

**State Management:**
```rust
Config {
    admin: Addr,
    token_code_id: u64,              // 1542
    identity_registry: Addr,          // Shared
    compliance: Addr,                 // Shared
    default_owner/issuer/controller
}

TokenInfo {
    asset_id: u64,
    contract_address: Addr,           // Deployed token
    name/symbol/reference_id: String,
    description: String,
    legal_owner: Addr,
    metadata: Option<String>,         // JSON
    deployed_at: u64,
}

TOKENS: Map<u64, TokenInfo>          // asset_id → token
TOKEN_TO_ASSET: Map<&Addr, u64>      // contract → asset_id
```

**Token Creation Flow:**
1. Admin calls `create_token` with asset details
2. Factory increments `TOKEN_SEQ` to get new `asset_id`
3. Factory submits `WasmMsg::Instantiate` with token_code_id
4. Token instantiate includes IR/Compliance addresses
5. Reply handler extracts contract address from events
6. Factory saves TokenInfo to `TOKENS` map
7. Creates reverse mapping in `TOKEN_TO_ASSET`

## Frontend Integration

### Updated Files

**Type Definitions** (`frontend/src/types/trex-contracts.ts`):
- Added `FactoryConfig`, `TokenInfoFromFactory`, `AllTokensResponse`
- Added `FactoryQueryMsg`, `FactoryExecuteMsg`
- Added `CreateAssetTokenParams`

**Configuration** (`frontend/src/lib/zigchain-config.ts`):
- Added `factory` address to `TREX_CONTRACTS`

**Client** (`frontend/src/lib/trex-client.ts`):
- `getFactoryConfig()` - Query factory settings
- `getTokenByAssetId(assetId)` - Get token info
- `getAllFactoryTokens()` - List all tokens
- `getAssetIdByContract(contract)` - Reverse lookup
- `createAssetToken(params)` - Create new asset token
- `getTokenInfoForContract(tokenContract)` - Query specific token
- `getBalanceForToken(tokenContract, address)` - Balance for token
- `transferFromToken(tokenContract, recipient, amount)` - Transfer

**Hooks** (`frontend/src/hooks/use-asets.ts`):
- Updated `loadAssets()` to query factory instead of old getAllAssets
- Updated `issueAsset()` to use factory.createAssetToken()
- Updated `transferTokens()` to use token-specific contract
- Updated `getBalance()` to query specific token contract

**New Hook** (`frontend/src/hooks/use-factory-assets.ts`):
- `useFactoryAssets()` - Fetch all assets from factory with metadata parsing
- `useTokenBalance()` - Get balance for specific token
- `formatTokenAmount()`, `parseTokenAmount()` - Helpers

### Component Updates Needed

**Asset List** (e.g., `assets/page.tsx`):
```tsx
import { useFactoryAssets } from '@/hooks/use-factory-assets';

const { assets, isLoading } = useFactoryAssets(trexClient);

// Each asset now has tokenContractAddress
assets.map(asset => (
  <div>
    <h3>{asset.name}</h3>
    <p>Contract: {asset.tokenContractAddress}</p>
    <Link href={`/assets/${asset.id}`}>View Details</Link>
  </div>
))
```

**Transfer Form**:
```tsx
// Pass token contract address
const txHash = await trexClient.transferFromToken(
  asset.tokenContractAddress,
  recipient,
  amount
);
```

**Balance Display**:
```tsx
const { balance } = useTokenBalance(
  trexClient,
  asset.tokenContractAddress,
  walletAddress
);
```

## Testing

### Verification Results
✅ Factory deployed (code_id 1599)
✅ Factory instantiated with shared infrastructure
✅ First test token created (TPROP, asset_id 1)
✅ Token info query working
✅ Balance query working (1,000,000 TPROP)
✅ Reverse lookup working (contract → asset_id)
✅ All factory queries operational

### Test Script
```bash
./scripts/test_factory.sh
```

Validates:
1. Factory config
2. Token by asset ID
3. All tokens list
4. Token info
5. Balance
6. Reverse lookup

## Usage Examples

### Create New Asset Token
```bash
zigchaind tx wasm execute $FACTORY_ADDR \
  '{"create_token":{
    "reference_id":"PROP-002",
    "name":"Luxury Apartment",
    "symbol":"LUXAPT",
    "decimals":6,
    "description":"Premium real estate in Dubai",
    "legal_owner":"zig1...",
    "metadata":"{\"type\":\"real-estate\",\"location\":\"Dubai\",\"underlyingValue\":500000}",
    "initial_supply":"2000000",
    "initial_holder":"zig1..."
  }}' \
  --from mywallet_recovered
```

### Query All Tokens
```bash
zigchaind query wasm contract-state smart $FACTORY_ADDR \
  '{"all_tokens":{"limit":30}}'
```

### Transfer Specific Token
```bash
TOKEN_CONTRACT="zig1xyanc8p0ft..."
zigchaind tx wasm execute $TOKEN_CONTRACT \
  '{"transfer":{"recipient":"zig1...","amount":"1000"}}' \
  --from mywallet_recovered
```

## Benefits of Multi-Token Architecture

### Compliance
✅ Each asset has independent balances (proper ERC-3643)
✅ Transfer restrictions enforced per token
✅ KYC/AML checks per token transfer
✅ Shared compliance infrastructure (efficient)

### Scalability
✅ Code reuse via stored code_id (265KB factory, reuses 350KB token)
✅ No state bloat in single contract
✅ Independent token state
✅ Factory tracks all tokens

### Flexibility
✅ Different tokens can have different decimals
✅ Independent supply management
✅ Per-asset metadata
✅ Easy to add new assets

### Developer Experience
✅ Standard CW20-like interface per token
✅ Frontend queries factory for asset list
✅ Each asset has dedicated contract address
✅ Clear separation of concerns

## Migration from Single-Token

**Old Approach:**
- Single BALANCES map for all assets
- Transfer(asset_id, recipient, amount)
- Cannot distinguish tokens after minting

**New Approach:**
- Separate token contract per asset
- Transfer(recipient, amount) on specific contract
- Each token tracked independently

**Frontend Changes:**
- ✅ Query factory.getAllTokens() instead of token.getAllAssets()
- ✅ Store tokenContractAddress in RWAAsset type
- ✅ Use transferFromToken(contract, ...) instead of transfer(...)
- ✅ Query balance from specific token contract

## Next Steps

1. **Frontend UI Updates**:
   - Update asset list to show token contracts
   - Add token selector for transfers
   - Display per-token balances
   - Show factory address in admin panel

2. **Additional Features**:
   - Batch token creation
   - Token upgrade mechanism
   - Factory pause/unpause
   - Per-token compliance overrides

3. **Testing**:
   - Create 3+ different assets
   - Transfer between users
   - Verify independent balances
   - Test compliance enforcement

4. **Documentation**:
   - User guide for asset creation
   - API documentation
   - Deployment guide

## Files Modified/Created

### Backend
- Created: `contracts/trex_factory/` (complete contract)
- Modified: `Cargo.toml` (added factory to members)
- Created: `scripts/deploy_factory.sh`
- Created: `scripts/create_asset_token.sh`
- Created: `scripts/test_factory.sh`

### Frontend
- Modified: `frontend/src/types/trex-contracts.ts` (added factory types)
- Modified: `frontend/src/lib/zigchain-config.ts` (added factory address)
- Modified: `frontend/src/lib/trex-client.ts` (added factory methods)
- Modified: `frontend/src/hooks/use-asets.ts` (use factory instead of old API)
- Created: `frontend/src/hooks/use-factory-assets.ts` (new hook)

## Deployment Summary

| Component | Code ID | Address | Status |
|-----------|---------|---------|--------|
| Factory | 1599 | zig1hfwh... | ✅ Deployed |
| Token Template | 1542 | (stored) | ✅ Ready |
| Test Token (TPROP) | - | zig1xyan... | ✅ Created |

**Total Gas Used:**
- Factory upload: ~2.8M gas
- Factory instantiate: ~288K gas
- Token creation: ~552K gas

**Total Cost:** ~3.6M gas (~0.09 ZIG @ 0.025 uzig/gas)

## Support

For issues or questions:
1. Check `scripts/test_factory.sh` output
2. Query factory config
3. Verify token_code_id is 1542
4. Ensure shared contracts (IR/Compliance) are deployed

---

**Implementation Status:** ✅ COMPLETE
**Last Updated:** December 2024
**Chain:** ZigChain Testnet (zig-test-2)
