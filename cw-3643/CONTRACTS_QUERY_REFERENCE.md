# Contract Query Reference Guide

**Complete verified query reference for all deployed CW3643 contracts**

---

## 1. TREX Factory

**Contract Address:** `zig1j8xs2n3ukeeaggr5dm49twth2mqnqey74k7wxe420rf0t45ksd7sag704c`  
**Code ID:** 1660  
**Admin:** DEPLOYER (`zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92`)

### Query: Get Factory Configuration
*Returns factory settings including admin, code IDs, and default roles*

```bash
zigchaind query wasm contract-state smart zig1j8xs2n3ukeeaggr5dm49twth2mqnqey74k7wxe420rf0t45ksd7sag704c \
  '{"config":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Get All Tokens (Assets)
*Lists all RWA tokens created by the factory*

```bash
zigchaind query wasm contract-state smart zig1j8xs2n3ukeeaggr5dm49twth2mqnqey74k7wxe420rf0t45ksd7sag704c \
  '{"all_tokens":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Get Specific Token Info
*Get details of a token by asset_id*

```bash
zigchaind query wasm contract-state smart zig1j8xs2n3ukeeaggr5dm49twth2mqnqey74k7wxe420rf0t45ksd7sag704c \
  '{"token":{"asset_id":1}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Get Asset ID by Contract Address
*Reverse lookup to find asset_id from token contract address*

```bash
zigchaind query wasm contract-state smart zig1j8xs2n3ukeeaggr5dm49twth2mqnqey74k7wxe420rf0t45ksd7sag704c \
  '{"asset_id_by_contract":{"contract":"zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32"}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Execute: Create New Token (Admin Only)
*Creates a new security token for an RWA asset*  
**Role Required:** Admin (DEPLOYER)

```bash
zigchaind tx wasm execute zig1j8xs2n3ukeeaggr5dm49twth2mqnqey74k7wxe420rf0t45ksd7sag704c \
  '{
    "create_token": {
      "reference_id": "PROP-002",
      "name": "Property Token 002",
      "symbol": "PROP002",
      "decimals": 6,
      "description": "Commercial real estate in Miami",
      "legal_owner": "zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92",
      "metadata": "{\"type\":\"real-estate\",\"location\":\"Miami, FL\",\"value\":500000}",
      "initial_supply": "1000000000",
      "initial_holder": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"
    }
  }' \
  --from zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

---

## 2. Identity Registry (IR)

**Contract Address:** `zig1k9tgxhx5u7ckk7fwsqnezpsavk6sxsnt2yzrslg00etng4pj7skqhdl9uy`  
**Code ID:** 1594 (OnchainID) used for identity contracts  
**Owner:** DEPLOYER (`zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92`)

### Query: Get IR Configuration
*Returns owner and linked registries (TIR, CTR)*

```bash
zigchaind query wasm contract-state smart zig1k9tgxhx5u7ckk7fwsqnezpsavk6sxsnt2yzrslg00etng4pj7skqhdl9uy \
  '{"config":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Check if Wallet is Verified
*Checks if wallet has OnchainID registered with valid claims*

```bash
zigchaind query wasm contract-state smart zig1k9tgxhx5u7ckk7fwsqnezpsavk6sxsnt2yzrslg00etng4pj7skqhdl9uy \
  '{"is_verified":{"wallet":"zig1pvucnrgua60k4kdzzawcq4qnx0pgq4zu7zdzdd"}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Get Identity Info for Wallet
*Returns OnchainID address and country for a wallet*

```bash
zigchaind query wasm contract-state smart zig1k9tgxhx5u7ckk7fwsqnezpsavk6sxsnt2yzrslg00etng4pj7skqhdl9uy \
  '{"identity":{"wallet":"zig1pvucnrgua60k4kdzzawcq4qnx0pgq4zu7zdzdd"}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Execute: Register Identity (Owner Only)
*Links a wallet to its OnchainID contract*  
**Role Required:** Owner (DEPLOYER)

