# Navigation Guide - ERC-3643 Platform

## ✅ All Routes Are Properly Configured

### Automatic Navigation
You **don't need to manually type URLs**. All pages are accessible through the navigation menu.

## 📍 Available Routes & Navigation

### 1. **Public Marketplace** (`/public-portal`)
- **Access**: Click "Marketplace" in the top navigation
- **Who**: Everyone (no wallet required)
- **Features**:
  - Browse all available security tokens
  - See required claim topics per asset
  - Submit investment applications
  - Track application status

### 2. **Dashboard** (`/`)
- **Access**: Click "Dashboard" in the top navigation
- **Who**: All connected wallets
- **Features**:
  - Overview of your holdings
  - Recent transactions
  - Quick actions

### 3. **Identity Page** (`/identity`)
- **Access**: Click "Identity" or "My Identity" in navigation
- **Who**: Connected wallets
- **Features**:
  - View your OnChainID status per asset
  - See all your claims (KYC, AML, etc.)
  - Check trading eligibility per token
  - View your verification status

### 4. **Owner Dashboard** (`/owner`)
- **Access**: Automatically appears if you're the platform owner
- **Who**: Only platform owner wallet
- **Features**:
  - Platform-wide management
  - Create new assets via Factory
  - Monitor all assets

### 5. **Issuer Dashboards** (`/issuer/1`, `/issuer/2`)
- **Access**: Automatically appears if you're an asset issuer
- **Who**: Asset issuer wallets only
- **Routes**:
  - `/issuer/1` - Asset 1 (e.g., MPRE Real Estate)
  - `/issuer/2` - Asset 2 (e.g., GOLD Commodity)
- **Features**:
  - Review investor applications
  - Create OnChainIDs for approved investors
  - Request claims from KYC/AML providers
  - Register investors in IRS
  - Mint/burn tokens
  - Manage compliance

### 6. **Claim Provider Interface** (`/kyc-provider`)
- **Access**: Click "Claim Provider" in navigation
- **Who**: KYC, AML, ABL provider wallets
- **Features**:
  - Review claim requests from issuers
  - View investor application data
  - Add claims to OnChainIDs
  - Track claim status

### 7. **Compliance Page** (`/compliance`)
- **Access**: Click "Compliance" in navigation
- **Who**: All connected wallets
- **Features**:
  - View compliance rules
  - Check transfer restrictions
  - See country whitelists

### 8. **Assets Page** (`/assets`)
- **Access**: Click "Assets" in navigation
- **Who**: All connected wallets
- **Features**:
  - List your token holdings
  - View balances across all assets
  - Transfer tokens

### 9. **Issuance Page** (`/issuance`)
- **Access**: Click "Issuance" in navigation
- **Who**: Issuers and controllers
- **Features**:
  - Token minting interface
  - Issuance history
  - Supply management

### 10. **Admin Panel** (`/admin/identities`)
- **Access**: Appears automatically if you have admin role
- **Who**: Owners, issuers, controllers
- **Features**:
  - Manage identities
  - View all registrations
  - System administration

## 🎯 Role-Based Navigation

The navigation menu **automatically adapts** based on your connected wallet:

### No Wallet Connected
- Marketplace
- Dashboard (limited)

### Regular Investor
- Marketplace
- Dashboard
- My Identity
- Assets
- Compliance

### Asset Issuer (MPRE)
- Marketplace
- Dashboard
- MPRE Issuer Dashboard
- My Identity
- Assets
- Compliance

### Asset Issuer (GOLD)
- Marketplace
- Dashboard
- GOLD Issuer Dashboard
- My Identity
- Assets
- Compliance

### Claim Provider (KYC/AML/ABL)
- Marketplace
- Dashboard
- Claim Provider Interface
- My Identity

### Platform Owner
- Marketplace
- Dashboard
- Owner Dashboard
- Admin Panel
- All other features

## 🔄 Navigation Flow Examples

### Investor Onboarding
1. Start at **Marketplace** (`/public-portal`)
2. Browse assets and click "Apply for Access"
3. Submit application form
4. Go to **My Identity** (`/identity`) to track status
5. Once verified, return to **Assets** to trade

### Issuer Workflow
1. Issuer receives notification (application submitted)
2. Go to **Issuer Dashboard** (`/issuer/[assetId]`)
3. Review application
4. Approve → creates OnChainID
5. Request claims from providers
6. Wait for claim approval
7. Register in IRS
8. Investor can now trade

### Claim Provider Workflow
1. Receive claim request
2. Go to **Claim Provider** (`/kyc-provider`)
3. Review request with application data
4. Approve → adds claim on-chain
5. Issuer notified

## 🧭 Navigation Components

### Top Header (All Pages)
- **Logo**: Click to go to Dashboard
- **Navigation Links**: Click to navigate
- **Wallet Button**: Connect/disconnect
- **Theme Toggle**: Switch dark/light mode

### Role-Based Nav (Role-specific pages)
- Shows current role badge
- Displays available actions for your role
- Quick links to relevant pages

### Breadcrumbs (Some pages)
- Shows current page hierarchy
- Click to navigate back

## 💡 Tips

1. **No Manual URL Entry Needed**: Use the navigation menu
2. **Role Detection is Automatic**: Navigation adapts to your wallet
3. **Bookmarks Work**: You can bookmark any route
4. **Direct Links**: Share `/issuer/1` link with co-workers
5. **Browser Back/Forward**: Standard browser navigation works

## 🔗 External Links

All internal navigation uses Next.js `<Link>` components for:
- Instant page transitions
- No page reloads
- Prefetching for speed
- Browser history support

## 🚀 Getting Started

1. Open the application
2. You'll see the main navigation at the top
3. Click "Marketplace" to browse assets
4. Connect your wallet to see role-specific options
5. Navigation menu updates automatically
6. Click any menu item to navigate

**No manual URL typing required!** Everything is accessible through the UI.
