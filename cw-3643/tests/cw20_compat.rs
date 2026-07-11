use cosmwasm_std::testing::{message_info, mock_dependencies, mock_env};
use cosmwasm_std::Uint128;
use cw3643_token::msg::{ExecuteMsg, InitialBalance, InstantiateMsg, QueryMsg};

#[test]
fn approve_and_transfer_from() {
    let mut deps = mock_dependencies();
    let env = mock_env();
    // info not needed directly here

    let owner = deps.api.addr_make("owner");
    let issuer = deps.api.addr_make("issuer");
    let controller = deps.api.addr_make("controller");
    let holder = deps.api.addr_make("holder");
    let spender = deps.api.addr_make("spender");

    let msg = InstantiateMsg {
        name: "RWA Token".to_string(),
        symbol: "RWA".to_string(),
        decimals: 6u8,
        initial_balances: vec![InitialBalance {
            address: holder.to_string(),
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
    let _res = cw3643_token::contract::instantiate(deps.as_mut(), env.clone(), message_info(&owner, &[]), msg)
        .unwrap();
    // set KYC approved for holder and spender
    let _ = cw3643_token::contract::execute(
        deps.as_mut(),
        env.clone(),
        message_info(&owner, &[]),
        ExecuteMsg::SetKycStatus {
            address: holder.to_string(),
            status: cw3643_token::msg::KycStatus::Approved,
        },
    );
    let _ = cw3643_token::contract::execute(
        deps.as_mut(),
        env.clone(),
        message_info(&owner, &[]),
        ExecuteMsg::SetKycStatus {
            address: spender.to_string(),
            status: cw3643_token::msg::KycStatus::Approved,
        },
    );

    // holder approves spender to spend 300
    let _ = cw3643_token::contract::execute(
        deps.as_mut(),
        env.clone(),
        message_info(&holder, &[]),
        ExecuteMsg::Approve {
            spender: spender.to_string(),
            amount: Uint128::new(300),
        },
    )
    .unwrap();

    // spender transfer_from holder -> controller for 200
    let _ = cw3643_token::contract::execute(
        deps.as_mut(),
        env.clone(),
        message_info(&spender, &[]),
        ExecuteMsg::TransferFrom {
            owner: holder.to_string(),
            recipient: controller.to_string(),
            amount: Uint128::new(200),
        },
    )
    .unwrap();

    // check allowance now 100
    let res_bin = cw3643_token::contract::query(
        deps.as_ref(),
        env.clone(),
        QueryMsg::Allowance {
            owner: holder.to_string(),
            spender: spender.to_string(),
        },
    )
    .unwrap();
    let allowance: Uint128 = cosmwasm_std::from_json(&res_bin).unwrap();
    assert_eq!(allowance, Uint128::new(100u128));

    // check balances
    let holder_bin = cw3643_token::contract::query(
        deps.as_ref(),
        env.clone(),
        QueryMsg::Balance {
            address: holder.to_string(),
        },
    )
    .unwrap();
    let holder_bal: Uint128 = cosmwasm_std::from_json(&holder_bin).unwrap();
    let controller_bin = cw3643_token::contract::query(
        deps.as_ref(),
        env.clone(),
        QueryMsg::Balance {
            address: controller.to_string(),
        },
    )
    .unwrap();
    let controller_bal: Uint128 = cosmwasm_std::from_json(&controller_bin).unwrap();
    assert_eq!(holder_bal, Uint128::new(800u128));
    assert_eq!(controller_bal, Uint128::new(200u128));
}
