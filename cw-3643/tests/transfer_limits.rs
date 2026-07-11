use cosmwasm_std::testing::{message_info, mock_dependencies, mock_env};
use cosmwasm_std::Uint128;
use cw3643_token::msg::{ExecuteMsg, InitialBalance, InstantiateMsg, QueryMsg};

#[test]
fn enforce_transfer_limit() {
    let mut deps = mock_dependencies();
    let env = mock_env();

    let owner = deps.api.addr_make("owner");
    let issuer = deps.api.addr_make("issuer");
    let controller = deps.api.addr_make("controller");
    let alice = deps.api.addr_make("alice");
    let bob = deps.api.addr_make("bob");

    let msg = InstantiateMsg {
        name: "RWA Token".to_string(),
        symbol: "RWA".to_string(),
        decimals: 6u8,
        initial_balances: vec![InitialBalance {
            address: alice.to_string(),
            amount: Uint128::new(1000),
        }],
        issuer: issuer.to_string(),
        controller: controller.to_string(),
        owner: owner.to_string(),
        cap: None,
        require_kyc_for_transfer: Some(true),
        identity_registry: None,
        compliance: None,
    };

    // instantiate
    let _ = cw3643_token::contract::instantiate(deps.as_mut(), env.clone(), message_info(&owner, &[]), msg)
        .unwrap();
    // set KYC approved for alice and bob
    let _ = cw3643_token::contract::execute(
        deps.as_mut(),
        env.clone(),
        message_info(&owner, &[]),
        ExecuteMsg::SetKycStatus {
            address: alice.to_string(),
            status: cw3643_token::msg::KycStatus::Approved,
        },
    );
    let _ = cw3643_token::contract::execute(
        deps.as_mut(),
        env.clone(),
        message_info(&owner, &[]),
        ExecuteMsg::SetKycStatus {
            address: bob.to_string(),
            status: cw3643_token::msg::KycStatus::Approved,
        },
    );

    // set limit for alice to 100
    let _ = cw3643_token::contract::execute(
        deps.as_mut(),
        env.clone(),
        message_info(&owner, &[]),
        ExecuteMsg::SetTransferLimit {
            address: alice.to_string(),
            limit: Some(Uint128::new(100)),
        },
    )
    .unwrap();

    // alice tries to transfer 200 -> should fail
    let res = cw3643_token::contract::execute(
        deps.as_mut(),
        env.clone(),
        message_info(&alice, &[]),
        ExecuteMsg::Transfer {
            recipient: bob.to_string(),
            amount: Uint128::new(200),
        },
    );
    assert!(res.is_err());

    // alice transfers 50 -> should succeed
    let res2 = cw3643_token::contract::execute(
        deps.as_mut(),
        env.clone(),
        message_info(&alice, &[]),
        ExecuteMsg::Transfer {
            recipient: bob.to_string(),
            amount: Uint128::new(50),
        },
    );
    assert!(res2.is_ok());

    // check balances
    let bob_bin = cw3643_token::contract::query(
        deps.as_ref(),
        env.clone(),
        QueryMsg::Balance {
            address: bob.to_string(),
        },
    )
    .unwrap();
    let bob_bal: Uint128 = cosmwasm_std::from_json(&bob_bin).unwrap();
    assert_eq!(bob_bal, Uint128::new(50));
}
