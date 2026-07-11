use cosmwasm_std::{Addr, Uint128};
use cw_storage_plus::{Item, Map};

pub const OWNER: Item<Addr> = Item::new("owner");
pub const HUB: Item<Addr> = Item::new("hub");
pub const MAX_BALANCE: Item<Option<Uint128>> = Item::new("max_balance");
/// Balances mirrored from hub callbacks — used to evaluate the cap
pub const BALANCES: Map<&Addr, Uint128> = Map::new("balances");
/// Exempt addresses (e.g. platform treasury / sponsor retention wallet)
pub const EXEMPT: Map<&Addr, bool> = Map::new("exempt");
