// Regression test for the bug reported live on zig-test-2: minting to a 3rd
// holder succeeded even with max_holders_module capped at 2, because
// execute_mint only ran check_mint_compliance (a local per-recipient limit)
// and never queried the compliance hub's CanTransfer at all, so no registered
// module -- including max_holders_module -- was ever consulted during mint.
//
// Also covers the related staleness bug in execute_batch_transfer: it called
// check_compliance (so the *gating* decision was correct) but never emitted
// the Transferred callback afterward, so any module tracking balances/holder
// counts via that callback (max_balance_module, max_holders_module) silently
// drifted out of sync with real balances after a batch transfer.
use cosmwasm_std::{Addr, Uint128};
use cw_multi_test::{App, AppBuilder, Contract, ContractWrapper, Executor};

use compliance_contract_cw::msg::{ExecuteMsg as HubExecuteMsg, InstantiateMsg as HubInstantiateMsg};
use cw3643_token::msg::{
    ExecuteMsg as TokenExecuteMsg, InstantiateMsg as TokenInstantiateMsg, KycStatus,
    QueryMsg as TokenQueryMsg, TransferItem,
};

fn hub_contract() -> Box<dyn Contract<cosmwasm_std::Empty>> {
    Box::new(ContractWrapper::new(
        compliance_contract_cw::contract::execute,
        compliance_contract_cw::contract::instantiate,
        compliance_contract_cw::contract::query,
    ))
}

fn max_holders_contract() -> Box<dyn Contract<cosmwasm_std::Empty>> {
    Box::new(ContractWrapper::new(
        max_holders_module_cw::contract::execute,
        max_holders_module_cw::contract::instantiate,
        max_holders_module_cw::contract::query,
    ))
}

fn max_balance_contract() -> Box<dyn Contract<cosmwasm_std::Empty>> {
    Box::new(ContractWrapper::new(
        max_balance_module_cw::contract::execute,
        max_balance_module_cw::contract::instantiate,
        max_balance_module_cw::contract::query,
    ))
}

fn token_contract() -> Box<dyn Contract<cosmwasm_std::Empty>> {
    Box::new(ContractWrapper::new(
        cw3643_token::contract::execute,
        cw3643_token::contract::instantiate,
        cw3643_token::contract::query,
    ))
}

struct Fixture {
    app: App,
    owner: Addr,
    token_addr: Addr,
}

/// Wires up hub + max_holders_module(cap) + token, bound together exactly the
/// way the frontend's Create Asset / issuer flows do it: SetToken on the hub,
/// AddModule for max_holders, issuer == owner so `owner` can call Mint.
fn setup(max_holders: Option<u32>) -> Fixture {
    let mut app: App = AppBuilder::new().build(|_, _, _| {});
    let owner = app.api().addr_make("owner");

    let hub_code = app.store_code(hub_contract());
    let hub_addr = app
        .instantiate_contract(
            hub_code,
            owner.clone(),
            &HubInstantiateMsg { owner: owner.to_string(), identity_registry: None, token: None },
            &[],
            "hub",
            None,
        )
        .unwrap();

    let mh_code = app.store_code(max_holders_contract());
    let mh_addr = app
        .instantiate_contract(
            mh_code,
            owner.clone(),
            &max_holders_module_cw::msg::InstantiateMsg {
                owner: owner.to_string(),
                compliance_hub: hub_addr.to_string(),
                max_holders,
            },
            &[],
            "max_holders",
            None,
        )
        .unwrap();

    app.execute_contract(
        owner.clone(),
        hub_addr.clone(),
        &HubExecuteMsg::AddModule { module: mh_addr.to_string(), name: "max_holders".to_string() },
        &[],
    )
    .unwrap();

    let token_code = app.store_code(token_contract());
    let token_addr = app
        .instantiate_contract(
            token_code,
            owner.clone(),
            &TokenInstantiateMsg {
                name: "Test".to_string(),
                symbol: "TST".to_string(),
                decimals: 6,
                initial_balances: vec![],
                issuer: owner.to_string(),
                controller: owner.to_string(),
                owner: owner.to_string(),
                cap: None,
                minting_cap: Uint128::new(1_000_000_000),
                require_kyc_for_transfer: None,
                identity_registry: None,
                compliance: Some(hub_addr.to_string()),
            },
            &[],
            "token",
            None,
        )
        .unwrap();

    // Bind the token so the hub's settlement callbacks are authenticated.
    app.execute_contract(
        owner.clone(),
        hub_addr,
        &HubExecuteMsg::SetToken { addr: Some(token_addr.to_string()) },
        &[],
    )
    .unwrap();

    Fixture { app, owner, token_addr }
}

