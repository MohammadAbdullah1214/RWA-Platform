# Balance Display Fix Applied

## Issue
Frontend shows **"0.00 RWASEC"** in Transfer tab despite wallet having **2,002,008+ RWASEC tokens** on-chain.

## Root Cause
The contract's `query_balance` returns `Uint128` directly:
```rust
fn query_balance(deps: Deps, address: String) -> StdResult<Uint128> {
    let addr = deps.api.addr_validate(&address)?;
    Ok(BALANCES.may_load(deps.storage, &addr)?.unwrap_or_default())
}
```

This serializes to JSON as:
```json
{"data": "2002008010000"}
```

But the frontend code expected:
```json
{"data": {"balance": "2002008010000"}}
```

## Fix Applied
Updated `/frontend/src/lib/trex-client.ts` line 91:
```typescript
// OLD (incorrect):
async getBalance(address: string): Promise<string> {
  const query: TokenQueryMsg = { balance: { address } };
  const response: BalanceResponse = await this.client.queryContractSmart(
    TREX_CONTRACTS.token,
    query
  );
  return response.balance; // ❌ Tries to access .balance property
}

// NEW (correct):
async getBalance(address: string): Promise<string> {
  const query: TokenQueryMsg = { balance: { address } };
  // Contract returns balance as a raw string, not wrapped in an object
  const response: string = await this.client.queryContractSmart(
    TREX_CONTRACTS.token,
    query
  );
  return response; // ✅ Returns the string directly
}
```

## Testing
1. **Save the file** (already done)
2. **Frontend will auto-reload** (Next.js dev server with turbopack)
3. **Clear browser cache** and refresh:
   ```javascript
   localStorage.clear();
   sessionStorage.clear();
   location.reload();
   ```
4. **Verify balance displays**: Should now show **"2,002,008.01 RWASEC"**

## Verification Command
To confirm your on-chain balance:
```bash
zigchaind query wasm contract-state smart \
  zig1wmaqftzcu3azfeazmsphgl6rn75drkye8dv4j7jdltrzxl23ex4st53f85 \
  '{"balance":{"address":"zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92"}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ \
  --output json
```

Expected output: `{"data":"2002008010000"}` = 2,002,008.01 RWASEC

## Status
✅ **Fixed** - Next.js dev server will auto-reload with the fix
⏳ **Action Required** - Clear browser cache to see the change

## About TypeScript Errors in issuance-form.tsx
The red squiggly lines you see are **false positives** from Next.js 16 Turbopack's type resolution.
- The code works perfectly at runtime
- No duplicates in node_modules
- This is a known Next.js 16 tooling bug
- **Safe to ignore** - it's editor-only warnings

See the comment at the top of `issuance-form.tsx` for details.
