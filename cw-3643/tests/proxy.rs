use cw_multi_test::{App, Contract, ContractWrapper, Executor};

use cw3643_token as core;
use core::msg as cmsg;
use core::msg::{ExecuteMsg as CExec, InstantiateMsg as CInst, KycStatus, QueryMsg as CQuery, InitialBalance};
use cosmwasm_std::Uint128;

// Wrapper aliases
use zig_tokenfactory_wrapper_cw as wrapper;
use wrapper::msg as wmsg;
use wrapper::msg::{InstantiateMsg as WInst, QueryMsg as WQuery};

fn contract_core() -> Box<dyn Contract<cosmwasm_std::Empty>> {
    let c = ContractWrapper::new(core::execute, core::instantiate, core::query);
    Box::new(c)
}

fn contract_wrapper() -> Box<dyn Contract<cosmwasm_std::Empty>> {
    let c = ContractWrapper::new(wrapper::execute, wrapper::instantiate, wrapper::query);
    Box::new(c)
}

#[test]
fn proxy_mode_create_and_mint_end_to_end() {
    let mut app = App::default();
    let core_code = app.store_code(contract_core());
    let wrap_code = app.store_code(contract_wrapper());

    // actors
    let owner = app.api().addr_make("owner");
    let controller = owner.clone();
    let issuer = owner.clone();
    let deployer = app.api().addr_make("deployer");
    let alice = app.api().addr_make("alice");

    // instantiate core
    let core_addr = app
        .instantiate_contract(
            core_code,
            deployer.clone(),
            &CInst {
                name: "RWA".to_string(),
                symbol: "RWA".to_string(),
                decimals: 6,
                initial_balances: vec![InitialBalance { address: alice.to_string(), amount: Uint128::zero() }],
                issuer: issuer.to_string(),
                controller: controller.to_string(),
                owner: owner.to_string(),
                cap: None,
                require_kyc_for_transfer: None,
                identity_registry: None,
                compliance: None,
            },
            &[],
            "core",
            None,
        )
        .unwrap();

    // instantiate wrapper owned by core and allow core as minter
    let wrap_addr = app
        .instantiate_contract(
            wrap_code,
            deployer,
            &WInst { owner: core_addr.to_string(), allowed_minters: Some(vec![core_addr.to_string()]) },
            &[],
            "wrapper",
            None,
        )
        .unwrap();

    // Set wrapper address in core (owner-only)
    app.execute_contract(
        owner.clone(),
        core_addr.clone(),
        &CExec::SetWrapperAddress { address: wrap_addr.to_string() },
        &[],
    )
    .unwrap();

    // Create denom via core (proxies to wrapper). Owner-only on core; wrapper requires owner==core.
    app.execute_contract(
        owner.clone(),
        core_addr.clone(),
        &CExec::FactoryCreateDenom {
            subdenom: "proxycoin".to_string(),
            minting_cap: Uint128::new(1_000_000),
            can_change_minting_cap: Some(true),
            uri: None,
            uri_hash: None,
            description: Some("proxy test".to_string()),
        },
        &[],
    )
    .unwrap();

    // Query core registry -> should have the denom mirrored
    let list: Vec<cmsg::DenomInfoResponse> = app
        .wrap()
        .query_wasm_smart(core_addr.clone(), &CQuery::DenomRegistry {})
        .unwrap();
    assert_eq!(list.len(), 1);
    let denom = list[0].full_denom.clone();
    assert!(denom.contains("proxycoin"));

    // Approve KYC for alice on core to satisfy compliance before proxy mint
    app.execute_contract(
        owner.clone(),
        core_addr.clone(),
        &CExec::SetKycStatus { address: alice.to_string(), status: KycStatus::Approved },
        &[],
    )
    .unwrap();

    // Mint via core (controller allowed). Should proxy to wrapper and mirror totals.
    app.execute_contract(
        controller.clone(),
        core_addr.clone(),
        &CExec::FactoryMint { denom: denom.clone(), to: alice.to_string(), amount: Uint128::new(1234) },
        &[],
    )
    .unwrap();

    // Check core mirrored total_minted
    let info: cmsg::DenomInfoResponse = app
        .wrap()
        .query_wasm_smart(core_addr.clone(), &CQuery::DenomInfo { denom: denom.clone() })
        .unwrap();
    assert_eq!(info.total_minted, Uint128::new(1234));

    // Also check wrapper registry reflects mint
    let winfo: wmsg::DenomInfoResponse = app
        .wrap()
        .query_wasm_smart(wrap_addr.clone(), &WQuery::Denom { denom: denom.clone() })
        .unwrap();
    assert_eq!(winfo.total_minted, Uint128::new(1234));
}

#[test]
fn proxy_disable_bank_admin_blocks_mint() {
    let mut app = App::default();
    let core_code = app.store_code(contract_core());
    let wrap_code = app.store_code(contract_wrapper());

    let owner = app.api().addr_make("owner");
    let controller = owner.clone();
    let issuer = owner.clone();
    let deployer = app.api().addr_make("deployer");
    let alice = app.api().addr_make("alice");

    let core_addr = app.instantiate_contract(
        core_code,
        deployer.clone(),
        &CInst {
            name: "RWA".to_string(),
            symbol: "RWA".to_string(),
            decimals: 6,
            initial_balances: vec![InitialBalance { address: alice.to_string(), amount: Uint128::zero() }],
            issuer: issuer.to_string(),
            controller: controller.to_string(),
            owner: owner.to_string(),
            cap: None,
            require_kyc_for_transfer: None,
            identity_registry: None,
            compliance: None,
        },
        &[],
        "core",
        None,
    ).unwrap();

    let wrap_addr = app.instantiate_contract(
        wrap_code,
        deployer,
        &WInst { owner: core_addr.to_string(), allowed_minters: Some(vec![core_addr.to_string()]) },
        &[],
        "wrapper",
        None,
    ).unwrap();

    // set wrapper
    app.execute_contract(owner.clone(), core_addr.clone(), &CExec::SetWrapperAddress { address: wrap_addr.to_string() }, &[]).unwrap();

    // create denom via proxy
    app.execute_contract(owner.clone(), core_addr.clone(), &CExec::FactoryCreateDenom {
        subdenom: "disabledcoin".to_string(),
        minting_cap: Uint128::new(10_000),
        can_change_minting_cap: Some(true),
        uri: None,
        uri_hash: None,
        description: None,
    }, &[]).unwrap();
    // disable bank admin (proxy forwards policy disabled)
    app.execute_contract(owner.clone(), core_addr.clone(), &CExec::FactoryDisableBankAdmin { denom: format!("coin.{}.disabledcoin", wrap_addr) }, &[]).unwrap();

    // Approve KYC for alice
    app.execute_contract(owner.clone(), core_addr.clone(), &CExec::SetKycStatus { address: alice.to_string(), status: KycStatus::Approved }, &[]).unwrap();

    // attempt mint should fail due to wrapper disabled; rely on invariant rather than error string
    let _err = app.execute_contract(controller.clone(), core_addr.clone(), &CExec::FactoryMint { denom: format!("coin.{}.disabledcoin", wrap_addr), to: alice.to_string(), amount: Uint128::new(1) }, &[]).unwrap_err();
    // Wrapper denom remains disabled and total_minted unchanged
    let dinfo: wmsg::DenomInfoResponse = app.wrap().query_wasm_smart(wrap_addr.clone(), &WQuery::Denom { denom: format!("coin.{}.disabledcoin", wrap_addr) }).unwrap();
    assert!(dinfo.disabled);
    assert_eq!(dinfo.total_minted, Uint128::zero());
}
