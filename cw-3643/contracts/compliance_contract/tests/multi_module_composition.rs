// Proves module COMPOSITION on the hub: two independently-deployed modules
// (transfer_window + max_balance) registered on the same compliance hub at
// once, each governing a different slice of the CanTransfer decision.
// Adapted from the staged fracks-compliance/tests/integration.rs reference.
use cosmwasm_std::{Addr, Uint128};
use cw_multi_test::{App, Contract, ContractWrapper, Executor};

use compliance_contract_cw::msg::{CanTransferResponse, ExecuteMsg, InstantiateMsg, QueryMsg};

fn hub_contract() -> Box<dyn Contract<cosmwasm_std::Empty>> {
    Box::new(ContractWrapper::new(
        compliance_contract_cw::contract::execute,
        compliance_contract_cw::contract::instantiate,
        compliance_contract_cw::contract::query,
    ))
}
fn mb_contract() -> Box<dyn Contract<cosmwasm_std::Empty>> {
    Box::new(ContractWrapper::new(
        max_balance_module_cw::contract::execute,
        max_balance_module_cw::contract::instantiate,
        max_balance_module_cw::contract::query,
    ))
}
fn tw_contract() -> Box<dyn Contract<cosmwasm_std::Empty>> {
    Box::new(ContractWrapper::new(
        transfer_window_module_cw::contract::execute,
        transfer_window_module_cw::contract::instantiate,
        transfer_window_module_cw::contract::query,
    ))
}

#[test]
fn hub_consults_multiple_modules_end_to_end() {
    let mut app = App::default();
    let owner = app.api().addr_make("owner");
    let alice = app.api().addr_make("alice");
    let bob = app.api().addr_make("bob");

    // 1. Deploy hub (token unbound for this test -- callback auth is covered
    //    separately in modules.rs)
    let hub_code = app.store_code(hub_contract());
    let hub_addr = app
        .instantiate_contract(
            hub_code,
            owner.clone(),
            &InstantiateMsg { owner: owner.to_string(), identity_registry: None, token: None },
            &[],
            "hub",
            None,
        )
        .unwrap();

    // 2. Deploy transfer_window (closed) + max_balance (cap 100), both bound to the hub
    let tw_code = app.store_code(tw_contract());
    let tw_addr = app
        .instantiate_contract(
            tw_code,
            owner.clone(),
            &transfer_window_module_cw::msg::InstantiateMsg {
                owner: owner.to_string(),
                compliance_hub: hub_addr.to_string(),
                open: false,
            },
            &[],
            "tw",
            None,
        )
        .unwrap();

    let mb_code = app.store_code(mb_contract());
    let mb_addr = app
        .instantiate_contract(
            mb_code,
            owner.clone(),
            &max_balance_module_cw::msg::InstantiateMsg {
                owner: owner.to_string(),
                compliance_hub: hub_addr.to_string(),
                max_balance: Some(Uint128::new(100)),
            },
            &[],
            "mb",
            None,
        )
        .unwrap();

    // 3. Register both modules on the hub
    for (addr, name) in [(&tw_addr, "transfer_window"), (&mb_addr, "max_balance")] {
        app.execute_contract(
            owner.clone(),
            hub_addr.clone(),
            &ExecuteMsg::AddModule { module: addr.to_string(), name: name.to_string() },
            &[],
        )
        .unwrap();
    }

    let can = |app: &App, from: &Addr, to: &Addr, amount: u128| -> CanTransferResponse {
        app.wrap()
            .query_wasm_smart(
                hub_addr.clone(),
                &QueryMsg::CanTransfer {
                    token: "token".to_string(),
                    from: from.to_string(),
                    to: to.to_string(),
                    amount: Uint128::new(amount),
                },
            )
            .unwrap()
    };

    // 4. Window closed -> hub must DENY via the transfer_window module
    let r = can(&app, &alice, &bob, 10);
    assert!(!r.allowed, "expected deny while window closed");
    assert!(r.reason.unwrap().contains("closed"));

    // 5. Open the window -> transfer_window no longer blocks; max_balance now governs
    app.execute_contract(
        owner.clone(),
        tw_addr.clone(),
        &transfer_window_module_cw::msg::ExecuteMsg::OpenWindow { closes_at: None },
        &[],
    )
    .unwrap();

    let r = can(&app, &alice, &bob, 10);
    assert!(r.allowed, "expected allow with window open and no balances");

    // 6. Simulate a mint of 80 to bob via the hub's settlement callback fan-out
    app.execute_contract(
        alice.clone(),
        hub_addr.clone(),
        &ExecuteMsg::Created { to: bob.to_string(), amount: Uint128::new(80) },
        &[],
    )
    .unwrap();

    // bob at 80/100: +30 must be denied by max_balance, +20 allowed (exactly at cap)
    let r = can(&app, &alice, &bob, 30);
    assert!(!r.allowed, "expected deny: would exceed max balance");
    assert!(r.reason.unwrap().contains("max balance"));

    let r = can(&app, &alice, &bob, 20);
    assert!(r.allowed, "expected allow: exactly at cap");

    // 7. A module's own callback auth still holds independently of the hub's:
    // a direct (non-hub) callback straight to the module must be rejected.
    let err = app
        .execute_contract(
            alice.clone(),
            mb_addr.clone(),
            &max_balance_module_cw::msg::ExecuteMsg::Created { to: bob.to_string(), amount: Uint128::new(1000) },
            &[],
        )
        .unwrap_err();
    assert!(format!("{err:?}").contains("Unauthorized"));
}