```bash
zigchaind tx wasm execute zig1k9tgxhx5u7ckk7fwsqnezpsavk6sxsnt2yzrslg00etng4pj7skqhdl9uy \
  '{
    "register_identity": {
      "wallet": "zig1pvucnrgua60k4kdzzawcq4qnx0pgq4zu7zdzdd",
      "identity_addr": "zig1qvvmr8erexnlr3qcfs8tqthh2une2ufzfsg57vlerg2xwm54vs7qeu6kcd",
      "country": "US"
    }
  }' \
  --from zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Unregister Identity (Owner Only)
*Removes identity registration for a wallet*  
**Role Required:** Owner (DEPLOYER)

```bash
zigchaind tx wasm execute zig1k9tgxhx5u7ckk7fwsqnezpsavk6sxsnt2yzrslg00etng4pj7skqhdl9uy \
  '{"unregister_identity":{"wallet":"zig1examplewalletaddresshere"}}' \
  --from zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

---

## 3. Trusted Issuers Registry (TIR)

**Contract Address:** `zig1g7rx34vu76ckdupyclf7s0nq0rrtje6elrj5s6jl8htndm4xhc0sffnsrw`  
**Code ID:** 1597  
**Owner:** ISSUER (`zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6`)

### Query: Get All Issuers
*Lists all trusted issuers and their authorized topics*

```bash
zigchaind query wasm contract-state smart zig1g7rx34vu76ckdupyclf7s0nq0rrtje6elrj5s6jl8htndm4xhc0sffnsrw \
  '{"all_issuers":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Get Issuer's Authorized Topics
*Returns topics an issuer can sign claims for*

```bash
zigchaind query wasm contract-state smart zig1g7rx34vu76ckdupyclf7s0nq0rrtje6elrj5s6jl8htndm4xhc0sffnsrw \
  '{"issuer_topics":{"issuer":"zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Check if Issuer Authorized for Topic
*Validates if an issuer can sign a specific topic*

```bash
zigchaind query wasm contract-state smart zig1g7rx34vu76ckdupyclf7s0nq0rrtje6elrj5s6jl8htndm4xhc0sffnsrw \
  '{"is_issuer_for_topic":{"issuer":"zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6","topic":1}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Execute: Add Issuer (Owner Only)
*Adds a new trusted issuer with authorized topics*  
**Role Required:** Owner (ISSUER)

```bash
zigchaind tx wasm execute zig1g7rx34vu76ckdupyclf7s0nq0rrtje6elrj5s6jl8htndm4xhc0sffnsrw \
  '{"add_issuer":{"issuer":"zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6","topics":[1,2]}}' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Update Issuer Topics (Owner Only)
*Changes authorized topics for an existing issuer*  
**Role Required:** Owner (ISSUER)

```bash
zigchaind tx wasm execute zig1g7rx34vu76ckdupyclf7s0nq0rrtje6elrj5s6jl8htndm4xhc0sffnsrw \
  '{"update_issuer_topics":{"issuer":"zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6","topics":[1,2,3]}}' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Remove Issuer (Owner Only)
*Removes an issuer from the registry*  
**Role Required:** Owner (ISSUER)

```bash
zigchaind tx wasm execute zig1g7rx34vu76ckdupyclf7s0nq0rrtje6elrj5s6jl8htndm4xhc0sffnsrw \
  '{"remove_issuer":{"issuer":"zig1exampleissueraddress"}}' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

---

## 4. Claim Topics Registry (CTR)

**Contract Address:** `zig1z47k5f09afk7sr46rg7zkzj70xhsvu9eu95hmsjsf5c9rfvvqh0sejrlvh`  
**Code ID:** 1596  
**Owner:** DEPLOYER (`zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92`)

### Query: Get Required Topics
*Returns list of required claim topics for compliance*

```bash
zigchaind query wasm contract-state smart zig1z47k5f09afk7sr46rg7zkzj70xhsvu9eu95hmsjsf5c9rfvvqh0sejrlvh \
  '{"required_topics":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Get Owner
*Returns the owner address of the registry*

```bash
zigchaind query wasm contract-state smart zig1z47k5f09afk7sr46rg7zkzj70xhsvu9eu95hmsjsf5c9rfvvqh0sejrlvh \
  '{"owner":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Execute: Set Required Topics (Owner Only)
