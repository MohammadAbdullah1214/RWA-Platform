# TREX Protocol Roles Analysis - Entity Level Architecture

## Overview

The **TREX (Token for Regulated EXchange)** protocol implements the ERC-3643 standard for compliant security tokens on CosmWasm blockchains. This analysis examines all roles at the entity level, not smart contract internal roles, explaining which real-world entities each wallet address represents.

## TREX Contract Architecture

### Core Components (6 Smart Contracts)

1. **CW3643 Token Contract** - Main compliance token with role-based access
2. **Identity Registry** - Maps wallets to OnChainID contracts  
3. **OnChainID** - Decentralized identity with claims management
4. **Trusted Issuers Registry** - Whitelists authorized claim issuers
5. **Claim Topics Registry** - Defines required compliance claim types
6. **Compliance Contract** - Modular compliance rules engine

## Entity-Level Roles and Responsibilities

| Entity Name | Wallet Role | Primary Responsibility | Real-World Representation |
|-------------|-------------|------------------------|---------------------------|
| **Platform Owner** | Owner | • Overall system administration<br>• Strategic platform management<br>• Contract deployment and configuration<br>• Emergency system controls<br>• Governance decisions | Development team, platform operators, founding organization, or regulatory authority |
| **Asset Issuer** | Issuer | • Token minting and issuance<br>• Asset creation and tokenization<br>• Compliance rule configuration<br>• Token supply management<br>• Asset redemption processes | Real-world asset issuers, companies issuing securities, tokenized asset creators, or financial institutions |
| **Compliance Controller** | Controller | • Operational compliance management<br>• Identity verification oversight<br>• Transfer approval and rejection<br>• Emergency controls (freeze, pause)<br>• Compliance enforcement | Compliance officers, regulatory bodies, authorized service providers, or legal compliance teams |
| **Compliance Agent** | Agent | • KYC status management<br>• Account freezing/unfreezing<br>• Day-to-day operational tasks<br>• User support and verification assistance<br>• Batch compliance operations | Customer service representatives, compliance staff, operational teams, or authorized platform operators |
| **Identity Registry Owner** | IR Owner | • Identity registration management<br>• OnChainID contract deployment<br>• Country-based restrictions setup<br>• Identity lifecycle management<br>• Identity verification orchestration | Identity service providers, KYC vendors, platform administrators, or specialized identity management companies |
| **Trusted Claim Issuer** | TIR Issuer | • Issuing verified claims (KYC, AML, etc.)<br>• Claim validation and digital attestation<br>• Compliance certification<br>• Identity verification services<br>• Document verification | Government agencies, certified KYC providers, financial institutions, regulatory bodies, or accredited verification companies |
| **Compliance Rule Provider** | Compliance Owner | • Setting and updating compliance rules<br>• Country-based transfer restrictions<br>• Transfer limits configuration<br>• Regulatory compliance management<br>• Policy enforcement | Legal teams, compliance officers, regulatory consultants, or specialized compliance technology providers |
| **Asset Investor** | Token Holder | • Token holding and transfers<br>• Identity verification maintenance<br>• Compliance requirement fulfillment<br>• Claim management and updates<br>• Regulatory reporting participation | End users, investors, token purchasers, asset holders, or retail/professional investors |
| **KYC Verification Provider** | Claim Issuer | • Identity verification claims<br>• Document verification and validation<br>• Compliance attestation services<br>• Risk assessment and scoring<br>• Regulatory reporting | KYC service providers, verification companies, government agencies, or specialized identity verification firms |

## Key Operational Flows

### Identity Verification Flow
1. **Investor** applies for identity verification
2. **KYC Provider** verifies documents and issues claims
3. **Trusted Claim Issuer** attests to verification through TIR
4. **Identity Registry** maps wallet to verified OnChainID
5. **Compliance Contract** enables token transfers

### Token Transfer Flow
1. **Investor** initiates token transfer
2. **Identity Registry** verifies recipient identity
3. **Compliance Contract** checks transfer rules
4. **Controller/Agent** may intervene for compliance
5. **Transfer** executes if all checks pass

### Asset Issuance Flow
1. **Asset Issuer** creates new asset tokenization
2. **Compliance Rules** are configured
3. **Investors** undergo identity verification
4. **Tokens** are minted to verified investors
5. **Ongoing compliance** monitoring continues

## Security and Compliance Features

### Role-Based Access Control
- **Multi-signature governance** for critical operations
- **Time-locked proposals** for major changes
- **Emergency pause mechanisms** for risk mitigation
- **Audit trails** for all administrative actions

### Compliance Enforcement
- **Identity verification** required for all participants
- **Country-based restrictions** for regulatory compliance
- **Transfer limits** to prevent market manipulation
- **Freezing capabilities** for regulatory investigations

### Decentralized Identity
- **OnChainID contracts** for individual identity management
- **Claim-based verification** through trusted issuers
- **Revocable credentials** for compliance updates
- **Privacy protection** with selective disclosure

## Regulatory Alignment

The TREX protocol architecture is designed to align with major regulatory frameworks:

- **SEC regulations** for securities offerings and trading
- **MiFID II** for investment services in EU
- **AML/KYC requirements** for anti-money laundering
- **GDPR compliance** for data protection and privacy
- **Travel Rule** requirements for cryptocurrency transactions

## Technology Stack

- **CosmWasm** - Smart contract execution environment
- **Rust** - Smart contract development language
- **Terra/Web3** - Blockchain infrastructure
- **JSON Schema** - Contract interface definitions
- **Cross-contract communication** - Composable architecture

## Conclusion

The TREX protocol provides a comprehensive framework for regulated asset tokenization through clearly defined entity roles and responsibilities. Each wallet address corresponds to a specific real-world entity with defined operational boundaries, ensuring regulatory compliance while maintaining operational flexibility for various use cases in tokenized securities, real estate, commodities, and other regulated assets.
