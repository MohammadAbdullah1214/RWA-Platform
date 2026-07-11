use cosmwasm_schema::{cw_serde, QueryResponses};
use cosmwasm_std::Uint128;

#[cw_serde]
pub struct InstantiateMsg {
    pub owner: String,
    pub compliance_hub: String,
}

#[cw_serde]
pub enum ExecuteMsg {
    // ---- Hub callbacks ----
    /// Consumes the matching pre-approval when a transfer settles
    Transferred { from: String, to: String, amount: Uint128 },
    Created { to: String, amount: Uint128 },
    Destroyed { from: String, amount: Uint128 },

    // ---- Admin (platform ops) ----
    /// Pre-approve a specific from -> to transfer up to `amount`
    ApproveTransfer { from: String, to: String, amount: Uint128 },
    RevokeApproval { from: String, to: String },
    /// Exempt wallets (e.g. issuer, agents) from needing pre-approval
    SetExempt { address: String, exempt: bool },
    UpdateOwner { owner: String },
    UpdateHub { compliance_hub: String },
}

#[cw_serde]
pub struct ModuleCanTransferResponse {
    pub allowed: bool,
    pub reason: Option<String>,
}

#[cw_serde]
pub struct ModuleInfoResponse {
    pub name: String,
    pub description: Option<String>,
    pub version: String,
}

#[cw_serde]
pub struct ApprovalResponse {
    pub approved_amount: Uint128,
}

#[cw_serde]
#[derive(QueryResponses)]
pub enum QueryMsg {
    #[returns(ModuleCanTransferResponse)]
    CanTransfer { from: String, to: String, amount: Uint128 },
    #[returns(ModuleInfoResponse)]
    ModuleInfo {},
    #[returns(ApprovalResponse)]
    Approval { from: String, to: String },
}
