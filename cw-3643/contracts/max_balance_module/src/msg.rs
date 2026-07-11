use cosmwasm_schema::{cw_serde, QueryResponses};
use cosmwasm_std::Uint128;

#[cw_serde]
pub struct InstantiateMsg {
    pub owner: String,
    /// The compliance hub authorized to send Transferred/Created/Destroyed callbacks
    pub compliance_hub: String,
    /// Max tokens any single wallet may hold. None = unlimited.
    pub max_balance: Option<Uint128>,
}

#[cw_serde]
pub enum ExecuteMsg {
    // ---- Hub callbacks (must match ModuleExecuteMsg wire format) ----
    Transferred { from: String, to: String, amount: Uint128 },
    Created { to: String, amount: Uint128 },
    Destroyed { from: String, amount: Uint128 },

    // ---- Admin ----
    SetMaxBalance { max_balance: Option<Uint128> },
    SetExempt { address: String, exempt: bool },
    /// Bootstrap balances when attaching this module to a token with existing supply
    BootstrapBalances { balances: Vec<(String, Uint128)> },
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
pub struct ConfigResponse {
    pub owner: String,
    pub compliance_hub: String,
    pub max_balance: Option<Uint128>,
}

#[cw_serde]
#[derive(QueryResponses)]
pub enum QueryMsg {
    // ---- Hub interface (must match ModuleQueryMsg wire format) ----
    #[returns(ModuleCanTransferResponse)]
    CanTransfer { from: String, to: String, amount: Uint128 },
    #[returns(ModuleInfoResponse)]
    ModuleInfo {},

    // ---- Custom ----
    #[returns(ConfigResponse)]
    Config {},
    #[returns(Uint128)]
    TrackedBalance { address: String },
}
