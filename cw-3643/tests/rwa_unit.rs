use cosmwasm_std::testing::{message_info, mock_dependencies, mock_env};
use cosmwasm_std::Uint128;
use cw3643_token::msg::{InitialBalance, InstantiateMsg};
// bech32 not needed - use mock API to create addresses

#[test]
fn instantiate_and_mint_flow() {
    let mut deps = mock_dependencies();
    let env = mock_env();
    // Use the mock API to create addresses that will validate under the test API
    let owner_addr = deps.api.addr_make("owner");
    let issuer_addr = deps.api.addr_make("issuer");
    let controller_addr = deps.api.addr_make("controller");
    let initial_holder = deps.api.addr_make("holder");
    let info = message_info(&owner_addr, &[]);

    let msg = InstantiateMsg {
        name: "RWA Token".to_string(),
        symbol: "RWA".to_string(),
        decimals: 6u8,
        initial_balances: vec![InitialBalance {
            address: initial_holder.to_string(),
            amount: Uint128::new(1000),
        }],
        issuer: issuer_addr.to_string(),
        controller: controller_addr.to_string(),
        owner: owner_addr.to_string(),
        cap: None,
        require_kyc_for_transfer: Some(true),
        identity_registry: None,
        compliance: None,
    };

    // call the crate's public instantiate entry point
    let res = cw3643_token::contract::instantiate(deps.as_mut(), env.clone(), info.clone(), msg);
    if let Err(e) = &res {
        // print the error for debugging in CI/local runs
        println!("instantiate error: {:?}", e);
    }
    assert!(res.is_ok());
}
