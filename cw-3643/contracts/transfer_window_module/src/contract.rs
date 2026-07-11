use cosmwasm_std::{
    entry_point, to_json_binary, Binary, Deps, DepsMut, Env, MessageInfo, Response, StdResult,
};
use cw2::set_contract_version;

use crate::error::ContractError;
use crate::msg::{
    ConfigResponse, ExecuteMsg, InstantiateMsg, ModuleCanTransferResponse, ModuleInfoResponse,
    QueryMsg,
};
use crate::state::{WindowState, EXEMPT, HUB, OWNER, WINDOW};

const CONTRACT_NAME: &str = "crates.io:transfer-window-module-cw";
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
    WINDOW.save(deps.storage, &WindowState { open: msg.open, closes_at: None })?;
    Ok(Response::new().add_attribute("action", "instantiate_transfer_window_module"))
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn execute(
    deps: DepsMut,
    _env: Env,
    info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {
        ExecuteMsg::Transferred { .. } | ExecuteMsg::Created { .. } | ExecuteMsg::Destroyed { .. } => {
            only_hub(deps.as_ref(), &info)?;
            Ok(Response::new().add_attribute("action", "tw_callback"))
        }
        ExecuteMsg::OpenWindow { closes_at } => {
            only_owner(deps.as_ref(), &info)?;
            WINDOW.save(deps.storage, &WindowState { open: true, closes_at })?;
            Ok(Response::new().add_attribute("action", "open_window"))
        }
        ExecuteMsg::CloseWindow {} => {
            only_owner(deps.as_ref(), &info)?;
            WINDOW.save(deps.storage, &WindowState { open: false, closes_at: None })?;
            Ok(Response::new().add_attribute("action", "close_window"))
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
pub fn query(deps: Deps, env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::CanTransfer { from, to: _, amount: _ } => {
            let from_addr = deps.api.addr_validate(&from)?;
            let exempt = EXEMPT.may_load(deps.storage, &from_addr)?.unwrap_or(false);
            if exempt {
                return to_json_binary(&ModuleCanTransferResponse { allowed: true, reason: None });
            }
            let w = WINDOW.load(deps.storage)?;
            let now = env.block.time.seconds();
            let effectively_open =
                w.open && w.closes_at.map(|c| now < c).unwrap_or(true);
            if !effectively_open {
                return to_json_binary(&ModuleCanTransferResponse {
                    allowed: false,
                    reason: Some("secondary transfers are currently closed by the platform".to_string()),
                });
            }
            to_json_binary(&ModuleCanTransferResponse { allowed: true, reason: None })
        }
        QueryMsg::ModuleInfo {} => to_json_binary(&ModuleInfoResponse {
            name: "transfer_window_module".to_string(),
            description: Some("Allows transfers only while a platform-controlled trading window is open".to_string()),
            version: CONTRACT_VERSION.to_string(),
        }),
        QueryMsg::Config {} => {
            let w = WINDOW.load(deps.storage)?;
            to_json_binary(&ConfigResponse {
                owner: OWNER.load(deps.storage)?.to_string(),
                compliance_hub: HUB.load(deps.storage)?.to_string(),
                open: w.open,
                closes_at: w.closes_at,
            })
        }
    }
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
