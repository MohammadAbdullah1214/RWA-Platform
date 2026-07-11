use cosmwasm_schema::{cw_serde, QueryResponses};
use cosmwasm_std::Uint128;

#[cw_serde]
pub struct InstantiateMsg {
    pub owner: String,
    pub compliance_hub: String,
    /// Max number of distinct token holders. None = unlimited.
    pub max_holders: Option<u32>,
}

#[cw_serde]
pub enum ExecuteMsg {
    // ---- Hub callbacks ----
    Transferred { from: String, to: String, amount: Uint128 },
    Created { to: String, amount: Uint128 },
    Destroyed { from: String, amount: Uint128 },

    // ---- Admin ----
    SetMaxHolders { max_holders: Option<u32> },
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
    pub max_holders: Option<u32>,
    pub holder_count: u32,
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
