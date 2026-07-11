use cosmwasm_schema::{cw_serde, QueryResponses};
use cosmwasm_std::Uint128;

#[cw_serde]
pub struct InstantiateMsg {
    pub owner: String,
    pub compliance_hub: String,
    /// Unix seconds until which peer-to-peer transfers are locked. None = no lockup.
    pub unlock_time: Option<u64>,
}

#[cw_serde]
pub enum ExecuteMsg {
    // ---- Hub callbacks (accepted as no-ops so hub notifications never fail) ----
    Transferred { from: String, to: String, amount: Uint128 },
    Created { to: String, amount: Uint128 },
    Destroyed { from: String, amount: Uint128 },

    // ---- Admin ----
    SetUnlockTime { unlock_time: Option<u64> },
    /// Exempt platform / agent wallets so ops-mediated transfers work during lockup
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
    pub unlock_time: Option<u64>,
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