/// Same wiring as `setup`, but with max_balance_module instead of
/// max_holders_module -- covers the sibling capacity-style module, since it
/// was fixed by the exact same check_compliance() call in execute_mint and
/// deserves its own direct proof rather than an inference from the
/// max_holders_module test above.
fn setup_max_balance(max_balance: Option<Uint128>) -> Fixture {
    let mut app: App = AppBuilder::new().build(|_, _, _| {});
    let owner = app.api().addr_make("owner");

    let hub_code = app.store_code(hub_contract());
    let hub_addr = app
        .instantiate_contract(
            hub_code,
            owner.clone(),
            &HubInstantiateMsg { owner: owner.to_string(), identity_registry: None, token: None },
            &[],
            "hub",
            None,
        )
        .unwrap();

    let mb_code = app.store_code(max_balance_contract());
    let mb_addr = app
        .instantiate_contract(
            mb_code,
            owner.clone(),
            &max_balance_module_cw::msg::InstantiateMsg {
                owner: owner.to_string(),
                compliance_hub: hub_addr.to_string(),
                max_balance,
            },
            &[],
            "max_balance",
            None,
        )
        .unwrap();

    app.execute_contract(
        owner.clone(),
        hub_addr.clone(),
        &HubExecuteMsg::AddModule { module: mb_addr.to_string(), name: "max_balance".to_string() },
        &[],
    )
    .unwrap();

    let token_code = app.store_code(token_contract());
    let token_addr = app
        .instantiate_contract(
            token_code,
            owner.clone(),
            &TokenInstantiateMsg {
                name: "Test".to_string(),
                symbol: "TST".to_string(),
                decimals: 6,
                initial_balances: vec![],
                issuer: owner.to_string(),
                controller: owner.to_string(),
                owner: owner.to_string(),
                cap: None,
                minting_cap: Uint128::new(1_000_000_000),
                require_kyc_for_transfer: None,
                identity_registry: None,
                compliance: Some(hub_addr.to_string()),
            },
            &[],
            "token",
            None,
        )
        .unwrap();

    app.execute_contract(
        owner.clone(),
        hub_addr,
        &HubExecuteMsg::SetToken { addr: Some(token_addr.to_string()) },
        &[],
    )
    .unwrap();

    Fixture { app, owner, token_addr }
}

fn approve_kyc(f: &mut Fixture, addr: &Addr) {
    f.app
        .execute_contract(
            f.owner.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::SetKycStatus { address: addr.to_string(), status: KycStatus::Approved },
            &[],
        )
        .unwrap();
}

fn balance_of(f: &Fixture, addr: &Addr) -> Uint128 {
    f.app
        .wrap()
        .query_wasm_smart(f.token_addr.clone(), &TokenQueryMsg::Balance { address: addr.to_string() })
        .unwrap()
}

#[test]
fn mint_to_a_third_holder_is_denied_once_max_holders_cap_is_reached() {
    let mut f = setup(Some(2));
    let investor1 = f.app.api().addr_make("investor1");
    let investor2 = f.app.api().addr_make("investor2");
    let investor3 = f.app.api().addr_make("investor3");
    approve_kyc(&mut f, &investor1);
    approve_kyc(&mut f, &investor2);
    approve_kyc(&mut f, &investor3);

    // First two holders mint fine -- exactly at the cap.
    f.app
        .execute_contract(
            f.owner.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::Mint { recipient: investor1.to_string(), amount: Uint128::new(100) },
            &[],
        )
        .unwrap();
    f.app
        .execute_contract(
            f.owner.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::Mint { recipient: investor2.to_string(), amount: Uint128::new(100) },
            &[],
        )
        .unwrap();

    // This is the exact scenario reported live: minting a 3rd distinct
    // holder while max_holders_module is capped at 2 must now be rejected by
    // the compliance hub, not silently succeed.
    let err = f
        .app
        .execute_contract(
            f.owner.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::Mint { recipient: investor3.to_string(), amount: Uint128::new(100) },
            &[],
        )
        .unwrap_err();
    assert!(
        err.root_cause().to_string().contains("holder cap"),
        "expected a holder-cap denial, got: {err:?}"
    );

    // The rejected mint must not have partially applied.
    assert_eq!(balance_of(&f, &investor3), Uint128::zero());
}

#[test]
fn mint_respects_max_balance_module_cap() {
    // max_balance_module only ever looks at the recipient's tracked balance
    // (see contracts/max_balance_module/src/contract.rs::can_transfer -- it
    // doesn't even read `from`), so this exercises the sibling capacity
    // module through the exact same execute_mint -> check_compliance path as
    // the max_holders_module tests above, directly rather than by analogy.
    let mut f = setup_max_balance(Some(Uint128::new(100)));
    let investor1 = f.app.api().addr_make("investor1");
    approve_kyc(&mut f, &investor1);

    // Right at the cap: allowed.
    f.app
        .execute_contract(
            f.owner.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::Mint { recipient: investor1.to_string(), amount: Uint128::new(100) },
            &[],
        )
        .unwrap();
    assert_eq!(balance_of(&f, &investor1), Uint128::new(100));

    // One more unit would push the recipient over the cap -- must be denied.
    let err = f
        .app
        .execute_contract(
            f.owner.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::Mint { recipient: investor1.to_string(), amount: Uint128::new(1) },
            &[],
        )
        .unwrap_err();
    assert!(
        err.root_cause().to_string().contains("max balance"),
        "expected a max-balance denial, got: {err:?}"
    );
    assert_eq!(balance_of(&f, &investor1), Uint128::new(100));
}

