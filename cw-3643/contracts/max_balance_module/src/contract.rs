use cosmwasm_std::{
    entry_point, to_json_binary, Binary, Deps, DepsMut, Env, MessageInfo, Response, StdResult,
    Uint128,
};
use cw2::set_contract_version;

use crate::error::ContractError;
use crate::msg::{
    ConfigResponse, ExecuteMsg, InstantiateMsg, ModuleCanTransferResponse, ModuleInfoResponse,
    QueryMsg,
};
use crate::state::{BALANCES, EXEMPT, HUB, MAX_BALANCE, OWNER};

const CONTRACT_NAME: &str = "crates.io:max-balance-module-cw";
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
    MAX_BALANCE.save(deps.storage, &msg.max_balance)?;
    Ok(Response::new().add_attribute("action", "instantiate_max_balance_module"))
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn execute(
    deps: DepsMut,
    _env: Env,
    info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {
        // ---- hub callbacks: keep mirrored balances in sync ----
        ExecuteMsg::Transferred { from, to, amount } => {
            only_hub(deps.as_ref(), &info)?;
            let from = deps.api.addr_validate(&from)?;
            let to = deps.api.addr_validate(&to)?;
            let fb = BALANCES.may_load(deps.storage, &from)?.unwrap_or_default();
            BALANCES.save(deps.storage, &from, &fb.saturating_sub(amount))?;
            let tb = BALANCES.may_load(deps.storage, &to)?.unwrap_or_default();
            BALANCES.save(deps.storage, &to, &(tb + amount))?;
            Ok(Response::new().add_attribute("action", "mb_transferred"))
        }
        ExecuteMsg::Created { to, amount } => {
            only_hub(deps.as_ref(), &info)?;
            let to = deps.api.addr_validate(&to)?;
            let tb = BALANCES.may_load(deps.storage, &to)?.unwrap_or_default();
            BALANCES.save(deps.storage, &to, &(tb + amount))?;
            Ok(Response::new().add_attribute("action", "mb_created"))
        }
        ExecuteMsg::Destroyed { from, amount } => {
            only_hub(deps.as_ref(), &info)?;
            let from = deps.api.addr_validate(&from)?;
            let fb = BALANCES.may_load(deps.storage, &from)?.unwrap_or_default();
            BALANCES.save(deps.storage, &from, &fb.saturating_sub(amount))?;
            Ok(Response::new().add_attribute("action", "mb_destroyed"))
        }

        // ---- admin ----
        ExecuteMsg::SetMaxBalance { max_balance } => {
            only_owner(deps.as_ref(), &info)?;
            MAX_BALANCE.save(deps.storage, &max_balance)?;
            Ok(Response::new().add_attribute("action", "set_max_balance"))
        }
        ExecuteMsg::SetExempt { address, exempt } => {
            only_owner(deps.as_ref(), &info)?;
            let addr = deps.api.addr_validate(&address)?;
            if exempt {
                EXEMPT.save(deps.storage, &addr, &true)?;
            } else {
                EXEMPT.remove(deps.storage, &addr);
            }
            Ok(Response::new().add_attribute("action", "set_exempt"))
        }
        ExecuteMsg::BootstrapBalances { balances } => {
            only_owner(deps.as_ref(), &info)?;
            for (a, amt) in balances {
                let addr = deps.api.addr_validate(&a)?;
                BALANCES.save(deps.storage, &addr, &amt)?;
            }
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
        QueryMsg::CanTransfer { from: _, to, amount } => {
            to_json_binary(&can_transfer(deps, to, amount)?)
        }
        QueryMsg::ModuleInfo {} => to_json_binary(&ModuleInfoResponse {
            name: "max_balance_module".to_string(),
            description: Some("Caps the maximum token balance any single wallet may hold".to_string()),
            version: CONTRACT_VERSION.to_string(),
        }),
        QueryMsg::Config {} => {
            let owner = OWNER.load(deps.storage)?;
            let hub = HUB.load(deps.storage)?;
            let max = MAX_BALANCE.load(deps.storage)?;
            to_json_binary(&ConfigResponse {
                owner: owner.to_string(),
                compliance_hub: hub.to_string(),
                max_balance: max,
            })
        }
        QueryMsg::TrackedBalance { address } => {
            let addr = deps.api.addr_validate(&address)?;
            let b = BALANCES.may_load(deps.storage, &addr)?.unwrap_or_default();
            to_json_binary(&b)
        }
    }
}

fn can_transfer(deps: Deps, to: String, amount: Uint128) -> StdResult<ModuleCanTransferResponse> {
    let max = MAX_BALANCE.load(deps.storage)?;
    if let Some(max) = max {
        let to_addr = deps.api.addr_validate(&to)?;
        let exempt = EXEMPT.may_load(deps.storage, &to_addr)?.unwrap_or(false);
        if !exempt {
            let bal = BALANCES.may_load(deps.storage, &to_addr)?.unwrap_or_default();
            if bal + amount > max {
                return Ok(ModuleCanTransferResponse {
                    allowed: false,
                    reason: Some(format!(
                        "receiver balance {} + {} would exceed max balance {}",
                        bal, amount, max
                    )),
                });
            }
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