*Updates the list of required claim topics*  
**Role Required:** Owner (DEPLOYER)

```bash
zigchaind tx wasm execute zig1z47k5f09afk7sr46rg7zkzj70xhsvu9eu95hmsjsf5c9rfvvqh0sejrlvh \
  '{"set_required_topics":{"topics":[1,2]}}' \
  --from zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

---

## 5. OnchainID Contract

**Example Address:** `zig1qvvmr8erexnlr3qcfs8tqthh2une2ufzfsg57vlerg2xwm54vs7qeu6kcd` (rsfund wallet)  
**Code ID:** 1594  
**Owner:** Wallet holder

### Query: Get Claims by Topic
*Returns all claims for a specific topic*

```bash
zigchaind query wasm contract-state smart zig1qvvmr8erexnlr3qcfs8tqthh2une2ufzfsg57vlerg2xwm54vs7qeu6kcd \
  '{"claims_by_topic":{"topic":1}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Check Valid Claim
*Checks if identity has a valid (non-expired, non-revoked) claim for topic*

```bash
zigchaind query wasm contract-state smart zig1qvvmr8erexnlr3qcfs8tqthh2une2ufzfsg57vlerg2xwm54vs7qeu6kcd \
  '{"has_valid_claim":{"topic":1}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Get TIR Address
*Returns the linked Trusted Issuers Registry address*

```bash
zigchaind query wasm contract-state smart zig1qvvmr8erexnlr3qcfs8tqthh2une2ufzfsg57vlerg2xwm54vs7qeu6kcd \
  '{"get_tir_address":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Execute: Add Claim (Authorized Issuer Only)
*Adds a claim to the identity*  
**Role Required:** Trusted Issuer (must be authorized in TIR for the topic)

```bash
zigchaind tx wasm execute zig1qvvmr8erexnlr3qcfs8tqthh2une2ufzfsg57vlerg2xwm54vs7qeu6kcd \
  '{
    "add_claim": {
      "topic": 1,
      "issuer": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6",
      "data": "kyc_verified",
      "expires_at": null
    }
  }' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Revoke Claim (Authorized Issuer Only)
*Revokes a previously issued claim*  
**Role Required:** Original issuer of the claim

```bash
zigchaind tx wasm execute zig1qvvmr8erexnlr3qcfs8tqthh2une2ufzfsg57vlerg2xwm54vs7qeu6kcd \
  '{"revoke_claim":{"topic":1,"claim_id":1}}' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Instantiate: Create New OnchainID
*Creates a new OnchainID contract for a wallet*  
**Note:** Must include `trusted_issuers` field to enable claim validation

```bash
zigchaind tx wasm instantiate 1594 \
  '{
    "owner": "zig1pvucnrgua60k4kdzzawcq4qnx0pgq4zu7zdzdd",
    "trusted_issuers": "zig1g7rx34vu76ckdupyclf7s0nq0rrtje6elrj5s6jl8htndm4xhc0sffnsrw"
  }' \
  --from zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92 \
  --label "wallet-identity" \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 --no-admin -y
```

---

## 6. Compliance Contract

**Contract Address:** `zig1mch49ad7hrtn0y3aq6958tfckrju0l2lq66hvfh74lsjmeu56xusjkehgp`  
**Code ID:** 1598  
**Owner:** ISSUER (`zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6`)

### Query: Get Compliance Configuration
*Returns owner, linked IR, allowed countries, and module count*

```bash
zigchaind query wasm contract-state smart zig1mch49ad7hrtn0y3aq6958tfckrju0l2lq66hvfh74lsjmeu56xusjkehgp \
  '{"config":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Check if Transfer is Allowed
*Validates if a transfer meets compliance requirements. As of the patched hub (code ID 2394+),
this now genuinely consults every registered module in addition to the legacy per-address-limit and
country checks — previously `CanTransfer` never queried `MODULES` at all, so registered modules could
observe settlements but never block a transfer.*

```bash
zigchaind query wasm contract-state smart zig1mch49ad7hrtn0y3aq6958tfckrju0l2lq66hvfh74lsjmeu56xusjkehgp \
  '{
    "can_transfer": {
      "token": "zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32",
      "from": "zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6",
      "to": "zig1pvucnrgua60k4kdzzawcq4qnx0pgq4zu7zdzdd",
      "amount": "1000000"
    }
  }' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Get Compliance Modules
