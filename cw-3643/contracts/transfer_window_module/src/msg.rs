use cosmwasm_schema::{cw_serde, QueryResponses};
use cosmwasm_std::Uint128;

#[cw_serde]
pub struct InstantiateMsg {
    pub owner: String,
    pub compliance_hub: String,
    /// Whether the trading window starts open
    pub open: bool,
}

#[cw_serde]
pub enum ExecuteMsg {
    // ---- Hub callbacks ----
    Transferred { from: String, to: String, amount: Uint128 },
    Created { to: String, amount: Uint128 },
    Destroyed { from: String, amount: Uint128 },

    // ---- Admin ----
    /// Open the trading window, optionally auto-closing at `closes_at` (unix seconds)
    OpenWindow { closes_at: Option<u64> },
    CloseWindow {},
    /// Exempt platform / agent wallets so ops-mediated transfers always work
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
pub struct ConfigResponse {
    pub owner: String,
    pub compliance_hub: String,
    pub open: bool,
    pub closes_at: Option<u64>,
}

#[cw_serde]
#[derive(QueryResponses)]
pub enum QueryMsg {
    #[returns(ModuleCanTransferResponse)]
    CanTransfer { from: String, to: String, amount: Uint128 },
    #[returns(ModuleInfoResponse)]
    ModuleInfo {},
    #[returns(ConfigResponse)]
    Config {},
}
