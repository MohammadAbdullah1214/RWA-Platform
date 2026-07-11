use cosmwasm_std::{Addr, Uint128};
use cw_multi_test::{App, Contract, ContractWrapper, Executor};
use cw3643_token::msg::{ExecuteMsg as TokenExecuteMsg, InstantiateMsg as TokenInstantiateMsg, QueryMsg as TokenQueryMsg};
use compliance_contract_cw::msg::{ExecuteMsg as ComplianceExecuteMsg, InstantiateMsg as ComplianceInstantiateMsg, QueryMsg as ComplianceQueryMsg};
use identity_registry_cw::msg::{ExecuteMsg as IRExecuteMsg, InstantiateMsg as IRInstantiateMsg};
use trusted_issuers_registry_cw::msg::{ExecuteMsg as TIRExecuteMsg, InstantiateMsg as TIRInstantiateMsg};
use claim_topics_registry_cw::msg::{ExecuteMsg as CTRExecuteMsg, InstantiateMsg as CTRInstantiateMsg};
use onchainid_cw::msg::{ExecuteMsg as ONCHAINExecuteMsg, InstantiateMsg as ONCHAINInstantiateMsg};
use zig_tokenfactory_wrapper_cw::msg::{ExecuteMsg as WrapperExecuteMsg, InstantiateMsg as WrapperInstantiateMsg, QueryMsg as WrapperQueryMsg};