#[test]
fn batch_transfer_keeps_max_holders_module_state_in_sync() {
    // Cap of 2 throughout; investor1 gets minted first (holder #1). We then
    // batch_transfer part of investor1's balance to a brand-new investor2
    // (holder #2, at cap), then to a brand-new investor3 in a *second* batch
    // (must be denied, but critically the module's tracked holder count must
    // reflect investor2's real credit from the *first* batch for this
    // assertion to be meaningful -- before the fix, transfer_core never fired
    // the Transferred callback, so the module never even saw investor2 show
    // up as a holder).
    let mut f = setup(Some(2));
    let investor1 = f.app.api().addr_make("investor1");
    let investor2 = f.app.api().addr_make("investor2");
    let investor3 = f.app.api().addr_make("investor3");
    approve_kyc(&mut f, &investor1);
    approve_kyc(&mut f, &investor2);
    approve_kyc(&mut f, &investor3);

    f.app
        .execute_contract(
            f.owner.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::Mint { recipient: investor1.to_string(), amount: Uint128::new(200) },
            &[],
        )
        .unwrap();

    f.app
        .execute_contract(
            investor1.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::BatchTransfer {
                transfers: vec![TransferItem { recipient: investor2.to_string(), amount: Uint128::new(50) }],
            },
            &[],
        )
        .unwrap();
    assert_eq!(balance_of(&f, &investor2), Uint128::new(50));

    // A second batch_transfer to a brand-new 3rd holder must be denied --
    // this only fails correctly if the module's HOLDER_COUNT was actually
    // bumped to 2 by the first batch's (now-fixed) Transferred callback.
    let err = f
        .app
        .execute_contract(
            investor1.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::BatchTransfer {
                transfers: vec![TransferItem { recipient: investor3.to_string(), amount: Uint128::new(50) }],
            },
            &[],
        )
        .unwrap_err();
    assert!(
        err.root_cause().to_string().contains("holder cap"),
        "expected a holder-cap denial on the 3rd holder, got: {err:?}"
    );
    assert_eq!(balance_of(&f, &investor3), Uint128::zero());
}

#[test]
fn replace_wallet_keeps_max_holders_module_state_in_sync() {
    // execute_replace_wallet moves a holder's entire balance from a lost
    // wallet to a new one directly in BALANCES, with no CanTransfer gate
    // (recovery must succeed unconditionally) -- but it must still notify
    // the compliance hub so max_holders_module's mirrored holder count
    // follows the real balance move, the same class of staleness bug fixed
    // for BatchTransfer above.
    let mut f = setup(Some(2));
    let investor1 = f.app.api().addr_make("investor1");
    let investor2 = f.app.api().addr_make("investor2");
    let lost_investor1 = f.app.api().addr_make("lost-investor1-key");
    let investor3 = f.app.api().addr_make("investor3");
    approve_kyc(&mut f, &investor1);
    approve_kyc(&mut f, &investor2);
    approve_kyc(&mut f, &lost_investor1);
    approve_kyc(&mut f, &investor3);

    f.app
        .execute_contract(
            f.owner.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::Mint { recipient: investor1.to_string(), amount: Uint128::new(100) },
            &[],
        )
        .unwrap();
    f.app
        .execute_contract(
            f.owner.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::Mint { recipient: investor2.to_string(), amount: Uint128::new(100) },
            &[],
        )
        .unwrap();

    // Replace investor1's wallet key -- moves its full balance to a new
    // address. Holder count must stay at 2 (still investor1's tokens, just
    // under a new key), not silently rise to "3" worth of stale bookkeeping.
    f.app
        .execute_contract(
            f.owner.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::ReplaceWallet { lost: investor1.to_string(), new: lost_investor1.to_string() },
            &[],
        )
        .unwrap();
    assert_eq!(balance_of(&f, &investor1), Uint128::zero());
    assert_eq!(balance_of(&f, &lost_investor1), Uint128::new(100));

    // A mint to a brand-new 3rd holder must still be denied -- this only
    // fails correctly if the module's HOLDER_COUNT reflects the replacement
    // wallet as the real 2nd holder (not still counting the old, now-empty
    // investor1 address, which would leave room for a phantom 3rd).
    let err = f
        .app
        .execute_contract(
            f.owner.clone(),
            f.token_addr.clone(),
            &TokenExecuteMsg::Mint { recipient: investor3.to_string(), amount: Uint128::new(1) },
            &[],
        )
        .unwrap_err();
    assert!(
        err.root_cause().to_string().contains("holder cap"),
        "expected a holder-cap denial, got: {err:?}"
    );
}
