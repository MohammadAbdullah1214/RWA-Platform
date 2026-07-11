use cosmwasm_std::Addr;
use cw_storage_plus::{Item, Map};

pub const OWNER: Item<Addr> = Item::new("owner");
pub const HUB: Item<Addr> = Item::new("hub");
/// Unix seconds; transfers blocked while now < unlock_time
pub const UNLOCK_TIME: Item<Option<u64>> = Item::new("unlock_time");
pub const EXEMPT: Map<&Addr, bool> = Map::new("exempt");