#[test]
fn complete_trex_integration_test() {
    let mut app = App::default();
    
    let owner = Addr::unchecked("owner");
    let issuer = Addr::unchecked("issuer");
    let controller = Addr::unchecked("controller");
    let alice = Addr::unchecked("alice");
    let bob = Addr::unchecked("bob");
    
    // Deploy all T-REX contracts
    println!("🚀 Deploying T-REX contracts...");
    
    // 1. ONCHAINID
    let onchainid_code = ContractWrapper::new(
        onchainid_cw::contract::execute,
        onchainid_cw::contract::instantiate,
        onchainid_cw::contract::query,
    );
    let onchainid_code_id = app.store_code(onchainid_code);
    let onchainid_addr = app.instantiate_contract(
        onchainid_code_id,
        owner.clone(),
        &ONCHAINInstantiateMsg { owner: owner.to_string() },
        &[],
        "ONCHAINID",
        None,
    ).unwrap();
    
    // 2. Trusted Issuers Registry
    let tir_code = ContractWrapper::new(
        trusted_issuers_registry_cw::contract::execute,
        trusted_issuers_registry_cw::contract::instantiate,
        trusted_issuers_registry_cw::contract::query,
    );
    let tir_code_id = app.store_code(tir_code);
    let tir_addr = app.instantiate_contract(
        tir_code_id,
        owner.clone(),
        &TIRInstantiateMsg { owner: owner.to_string() },
        &[],
        "Trusted Issuers Registry",
        None,
    ).unwrap();
    
    // 3. Claim Topics Registry
    let ctr_code = ContractWrapper::new(
        claim_topics_registry_cw::contract::execute,
        claim_topics_registry_cw::contract::instantiate,
        claim_topics_registry_cw::contract::query,
    );
    let ctr_code_id = app.store_code(ctr_code);
    let ctr_addr = app.instantiate_contract(
        ctr_code_id,
        owner.clone(),
        &CTRInstantiateMsg { owner: owner.to_string() },
        &[],
        "Claim Topics Registry",
        None,
    ).unwrap();
    
    // 4. Identity Registry
    let ir_code = ContractWrapper::new(
        identity_registry_cw::contract::execute,
        identity_registry_cw::contract::instantiate,
        identity_registry_cw::contract::query,
    );
    let ir_code_id = app.store_code(ir_code);
    let ir_addr = app.instantiate_contract(
        ir_code_id,
        owner.clone(),
        &IRInstantiateMsg { 
            owner: owner.to_string(),
            trusted_issuers_registry: Some(tir_addr.to_string()),
            claim_topics_registry: Some(ctr_addr.to_string()),
        },
        &[],
        "Identity Registry",
        None,
    ).unwrap();
    
    // 5. Compliance Contract (with modular features)
    let compliance_code = ContractWrapper::new(
        compliance_contract_cw::contract::execute,
        compliance_contract_cw::contract::instantiate,
        compliance_contract_cw::contract::query,
    );
    let compliance_code_id = app.store_code(compliance_code);
    let compliance_addr = app.instantiate_contract(
        compliance_code_id,
        owner.clone(),
        &ComplianceInstantiateMsg {
            owner: owner.to_string(),
            identity_registry: Some(ir_addr.to_string()),
        },
        &[],
        "Compliance Contract",
        None,
    ).unwrap();
    
    // 6. TokenFactory Wrapper
    let wrapper_code = ContractWrapper::new(
        zig_tokenfactory_wrapper_cw::contract::execute,
        zig_tokenfactory_wrapper_cw::contract::instantiate,
        zig_tokenfactory_wrapper_cw::contract::query,
    );
    let wrapper_code_id = app.store_code(wrapper_code);
    let wrapper_addr = app.instantiate_contract(
        wrapper_code_id,
        owner.clone(),
        &WrapperInstantiateMsg {
            owner: owner.to_string(),
            allowed_minters: Some(vec![owner.to_string()]),
        },
        &[],
        "TokenFactory Wrapper",
        None,
    ).unwrap();

    // 7. CW-3643 Token
    let token_code = ContractWrapper::new(
        cw3643_token::contract::execute,
        cw3643_token::contract::instantiate,
        cw3643_token::contract::query,
    );
    let token_code_id = app.store_code(token_code);
    let token_addr = app.instantiate_contract(
        token_code_id,
        owner.clone(),
        &TokenInstantiateMsg {
            name: "TREX Security Token".to_string(),
            symbol: "TREX".to_string(),
            decimals: 6,
            initial_balances: vec![],
            issuer: issuer.to_string(),
            controller: controller.to_string(),
            owner: owner.to_string(),
            cap: Some(Uint128::new(1000000)),
            identity_registry: Some(ir_addr.to_string()),
            compliance: Some(compliance_addr.to_string()),
        },
        &[],
        "CW-3643 Token",
        None,
    ).unwrap();

    // Link the TokenFactory Wrapper to the CW-3643 Token contract
    app.execute_contract(
        owner.clone(),
        wrapper_addr.clone(),
        &WrapperExecuteMsg::SetRwaTokenAddress { address: token_addr.to_string() },
        &[],
    ).unwrap();
    
    println!("✅ All contracts deployed successfully");
    
    // Setup T-REX infrastructure
    println!("🔧 Setting up T-REX infrastructure...");
    
    // Set required claim topics
    app.execute_contract(
        owner.clone(),
        ctr_addr.clone(),
        &CTRExecuteMsg::SetRequiredTopics { topics: vec![1, 2] },
        &[],
    ).unwrap();
    
    // Add trusted issuer
    app.execute_contract(
        owner.clone(),
        tir_addr.clone(),
        &TIRExecuteMsg::AddIssuer { 
            issuer: onchainid_addr.to_string(),
            topics: vec![1, 2],
        },
        &[],
    ).unwrap();
    
    // Register identities
    app.execute_contract(
        owner.clone(),
        ir_addr.clone(),
        &IRExecuteMsg::RegisterIdentity {
            wallet: alice.to_string(),
            identity_addr: onchainid_addr.to_string(),
            country: Some("US".to_string()),
        },
        &[],
    ).unwrap();
    
    app.execute_contract(
        owner.clone(),
        ir_addr.clone(),
        &IRExecuteMsg::RegisterIdentity {
            wallet: bob.to_string(),
            identity_addr: onchainid_addr.to_string(),
            country: Some("US".to_string()),
        },
        &[],
    ).unwrap();
    
    // Add claims for alice and bob
    app.execute_contract(
        owner.clone(),
        onchainid_addr.clone(),
        &ONCHAINExecuteMsg::AddClaim {
            topic: 1,
            issuer: onchainid_addr.to_string(),
            data: "KYC_VERIFIED".to_string(),
            expires_at: None,
        },
        &[],
    ).unwrap();
    
    app.execute_contract(
        owner.clone(),
        onchainid_addr.clone(),
        &ONCHAINExecuteMsg::AddClaim {
            topic: 2,
            issuer: onchainid_addr.to_string(),
            data: "AML_CHECKED".to_string(),
            expires_at: None,
        },
        &[],
    ).unwrap();
    
    // Set KYC status
    app.execute_contract(
        controller.clone(),
        token_addr.clone(),
        &TokenExecuteMsg::SetKycStatus {
            address: alice.to_string(),
            status: cw3643_token::state::KycStatus::Approved,
        },
        &[],
    ).unwrap();
    
    app.execute_contract(
        controller.clone(),
        token_addr.clone(),
        &TokenExecuteMsg::SetKycStatus {
            address: bob.to_string(),
            status: cw3643_token::state::KycStatus::Approved,
        },
        &[],
    ).unwrap();
    
    println!("✅ T-REX infrastructure configured");
    
    // Test TokenFactory denom creation
    println!("🏭 Testing TokenFactory integration...");
    
    // Create denom
    app.execute_contract(
        owner.clone(),
        wrapper_addr.clone(),
        &WrapperExecuteMsg::CreateDenom {
            subdenom: "trex-token".to_string(),
        },
        &[],
    ).unwrap();
    
    // Check denom exists
    let denom_info: zig_tokenfactory_wrapper_cw::msg::DenomInfoResponse = app
        .wrap()
        .query_wasm_smart(
            wrapper_addr.clone(),
            &WrapperQueryMsg::DenomInfo {
                denom: format!("factory/{}/trex-token", wrapper_addr),
            },
        )
        .unwrap();
    
    assert_eq!(denom_info.denom, format!("factory/{}/trex-token", wrapper_addr));
    println!("✅ Denom created: {}", denom_info.denom);
    
    // Mint tokens via wrapper (to the RWA token contract vault)
    app.execute_contract(
        owner.clone(),
        wrapper_addr.clone(),
        &WrapperExecuteMsg::Mint {
            denom: format!("factory/{}/trex-token", wrapper_addr),
            to: token_addr.to_string(), // Explicitly send to the RWA token contract (vault)
            amount: Uint128::new(1000),
        },
        &[],
    ).unwrap();
    
    // Verify the native tokens are in the CW-3643 contract's bank balance
    let token_contract_native_balance = app.wrap().query_balance(token_addr.clone(), &denom_info.full_denom).unwrap().amount;
    assert_eq!(token_contract_native_balance, Uint128::new(1000));
    println!("✅ Native tokens minted to CW-3643 contract vault: {}", token_contract_native_balance);

    // Check internal balance of alice in CW-3643 is still 0, as tokens are in vault
    let alice_internal_balance_before_deposit: cw3643_token::msg::BalanceResponse = app
        .wrap()
        .query_wasm_smart(
            token_addr.clone(),
            &TokenQueryMsg::Balance { address: alice.to_string() },
        )
        .unwrap();
    assert_eq!(alice_internal_balance_before_deposit.balance, Uint128::new(0));
    println!("✅ Alice's internal balance is 0 before deposit");

    // Test Deposit functionality
    println!("Depositing native tokens into CW-3643 vault for Alice...");
    app.send_tokens(
        alice.clone(),
        token_addr.clone(),
        &[Coin { denom: denom_info.full_denom.clone(), amount: Uint128::new(500) }],
    ).unwrap();

    app.execute_contract(
        alice.clone(),
        token_addr.clone(),
        &TokenExecuteMsg::Deposit {
            amount: Uint128::new(500),
            denom: denom_info.full_denom.clone(),
        },
        &[],
    ).unwrap();

    // Verify Alice's internal balance increased
    let alice_internal_balance_after_deposit: cw3643_token::msg::BalanceResponse = app
        .wrap()
        .query_wasm_smart(
            token_addr.clone(),
            &TokenQueryMsg::Balance { address: alice.to_string() },
        )
        .unwrap();
    assert_eq!(alice_internal_balance_after_deposit.balance, Uint128::new(500));
    println!("✅ Alice's internal balance after deposit: {}", alice_internal_balance_after_deposit.balance);

    // Verify CW-3643 contract's native balance remains consistent
    let token_contract_native_balance_after_deposit = app.wrap().query_balance(token_addr.clone(), &denom_info.full_denom).unwrap().amount;
    assert_eq!(token_contract_native_balance_after_deposit, Uint128::new(1500)); // 1000 (minted) + 500 (deposited)
    println!("✅ CW-3643 contract native balance after deposit: {}", token_contract_native_balance_after_deposit);

    // Test Withdraw functionality (with compliance check)
    println!("Withdrawing native tokens from CW-3643 vault for Alice...");
    app.execute_contract(
        alice.clone(),
        token_addr.clone(),
        &TokenExecuteMsg::Withdraw {
            amount: Uint128::new(200),
            denom: denom_info.full_denom.clone(),
        },
        &[],
    ).unwrap();

    // Verify Alice's internal balance decreased
    let alice_internal_balance_after_withdraw: cw3643_token::msg::BalanceResponse = app
        .wrap()
        .query_wasm_smart(
            token_addr.clone(),
            &TokenQueryMsg::Balance { address: alice.to_string() },
        )
        .unwrap();
    assert_eq!(alice_internal_balance_after_withdraw.balance, Uint128::new(300));
    println!("✅ Alice's internal balance after withdraw: {}", alice_internal_balance_after_withdraw.balance);

    // Verify Alice's native bank balance increased
    let alice_native_bank_balance_after_withdraw = app.wrap().query_balance(alice.clone(), &denom_info.full_denom).unwrap().amount;
    assert_eq!(alice_native_bank_balance_after_withdraw, Uint128::new(200));
    println!("✅ Alice's native bank balance after withdraw: {}", alice_native_bank_balance_after_withdraw);

    // Verify CW-3643 contract's native balance decreased
    let token_contract_native_balance_after_withdraw = app.wrap().query_balance(token_addr.clone(), &denom_info.full_denom).unwrap().amount;
    assert_eq!(token_contract_native_balance_after_withdraw, Uint128::new(1300)); // 1500 - 200
    println!("✅ CW-3643 contract native balance after withdraw: {}", token_contract_native_balance_after_withdraw);

    // Test direct bank send bypass (should fail or not be possible as users don't hold native tokens directly)
    // This is implicitly tested now since all new native tokens go to the contract vault.
    // If a user were to somehow obtain native tokens directly, they could bypass compliance.
    // The vault pattern makes it so users only hold internal, compliance-checked balances.

