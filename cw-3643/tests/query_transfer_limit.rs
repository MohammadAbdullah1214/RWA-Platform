use cosmwasm_std::testing::{message_info, mock_dependencies, mock_env};
use cosmwasm_std::Uint128;
use cw3643_token::msg::{ExecuteMsg, InitialBalance, InstantiateMsg, QueryMsg};

#[test]
fn query_limit() {
    let mut deps = mock_dependencies();
    let env = mock_env();

    let owner = deps.api.addr_make("owner");
    let issuer = deps.api.addr_make("issuer");
    let controller = deps.api.addr_make("controller");
    let alice = deps.api.addr_make("alice");

    let msg = InstantiateMsg {
        name: "RWA Token".to_string(),
        symbol: "RWA".to_string(),
        decimals: 6u8,
        initial_balances: vec![InitialBalance {
            address: alice.to_string(),
            amount: Uint128::new(0),
        }],
        issuer: issuer.to_string(),
        controller: controller.to_string(),
        owner: owner.to_string(),
        cap: None,
        require_kyc_for_transfer: Some(true),
        identity_registry: None,
        compliance: None,
    };

    let _ = cw3643_token::contract::instantiate(deps.as_mut(), env.clone(), message_info(&owner, &[]), msg)
        .unwrap();
    // set limit
    let _ = cw3643_token::contract::execute(
        deps.as_mut(),
        env.clone(),
        message_info(&owner, &[]),
        ExecuteMsg::SetTransferLimit {
            address: alice.to_string(),
            limit: Some(Uint128::new(500)),
        },
    )
    .unwrap();
    // query
    let bin = cw3643_token::contract::query(
        deps.as_ref(),
        env.clone(),
        QueryMsg::TransferLimit {
            address: alice.to_string(),
        },
    )
    .unwrap();
    let limit: Option<Uint128> = cosmwasm_std::from_json(&bin).unwrap();
    assert_eq!(limit, Some(Uint128::new(500)));
}
