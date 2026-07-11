use cosmwasm_std::Uint128;
use cw_multi_test::{App, AppBuilder, Contract, ContractWrapper, Executor};

use compliance_contract_cw::msg::{
    CanTransferResponse, ConfigResponse, ExecuteMsg, InstantiateMsg, ModuleInfoResponse,
    ModulesResponse, QueryMsg,
};

fn compliance_contract() -> Box<dyn Contract<cosmwasm_std::Empty>> {
    Box::new(ContractWrapper::new(
        compliance_contract_cw::contract::execute,
        compliance_contract_cw::contract::instantiate,
        compliance_contract_cw::contract::query,
    ))
}

fn time_lock_module() -> Box<dyn Contract<cosmwasm_std::Empty>> {
    Box::new(ContractWrapper::new(
        time_lock_module_cw::contract::execute,
        time_lock_module_cw::contract::instantiate,
        time_lock_module_cw::contract::query,
    ))
}

#[test]
fn add_and_remove_module_bookkeeping() {
    let mut app: App = AppBuilder::new().build(|_, _, _| {});
    let comp_code = app.store_code(compliance_contract());
    let tl_code = app.store_code(time_lock_module());

    let owner = app.api().addr_make("owner");
    let comp_addr = app
        .instantiate_contract(
            comp_code,
            owner.clone(),
            &InstantiateMsg { owner: owner.to_string(), identity_registry: None, token: None },
            &[],
            "comp",
            None,
        )
        .unwrap();

    let tl_addr = app
        .instantiate_contract(
            tl_code,
            owner.clone(),
            &time_lock_module_cw::msg::InstantiateMsg {
                owner: owner.to_string(),
                compliance_hub: comp_addr.to_string(),
                unlock_time: None,
            },
            &[],
            "time_lock",
            None,
        )
        .unwrap();

    // Register the module on the hub
    app.execute_contract(
        owner.clone(),
        comp_addr.clone(),
        &ExecuteMsg::AddModule { module: tl_addr.to_string(), name: "time_lock".to_string() },
        &[],
    )
    .unwrap();

    let modules: ModulesResponse =
        app.wrap().query_wasm_smart(comp_addr.clone(), &QueryMsg::Modules {}).unwrap();
    assert_eq!(modules.modules.len(), 1);
    assert_eq!(modules.modules[0].address, tl_addr.to_string());
    assert_eq!(modules.modules[0].name, "time_lock");

    let info: ModuleInfoResponse = app
        .wrap()
        .query_wasm_smart(comp_addr.clone(), &QueryMsg::ModuleInfo { module: tl_addr.to_string() })
        .unwrap();
    assert!(info.info.is_some());

    let config: ConfigResponse =
        app.wrap().query_wasm_smart(comp_addr.clone(), &QueryMsg::Config {}).unwrap();
    assert_eq!(config.module_count, 1);

    // Remove it
    app.execute_contract(
        owner.clone(),
        comp_addr.clone(),
        &ExecuteMsg::RemoveModule { module: tl_addr.to_string() },
        &[],
    )
    .unwrap();

    let modules: ModulesResponse =
        app.wrap().query_wasm_smart(comp_addr.clone(), &QueryMsg::Modules {}).unwrap();
    assert_eq!(modules.modules.len(), 0);
}

