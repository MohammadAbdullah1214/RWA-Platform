# Frontend Multi-Token Implementation - User Guide

## ✅ What's Been Updated

The frontend now fully supports the **multi-token factory architecture**. Each asset you create will have its own dedicated CW3643 token contract.

## 🎨 UI Updates Made

### 1. **Assets List Page** (`/assets`)
- **Banner Added**: Explains ERC-3643 multi-token architecture at the top
- **Asset Cards Updated**: Now show the token contract address for each asset
- Each card displays:
  - Asset name and symbol
  - Underlying value
  - Token contract address (truncated with full address on hover)
  - Tokenization progress

### 2. **Asset Detail Page** (`/assets/[id]`)
- **Enhanced Blockchain Tab**: 
  - Highlights that this asset has its own dedicated token contract
  - Shows token contract address prominently
  - Displays asset ID from factory
  - Explains shared compliance infrastructure
  - Shows token symbol specific to this asset

### 3. **Issuance Page** (`/issuance`)
- **Factory Banner**: Explains that creating an asset will instantiate a new token contract
- Shows how the Factory works:
  - Creates dedicated CW3643 contract per asset
  - Each with unique symbol, supply, and balances
  - Shared compliance infrastructure

### 4. **Dashboard** (`/`)
- **Factory Info Badge**: Shows factory deployment status
- Indicates that each asset gets its own token contract

### 5. **Asset Card Component**
- Redesigned to prominently show token contract address
- Displays token symbol
- Visual indicator (Shield icon) for dedicated contracts

## 📊 How to See It Working

### Step 1: View Existing Test Token
1. Open your browser: `http://localhost:3000`
2. Connect your wallet
3. Navigate to **Assets** page
4. You'll see the banner explaining multi-token architecture
5. You should see the test token (TPROP) created earlier with its contract address

### Step 2: Create a New Asset
1. Go to **Issuance** page
2. Read the Factory banner explaining the process
3. Fill out the issuance form:
   - Asset name: "Luxury Apartment Dubai"
   - Symbol: "LUXAPT"
   - Type: Real Estate
   - Location: Dubai
   - Value: $500,000
   - Supply: 1,000,000
4. Submit the form
5. Wait for transaction confirmation

### Step 3: View Your New Asset
1. Go back to **Assets** page
2. You'll see your new asset with:
   - Its own unique token contract address (different from TPROP)
   - Its own symbol (LUXAPT)
   - Independent balance and supply

### Step 4: Check Token Contract Details
1. Click on an asset to view details
2. Go to **Blockchain** tab
3. You'll see:
   - **Dedicated Token Contract** section highlighted
   - Full contract address
   - Asset ID from factory
   - Token symbol
   - Explanation of shared compliance

## 🔍 Visual Indicators

### Banner on Assets Page
```
┌─────────────────────────────────────────────────────┐
│ 🛡️ ERC-3643 Multi-Token Architecture                │
│                                                      │
│ Each asset has its own dedicated CW3643 token       │
│ contract with independent balances and supply.      │
│ All tokens share the same compliance                │
│ infrastructure.                                      │
└─────────────────────────────────────────────────────┘
```

### Asset Card Display
```
┌────────────────────────────┐
│ 🏢 Luxury Apartment         │
│ Dubai                       │
│                             │
│ Value: $500,000             │
│ Symbol: LUXAPT              │
│                             │
│ 🛡️ Token Contract:          │
│ zig1xyanc8...rqyss8aq749   │
│                             │
│ [View Details]              │
└────────────────────────────┘
```

## 🔗 Backend Integration

The frontend now uses these new client methods:

### Factory Methods
```typescript
// Get all tokens from factory
trexClient.getAllFactoryTokens()

// Create new asset token
trexClient.createAssetToken({
  referenceId: 'LUXAPT',
  name: 'Luxury Apartment',
  symbol: 'LUXAPT',
  // ...
})

// Get token info for specific contract
trexClient.getTokenInfoForContract(tokenContract)

// Get balance from specific token
trexClient.getBalanceForToken(tokenContract, address)

// Transfer from specific token
trexClient.transferFromToken(tokenContract, recipient, amount)
```

