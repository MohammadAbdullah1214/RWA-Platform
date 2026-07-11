use cw_multi_test::{App, Contract, ContractWrapper, Executor};
use cosmwasm_std::Uint128;

use cw3643_token as core;
use core::msg::{ExecuteMsg as CExec, InstantiateMsg as CInst, QueryMsg as CQuery, InitialBalance, KycStatus, DenomInfoResponse, FactorySummaryResponse};

fn contract_core() -> Box<dyn Contract<cosmwasm_std::Empty>> {
    let c = ContractWrapper::new(core::execute, core::instantiate, core::query);
    Box::new(c)
}

#[test]
fn supply_and_burn_counters_update() {
    let mut app = App::default();
    let core_code = app.store_code(contract_core());
    let deployer = app.api().addr_make("deployer");
    let owner = app.api().addr_make("owner");
    let controller = owner.clone();
    let issuer = owner.clone();
    let alice = app.api().addr_make("alice");

    // instantiate core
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

    // create denom directly (shadow mode)
    app.execute_contract(owner.clone(), core_addr.clone(), &CExec::FactoryCreateDenom {
        subdenom: "supplycoin".to_string(),
        minting_cap: Uint128::new(1_000_000),
        can_change_minting_cap: Some(true),
        uri: None,
        uri_hash: None,
        description: None,
    }, &[]).unwrap();

    // approve KYC for alice
    app.execute_contract(owner.clone(), core_addr.clone(), &CExec::SetKycStatus { address: alice.to_string(), status: KycStatus::Approved }, &[]).unwrap();

    // fetch denom full string
    let reg: Vec<DenomInfoResponse> = app.wrap().query_wasm_smart(core_addr.clone(), &CQuery::DenomRegistry {}).unwrap();
    assert_eq!(reg.len(), 1);
    let denom = reg[0].full_denom.clone();

    // mint 500
    app.execute_contract(controller.clone(), core_addr.clone(), &CExec::FactoryMint { denom: denom.clone(), to: alice.to_string(), amount: Uint128::new(500) }, &[]).unwrap();
    // burn 100
    app.execute_contract(controller.clone(), core_addr.clone(), &CExec::FactoryBurn { denom: denom.clone(), amount: Uint128::new(100) }, &[]).unwrap();

    // query denom info
    let info: DenomInfoResponse = app.wrap().query_wasm_smart(core_addr.clone(), &CQuery::DenomInfo { denom: denom.clone() }).unwrap();
    assert_eq!(info.total_minted, Uint128::new(400)); // 500 - 100
    assert_eq!(info.total_burned, Uint128::new(100));
    assert_eq!(info.total_supply, Uint128::new(400));

    // summary aggregation
    let summary: FactorySummaryResponse = app.wrap().query_wasm_smart(core_addr, &CQuery::FactorySummary {}).unwrap();
    assert_eq!(summary.denom_count, 1);
    assert_eq!(summary.total_minted_across_denoms, Uint128::new(400));
    assert_eq!(summary.total_burned_across_denoms, Uint128::new(100));
    assert_eq!(summary.total_supply_across_denoms, Uint128::new(400));
}
