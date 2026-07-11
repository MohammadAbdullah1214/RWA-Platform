use bech32::{encode, ToBase32, Variant};
use cosmwasm_std::testing::mock_dependencies;
use cosmwasm_std::Api;

#[test]
fn print_valid_bech32_prefix() {
    let deps = mock_dependencies();
    let raw = [1u8; 20];
    let prefixes = ["cosmos", "terra", "zig", "zigtest", "chain", "cw"];
    for p in prefixes.iter() {
        let addr = encode(p, raw.to_base32(), Variant::Bech32).unwrap();
        let res = deps.api.addr_validate(&addr);
        println!("prefix {} => {:?}", p, res);
    }
}
