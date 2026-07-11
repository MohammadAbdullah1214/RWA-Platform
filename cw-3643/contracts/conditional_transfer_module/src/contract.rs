use cosmwasm_std::{
    entry_point, to_json_binary, Binary, Deps, DepsMut, Env, MessageInfo, Response, StdResult,
    Uint128,
};
use cw2::set_contract_version;

use crate::error::ContractError;
use crate::msg::{
    ApprovalResponse, ExecuteMsg, InstantiateMsg, ModuleCanTransferResponse, ModuleInfoResponse,
    QueryMsg,
};
use crate::state::{APPROVALS, EXEMPT, HUB, OWNER};

const CONTRACT_NAME: &str = "crates.io:conditional-transfer-module-cw";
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
    Ok(Response::new().add_attribute("action", "instantiate_conditional_transfer_module"))
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn execute(
    deps: DepsMut,
    _env: Env,
    info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {
        ExecuteMsg::Transferred { from, to, amount } => {
            only_hub(deps.as_ref(), &info)?;
            let from = deps.api.addr_validate(&from)?;
            let to = deps.api.addr_validate(&to)?;
            // Consume approval if one exists (exempt transfers may not have one)
            if let Some(approved) = APPROVALS.may_load(deps.storage, (&from, &to))? {
                let remaining = approved.saturating_sub(amount);
                if remaining.is_zero() {
                    APPROVALS.remove(deps.storage, (&from, &to));
                } else {
                    APPROVALS.save(deps.storage, (&from, &to), &remaining)?;
                }
            }
            Ok(Response::new().add_attribute("action", "ct_transferred"))
        }
        ExecuteMsg::Created { .. } | ExecuteMsg::Destroyed { .. } => {
            only_hub(deps.as_ref(), &info)?;
            Ok(Response::new().add_attribute("action", "ct_callback"))
        }
        ExecuteMsg::ApproveTransfer { from, to, amount } => {
            only_owner(deps.as_ref(), &info)?;
            let from = deps.api.addr_validate(&from)?;
            let to = deps.api.addr_validate(&to)?;
            APPROVALS.save(deps.storage, (&from, &to), &amount)?;
            Ok(Response::new()
                .add_attribute("action", "approve_transfer")
                .add_attribute("from", from)
                .add_attribute("to", to)
                .add_attribute("amount", amount.to_string()))
        }
        ExecuteMsg::RevokeApproval { from, to } => {
            only_owner(deps.as_ref(), &info)?;
            let from = deps.api.addr_validate(&from)?;
            let to = deps.api.addr_validate(&to)?;
            APPROVALS.remove(deps.storage, (&from, &to));
            Ok(Response::new().add_attribute("action", "revoke_approval"))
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
pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::CanTransfer { from, to, amount } => {
            let from_addr = deps.api.addr_validate(&from)?;
            let to_addr = deps.api.addr_validate(&to)?;
            let exempt = EXEMPT.may_load(deps.storage, &from_addr)?.unwrap_or(false);
            if exempt {
                return to_json_binary(&ModuleCanTransferResponse { allowed: true, reason: None });
            }
            let approved = APPROVALS
                .may_load(deps.storage, (&from_addr, &to_addr))?
                .unwrap_or(Uint128::zero());
            if approved < amount {
                return to_json_binary(&ModuleCanTransferResponse {
                    allowed: false,
                    reason: Some("transfer has not been pre-approved by the platform".to_string()),
                });
            }
            to_json_binary(&ModuleCanTransferResponse { allowed: true, reason: None })
        }
        QueryMsg::ModuleInfo {} => to_json_binary(&ModuleInfoResponse {
            name: "conditional_transfer_module".to_string(),
            description: Some("Requires per-transfer pre-approval by platform operations".to_string()),
            version: CONTRACT_VERSION.to_string(),
        }),
        QueryMsg::Approval { from, to } => {
            let from = deps.api.addr_validate(&from)?;
            let to = deps.api.addr_validate(&to)?;
            let approved = APPROVALS
                .may_load(deps.storage, (&from, &to))?
                .unwrap_or(Uint128::zero());
            to_json_binary(&ApprovalResponse { approved_amount: approved })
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
