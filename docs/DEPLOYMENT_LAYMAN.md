# Deployment Guide (Plain English)

This explains who does what, what each contract means, and the end-to-end flow
for the demo platform (owner, KYC issuer, investors, and two funds).

## People and Keys (Who Signs What)

- Platform owner (key: `mywallet_recovered`)
  - Creates and owns the core infrastructure contracts.
  - Registers investors in the Identity Registry.
  - Uses Factory to create fund tokens.
- KYC issuer (key: `issuer_kyc`)
  - Gets approved in the Trusted Issuers Registry (TIR).
  - Adds KYC claims to investor OnchainID contracts.
- Investors (keys: `investor1`, `investor2`, `investor3`)
  - Each has their own OnchainID contract.
  - Receive tokens once KYC is approved.
- Funds (keys: `fund_realestate`, `fund_stocks`)
  - Each fund has an OnchainID contract.
  - Each fund issues its own token (created via Factory).
  - Fund key signs mint transactions.

## What Each Contract Does (Simple Meaning)

- Claim Topics Registry (CTR)
  - List of required topics (e.g., topic 1 = KYC).
  - Think: "What checks are required?"
- Trusted Issuers Registry (TIR)
  - Whitelist of which wallets can issue which topics.
  - Think: "Who is allowed to say someone passed KYC?"
- OnchainID (one per wallet)
  - Identity vault that stores claims (KYC/AML).
  - Think: "Your identity card on-chain."
- Identity Registry (IR)
  - Maps wallet -> OnchainID and checks required claims.
  - Think: "The official registry that says if a wallet is verified."
- Compliance Contract
  - Validates transfers using IR (and optional rules).
  - Think: "Gatekeeper that blocks non-verified transfers."
- TREX Factory
  - Creates token contracts with shared IR/Compliance.
  - Think: "Token factory that makes new fund tokens."
- CW3643 Token
  - The actual token issued by a fund.
  - Think: "The fund shares that investors buy."

## How Contracts Connect (Simple Map)

- CTR -> IR: IR asks CTR which claim topics are required (e.g., topic 1 = KYC).
- TIR -> OnchainID: OnchainID checks TIR to confirm a claim issuer is trusted.
- TIR -> IR: IR reads TIR to know which issuers are allowed for each topic.
- IR -> Compliance: Compliance checks IR to see if wallets are verified.
- Factory -> Token: Factory instantiates each fund's token with IR + Compliance.
- Token -> IR/Compliance: Token validates transfers/mints using IR + Compliance.

In plain words:
- CTR says "what claims are required."
- TIR says "who can issue those claims."
- OnchainID stores the claims.
- IR verifies that a wallet has valid claims.
- Compliance enforces that only verified wallets can transfer/mint.
- Factory creates fund tokens wired into IR + Compliance.

## Full Flow (End to End)

1) Store code (one-time)
   - `rwa` wallet uploads all wasm -> new code IDs.

2) Instantiate core infrastructure (platform owner)
   - CTR (required topics)
   - TIR (trusted issuers)
   - IR (links wallets to OnchainID)
   - Compliance (uses IR)
   - Factory (creates tokens)

3) Approve KYC issuer (KYC issuer key)
   - TIR: add issuer for topic 1 (KYC).

4) Create identities (platform owner)
   - Instantiate OnchainID for:
     - each investor
     - each fund
   - Owner field is the wallet that will own that identity.

5) Register investors (platform owner)
   - IR: link investor wallet -> OnchainID.

6) Add KYC claims (KYC issuer)
   - OnchainID: add claim topic 1 for each investor.

7) Create fund tokens (platform owner)
   - Factory: set default issuer = fund wallet.
   - Factory: create token for each fund.

8) Issue tokens to investors (fund wallets)
   - Fund key mints tokens to investors.

## Current Status (So Far)

Completed:
- Code IDs stored (7 contracts).
- Core contracts instantiated (CTR, TIR, IR, Compliance, Factory).
- KYC issuer added to TIR.
- OnchainID created for investors and funds.
- Investors registered in IR.
- KYC claims added to investors.
- Fund tokens created via Factory (RealEstate and Stocks).
- RealEstate tokens minted to Investor 1 and Investor 2.

Pending:
- Mint remaining tokens (RealEstate to Investor 3, Stocks to all investors).

## FAQ (Quick Answers)

Q: Should TIR owner be the platform owner?
A: Either works. Platform-owned TIR means the platform adds/removes issuers. Issuer-owned TIR means the issuer manages itself. Choose based on governance.

Q: Why does IR need the TIR address?
A: IR uses TIR + CTR to verify claims. CTR says required topics, TIR says trusted issuers, and OnchainID stores the claims.

Q: Why no country limits or holder limits?
A: We did not configure them. Compliance defaults to no country restrictions and no per-address limits. They can be added later.

Q: What is the use of fund OnchainID?
A: It gives the fund a verified identity (useful for compliance, audits, or if funds also receive tokens).

Q: Frontend flow summary?
A: Investor requests KYC, issuer approves and writes claims, platform registers identity, fund creates token and mints to verified investors.

Q: Does fund requires KYC to perfrom mint operations?
A: minting doesn’t require the issuer wallet itself to be KYC‑verified in your current setup.
The compliance checks are applied to transfers and recipients, not to the issuer’s own KYC status.
Why it still mints
The fund wallet is the issuer/owner of the token contract, so it has permission to call mint.
The contract typically checks recipient compliance (is the recipient in IR + has required claims), not the issuer’s KYC.

Q (Urdu): IR mapping aur topics ka role?
A: IR wallet ko OnchainID se map karta hai. Verification ke liye IR CTR se required topics leta hai, TIR se trusted issuers check karta hai, aur OnchainID se valid claims verify karta hai.