*Lists all registered compliance modules*

```bash
zigchaind query wasm contract-state smart zig1mch49ad7hrtn0y3aq6958tfckrju0l2lq66hvfh74lsjmeu56xusjkehgp \
  '{"modules":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Get Module Info
*Returns a single registered module's name/address, or `{"info": null}` if not registered*

```bash
zigchaind query wasm contract-state smart zig1mch49ad7hrtn0y3aq6958tfckrju0l2lq66hvfh74lsjmeu56xusjkehgp \
  '{"module_info":{"module":"zig1modulecontractaddress"}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Execute: Set Allowed Countries (Owner Only)
*Restricts token transfers to specific countries*  
**Role Required:** Owner (ISSUER)

```bash
zigchaind tx wasm execute zig1mch49ad7hrtn0y3aq6958tfckrju0l2lq66hvfh74lsjmeu56xusjkehgp \
  '{"set_allowed_countries":{"countries":["US","GB","DE"]}}' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Set Per-Address Limit (Owner Only)
*Sets maximum token balance for a specific address*  
**Role Required:** Owner (ISSUER)

```bash
zigchaind tx wasm execute zig1mch49ad7hrtn0y3aq6958tfckrju0l2lq66hvfh74lsjmeu56xusjkehgp \
  '{"set_per_address_limit":{"address":"zig1pvucnrgua60k4kdzzawcq4qnx0pgq4zu7zdzdd","limit":"10000000000"}}' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Add Compliance Module (Owner Only)
*Registers a new compliance module. Once registered, it is consulted on every `CanTransfer` check
(first denial wins) and receives `Transferred`/`Created`/`Destroyed` callbacks after settlement.*
**Role Required:** Owner (ISSUER)

```bash
zigchaind tx wasm execute zig1mch49ad7hrtn0y3aq6958tfckrju0l2lq66hvfh74lsjmeu56xusjkehgp \
  '{"add_module":{"module":"zig1modulecontractaddress","name":"AccreditedInvestorModule"}}' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Remove Compliance Module (Owner Only)
*Unregisters a compliance module*
**Role Required:** Owner (ISSUER)

```bash
zigchaind tx wasm execute zig1mch49ad7hrtn0y3aq6958tfckrju0l2lq66hvfh74lsjmeu56xusjkehgp \
  '{"remove_module":{"module":"zig1modulecontractaddress"}}' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Bind Token for Callback Authentication (Owner Only)
*Binds the token contract allowed to call `Transferred`/`Created`/`Destroyed`. Once set, any other
sender calling these is rejected with `Unauthorized`, closing a spoofing gap where anyone could
previously call them directly and corrupt module state (e.g. mirrored balances). Pass `"addr": null`
to clear the binding.*
**Role Required:** Owner (ISSUER)

```bash
zigchaind tx wasm execute zig1mch49ad7hrtn0y3aq6958tfckrju0l2lq66hvfh74lsjmeu56xusjkehgp \
  '{"set_token":{"addr":"zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32"}}' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

---

## 7. CW3643 Token Contract

**Example Address:** `zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32` (Property Token)  
**Code ID:** 1595  
**Issuer:** ISSUER (`zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6`)

### Query: Get Token Info
*Returns token name, symbol, decimals, and total supply*

```bash
zigchaind query wasm contract-state smart zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32 \
  '{"token_info":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Get Balance
*Returns token balance for an address*

```bash
zigchaind query wasm contract-state smart zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32 \
  '{"balance":{"address":"zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6"}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Get Roles
*Returns owner, issuer, and controller addresses*

```bash
zigchaind query wasm contract-state smart zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32 \
  '{"roles":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Get Validators
*Returns linked Identity Registry and Compliance contract addresses*

