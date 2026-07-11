use cosmwasm_std::{
    entry_point, to_json_binary, Addr, Binary, Deps, DepsMut, Env, MessageInfo, Response,
    StdResult, Uint128,
};
use cw2::set_contract_version;

use crate::error::ContractError;
use crate::msg::{
    ConfigResponse, ExecuteMsg, InstantiateMsg, ModuleCanTransferResponse, ModuleInfoResponse,
    QueryMsg,
};
use crate::state::{BALANCES, HOLDER_COUNT, HUB, MAX_HOLDERS, OWNER};

const CONTRACT_NAME: &str = "crates.io:max-holders-module-cw";
const CONTRACT_VERSION: &str = env!("CARGO_PKG_VERSION");

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn instantiate(
    deps: DepsMut,
    _env: Env,
    _info: MessageInfo,
    msg: InstantiateMsg,
) -> Result<Response, ContractError> {
    set_contract_version(deps.storage, CONTRACT_NAME, CONTRACT_VERSION)?;
    OWNER.save(deps.storage, &deps.api.addr_validate(&msg.owner)?)?;
    HUB.save(deps.storage, &deps.api.addr_validate(&msg.compliance_hub)?)?;
    MAX_HOLDERS.save(deps.storage, &msg.max_holders)?;
    HOLDER_COUNT.save(deps.storage, &0u32)?;
    Ok(Response::new().add_attribute("action", "instantiate_max_holders_module"))
}

fn credit(deps: &mut DepsMut, addr: &Addr, amount: Uint128) -> StdResult<()> {
    let bal = BALANCES.may_load(deps.storage, addr)?.unwrap_or_default();
    if bal.is_zero() && !amount.is_zero() {
        let c = HOLDER_COUNT.load(deps.storage)?;
        HOLDER_COUNT.save(deps.storage, &(c + 1))?;
    }
    BALANCES.save(deps.storage, addr, &(bal + amount))?;
    Ok(())
}

fn debit(deps: &mut DepsMut, addr: &Addr, amount: Uint128) -> StdResult<()> {
    let bal = BALANCES.may_load(deps.storage, addr)?.unwrap_or_default();
    let new = bal.saturating_sub(amount);
    if !bal.is_zero() && new.is_zero() {
        let c = HOLDER_COUNT.load(deps.storage)?;
        HOLDER_COUNT.save(deps.storage, &c.saturating_sub(1))?;
    }
    BALANCES.save(deps.storage, addr, &new)?;
    Ok(())
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn execute(
    mut deps: DepsMut,
    _env: Env,
    info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {
        ExecuteMsg::Transferred { from, to, amount } => {
            only_hub(deps.as_ref(), &info)?;
            let from = deps.api.addr_validate(&from)?;
            let to = deps.api.addr_validate(&to)?;
            debit(&mut deps, &from, amount)?;
            credit(&mut deps, &to, amount)?;
            Ok(Response::new().add_attribute("action", "mh_transferred"))
        }
        ExecuteMsg::Created { to, amount } => {
            only_hub(deps.as_ref(), &info)?;
            let to = deps.api.addr_validate(&to)?;
            credit(&mut deps, &to, amount)?;
            Ok(Response::new().add_attribute("action", "mh_created"))
        }
        ExecuteMsg::Destroyed { from, amount } => {
            only_hub(deps.as_ref(), &info)?;
            let from = deps.api.addr_validate(&from)?;
            debit(&mut deps, &from, amount)?;
            Ok(Response::new().add_attribute("action", "mh_destroyed"))
        }
        ExecuteMsg::SetMaxHolders { max_holders } => {
            only_owner(deps.as_ref(), &info)?;
            MAX_HOLDERS.save(deps.storage, &max_holders)?;
            Ok(Response::new().add_attribute("action", "set_max_holders"))
        }
        ExecuteMsg::BootstrapBalances { balances } => {
            only_owner(deps.as_ref(), &info)?;
            let mut count = 0u32;
            for (a, amt) in balances {
                let addr = deps.api.addr_validate(&a)?;
                if !amt.is_zero() {
                    count += 1;
                }
                BALANCES.save(deps.storage, &addr, &amt)?;
            }
            HOLDER_COUNT.save(deps.storage, &count)?;
            Ok(Response::new().add_attribute("action", "bootstrap_balances"))
        }
        ExecuteMsg::UpdateOwner { owner } => {
            only_owner(deps.as_ref(), &info)?;
            OWNER.save(deps.storage, &deps.api.addr_validate(&owner)?)?;
            Ok(Response::new().add_attribute("action", "update_owner"))
        }
        ExecuteMsg::UpdateHub { compliance_hub } => {
            only_owner(deps.as_ref(), &info)?;
            HUB.save(deps.storage, &deps.api.addr_validate(&compliance_hub)?)?;
            Ok(Response::new().add_attribute("action", "update_hub"))
        }
    }
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::CanTransfer { from, to, amount } => {
            to_json_binary(&can_transfer(deps, from, to, amount)?)
        }
        QueryMsg::ModuleInfo {} => to_json_binary(&ModuleInfoResponse {
            name: "max_holders_module".to_string(),
            description: Some("Caps the number of distinct token holders".to_string()),
            version: CONTRACT_VERSION.to_string(),
        }),
        QueryMsg::Config {} => {
            to_json_binary(&ConfigResponse {
                owner: OWNER.load(deps.storage)?.to_string(),
                compliance_hub: HUB.load(deps.storage)?.to_string(),
                max_holders: MAX_HOLDERS.load(deps.storage)?,
                holder_count: HOLDER_COUNT.load(deps.storage)?,
            })
        }
    }
}

fn can_transfer(
    deps: Deps,
    from: String,
    to: String,
    amount: Uint128,
) -> StdResult<ModuleCanTransferResponse> {
    let max = MAX_HOLDERS.load(deps.storage)?;
    if let Some(max) = max {
        let from_addr = deps.api.addr_validate(&from)?;
        let to_addr = deps.api.addr_validate(&to)?;
        let to_bal = BALANCES.may_load(deps.storage, &to_addr)?.unwrap_or_default();
        let from_bal = BALANCES.may_load(deps.storage, &from_addr)?.unwrap_or_default();

        let to_is_new = to_bal.is_zero() && !amount.is_zero();
        let from_exits = !from_bal.is_zero() && from_bal == amount;
        let count = HOLDER_COUNT.load(deps.storage)?;

        // Net-new holder while at capacity, and the sender is not simultaneously
        // leaving the cap table -> deny
        if to_is_new && !from_exits && count >= max {
            return Ok(ModuleCanTransferResponse {
                allowed: false,
                reason: Some(format!("holder cap {} reached", max)),
            });
        }
    }
    Ok(ModuleCanTransferResponse { allowed: true, reason: None })
}

fn only_owner(deps: Deps, info: &MessageInfo) -> Result<(), ContractError> {
    if info.sender != OWNER.load(deps.storage)? {
        return Err(ContractError::Unauthorized {});
    }
    Ok(())
}

fn only_hub(deps: Deps, info: &MessageInfo) -> Result<(), ContractError> {
    if info.sender != HUB.load(deps.storage)? {
        return Err(ContractError::Unauthorized {});
    }
    Ok(())
}
