# CW-3643 Frontend Application Guide

**Complete Setup and Integration Documentation**

Version: 2.0  
Date: December 19, 2025  
Framework: Next.js 15 (App Router)  
Network: ZigChain Testnet (zig-test-2)  
Architecture: Multi-token Factory Pattern

---

> **Note**: This application now supports the TREX Factory pattern, where each asset gets its own dedicated CW3643 token contract. All shared infrastructure (Identity Registry, Compliance, Trusted Issuers, Claim Topics) is managed centrally through the factory.

---

## Table of Contents

1. [Overview](#overview)
2. [Technology Stack](#technology-stack)
3. [Installation and Setup](#installation-and-setup)
4. [Environment Configuration](#environment-configuration)
5. [Application Architecture](#application-architecture)
6. [State Management](#state-management)
7. [Contract Integration](#contract-integration)
8. [User Workflows](#user-workflows)
9. [Component Reference](#component-reference)
10. [Deployment Guide](#deployment-guide)
11. [Troubleshooting](#troubleshooting)

---

## Overview

### Purpose

The CW-3643 frontend application provides a complete web interface for interacting with TREX-compliant security tokens on ZigChain. It enables investors, KYC providers, and token administrators to manage identities, claims, compliance, and token transfers in a user-friendly interface.

### Key Features

- Wallet integration via Keplr
- Identity management (OnchainID creation and verification)
- KYC application workflow
- Claims management for trusted issuers
- Token transfer with compliance checks
- Administrative dashboard for token owners
- Real-time balance and identity status tracking
- Responsive design with dark mode support

### User Roles

The application supports three distinct user roles:

1. **Investor**: Apply for KYC, view identity, transfer tokens
2. **KYC Provider**: Review applications, create OnchainIDs, add claims
3. **Token Administrator**: Manage compliance settings, whitelist investors, configure topics

---

## Technology Stack

### Core Framework

```
Next.js 16.0.10
├─ React 19.2.0
├─ TypeScript 5
└─ App Router architecture
```

### Blockchain Integration

| Library | Version | Purpose |
|---------|---------|---------|
| @cosmjs/cosmwasm-stargate | 0.37.0 | CosmWasm client |
| @cosmjs/proto-signing | 0.37.0 | Transaction signing |
| @keplr-wallet/types | 0.12.299 | Keplr wallet types |
| @keplr-wallet/provider | 0.12.299 | Keplr integration |

### UI Framework

| Library | Purpose |
|---------|---------|
| Tailwind CSS 4 | Styling framework |
| shadcn/ui | Component library |
| Radix UI | Accessible primitives |
| Framer Motion | Animations |
| Lucide React | Icon library |
| Sonner | Toast notifications |

### Form Management

- React Hook Form 7.68.0
- Zod 4.1.13 (validation)
- @hookform/resolvers 5.2.2

---

## Installation and Setup

### Prerequisites

Ensure the following are installed on your system:

- **Node.js**: Version 20.x or higher
- **npm**: Version 10.x or higher
- **Keplr Extension**: Browser wallet for Cosmos chains
- **Git**: For repository cloning

### Step 1: Clone Repository

```bash
git clone <repository-url>
cd my_first_cw/frontend
```

### Step 2: Install Dependencies

```bash
npm install
```

**Expected Output**:
```
added 450 packages in 30s
```

### Step 3: Configure Environment

Create `.env.local` file in the frontend directory:

```bash
cp .env.local.example .env.local
```

Edit `.env.local` with production contract addresses (see Environment Configuration section).

### Step 4: Start Development Server

```bash
npm run dev
```

**Access Application**: `http://localhost:3000`

### Step 5: Build for Production

```bash
npm run build
npm start
```

**Production URL**: `http://localhost:3000` (or configured domain)

---

## Environment Configuration

### Required Variables

Create a `.env.local` file with the following configuration:

```bash
# Network Configuration
NEXT_PUBLIC_ZIGCHAIN_RPC=https://public-zigchain-testnet-rpc.numia.xyz/
NEXT_PUBLIC_ZIGCHAIN_CHAIN_ID=zig-test-2
NEXT_PUBLIC_ZIGCHAIN_REST=https://rest.zigchain-testnet-1.zigchain.org

# TREX Contract Addresses (Production)
NEXT_PUBLIC_TREX_TOKEN=zig1zq9ljhsc3j9teptsrpzku3lk9t9knyyluyuaqaxnplayawj0ca8eskls5hx
NEXT_PUBLIC_TREX_IR=zig1pjn4hd64fjms4tpuprfdct40cs67xhan4jjjs309rd3rkz7v3sdq2x3ply
NEXT_PUBLIC_TREX_TIR=zig13n35tvz8xynq8sh8gnjf7yjg23ndem8fhhdw6uuwdm035anzsnkqh286at
NEXT_PUBLIC_TREX_CTR=zig1395e2g3r027zkqzwzd80vndmry2mchmrqsfvlpe08klyhadvx7qsdksx60
NEXT_PUBLIC_TREX_COMPLIANCE=zig12sandkmd08pzr7cvwmn4faetqu40263vaf88secezyu37kgrfrms4g2mv6
NEXT_PUBLIC_ONCHAINID_CODE_ID=1594

# Application Configuration
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### Variable Descriptions

| Variable | Description | Required |
|----------|-------------|----------|
| `NEXT_PUBLIC_ZIGCHAIN_RPC` | ZigChain RPC endpoint | Yes |
| `NEXT_PUBLIC_ZIGCHAIN_CHAIN_ID` | Chain identifier (zig-test-2) | Yes |
| `NEXT_PUBLIC_TREX_TOKEN` | Token contract address | Yes |
| `NEXT_PUBLIC_TREX_IR` | Identity Registry address | Yes |
| `NEXT_PUBLIC_TREX_TIR` | Trusted Issuers Registry address | Yes |
| `NEXT_PUBLIC_TREX_CTR` | Claim Topics Registry address | Yes |
| `NEXT_PUBLIC_TREX_COMPLIANCE` | Compliance contract address | Yes |
| `NEXT_PUBLIC_ONCHAINID_CODE_ID` | OnchainID template code ID | Yes |

### Configuration Validation

The `zigchain-config.ts` file exports configuration with fallbacks:

```typescript
export const getZigChainConfig = () => ({
  chainId: process.env.NEXT_PUBLIC_ZIGCHAIN_CHAIN_ID || 'zig-test-2',
  rpcEndpoint: process.env.NEXT_PUBLIC_ZIGCHAIN_RPC || 
    'https://public-zigchain-testnet-rpc.numia.xyz/',
  prefix: 'zig',
  tokenDenom: 'uzig',
  tokenSymbol: 'ZIG',
  gasPrice: '0.025uzig',
});
```

---

## Application Architecture

### Project Structure

```
frontend/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── (auth)/            # Authentication routes
│   │   ├── (dashboard)/       # Main dashboard
│   │   ├── admin/             # Admin management
│   │   ├── identity/          # Identity management
│   │   └── kyc-provider/      # KYC provider portal
│   ├── components/            # React components
│   │   ├── identity/          # Identity-related components
│   │   ├── trex/              # TREX contract components
│   │   ├── ui/                # shadcn/ui primitives
│   │   └── wallet/            # Wallet connection
│   ├── contexts/              # React Context providers
│   │   └── app-context.tsx    # Global application state
│   ├── hooks/                 # Custom React hooks
│   │   ├── use-wallet.ts      # Wallet connection logic
│   │   ├── use-identity.ts    # Identity management
│   │   ├── use-assets.ts      # Token data fetching
│   │   └── use-role.ts        # Role checking
│   ├── lib/                   # Utility libraries
│   │   ├── trex-client.ts     # TREX contract client
│   │   ├── zigchain-config.ts # Network configuration
│   │   └── kyc-storage.ts     # Local KYC storage
│   └── types/                 # TypeScript definitions
│       └── trex-contracts.ts  # Contract type definitions
├── public/                    # Static assets
├── .env.local                 # Environment variables
└── package.json               # Dependencies
```

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────┐
│                   Next.js Frontend                      │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌─────────────┐  │
│  │  Dashboard   │  │   Identity   │  │    Admin    │  │
│  │    Pages     │  │  Management  │  │   Portal    │  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬──────┘  │
│         │                 │                  │          │
│         └─────────────────┼──────────────────┘          │
│                           │                             │
│  ┌────────────────────────▼───────────────────────┐    │
│  │         AppContext (State Management)          │    │
│  └────────────────────────┬───────────────────────┘    │
│                           │                             │
│  ┌────────────────────────▼───────────────────────┐    │
│  │  Custom Hooks (useWallet, useIdentity, etc.)   │    │
│  └────────────────────────┬───────────────────────┘    │
│                           │                             │
│  ┌────────────────────────▼───────────────────────┐    │
│  │           TrexClient (Contract Layer)          │    │
│  └────────────────────────┬───────────────────────┘    │
│                           │                             │
└───────────────────────────┼─────────────────────────────┘
                            │
                 ┌──────────▼──────────┐
                 │   CosmWasm Client   │
                 │  (@cosmjs/stargate) │
                 └──────────┬──────────┘
                            │
                 ┌──────────▼──────────┐
                 │    Keplr Wallet     │
                 └──────────┬──────────┘
                            │
                 ┌──────────▼──────────┐
                 │   ZigChain Testnet  │
                 │  (zig-test-2)       │
                 └─────────────────────┘
```

### Data Flow

```
User Action (Button Click)
      │
      ▼
Component Event Handler
      │
      ▼
Custom Hook (e.g., useWallet)
      │
      ▼
AppContext State Update
      │
      ▼
TrexClient Method Call
      │
      ▼
CosmWasm Client (Query/Execute)
      │
      ▼
Keplr Wallet (Sign Transaction)
      │
      ▼
ZigChain Network (Broadcast TX)
      │
      ▼
Transaction Result
      │
      ▼
State Update + UI Refresh
      │
      ▼
Toast Notification
```

---

## State Management

### AppContext Provider

The `AppContext` manages global application state using React Context API.

**Location**: `src/contexts/app-context.tsx`

**State Structure**:

```typescript
interface AppState {
  // Wallet
  address: string | null;
  balance: string;
  trexClient: TrexClient | null;
  isConnected: boolean;
  isConnecting: boolean;
  
  // Token
  tokenInfo: any | null;
  userBalance: string;
  totalSupply: string;
  
  // UI
  isLoading: boolean;
}
```

**Actions**:

| Action | Description |
|--------|-------------|
| `setWalletState()` | Update wallet connection state |
| `clearWalletState()` | Disconnect wallet |
| `setTokenData()` | Update token information |
| `refreshData()` | Reload all data from chain |
| `setLoading()` | Toggle loading state |

**Usage Example**:

```typescript
import { useAppContext } from '@/contexts/app-context';

function MyComponent() {
  const {
    address,
    trexClient,
    isConnected,
    refreshData
  } = useAppContext();
  
  return (
    <div>
      {isConnected && <p>Connected: {address}</p>}
      <button onClick={refreshData}>Refresh</button>
    </div>
  );
}
```

### Custom Hooks

#### useWallet Hook

**Purpose**: Manage wallet connection with Keplr

**Location**: `src/hooks/use-wallet.ts`

**Methods**:

```typescript
const {
  address,           // Connected wallet address
  balance,           // Native ZIG balance
  trexClient,        // Contract client instance
  isConnected,       // Connection status
  isConnecting,      // Loading state
  connectKeplr,      // Connect to Keplr wallet
  disconnect         // Disconnect wallet
} = useWallet();
```

**Connection Flow**:

```
User clicks "Connect Wallet"
      │
      ▼
Check if Keplr installed
      │
      ├─ No → Open Keplr website
      │
      └─ Yes
          │
          ▼
Suggest chain to Keplr (if not added)
          │
          ▼
Enable chain in Keplr
          │
          ▼
Get offline signer
          │
          ▼
Get account address
          │
          ▼
Create TrexClient with signer
          │
          ▼
Fetch native balance
          │
          ▼
Update AppContext state
          │
          ▼
Show success toast
```

#### useIdentity Hook

**Purpose**: Manage user identity and claims

**Location**: `src/hooks/use-identity.ts`

**Methods**:

```typescript
const {
  identity,          // UserIdentity object
  loading,           // Loading state
  error,             // Error message
  loadIdentity,      // Refresh identity data
  createOnchainId,   // Create new OnchainID
  pendingOnchainId   // Unregistered OnchainID address
} = useIdentity({ trexClient, walletAddress });
```

**UserIdentity Structure**:

```typescript
interface UserIdentity {
  wallet: string;
  onchainIdAddress: string | null;
  country: string | null;
  isVerified: boolean;
  verificationReason: string | null;
  claims: IdentityClaim[];
}

interface IdentityClaim {
  id: number;
  topic: number;
  topicName: string;        // Human-readable name
  issuer: string;
  data: string | null;
  issuedAt: number;
  expiresAt: number | null;
  revoked: boolean;
}
```

#### useAssets Hook

**Purpose**: Fetch token and identity data

**Location**: `src/hooks/use-assets.ts`

**Methods**:

```typescript
const {
  token,             // Token info (name, symbol, supply)
  userBalance,       // User's token balance
  userIdentity,      // User's identity data
  isVerified,        // Verification status
  isLoading,         // Loading state
  error,             // Error message
  refresh            // Reload all data
} = useAssets(trexClient, address);
```

#### useRole Hook

**Purpose**: Check user's administrative role

**Location**: `src/hooks/use-role.ts`

**Methods**:

```typescript
const {
  isOwner,           // Is token owner
  isIssuer,          // Is token issuer
  isController,      // Is token controller
  loading            // Loading state
} = useRole({ trexClient, walletAddress });
```

---

## Contract Integration

### TrexClient Class

**Purpose**: Unified client for all TREX smart contracts

**Location**: `src/lib/trex-client.ts`

**Initialization**:

```typescript
// Read-only mode (queries only)
const client = await TrexClient.connectReadOnly(rpcEndpoint);

// Signing mode (queries + transactions)
const signer = await getKeplrSigner(chainId);
const client = await TrexClient.connectWithSigner(
  rpcEndpoint,
  signer,
  walletAddress
);
```

### Token Contract Methods

#### Query Methods

```typescript
// Get token information
const info = await trexClient.getTokenInfo();
// Returns: { name, symbol, decimals, total_supply }

// Get user balance
const balance = await trexClient.getBalance(address);
// Returns: "1000000" (string amount)

// Check transfer eligibility
const result = await trexClient.canTransfer(from, to, amount);
// Returns: { allowed: boolean, reason: string | null }
```

#### Execute Methods

```typescript
// Transfer tokens
const txHash = await trexClient.transfer(recipient, amount);
// Requires: Sender and recipient verified identities

// Mint tokens (issuer only)
const txHash = await trexClient.mint(recipient, amount);

// Burn tokens
const txHash = await trexClient.burn(amount);

// Pause token (owner only)
const txHash = await trexClient.pauseToken();
```

### Identity Registry Methods

#### Query Methods

```typescript
// Check if wallet is verified
const result = await trexClient.isVerified(wallet);
// Returns: { verified: boolean, reason: string | null }

// Get identity information
const identity = await trexClient.getIdentity(wallet);
// Returns: { identity_addr: string, country: string }

// Get comprehensive identity data
const userIdentity = await trexClient.getUserIdentity(wallet);
// Returns: UserIdentity object with claims
```

#### Execute Methods

```typescript
// Register identity (admin only)
const txHash = await trexClient.registerIdentity(
  wallet,
  onchainIdAddress,
  country
);

// Unregister identity (admin only)
const txHash = await trexClient.unregisterIdentity(wallet);
```

### OnchainID Methods

#### Creation

```typescript
// Create OnchainID for investor (KYC provider calls this)
const onchainIdAddress = await trexClient.createOnChainIdForInvestor(
  investorWallet,
  'OnchainID-InvestorName'
);
```

#### Claim Management

```typescript
// Add claim to OnchainID
const txHash = await trexClient.addClaim(
  onchainIdAddress,
  1,                    // Topic (1=KYC, 2=AML, etc.)
  'KYC_VERIFIED_2025',  // Data payload
  1734393600            // Expiration timestamp (optional)
);

// Get claims by topic
const claims = await trexClient.getClaimsByTopic(
  onchainIdAddress,
  1  // Topic
);
// Returns: Array of claim objects
```

### Trusted Issuers Registry Methods

```typescript
// Get all trusted issuers
const result = await trexClient.getTrustedIssuers();
// Returns: { issuers: Array<{ issuer: string, topics: number[] }> }

// Check issuer authorization for topic
const isAuthorized = await trexClient.isIssuerForTopic(
  issuerAddress,
  1  // Topic
);
// Returns: boolean

// Get topics for issuer
const topics = await trexClient.getIssuerTopics(issuerAddress);
// Returns: number[] | null
```

### Claim Topics Registry Methods

```typescript
// Get required topics
const result = await trexClient.getRequiredTopics();
// Returns: { topics: number[] }

// Set required topics (admin only)
const txHash = await trexClient.setRequiredTopics([1, 2, 3]);
```

---

## User Workflows

### Investor Onboarding Workflow

```
┌─────────────────────────────────────────────────────────┐
│ Step 1: Connect Wallet                                  │
│ Page: / (Dashboard)                                     │
│ Action: Click "Connect Keplr Wallet"                    │
│ Result: Wallet connected, address displayed             │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│ Step 2: Submit KYC Application                          │
│ Page: /identity                                         │
│ Component: KycApplicationForm                           │
│ Data Required:                                          │
│   - Full Name                                           │
│   - Email                                               │
│   - Country                                             │
│   - Document Type (Passport/ID/License)                 │
│   - Document Number                                     │
│   - Date of Birth                                       │
│   - Address                                             │
│ Storage: localStorage (kyc_applications)                │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│ Step 3: KYC Provider Review                             │
│ Page: /kyc-provider                                     │
│ Actor: KYC Provider (trusted issuer)                    │
│ Actions:                                                │
│   1. Review application details                         │
│   2. Verify documents                                   │
│   3. Click "Approve"                                    │
│ Smart Contract Operations (automatic):                  │
│   a) Create OnchainID for investor                      │
│   b) Add KYC claim (topic 1)                            │
│   c) Add AML claim (topic 2)                            │
│   d) Register in Identity Registry                      │
│ Result: Investor whitelisted and verified               │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│ Step 4: Token Ownership                                 │
│ Page: / (Dashboard)                                     │
│ Display:                                                │
│   - Verification Status: "Verified"                     │
│   - OnchainID Address                                   │
│   - Claims: KYC, AML                                    │
│   - Token Balance: Ready to receive                     │
│ Capability: Can now transfer and receive tokens         │
└─────────────────────────────────────────────────────────┘
```

### Token Transfer Workflow

```
Investor A wants to transfer to Investor B
      │
      ▼
┌─────────────────────────────────────────┐
│ Frontend Validation                     │
├─────────────────────────────────────────┤
│ 1. Check sender balance ≥ amount        │
│ 2. Check recipient address valid        │
│ 3. Check wallet connected               │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│ Pre-flight Compliance Check             │
├─────────────────────────────────────────┤
│ TrexClient.canTransfer(from, to, amt)   │
│ Returns: { allowed, reason }            │
└──────────────┬──────────────────────────┘
               │
       ┌───────┴───────┐
       │               │
     ✓ Yes           ✗ No
       │               │
       │               └─→ Show error toast
       │                   "Transfer not allowed: [reason]"
       ▼
┌─────────────────────────────────────────┐
│ Execute Transfer                        │
├─────────────────────────────────────────┤
│ TrexClient.transfer(recipient, amount)  │
│                                         │
│ Keplr prompts for signature             │
│ User approves transaction               │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│ Transaction Broadcast                   │
├─────────────────────────────────────────┤
│ CosmWasm client sends TX to chain       │
│ Wait for confirmation                   │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│ On-Chain Validation (Token Contract)    │
├─────────────────────────────────────────┤
│ 1. Check sender identity in IR          │
│ 2. Check recipient identity in IR       │
│ 3. Verify required claims exist         │
│ 4. Apply compliance rules               │
│ 5. Update balances                      │
└──────────────┬──────────────────────────┘
               │
       ┌───────┴───────┐
       │               │
     ✓ Success       ✗ Failed
       │               │
       │               └─→ Show error toast
       │                   Transaction reverted
       ▼
┌─────────────────────────────────────────┐
│ Success                                 │
├─────────────────────────────────────────┤
│ - Show success toast with TX hash       │
│ - Refresh balances                      │
│ - Update UI                             │
└─────────────────────────────────────────┘
```

### Admin: Manage Required Topics Workflow

```
Admin navigates to /admin/identities
      │
      ▼
Click "Compliance Settings" tab
      │
      ▼
┌─────────────────────────────────────────┐
│ RequiredTopicsManager Component         │
├─────────────────────────────────────────┤
│ Load current required topics from CTR   │
│ Display: [1: KYC, 2: AML]               │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│ Admin Modifies Selection                │
├─────────────────────────────────────────┤
│ Available Topics:                       │
│   [✓] 1: KYC                            │
│   [✓] 2: AML                            │
│   [✓] 3: Accredited Investor (NEW)      │
│   [ ] 4: Qualified Purchaser            │
│   [ ] 5: Institutional                  │
└──────────────┬──────────────────────────┘
               │
               ▼
Click "Save Changes"
      │
      ▼
┌─────────────────────────────────────────┐
│ Execute Contract Call                   │
├─────────────────────────────────────────┤
│ TrexClient.setRequiredTopics([1,2,3])   │
│ Keplr signature prompt                  │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│ Update CTR Contract                     │
├─────────────────────────────────────────┤
│ required_topics = [1, 2, 3]             │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│ Effect on Transfers                     │
├─────────────────────────────────────────┤
│ All investors MUST now have:            │
│   - KYC claim (topic 1)                 │
│   - AML claim (topic 2)                 │
│   - Accredited Investor (topic 3)       │
│ to be verified for token transfers      │
└─────────────────────────────────────────┘
```

### KYC Provider: Add Claims Workflow

```
KYC Provider navigates to /admin/identities
      │
      ▼
Click "Manage Claims" tab
      │
      ▼
┌─────────────────────────────────────────┐
│ InvestorClaimsManager Component         │
├─────────────────────────────────────────┤
│ Input: Investor wallet address          │
│ Example: zig1abc...xyz                  │
└──────────────┬──────────────────────────┘
               │
               ▼
Click "Search"
      │
      ▼
┌─────────────────────────────────────────┐
│ Fetch Investor Identity                 │
├─────────────────────────────────────────┤
│ TrexClient.getUserIdentity(wallet)      │
│                                         │
│ Result:                                 │
│   - OnchainID: zig1xyz...onchainid      │
│   - Country: US                         │
│   - Existing Claims: [KYC, AML]         │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│ Select Claim Topic                      │
├─────────────────────────────────────────┤
│ Provider selects from authorized topics │
│ (based on TIR authorization)            │
│                                         │
│ Dropdown: [3: Accredited Investor]      │
│ Data: "ACCREDITED_2025"                 │
│ Expires: 2026-12-31                     │
└──────────────┬──────────────────────────┘
               │
               ▼
Click "Add Claim"
      │
      ▼
┌─────────────────────────────────────────┐
│ Execute AddClaim                        │
├─────────────────────────────────────────┤
│ TrexClient.addClaim(                    │
│   onchainIdAddress,                     │
│   3,                                    │
│   "ACCREDITED_2025",                    │
│   1735660800                            │
│ )                                       │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│ OnchainID Contract Validation           │
├─────────────────────────────────────────┤
│ 1. Check sender == issuer               │
│ 2. Query TIR: Is issuer authorized for  │
│    topic 3?                             │
│ 3. If yes, add claim                    │
│ 4. Emit ClaimAdded event                │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│ Success                                 │
├─────────────────────────────────────────┤
│ - Show success toast                    │
│ - Refresh claims list                   │
│ - Investor now has 3 claims             │
└─────────────────────────────────────────┘
```

---

## Component Reference

### Page Components

#### Dashboard (/)

**File**: `src/app/(dashboard)/page.tsx`

**Purpose**: Main landing page showing token overview and user stats

**Key Features**:
- Token information display
- User balance and verification status
- Total supply metrics
- Quick connect wallet button
- Real-time data refresh

**Props**: None (uses global context)

**State**:
```typescript
- token: Token information
- userBalance: User's token balance
- isVerified: Verification status
- isLoading: Loading state
```

#### Identity Page (/identity)

**File**: `src/app/identity/page.tsx`

**Purpose**: Investor identity management and KYC application

**Key Features**:
- View OnchainID status
- Submit KYC application
- View claims
- Identity verification status

**Components Used**:
- `KycApplicationForm`
- `IdentityStatusCard`
- `ClaimsCard`

#### Admin Identities (/admin/identities)

**File**: `src/app/admin/identities/page.tsx`

**Purpose**: Administrative dashboard for identity management

**Access Control**: Requires Owner, Issuer, or Controller role

**Tabs**:

1. **Whitelist Approvals**
   - View approved KYC applications
   - Register identities in IR
   - Whitelist investors

2. **Compliance Settings**
   - Configure required topics
   - Update CTR contract

3. **Manage Claims**
   - Search investor by wallet
   - Add claims to OnchainID
   - View existing claims

**Components Used**:
- `RequiredTopicsManager`
- `InvestorClaimsManager`

#### KYC Provider (/kyc-provider)

**File**: `src/app/kyc-provider/page.tsx`

**Purpose**: KYC provider portal for application review

**Key Features**:
- View pending applications
- Review applicant details
- Approve applications (creates OnchainID + claims)
- Reject applications with reason

**Workflow on Approval**:
1. Create OnchainID for investor
2. Add KYC claim (topic 1)
3. Add AML claim (topic 2)
4. Register in Identity Registry
5. Update application status

### TREX Components

#### RequiredTopicsManager

**File**: `src/components/trex/required-topics-manager.tsx`

**Purpose**: Manage which claim topics are required for verification

**Features**:
- Load current required topics from CTR
- Checkbox selection for topics 1-10
- Save changes to contract
- Visual indication of changes

**Topic Definitions**:
```typescript
const CLAIM_TOPICS = [
  { id: 1, name: 'KYC', description: 'Know Your Customer verification' },
  { id: 2, name: 'AML', description: 'Anti-Money Laundering check' },
  { id: 3, name: 'Accredited Investor', description: 'SEC accredited investor status' },
  { id: 4, name: 'Qualified Purchaser', description: 'Qualified purchaser status' },
  { id: 5, name: 'Institutional', description: 'Institutional investor' },
  { id: 6, name: 'Retail', description: 'Retail investor' },
  { id: 7, name: 'Sanctions Check', description: 'Sanctions screening passed' },
  { id: 8, name: 'Tax Status', description: 'Tax documentation verified' },
  { id: 9, name: 'Credit Check', description: 'Credit verification' },
  { id: 10, name: 'Custom', description: 'Custom claim type' },
];
```

**Usage**:
```tsx
<RequiredTopicsManager onUpdate={() => console.log('Updated')} />
```

#### InvestorClaimsManager

**File**: `src/components/trex/investor-claims-manager.tsx`

**Purpose**: Add claims to any investor's OnchainID

**Features**:
- Search investor by wallet address
- View investor's existing claims
- Select claim topic from authorized list
- Add claim with data and expiration
- Authorization check via TIR

**Form Fields**:
- Wallet Address (input)
- Claim Topic (dropdown)
- Claim Data (textarea, optional)
- Expiration Date (date picker, optional)

**Validation**:
- Investor must have OnchainID
- Issuer must be authorized for topic (TIR check)
- Wallet address format validation

**Usage**:
```tsx
<InvestorClaimsManager onUpdate={handleUpdate} />
```

### Identity Components

#### KycApplicationForm

**File**: `src/components/identity/kyc-application-form.tsx`

**Purpose**: KYC application form for investors

**Form Fields**:
```typescript
{
  fullName: string;
  email: string;
  country: string;
  documentType: 'passport' | 'national_id' | 'drivers_license';
  documentNumber: string;
  dateOfBirth: string;
  address: string;
}
```

**Validation**:
- All fields required
- Email format validation
- Country selection from predefined list
- Date of birth must be 18+ years old

**Storage**: Applications saved to `localStorage` under key `kyc_applications`

**Props**:
```typescript
interface KycApplicationFormProps {
  walletAddress: string;
  existingApplication?: KycApplication | null;
}
```

#### IdentityStatusCard

**File**: `src/components/identity/identity-status-card.tsx`

**Purpose**: Display user's identity verification status

**Information Shown**:
- Verification status (verified/unverified)
- OnchainID address
- Country
- Number of claims
- Verification reason

#### ClaimsCard

**File**: `src/components/identity/claims-card.tsx`

**Purpose**: Display all claims associated with user's OnchainID

**Claim Display**:
```
┌─────────────────────────────────────┐
│ Claim: KYC Verified                 │
├─────────────────────────────────────┤
│ Topic: 1                            │
│ Issuer: zig1xyz...issuer            │
│ Data: KYC_VERIFIED_2025             │
│ Issued: Dec 15, 2025                │
│ Expires: Dec 15, 2026               │
│ Status: Active ✓                    │
└─────────────────────────────────────┘
```

---

## Deployment Guide

### Development Deployment

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Access at http://localhost:3000
```

### Production Deployment

#### Option 1: Vercel (Recommended)

```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
vercel --prod

# Configure environment variables in Vercel dashboard
```

**Environment Variables**:
Set all `NEXT_PUBLIC_*` variables in Vercel project settings.

#### Option 2: Docker

Create `Dockerfile`:

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
EXPOSE 3000
CMD ["node", "server.js"]
```

Build and run:

```bash
docker build -t cw3643-frontend .
docker run -p 3000:3000 \
  -e NEXT_PUBLIC_ZIGCHAIN_RPC=https://public-zigchain-testnet-rpc.numia.xyz/ \
  -e NEXT_PUBLIC_ZIGCHAIN_CHAIN_ID=zig-test-2 \
  -e NEXT_PUBLIC_TREX_TOKEN=zig1zq9ljhsc... \
  -e NEXT_PUBLIC_TREX_IR=zig1pjn4hd64... \
  -e NEXT_PUBLIC_TREX_TIR=zig13n35tvz... \
  -e NEXT_PUBLIC_TREX_CTR=zig1395e2g3r... \
  -e NEXT_PUBLIC_TREX_COMPLIANCE=zig12sandkmd... \
  -e NEXT_PUBLIC_ONCHAINID_CODE_ID=1594 \
  cw3643-frontend
```

#### Option 3: Static Export

```bash
# Update next.config.ts
export default {
  output: 'export',
  images: {
    unoptimized: true,
  },
};

# Build
npm run build

# Deploy 'out' directory to any static host
```

### Post-Deployment Verification

```bash
# Test homepage loads
curl https://your-domain.com

# Test API endpoint (if using SSR)
curl https://your-domain.com/api/health

# Check console for errors
# Open browser DevTools → Console
```

---

## Troubleshooting

### Common Issues

#### Issue 1: Keplr Not Connecting

**Symptoms**:
- "Keplr wallet not found" error
- Connection hangs indefinitely

**Solutions**:

1. **Check Keplr Installation**:
   ```bash
   # In browser console
   console.log(window.keplr)
   # Should return object, not undefined
   ```

2. **Clear Keplr Cache**:
   - Open Keplr extension
   - Settings → Advanced → Clear Cache

3. **Suggest Chain Manually**:
   ```typescript
   await window.keplr.experimentalSuggestChain({
     chainId: 'zig-test-2',
     chainName: 'ZigChain Testnet',
     rpc: 'https://public-zigchain-testnet-rpc.numia.xyz/',
     // ... rest of config
   });
   ```

#### Issue 2: Transaction Failures

**Symptoms**:
- "Insufficient funds" error
- "Unauthorized" error
- Transaction reverts without clear reason

**Diagnostic Steps**:

1. **Check Native Balance**:
   ```typescript
   const balance = await trexClient.getNativeBalance(address);
   console.log('ZIG balance:', balance);
   // Ensure > 0.1 ZIG for gas
   ```

2. **Verify Identity**:
   ```typescript
   const verified = await trexClient.isVerified(address);
   console.log('Verified:', verified);
   // Must be true for token operations
   ```

3. **Check Role Authorization**:
   ```typescript
   const roles = await useRole({ trexClient, walletAddress: address });
   console.log('Roles:', roles);
   // Ensure correct role for operation
   ```

4. **Inspect Transaction Error**:
   ```typescript
   try {
     await trexClient.transfer(recipient, amount);
   } catch (error) {
     console.error('Full error:', JSON.stringify(error, null, 2));
     // Look for specific error message
   }
   ```

#### Issue 3: Claims Not Showing

**Symptoms**:
- OnchainID exists but claims array empty
- Claims added but not visible in UI

**Solutions**:

1. **Verify OnchainID Address**:
   ```typescript
   const identity = await trexClient.getIdentity(wallet);
   console.log('OnchainID:', identity.identity_addr);
   // Should return address, not null
   ```

2. **Query Claims Directly**:
   ```typescript
   const claims = await trexClient.getClaimsByTopic(onchainIdAddress, 1);
   console.log('Claims for topic 1:', claims);
   ```

3. **Check TIR Authorization**:
   ```typescript
   const isAuthorized = await trexClient.isIssuerForTopic(issuerAddr, 1);
   console.log('Issuer authorized:', isAuthorized);
   // Must be true to add claims
   ```

4. **Refresh Identity Data**:
   ```typescript
   // In component
   const { loadIdentity } = useIdentity({ trexClient, walletAddress });
   await loadIdentity();
   ```

#### Issue 4: Environment Variables Not Loading

**Symptoms**:
- Contract addresses undefined
- RPC endpoint not found

**Solutions**:

1. **Verify .env.local Exists**:
   ```bash
   ls -la frontend/.env.local
   # Should exist in frontend directory
   ```

2. **Check Variable Prefix**:
   - Must start with `NEXT_PUBLIC_` for client-side access
   - Restart dev server after changes

3. **Validate Configuration**:
   ```typescript
   // In browser console
   console.log('Token addr:', process.env.NEXT_PUBLIC_TREX_TOKEN);
   // Should print contract address
   ```

4. **Use Fallback Values**:
   ```typescript
   const tokenAddr = process.env.NEXT_PUBLIC_TREX_TOKEN || 
     'zig1zq9ljhsc3j9teptsrpzku3lk9t9knyyluyuaqaxnplayawj0ca8eskls5hx';
   ```

#### Issue 5: LocalStorage KYC Data Lost

**Symptoms**:
- KYC application disappears after page refresh
- Approved applications not showing in admin panel

**Solutions**:

1. **Check Browser Storage**:
   ```javascript
   // In browser console
   localStorage.getItem('kyc_applications')
   // Should return JSON string
   ```

2. **Clear Corrupted Data**:
   ```javascript
   localStorage.removeItem('kyc_applications');
   // Then resubmit application
   ```

3. **Use Database for Production**:
   - Replace `kyc-storage.ts` with API calls
   - Store applications in backend database
   - Example: Supabase, MongoDB, PostgreSQL

### Performance Optimization

#### Reduce Bundle Size

```bash
# Analyze bundle
npm run build
# Check .next/analyze output

# Use dynamic imports for large components
const HeavyComponent = dynamic(() => import('./HeavyComponent'), {
  loading: () => <Skeleton />,
});
```

#### Optimize Contract Queries

```typescript
// Cache results in React Query
import { useQuery } from '@tanstack/react-query';

const { data: tokenInfo } = useQuery({
  queryKey: ['tokenInfo'],
  queryFn: () => trexClient.getTokenInfo(),
  staleTime: 60000, // Cache for 1 minute
});
```

#### Parallel Data Fetching

```typescript
// Fetch multiple resources in parallel
const [token, identity, compliance] = await Promise.all([
  trexClient.getTokenInfo(),
  trexClient.getUserIdentity(address),
  trexClient.getComplianceData(),
]);
```

### Network Issues

#### RPC Endpoint Timeout

**Symptoms**:
- Queries hang indefinitely
- "Network request failed" errors

**Solutions**:

1. **Test RPC Endpoint**:
   ```bash
   curl https://public-zigchain-testnet-rpc.numia.xyz/status
   # Should return JSON with node info
   ```

2. **Use Alternative RPC**:
   ```bash
   # Update .env.local
   NEXT_PUBLIC_ZIGCHAIN_RPC=https://alternative-rpc.zigchain.org/
   ```

3. **Implement Retry Logic**:
   ```typescript
   async function queryWithRetry(fn: () => Promise<any>, retries = 3) {
     for (let i = 0; i < retries; i++) {
       try {
         return await fn();
       } catch (error) {
         if (i === retries - 1) throw error;
         await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
       }
     }
   }
   ```

---

## Appendix A: Type Definitions

### Core Types

**File**: `src/types/trex-contracts.ts`

```typescript
export interface TrexToken {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: string;
  isPaused: boolean;
}

export interface UserIdentity {
  wallet: string;
  onchainIdAddress: string | null;
  country: string | null;
  isVerified: boolean;
  verificationReason: string | null;
  claims: IdentityClaim[];
}

export interface IdentityClaim {
  id: number;
  topic: number;
  topicName: string;
  issuer: string;
  data: string | null;
  issuedAt: number;
  expiresAt: number | null;
  revoked: boolean;
}

export interface TrexCompliance {
  canTransfer: boolean;
  requiredTopics: number[];
  trustedIssuers: Array<{ issuer: string; topics: number[] }>;
}
```

### Message Types

```typescript
// Token Execute Messages
export type TokenExecuteMsg =
  | { transfer: { recipient: string; amount: string } }
  | { mint: { recipient: string; amount: string } }
  | { burn: { amount: string } }
  | { pause: {} }
  | { unpause: {} }
  | { freeze: { address: string } }
  | { unfreeze: { address: string } };

// Identity Registry Execute Messages
export type IRExecuteMsg =
  | { register_identity: { wallet: string; identity_addr: string; country?: string } }
  | { unregister_identity: { wallet: string } };

// OnchainID Execute Messages
export type OIDExecuteMsg =
  | { add_claim: { topic: number; issuer: string; data?: string; expires_at?: number } }
  | { revoke_claim: { topic: number; issuer: string } };
```

---

## Appendix B: Useful Commands

### Development

```bash
# Start dev server
npm run dev

# Type check
npm run type-check

# Lint code
npm run lint

# Build for production
npm run build

# Start production server
npm start
```

### Testing Contract Integration

```bash
# Test connection to RPC
curl -X POST https://public-zigchain-testnet-rpc.numia.xyz/ \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"status","params":[]}'

# Query token contract
zigchaind query wasm contract-state smart \
  zig1zq9ljhsc3j9teptsrpzku3lk9t9knyyluyuaqaxnplayawj0ca8eskls5hx \
  '{"token_info":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz/

# Check wallet balance
zigchaind query bank balances zig1abc...xyz \
  --node https://public-zigchain-testnet-rpc.numia.xyz/
```

### Browser Console Commands

```javascript
// Check Keplr
window.keplr

// Get contract addresses
console.table({
  token: process.env.NEXT_PUBLIC_TREX_TOKEN,
  ir: process.env.NEXT_PUBLIC_TREX_IR,
  tir: process.env.NEXT_PUBLIC_TREX_TIR,
  ctr: process.env.NEXT_PUBLIC_TREX_CTR,
  compliance: process.env.NEXT_PUBLIC_TREX_COMPLIANCE,
});

// Test TrexClient (after connecting wallet)
const { trexClient } = useAppContext();
const info = await trexClient.getTokenInfo();
console.log(info);
```

---

## Appendix C: Contract Addresses Quick Reference

### ZigChain Testnet (zig-test-2)

| Contract | Address |
|----------|---------|
| Token | `zig1zq9ljhsc3j9teptsrpzku3lk9t9knyyluyuaqaxnplayawj0ca8eskls5hx` |
| Identity Registry | `zig1pjn4hd64fjms4tpuprfdct40cs67xhan4jjjs309rd3rkz7v3sdq2x3ply` |
| Trusted Issuers | `zig13n35tvz8xynq8sh8gnjf7yjg23ndem8fhhdw6uuwdm035anzsnkqh286at` |
| Claim Topics | `zig1395e2g3r027zkqzwzd80vndmry2mchmrqsfvlpe08klyhadvx7qsdksx60` |
| Compliance | `zig12sandkmd08pzr7cvwmn4faetqu40263vaf88secezyu37kgrfrms4g2mv6` |
| OnchainID Code | `1594` |

### Network Endpoints

| Endpoint Type | URL |
|---------------|-----|
| RPC | `https://public-zigchain-testnet-rpc.numia.xyz/` |
| REST | `https://rest.zigchain-testnet-1.zigchain.org` |

---

## Document Control

**Version**: 1.0  
**Last Updated**: December 16, 2025  
**Authors**: Development Team  
**Classification**: Public

**Revision History**:
- v1.0 (2025-12-16): Initial comprehensive frontend documentation

**Related Documents**:
- CW-3643 Smart Contracts Guide (cw-3643.md)
- API Reference Documentation
- Deployment Runbook
