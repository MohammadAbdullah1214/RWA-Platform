use cosmwasm_std::{Addr, Uint128};
use cw_storage_plus::{Item, Map};

pub const OWNER: Item<Addr> = Item::new("owner");
pub const HUB: Item<Addr> = Item::new("hub");
/// (from, to) -> approved amount remaining
pub const APPROVALS: Map<(&Addr, &Addr), Uint128> = Map::new("approvals");
pub const EXEMPT: Map<&Addr, bool> = Map::new("exempt");