```bash
zigchaind query wasm contract-state smart zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32 \
  '{"validators":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Check if Address is Frozen
*Returns freeze status for an address*

```bash
zigchaind query wasm contract-state smart zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32 \
  '{"frozen":{"address":"zig1exampleaddress"}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Query: Check if Token is Paused
*Returns whether token transfers are paused*

```bash
zigchaind query wasm contract-state smart zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32 \
  '{"paused":{}}' \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --output json | jq
```

### Execute: Transfer
*Transfers tokens to another address (requires both parties to be verified)*

```bash
zigchaind tx wasm execute zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32 \
  '{"transfer":{"recipient":"zig1pvucnrgua60k4kdzzawcq4qnx0pgq4zu7zdzdd","amount":"1000000"}}' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Mint (Issuer Only)
*Mints new tokens to a verified address*  
**Role Required:** Issuer

```bash
zigchaind tx wasm execute zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32 \
  '{"mint":{"recipient":"zig1pvucnrgua60k4kdzzawcq4qnx0pgq4zu7zdzdd","amount":"5000000"}}' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Burn
*Burns tokens from sender's balance*

```bash
zigchaind tx wasm execute zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32 \
  '{"burn":{"amount":"1000000"}}' \
  --from zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6 \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Force Transfer (Controller Only)
*Forces a transfer (used for recovery, regulation compliance)*  
**Role Required:** Controller

```bash
zigchaind tx wasm execute zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32 \
  '{
    "force_transfer": {
      "from": "zig1frozenaddress",
      "to": "zig1recoveryaddress",
      "amount": "1000000",
      "reason": "Regulatory compliance - court order"
    }
  }' \
  --from zig19cjkl38hr04k6xnvfyh37kka9ad289yey7xaxj \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Freeze Address (Controller Only)
*Freezes an address to prevent token transfers*  
**Role Required:** Controller

```bash
zigchaind tx wasm execute zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32 \
  '{"freeze":{"address":"zig1suspiciousaddress"}}' \
  --from zig19cjkl38hr04k6xnvfyh37kka9ad289yey7xaxj \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

### Execute: Pause Token (Controller Only)
*Pauses all token transfers*  
**Role Required:** Controller

```bash
zigchaind tx wasm execute zig1a8r4me7t36xvxtq0mt5fd54zta2pqmlv90kmcu7xmdxrygmpnyyqmuta32 \
  '{"pause":{}}' \
  --from zig19cjkl38hr04k6xnvfyh37kka9ad289yey7xaxj \
  --gas auto --gas-adjustment 1.5 --gas-prices 0.025uzig \
  --node https://public-zigchain-testnet-rpc.numia.xyz:443 \
  --chain-id zig-test-2 -y
```

---

## Claim Topic Reference

Standard claim topics used in the system:

- **Topic 1:** KYC (Know Your Customer) - Identity verification
- **Topic 2:** AML (Anti-Money Laundering) - Financial screening
- **Topic 3:** Accredited Investor Status (optional)
- **Topic 4:** Country/Region verification (optional)

---

## Role Summary

| Role | Wallet | Permissions |
|------|--------|-------------|
| **DEPLOYER** | `zig1ug335mpcdn2vpk8p08v4k9z7cqtdg0jj4tqr92` | Factory admin, IR owner, CTR owner |
| **ISSUER** | `zig1staghsausa8tee05uelp8cjklv2qpuke5gmna6` | Token issuer, Compliance owner, TIR owner, Can add claims |
| **CONTROLLER** | `zig19cjkl38hr04k6xnvfyh37kka9ad289yey7xaxj` | Token controller, Can freeze/force transfer |
| **OWNER** | `zig1m2n9paum8xx8hyg4v6gz60fmr9f4sdz7d2mg8j` | Default token owner |

---

## Notes

1. All queries use the Numia public RPC endpoint for zig-test-2 testnet
2. Execute operations require appropriate role permissions
3. Gas estimation uses `--gas auto --gas-adjustment 1.5` for reliability
4. OnchainID contracts must be created with `trusted_issuers` field to enable claim validation
5. Transfers require both sender and recipient to have verified identities with required claims

**Document Version:** 1.0  
**Last Updated:** December 26, 2025  
**Testnet:** zig-test-2
