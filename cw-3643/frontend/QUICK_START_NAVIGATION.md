# Quick Start Guide - Role-Based Navigation

## What Changed?

### 🐛 Fixed: The Hilarious Access Control Bug
**Before**: Owner page showed "Access Denied" even when addresses matched!  
**After**: Access control works correctly ✅

### 🎯 Added: Smart Role-Based Navigation
**Before**: Had to manually type `/owner` or `/issuer/1` in the URL  
**After**: Click buttons to navigate - no more typing URLs! ✅

---

## How to Use

### 1. Connect Your Wallet
1. Visit http://localhost:3000
2. Click "Connect Wallet" button in top-right
3. Select your wallet in Keplr

### 2. Your Dashboard Appears Automatically
The home page detects your role and shows relevant options:

**If you're the Owner** (`zig1sta...5gmna6`):
- Title: "Platform Owner Dashboard"
- Action cards: Owner Dashboard, Public Registry

**If you're Asset 1 Issuer** (`zig1m2n...7d2mg8j`):
- Title: "Asset 1 Issuer Dashboard"  
- Action cards: MPRE Issuer Dashboard, Public Registry

**If you're Asset 2 Issuer** (`zig1exq...468tn6dn`):
- Title: "Asset 2 Issuer Dashboard"
- Action cards: GOLD Issuer Dashboard, Public Registry

**If you're a Claim Provider** (KYC/AML/ABL):
- Title: "[Topic] Provider Dashboard"
- Action cards: Claim Provider, Identity Management, Public Registry

### 3. Navigate Using the Top Bar
Every page has a navigation bar at the top with:
- **Logo**: "TREX Platform" (click to go home)
- **Navigation Buttons**: Role-appropriate pages
- **Wallet Info**: Shows your role badge + address
- **Disconnect Button**: Disconnect wallet

---

## Page Access by Role

### Owner (`zig1sta...5gmna6`)
✅ Can access:
- `/` - Home dashboard
- `/owner` - Owner dashboard  
- `/public` - Public registry

❌ Cannot access:
- `/issuer/1` or `/issuer/2` - Access denied

### Asset 1 Issuer (`zig1m2n...7d2mg8j`)
✅ Can access:
- `/` - Home dashboard
- `/issuer/1` - MPRE issuer dashboard
- `/public` - Public registry

❌ Cannot access:
- `/owner` - Access denied
- `/issuer/2` - Access denied (wrong asset)

### Asset 2 Issuer (`zig1exq...468tn6dn`)
✅ Can access:
- `/` - Home dashboard
- `/issuer/2` - GOLD issuer dashboard
- `/public` - Public registry

❌ Cannot access:
- `/owner` - Access denied
- `/issuer/1` - Access denied (wrong asset)

### Claim Providers (KYC/AML/ABL)
✅ Can access:
- `/` - Home dashboard
- `/kyc-provider` - Claim provider tools
- `/identity` - Identity management
- `/public` - Public registry

❌ Cannot access:
- `/owner` - Access denied
- `/issuer/1` or `/issuer/2` - Access denied

### Anyone (No Wallet)
✅ Can access:
- `/` - Home page (generic welcome)
- `/public` - Public registry (read-only)
- `/identity` - Identity management

---

## Navigation Examples

### Example 1: Owner Workflow
```
1. Connect wallet (owner address)
2. Home page shows "Platform Owner Dashboard"
3. Click "Owner Dashboard" card
4. Navigate to /owner
5. See factory config, IRS status, all assets
6. Click "Public Registry" in nav bar
7. Navigate to /public
8. View public asset information
9. Click "TREX Platform" logo
10. Return to home
```

### Example 2: Asset Issuer Workflow
```
1. Connect wallet (asset1 issuer address)
2. Home page shows "Asset 1 Issuer Dashboard"
3. Click "MPRE Issuer Dashboard" card
4. Navigate to /issuer/1
5. Mint tokens, view token info
6. Click "Public Registry" in nav bar
7. View asset details
8. Click "MPRE Issuer" button in nav
9. Return to issuer dashboard
```