#[test]
fn registered_module_can_block_can_transfer() {
    let mut app: App = AppBuilder::new().build(|_, _, _| {});
    let comp_code = app.store_code(compliance_contract());
    let tl_code = app.store_code(time_lock_module());

    let owner = app.api().addr_make("owner");
    let alice = app.api().addr_make("alice");
    let bob = app.api().addr_make("bob");

    let comp_addr = app
        .instantiate_contract(
            comp_code,
            owner.clone(),
            &InstantiateMsg { owner: owner.to_string(), identity_registry: None, token: None },
            &[],
            "comp",
            None,
        )
        .unwrap();

    // Lock transfers until far in the future
    let unlock_time = app.block_info().time.seconds() + 1000;
    let tl_addr = app
        .instantiate_contract(
            tl_code,
            owner.clone(),
            &time_lock_module_cw::msg::InstantiateMsg {
                owner: owner.to_string(),
                compliance_hub: comp_addr.to_string(),
                unlock_time: Some(unlock_time),
            },
            &[],
            "time_lock",
            None,
        )
        .unwrap();

    // Before registering the module, the hub only runs its legacy checks -> allowed
    let resp: CanTransferResponse = app
        .wrap()
        .query_wasm_smart(
            comp_addr.clone(),
            &QueryMsg::CanTransfer {
                token: "token".into(),
                from: alice.to_string(),
                to: bob.to_string(),
                amount: Uint128::new(10),
            },
        )
        .unwrap();
    assert!(resp.allowed);

    // Register the module
    app.execute_contract(
        owner.clone(),
        comp_addr.clone(),
        &ExecuteMsg::AddModule { module: tl_addr.to_string(), name: "time_lock".to_string() },
        &[],
    )
    .unwrap();

    // Now the hub must consult the module and deny during the lock window
    let resp: CanTransferResponse = app
        .wrap()
        .query_wasm_smart(
            comp_addr.clone(),
            &QueryMsg::CanTransfer {
                token: "token".into(),
                from: alice.to_string(),
                to: bob.to_string(),
                amount: Uint128::new(10),
            },
        )
        .unwrap();
    assert!(!resp.allowed);
    assert!(resp.reason.unwrap().contains("locked"));

    // Exempting the sender on the module bypasses the lock
    app.execute_contract(
        owner.clone(),
        tl_addr.clone(),
        &time_lock_module_cw::msg::ExecuteMsg::SetExempt {
            address: alice.to_string(),
            exempt: true,
        },
        &[],
    )
    .unwrap();

    let resp: CanTransferResponse = app
        .wrap()
        .query_wasm_smart(
            comp_addr,
            &QueryMsg::CanTransfer {
                token: "token".into(),
                from: alice.to_string(),
                to: bob.to_string(),
                amount: Uint128::new(10),
            },
        )
        .unwrap();
    assert!(resp.allowed);
}

#[test]
fn callbacks_are_unrestricted_until_token_is_bound_then_gated() {
    let mut app: App = AppBuilder::new().build(|_, _, _| {});
    let comp_code = app.store_code(compliance_contract());

    let owner = app.api().addr_make("owner");
    let token = app.api().addr_make("token");
    let stranger = app.api().addr_make("stranger");

    let comp_addr = app
        .instantiate_contract(
            comp_code,
            owner.clone(),
            &InstantiateMsg { owner: owner.to_string(), identity_registry: None, token: None },
            &[],
            "comp",
            None,
        )
        .unwrap();

    // No token bound yet: historical behavior allows any sender (backward compatible)
    app.execute_contract(
        stranger.clone(),
        comp_addr.clone(),
        &ExecuteMsg::Created { to: stranger.to_string(), amount: Uint128::new(5) },
        &[],
    )
    .unwrap();

    // Owner binds the token
    app.execute_contract(
        owner.clone(),
        comp_addr.clone(),
        &ExecuteMsg::SetToken { addr: Some(token.to_string()) },
        &[],
    )
    .unwrap();

    let config: ConfigResponse =
        app.wrap().query_wasm_smart(comp_addr.clone(), &QueryMsg::Config {}).unwrap();
    assert_eq!(config.token.as_deref(), Some(token.as_str()));

    // Now a non-token sender is rejected
    let err = app
        .execute_contract(
            stranger.clone(),
            comp_addr.clone(),
            &ExecuteMsg::Created { to: stranger.to_string(), amount: Uint128::new(5) },
            &[],
        )
        .unwrap_err();
    assert!(err.root_cause().to_string().contains("Unauthorized"));

    // ...but the bound token itself still works
    app.execute_contract(
        token.clone(),
        comp_addr,
        &ExecuteMsg::Created { to: token.to_string(), amount: Uint128::new(5) },
        &[],
    )
    .unwrap();
}
