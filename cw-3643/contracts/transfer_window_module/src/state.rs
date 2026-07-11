use cosmwasm_schema::cw_serde;
use cosmwasm_std::Addr;
use cw_storage_plus::{Item, Map};

#[cw_serde]
pub struct WindowState {
    pub open: bool,
    /// Unix seconds; if set and now >= closes_at the window is treated as closed
    pub closes_at: Option<u64>,
}

pub const OWNER: Item<Addr> = Item::new("owner");
pub const HUB: Item<Addr> = Item::new("hub");
pub const WINDOW: Item<WindowState> = Item::new("window");
pub const EXEMPT: Map<&Addr, bool> = Map::new("exempt");
