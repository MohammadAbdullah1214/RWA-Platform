# Frontend Refactoring Plan

## Phase 1: Clean Contract Integration ✓
- [x] Create clean config/contracts.ts with all deployed addresses
- [ ] Update all type definitions to match exact contract schemas
- [ ] Remove old/stale contract addresses from .env and configs

## Phase 2: Complete Query/Execute Implementation
- [ ] Token Contract: All queries + executes
- [ ] Factory Contract: All queries + executes
- [ ] Identity Registry (IR): All queries + executes
- [ ] Identity Registry Storage (IRS): All queries + executes
- [ ] Trusted Issuers Registry (TIR): All queries + executes
- [ ] Claim Topics Registry (CTR): All queries + executes
- [ ] Compliance: All queries + executes
- [ ] OnChainID: All queries + executes

## Phase 3: Role-Based UI Organization
- [ ] /owner - Platform owner functions
- [ ] /issuer/[assetId] - Asset issuer functions
- [ ] /public - Read-only contract states
- [ ] Clean up mixed navigation

## Phase 4: Production Build
- [ ] Fix all TypeScript errors
- [ ] Implement toast system for all actions
- [ ] Remove emoji comments
- [ ] Test build

## Phase 5: Validation
- [ ] End-to-end testing
- [ ] Verify all integrations
- [ ] Performance checks
