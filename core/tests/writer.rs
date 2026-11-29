//! The writer: keys, one batched yes, says, a list and the accountable keys, read back by the reader.
mod common;
use common::*;
use foodblock_core::write::{accountable, canonical, keygen, list, says_hash, write_move, yes_block};
use foodblock_core::{hex_lower, sha256, verify_yes, MoveAnswer, Reader, V};

#[test]
fn a_key_signs_one_yes_over_many_moves_and_only_with_the_context() {
    let seeds: Vec<u8> = (0..48u8).collect();
    let (key, secret) = keygen(&seeds).unwrap();
    assert!(key.starts_with("slh-dsa-sha2-128s:") && key.len() == 18 + 64 && secret.len() == 128);
    assert!(keygen(&seeds[..47]).is_none());
    let reading = |t: &str| write_move(&o(vec![("type", s("move")), ("says", s(&says_hash(t.as_bytes())))])).unwrap();
    let ms: Vec<(Vec<u8>, String)> = ["a", "b", "c", "d", "e"].iter().map(|t| reading(t)).collect();
    let ids: Vec<String> = ms.iter().map(|m| m.1.clone()).collect();
    let yes = yes_block(&secret, &ids, &[7u8; 16]).unwrap();
    let text = String::from_utf8(yes.clone()).unwrap();
    assert!(text.starts_with("{\"count\":5,\"key\":\"slh-dsa-sha2-128s:") && text.contains("\"type\":\"yes\"") && text.contains("\"count\":5"));
    let mut blocks: Vec<&[u8]> = ms.iter().map(|m| m.0.as_slice()).collect();
    blocks.push(&yes);
    let r = Reader::new(blocks);
    assert_eq!(r.refused(), 0);
    for id in &ids {
        assert_eq!(r.move_answer(id), MoveAnswer::Stands { keys: Some(vec![key.clone()]) });
    }
    // the message is the canonical bytes of {"count":N,"root":..,"yes":true}
    let v: serde_json::Value = serde_json::from_slice(&yes).unwrap();
    let (root, sig) = (v["root"].as_str().unwrap(), v["signature"].as_str().unwrap());
    assert!(verify_yes(&key, sig, format!("{{\"count\":5,\"root\":\"{}\",\"yes\":true}}", root).as_bytes()));
    assert!(!verify_yes(&key, sig, format!("{{\"count\":4,\"root\":\"{}\",\"yes\":true}}", root).as_bytes()));
    // a single id: count 1, index 0, proof [], root the leaf of the id
    let one = yes_block(&secret, &ids[..1], &[7u8; 16]).unwrap();
    let v: serde_json::Value = serde_json::from_slice(&one).unwrap();
    let mut leaf = vec![0u8];
    leaf.extend_from_slice(ids[0].as_bytes());
    assert_eq!(v["root"].as_str().unwrap(), hex_lower(&sha256(&leaf)));
    assert_eq!((v["count"].as_u64(), v["moves"][&ids[0]]["index"].as_u64(), v["moves"][&ids[0]]["proof"].as_array().unwrap().len()), (Some(1), Some(0), 0));
    // bad input is an error, a repeat is kept once
    assert!(yes_block(&secret, &[], &[7u8; 16]).is_err());
    assert!(yes_block(&secret, &["XYZ".to_string()], &[7u8; 16]).is_err());
    assert!(yes_block(&secret, &ids[..1], &[7u8; 15]).is_err());
    let twice = yes_block(&secret, &[ids[0].clone(), ids[0].clone()], &[7u8; 16]).unwrap();
    assert!(String::from_utf8(twice).unwrap().contains("\"count\":1"));
}

#[test]
fn a_yes_longer_than_a_block_is_an_error() {
    let (_, secret) = keygen(&[3u8; 48]).unwrap();
    let ids: Vec<String> = (0..900).map(|i| hex_lower(&sha256(&i.to_string().into_bytes()))).collect();
    assert!(yes_block(&secret, &ids, &[1u8; 16]).is_err());
}

#[test]
fn a_move_that_breaks_rule_1_is_not_written() {
    assert!(write_move(&o(vec![("type", s("move"))])).is_ok());
    assert!(write_move(&o(vec![("type", s("move")), ("takes", o(vec![]))])).is_err());
    assert!(write_move(&o(vec![("type", s("other"))])).is_err());
    assert!(write_move(&o(vec![("type", s("yes"))])).is_err());
    assert!(write_move(&o(vec![])).is_err());
    assert!(write_move(&V::Num(1)).is_err());
}

#[test]
fn says_is_the_sha256_of_her_words() {
    assert_eq!(says_hash(b""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
}

#[test]
fn a_list_has_a_root_and_a_proof_for_each_way() {
    let w = |k: &str| way(&[(k, 1)], 1);
    let (root, proofs) = list(&[w("a")]).unwrap();
    assert_eq!((proofs.len(), proofs[0].len()), (1, 0));
    let mut leaf = vec![0u8];
    leaf.extend(canonical(&w("a")));
    assert_eq!(root, hex_lower(&sha256(&leaf)));
    let (_, p3) = list(&[w("a"), w("b"), w("c")]).unwrap();
    assert_eq!((p3[0].len(), p3[1].len(), p3[2].len()), (2, 2, 1));
    // the canonical bytes of a way: keys, reach, to
    assert_eq!(String::from_utf8(canonical(&w("a"))).unwrap(), r#"{"keys":{"a":1},"reach":1,"to":"any"}"#);
}

#[test]
fn accountable_keys_are_in_every_way_and_needed_in_each() {
    // 2 of 3: no key is needed alone
    assert_eq!(accountable(&[way(&[("a", 1), ("b", 1), ("c", 1)], 2)]).unwrap(), Vec::<String>::new());
    // a(2) b(1) reach 3: both needed
    assert_eq!(accountable(&[way(&[("b", 1), ("a", 2)], 3)]).unwrap(), vec!["a", "b"]);
    // two ways: only a key needed in each
    assert_eq!(accountable(&[way(&[("a", 1), ("b", 1)], 2), way(&[("a", 1), ("c", 1)], 2)]).unwrap(), vec!["a"]);
    // a fact or holder weight can remove the need: {a(1)+b(1)+fact(1) reach 2}
    let id = "1".repeat(64);
    let w = o(vec![("facts", o(vec![(&id, o(vec![("lab", n(1))]))])), ("keys", o(vec![("a", n(1)), ("b", n(1))])), ("reach", n(2)), ("to", s("any"))]);
    assert_eq!(accountable(&[w]).unwrap(), Vec::<String>::new());
    assert!(accountable(&[]).is_err());
    assert!(list(&[]).is_err());
    assert!(accountable(&[o(vec![("reach", n(1))])]).is_err());
}
