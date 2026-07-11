# Instantiate TREX Platform on ZigChain Testnet

**Quick Start Guide** — Creates wallets, instantiates all contracts, and sets up the demo scenario.

---

## Prerequisites

- **WSL** with bash shell
- **zigchaind CLI** installed and working (`zigchaind version` should work)
- **jq** installed for JSON parsing (`jq --version`)
- **Network:** ZigChain Testnet (zig-test-2)
- **RPC:** https://public-zigchain-testnet-rpc.numia.xyz:443
- **Funds:** Will need ~500 uzig distributed across created wallets for transaction fees

---

## What This Does

The `instantiate_all.sh` script:

1. **Creates 7 wallets** in your local keyring:
   - `platform_owner` (platform administrator)
   - `kyc_issuer` (KYC/AML issuer)
   - `investor1`, `investor2`, `investor3` (token holders)
   - `fund_realestate`, `fund_stocks` (fund managers/issuers)

2. **Instantiates 6 core contracts** in correct order:
   - Claim Topics Registry (CTR) — defines required claim topics
   - Trusted Issuers Registry (TIR) — whitelist of KYC providers
   - Identity Registry (IR) — maps wallets to their identities
   - Compliance Contract — enforces transfer rules
   - TREX Factory — creates new security tokens

3. **Creates OnchainID contracts** for each wallet (identity contracts)

4. **Issues KYC/AML claims** from the issuer to all participants

5. **Saves all addresses** to `scripts/instantiation_config.env` for later use

---

## Running the Script

### Step 1: Open WSL Terminal

```bash
# On Windows, open PowerShell and run:
wsl

# Or open Windows Terminal and select Ubuntu/WSL
```

### Step 2: Navigate to Project

```bash
cd /mnt/c/Users/User/Desktop/contract/3643
```

### Step 3: Make Script Executable

```bash
chmod +x scripts/instantiate_all.sh
```

### Step 4: Run the Script

```bash
./scripts/instantiate_all.sh
```

The script will:
- Create wallets (takes ~10 seconds)
- Check balances
- Instantiate contracts step-by-step
- Show progress for each step
- Save final config to `scripts/instantiation_config.env`

**Total time:** ~3-5 minutes depending on network

---

## What to Do If Balances Are Zero

The script will show wallet balances at the start. If any wallet shows `0 uzig`:

### Option 1: Use Testnet Faucet (if available)

```bash
# Get faucet URL from ZigChain docs and request funds for each address
# Example (if faucet endpoint exists):
curl -X POST https://faucet.zig-test-2.io/request \
  -H "Content-Type: application/json" \
  -d '{"address":"zig1...", "amount":"1000"}'
```

### Option 2: Transfer from Existing Account

If you have another funded account in your keyring:

```bash
KEY_WITH_FUNDS="existing_key_name"
RECIPIENT="zig1..."
AMOUNT="200uzig"

zigchaind tx bank send $KEY_WITH_FUNDS $RECIPIENT $AMOUNT \
  --from $KEY_WITH_FUNDS \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 \
  --gas auto --gas-adjustment 1.5 \
  --keyring-backend test -y
```

---

## Verifying After Setup

Once the script completes, verify everything worked:

```bash
# Load the saved config
source scripts/instantiation_config.env

# Check a wallet's identity was created
zigchaind query wasm contract-state smart $INV1_ONCHAIN_ADDR \
  '{"has_valid_claim":{"topic":1}}' \
  --node $RPC

# Should return: {"valid": true}

# Check issuer is registered
zigchaind query wasm contract-state smart $TIR_ADDR \
  '{"is_issuer_for_topic":{"issuer":"'$KYC_ISSUER'","topic":1}}' \
  --node $RPC

# Should return: {"allowed": true}

# Check factory config
zigchaind query wasm contract-state smart $FACTORY_ADDR \
  '{"config":{}}' \
  --node $RPC
```

---

## What Each Contract Does

| Contract | Address | Purpose |
|----------|---------|---------|
| **Claim Topics Registry** | Saved in env | Defines which claims (KYC, AML) are required |
| **Trusted Issuers Registry** | Saved in env | Whitelist of KYC/AML providers |
| **Identity Registry** | Saved in env | Maps wallets → their identity contracts |
| **Compliance** | Saved in env | Validates transfers meet compliance rules |
| **Factory** | Saved in env | Creates new security tokens |
| **OnchainID** | One per wallet | Stores verifiable claims (KYC, AML) |

---

## Creating Your First Token

After platform setup, create a security token:

```bash
# Load config (from script output)
source scripts/instantiation_config.env

# Create a real-estate token via factory
ASSET_MSG='{
  "create_token": {
    "reference_id": "PROP-001",
    "name": "Miami Property Token",
    "symbol": "PROP001",
    "decimals": 6,
    "description": "Real estate tokenized property",
    "legal_owner": "'$FUND_REALESTATE'",
    "metadata": "{\"type\":\"real-estate\",\"value\":1000000}",
    "initial_supply": "1000000000",
    "initial_holder": "'$FUND_REALESTATE'"
  }
}'

zigchaind tx wasm execute $FACTORY_ADDR "$ASSET_MSG" \
  --from fund_realestate \
  --node $RPC --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --keyring-backend $KEYRING_BACKEND -y
```

After creating, the transaction will emit an `asset_id` — use it to mint tokens to investors.

---

## Transferring Tokens Between Investors

Once tokens are created, investors can transfer them:

```bash
# Investor1 sends 100 tokens to Investor2
TRANSFER_MSG='{
  "transfer": {
    "recipient": "'$INVESTOR2'",
    "amount": "100000000"
  }
}'

zigchaind tx wasm execute $TOKEN_CONTRACT_ADDR "$TRANSFER_MSG" \
  --from investor1 \
  --node $RPC --chain-id $CHAIN_ID \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --keyring-backend $KEYRING_BACKEND -y
```

Transfer will automatically:
- Verify both parties have valid KYC
- Check compliance limits
- Update balances

---

## Troubleshooting

### "jq: command not found"
Install jq:
```bash
sudo apt update && sudo apt install -y jq
```

### "zigchaind: command not found"
Ensure zigchaind is in your PATH:
```bash
which zigchaind
# If empty, add it to PATH or check installation
```

### "Failed to get <contract> address from tx"
The transaction succeeded but address extraction failed. Check the tx manually:
```bash
zigchaind query tx <TXHASH> --node https://public-zigchain-testnet-rpc.numia.xyz:443 -o json | jq '.events'
```

### Insufficient funds
Ensure each wallet has at least 100 uzig. Request from faucet or transfer from a funded account.

---

## Next Steps

1. ✅ Run `instantiate_all.sh` — **Platform is live**
2. 📦 Create asset tokens via factory
3. 💰 Mint tokens to funds (initial supply)
4. 🔄 Transfer tokens between investors (with compliance checks)
5. 🎯 Query balances and claim status

---

**All addresses saved to:** `scripts/instantiation_config.env`

Load config in future sessions with:
```bash
source scripts/instantiation_config.env
```

---
