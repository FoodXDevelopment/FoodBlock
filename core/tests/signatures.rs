//! The signature cases of conformance/signatures.json (keys are `slh-dsa-sha2-128s:` and 64 hex), made with Node's crypto and checked here with the slh-dsa crate.
//! The data lives in the repository's `conformance/` folder, beside this crate, so these tests run in a checkout and say so when it is not there (a packaged crate).
use foodblock_core::{unhex, verify_yes};

fn cases() -> Option<serde_json::Value> {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../conformance/signatures.json");
    let text = std::fs::read_to_string(&path).ok();
    if text.is_none() {
        eprintln!("conformance/signatures.json is not beside this crate: skipped");
    }
    text.map(|t| serde_json::from_str(&t).unwrap())
}

#[test]
fn the_28_signature_cases() {
    let Some(v) = cases() else { return };
    let cases = v["cases"].as_array().unwrap();
    assert_eq!(cases.len(), 28);
    let mut bad = vec![];
    for c in cases {
        let got = verify_yes(c["key"].as_str().unwrap(), c["signature"].as_str().unwrap(), &unhex(c["message"].as_str().unwrap()).unwrap());
        if got != c["expect"].as_bool().unwrap() {
            bad.push(c["n"].to_string());
        }
    }
    assert!(bad.is_empty(), "wrong on cases: {:?}", bad);
}

#[cfg(feature = "story-keys")]
#[test]
fn a_name_is_a_key_by_rule() {
    let Some(v) = cases() else { return };
    let (_, pk) = foodblock_core::story_key_from_name("sig1");
    assert_eq!(format!("slh-dsa-sha2-128s:{}", foodblock_core::hex_lower(&pk)), v["base"]["K1"].as_str().unwrap());
}
