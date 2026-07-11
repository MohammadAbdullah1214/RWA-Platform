# OnchainID TIR Security Validation - Production Deployment

## Overview
Successfully implemented and tested Trusted Issuers Registry (TIR) security validation in OnchainID contract. The contract now properly enforces topic-based authorization for claim issuers.

## Deployment Details

### Production Code ID: **1594**
- **Checksum**: `5e1da946b170d7ed0729120b0ee0653b542b15f020bb27250e26c230ab51fdcc`
- **Test Contract**: `zig15nq967ltx0guhdk79jg0087rwwp8y2hf5wlcl28sszxxfzw2l98q2qx87a`
- **Chain**: zig-test-2 (ZigChain Testnet)
- **TIR Address**: `zig13n35tvz8xynq8sh8gnjf7yjg23ndem8fhhdw6uuwdm035anzsnkqh286at`

## Security Features

### 1. TIR Integration
- OnchainID contracts validate all claim additions against the Trusted Issuers Registry
- Issuers must be registered in TIR with specific topic authorizations
- Owner can always add claims to their own OnchainID (self-sovereign identity)

### 2. Authorization Logic
```rust
if info.sender == owner {
    // Owner can add any claim (self-service)
} else if info.sender == issuer_addr {
    // Issuer must query TIR for authorization
    let response = query_tir(issuer, topic)?;
    if !response.allowed {
        return Err(Unauthorized);
    }
} else {
    return Err(Unauthorized);
}
```

## Test Results

### Test Wallet: `zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92`
**Authorized Topics**: 1, 2, 3, 4, 5

### Security Test Suite

| Test Case | Topic | Expected | Result | TX Hash |
|-----------|-------|----------|--------|---------|
| Authorized claim | 3 | ✅ Success | ✅ PASS | 18AD5D4573CC41A5D07CFA8FAC4655C3005D49046FC448F126CA13D3159D3606 |
| Authorized claim | 5 | ✅ Success | ✅ PASS | FFEF3A0660933AFD24180AB33351D282C8B93A84C0ED7F129817124387762D3D |
| **Unauthorized claim** | **6** | **❌ Reject** | **✅ REJECTED** | Error: Unauthorized |
| **Unauthorized claim** | **7** | **❌ Reject** | **✅ REJECTED** | Error: Unauthorized |

### Verification Queries

```bash
# Check authorized claim was added (Topic 3)
zigchaind query wasm contract-state smart zig15nq967ltx0guhdk79jg0087rwwp8y2hf5wlcl28sszxxfzw2l98q2qx87a \
  '{"claims_by_topic":{"topic":3}}' --node https://public-zigchain-testnet-rpc.numia.xyz/

# Result: 1 claim found ✅

# Check unauthorized claim was NOT added (Topic 7)
zigchaind query wasm contract-state smart zig15nq967ltx0guhdk79jg0087rwwp8y2hf5wlcl28sszxxfzw2l98q2qx87a \
  '{"claims_by_topic":{"topic":7}}' --node https://public-zigchain-testnet-rpc.numia.xyz/

# Result: 0 claims (empty array) ✅
```

## Implementation Details

### Key Fix: Crate Dependency
Added TIR as a dependency to ensure type compatibility:

**contracts/onchainid/Cargo.toml**:
```toml
[dependencies]
trusted_issuers_registry_cw = { path = "../trusted_issuers_registry", features = ["library"] }
```

**contracts/onchainid/src/msg.rs**:
```rust
// Import TIR types directly to ensure exact compatibility
pub use trusted_issuers_registry_cw::msg::{
    QueryMsg as TirQueryMsg,
    IsIssuerForTopicResponse,
};
```

### Critical Bug Fix
**Issue**: Instantiate message field mismatch
- **Field in struct**: `trusted_issuers`
- **Previous usage**: `trusted_issuers_registry` (wrong)
- **Impact**: TIR address was stored as `null`, causing all validations to fail

**Fix**: Use correct field name in instantiate messages:
```json
{
  "owner": "zig1...",
  "trusted_issuers": "zig13n35tvz8xynq8sh8gnjf7yjg23ndem8fhhdw6uuwdm035anzsnkqh286at"
}
```

## Query Validation

The contract includes a debug query endpoint for testing TIR integration:

```bash
zigchaind query wasm contract-state smart <onchainid_address> \
  '{"test_tir_query":{"issuer":"<issuer_address>","topic":<topic_number>}}'
```

This returns the exact response from TIR, useful for debugging authorization issues.

## Security Guarantees

1. ✅ **Topic-Based Authorization**: Issuers can only add claims for topics they're authorized for
2. ✅ **Registry Validation**: All issuer claims validated against on-chain TIR
3. ✅ **Self-Sovereign Identity**: Owners maintain full control over their OnchainID
4. ✅ **Fail-Secure**: Missing TIR configuration rejects all non-owner claims
5. ✅ **Type Safety**: Using imported TIR types ensures query compatibility

## Production Deployment Checklist

- [x] TIR contract deployed and configured
- [x] OnchainID code 1594 stored on-chain
- [x] Test issuers registered in TIR with topics
- [x] Security validation tested (authorized + unauthorized)
- [x] Frontend config updated to code 1594
- [x] Type compatibility verified (imported TIR types)
- [x] Instantiate message field validated

## Frontend Integration

Update `frontend/src/lib/zigchain-config.ts`:
```typescript
onchainIdCodeId: parseInt(process.env.NEXT_PUBLIC_ONCHAINID_CODE_ID || '1594')
```

## Instantiation Example

```bash
zigchaind tx wasm instantiate 1594 \
  '{"owner":"<owner_address>","trusted_issuers":"<tir_contract_address>"}' \
  --from <wallet> \
  --label "onchainid-production" \
  --admin <admin_address> \
  --gas auto \
  --gas-adjustment 1.3 \
  --gas-prices 0.01uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz/ \
  --chain-id zig-test-2 \
  -y
```

## Next Steps

1. Deploy production TIR with actual issuer configurations
2. Deploy production OnchainID contracts for end users
3. Integrate with Identity Registry for token compliance
4. Implement frontend UI for claim management
5. Add claim verification endpoints for dApps

## Conclusion

The OnchainID TIR security validation is **production-ready** and successfully enforces topic-based authorization. All security tests passed, confirming that unauthorized claims are properly rejected while authorized claims are accepted.

---
**Last Updated**: December 15, 2025  
**Status**: ✅ PRODUCTION READY