### Hook Updates
```typescript
// use-asets.ts now queries factory
const { assets } = useAssets({ trexClient, walletAddress })
// Each asset has tokenContractAddress field

// New hook for factory-specific operations
const { assets, isLoading } = useFactoryAssets(trexClient)
```

## 🧪 Testing the Multi-Token Architecture

### Test 1: Create Multiple Assets
1. Create asset "Property A" with symbol PROPA
2. Create asset "Property B" with symbol PROPB
3. Go to Assets page
4. Verify both have different token contract addresses
5. Click each asset and check Blockchain tab

### Test 2: Independent Balances
1. Mint 1000 tokens of PROPA to user A
2. Mint 2000 tokens of PROPB to user B
3. Check balances - they should be independent
4. User A has 1000 PROPA, 0 PROPB
5. User B has 0 PROPA, 2000 PROPB

### Test 3: Transfer Specific Tokens
1. Select PROPA asset
2. Transfer 100 PROPA from user A to user B
3. Check balances:
   - User A: 900 PROPA, 0 PROPB
   - User B: 100 PROPA, 2000 PROPB
4. PROPB balances unchanged!

## 📁 Files Modified

### Frontend Updates
- ✅ `frontend/src/app/(dashboard)/assets/page.tsx` - Added banner
- ✅ `frontend/src/app/(dashboard)/assets/[id]/page.tsx` - Enhanced blockchain tab
- ✅ `frontend/src/app/(dashboard)/issuance/page.tsx` - Added factory banner
- ✅ `frontend/src/app/(dashboard)/page.tsx` - Added factory info badge
- ✅ `frontend/src/components/rwa/asset-card.tsx` - Show token contract
- ✅ `frontend/src/lib/trex-client.ts` - Added factory methods
- ✅ `frontend/src/hooks/use-asets.ts` - Updated to use factory
- ✅ `frontend/src/hooks/use-factory-assets.ts` - New factory hook
- ✅ `frontend/src/types/trex-contracts.ts` - Added factory types
- ✅ `frontend/src/lib/zigchain-config.ts` - Added factory address

## 🚀 Next Steps

### For Full Testing:
1. **Deploy more test tokens** via the UI
2. **Test transfers** between different token contracts
3. **Verify balances** are independent per token
4. **Check compliance** still enforced per token

### Additional Features to Implement:
- Token selector dropdown for transfers
- Multi-token balance dashboard
- Token-specific analytics
- Batch operations across tokens

## 💡 Key Differences from Before

**Old Architecture:**
- Single token contract for ALL assets
- Shared BALANCES map
- Can't distinguish which tokens belong to which asset

**New Architecture:**
- ✅ Separate token contract PER asset
- ✅ Independent balances per token
- ✅ Each asset has unique symbol and supply
- ✅ Proper ERC-3643 compliance
- ✅ Factory manages all tokens

## 🔧 Troubleshooting

### "No assets showing"
- Check wallet is connected
- Ensure factory has at least one token deployed
- Try refreshing the assets list

### "Token contract not displaying"
- Check asset has `tokenContractAddress` field
- Verify factory query is working
- Check browser console for errors

### "Transfer failed"
- Ensure you're using the correct token contract
- Verify recipient is KYC verified
- Check compliance requirements

## 📚 Documentation

For more details:
- **Backend**: See `FACTORY_IMPLEMENTATION.md`
- **Architecture**: See `TOEKEN_FACTORY_SOLUTION.md`
- **Testing**: Run `./scripts/test_factory.sh`

---

**Status:** ✅ Frontend fully updated for multi-token architecture
**Last Updated:** December 17, 2024
**Version:** Factory v1.0