### Example 3: Exploring Without Wallet
```
1. Visit http://localhost:3000
2. See "Welcome to TREX Platform"
3. Click "Public Registry" card
4. View all deployed assets (no wallet needed)
5. Click "TREX Platform" logo
6. Return to home
7. Click "Identity Management" card
8. View identity features
```

---

## Navigation Bar Features

### Desktop View
```
┌────────────────────────────────────────────────────────────┐
│ [LOGO] TREX Platform  [Public Registry]     [Platform Owner] │
│                                        zig1sta...6  [Disconnect] │
└────────────────────────────────────────────────────────────┘
```

### Mobile View
```
┌──────────────────────────────────┐
│ [LOGO] TREX Platform  [Connect]  │
├──────────────────────────────────┤
│ [Public] [Owner Dashboard]       │
└──────────────────────────────────┘
```

---

## Visual Indicators

### Role Badge
Your role appears as a colored badge:
```
Platform Owner (purple)
Asset 1 Issuer (blue)
Asset 2 Issuer (blue)
KYC Provider (green)
AML Provider (green)
ABL Provider (green)
```

### Active Page
Current page button is highlighted with colored background.

### Wallet Status
- ✅ Green badge: "Wallet Connected"
- ⚠️ Orange card: "Connect Your Wallet"

---

## Common Actions

### Mint Tokens (Asset Issuer)
1. Navigate to `/issuer/1` or `/issuer/2`
2. Scroll to "Mint Tokens" card
3. Enter recipient address
4. Enter amount
5. Click "Mint Tokens" button
6. Approve in Keplr wallet
7. Toast notification shows success/error

### View Platform Stats (Owner)
1. Navigate to `/owner`
2. View Factory Configuration card
3. View IRS Status card
4. Scroll to All Deployed Assets

### Check Asset Info (Anyone)
1. Navigate to `/public`
2. Scroll to "Deployed Assets" section
3. View contract addresses for all assets

---

## Testing Role Access

### Test Owner Access
```bash
# Connect with owner wallet
# Address: zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6

Visit: http://localhost:3000
Expected: "Platform Owner Dashboard" with Owner Dashboard button
Click Owner Dashboard → Should work ✅
Try /issuer/1 → Should show "Access Denied" ✅
```

### Test Asset 1 Issuer Access
```bash
# Connect with asset1 issuer wallet  
# Address: zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j

Visit: http://localhost:3000
Expected: "Asset 1 Issuer Dashboard" with MPRE button
Click MPRE Dashboard → Should work ✅
Try /issuer/2 → Should show "Access Denied" ✅
Try /owner → Should show "Access Denied" ✅
```

---

## Troubleshooting

### "Access Denied" on correct wallet
- ✅ **FIXED**: This was the bug! Should work now.
- If still seeing it, check you're using the exact address from deployment_test_report.txt

### Navigation buttons not appearing
- Check your role matches one of the 6 supported roles
- Try disconnecting and reconnecting wallet
- Check console for any errors

### Wrong dashboard showing
- Verify your wallet address matches a platform role
- Check `getUserRole()` is returning correct role key
- See [NAVIGATION_FIX_SUMMARY.md](NAVIGATION_FIX_SUMMARY.md) for role key reference

---

## Development

### Adding a New Role
1. Add role to `PLATFORM_ROLES` in [config/contracts.ts](src/config/contracts.ts)
2. Add role key to roleMap in `getUserRole()`
3. Add navigation case in [RoleNav component](src/components/layout/role-nav.tsx)
4. Add dashboard case in [home page](src/app/page.tsx)

### Adding a New Page
1. Create page in `src/app/[name]/page.tsx`
2. Import and add `<RoleNav>` component at top
3. Wrap entire page in `<div className="min-h-screen flex flex-col">`
4. Add navigation link to RoleNav component
5. Add action card to home page dashboard variants

---

## Summary

**Before**:
- ❌ Access denied even with correct wallet
- ❌ Had to type URLs manually
- ❌ No visual feedback of role
- ❌ No consistent navigation

**After**:
- ✅ Access control works correctly
- ✅ Click buttons to navigate
- ✅ Role badge shows your permissions
- ✅ Navigation bar on every page
- ✅ Mobile responsive
- ✅ Active page highlighting
- ✅ Professional UX

**No more typing URLs - just click and go!** 🚀
