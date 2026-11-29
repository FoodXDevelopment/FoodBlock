//! The reader's own tests: the bytes section, the block types, the answer shapes, and small signed worlds built by hand. The long checks are the differential test (`diff.mjs`).
mod common;
use common::*;
use foodblock_core::write::says_hash;
use foodblock_core::*;

fn reader(blocks: &[&str]) -> Reader {
    Reader::new(blocks.iter().map(|b| b.as_bytes()))
}
const READING: &str = r#"{"type":"move"}"#;

fn id_of(r: &Reader) -> String {
    r.ids().remove(0)
}

#[test]
fn a_reading_with_no_yes_stands_and_names_no_keys() {
    let r = reader(&[READING]);
    assert_eq!(r.refused(), 0);
    assert_eq!(r.move_answer(&id_of(&r)), MoveAnswer::Stands { keys: Some(vec![]) });
}

#[test]
fn not_canonical_is_refused() {
    let spaced = r#"{"type": "move"}"#;
    let reordered = r#"{"takes":{},"type":"move","cites":[]}"#; // keys out of order
    let bom = format!("\u{feff}{}", READING);
    let escaped = "{\"type\":\"\\u0041\"}";
    let slash = r#"{"type":"\/"}"#;
    let lone = r#"{"type":"\ud800"}"#;
    let num = r#"{"type":1.0}"#;
    let neg0 = r#"{"type":-0}"#;
    let big = r#"{"type":9007199254740992}"#;
    let null = r#"{"says":null,"type":"move"}"#;
    let twice = r#"{"type":"move","type":"move"}"#;
    let not_object = ["[]", "0", "null", "true", "\"x\""];
    let mut bs: Vec<&[u8]> = vec![spaced.as_bytes(), reordered.as_bytes(), bom.as_bytes(), escaped.as_bytes(), slash.as_bytes(), lone.as_bytes(), num.as_bytes(), neg0.as_bytes(), big.as_bytes(), null.as_bytes(), twice.as_bytes(), &[0xff, 0xfe][..]];
    bs.extend(not_object.iter().map(|x| x.as_bytes()));
    let n = bs.len();
    let r = Reader::new(bs);
    assert_eq!(r.refused(), n);
    assert!(r.ids().is_empty());
}

#[test]
fn depth_is_bounded_at_32_levels_for_every_block() {
    // the object is level 1; the array is nested n - 1 deep in a member that breaks rule 1 but is read
    let nest = |n: usize| format!("{{\"type\":\"move\",\"x\":{}0{}}}", "[".repeat(n - 1), "]".repeat(n - 1));
    let (ok, deep) = (nest(32), nest(33));
    let r = reader(&[&ok, &deep]);
    assert_eq!(r.refused(), 1);
    assert_eq!(r.move_answer(&id_of(&r)), MoveAnswer::Breaks(1));
}

#[test]
fn every_block_is_at_most_65536_bytes() {
    let pad = |n: usize| format!("{{\"type\":\"move\",\"x\":\"{}\"}}", "x".repeat(n));
    let base_len = pad(0).len();
    let (ok, big) = (pad(65536 - base_len), pad(65537 - base_len));
    assert_eq!((ok.len(), big.len()), (65536, 65537));
    let r = reader(&[&ok, &big]);
    assert_eq!(r.refused(), 1);
}

#[test]
fn a_bad_bound_is_no_question_and_a_bad_id_is_missing() {
    let r = reader(&[READING]);
    assert!(r.promise_answer("x", 0).is_none());
    assert_eq!(r.move_answer("ABC"), MoveAnswer::Missing);
    assert_eq!(r.move_answer(&"a".repeat(64)), MoveAnswer::Missing);
    assert_eq!(r.promise_answer("zz", 1), Some(PromiseAnswer::NoSuchPromise));
}

#[test]
fn a_block_is_a_move_or_a_yes_by_its_type_text() {
    // no type, a type that is not text, and another text: refused
    let refused = [r#"{"a":42}"#, r#"{"state":{}}"#, r#"{"type":5}"#, r#"{"type":true}"#, r#"{"type":"move2"}"#, r#"{"type":""}"#, r#"{"type":"Move"}"#];
    let r = reader(&refused);
    assert_eq!(r.refused(), refused.len());
    assert!(r.ids().is_empty());
    // a move of a wrong shape breaks rule 1, and is not refused
    for bad in [r#"{"takes":{},"type":"move"}"#, r#"{"makes":[],"type":"move"}"#, r#"{"cites":[],"type":"move"}"#, r#"{"says":"x","type":"move"}"#, r#"{"extra":1,"type":"move"}"#, r#"{"says":1,"type":"move"}"#] {
        let r = reader(&[bad]);
        assert_eq!(r.refused(), 0, "{}", bad);
        assert_eq!(r.move_answer(&id_of(&r)), MoveAnswer::Breaks(1), "{}", bad);
    }
}

#[test]
fn a_yes_of_a_wrong_shape_is_refused_and_one_that_covers_nothing_is_not() {
    let h = "a".repeat(64);
    let good = format!(r#"{{"count":1,"key":"k","moves":{{}},"root":"{h}","signature":"s","type":"yes"}}"#);
    let covers_nothing = format!(r#"{{"count":1,"key":"k","moves":{{"{h}":{{"index":5,"proof":[]}}}},"root":"{h}","signature":"s","type":"yes"}}"#);
    assert_eq!(reader(&[&good, &covers_nothing]).refused(), 0);
    let bads = [
        format!(r#"{{"key":"k","moves":{{}},"root":"{h}","signature":"s","type":"yes"}}"#),                                                  // no count
        format!(r#"{{"count":0,"key":"k","moves":{{}},"root":"{h}","signature":"s","type":"yes"}}"#),
        format!(r#"{{"count":2147483648,"key":"k","moves":{{}},"root":"{h}","signature":"s","type":"yes"}}"#),
        format!(r#"{{"count":1,"key":"k","moves":{{}},"root":"{h}","signature":"s","type":"yes","x":1}}"#),
        format!(r#"{{"count":1,"key":"k","moves":{{}},"root":"A{}","signature":"s","type":"yes"}}"#, &h[1..]),
        format!(r#"{{"count":1,"key":1,"moves":{{}},"root":"{h}","signature":"s","type":"yes"}}"#),
        format!(r#"{{"count":1,"key":"k","moves":[],"root":"{h}","signature":"s","type":"yes"}}"#),
        format!(r#"{{"count":1,"key":"k","moves":{{"x":{{"index":0,"proof":[]}}}},"root":"{h}","signature":"s","type":"yes"}}"#),
        format!(r#"{{"count":1,"key":"k","moves":{{"{h}":{{"index":0}}}},"root":"{h}","signature":"s","type":"yes"}}"#),
        format!(r#"{{"count":1,"key":"k","moves":{{"{h}":{{"index":0,"proof":["z"]}}}},"root":"{h}","signature":"s","type":"yes"}}"#),
        format!(r#"{{"count":1,"key":"k","moves":{{"{h}":{{"index":-1,"proof":[]}}}},"root":"{h}","signature":"s","type":"yes"}}"#),
    ];
    for b in &bads {
        assert_eq!(reader(&[b]).refused(), 1, "{}", b);
    }
}

#[test]
fn junk_never_panics() {
    for s in ["", "{", "}", "[]", "\"", "{\"type\":", "{\"type\":\"yes\"}", &"[".repeat(100000), &"{\"a\":".repeat(100000)] {
        let r = reader(&[s]);
        for id in r.ids() {
            let _ = r.move_answer(&id);
        }
    }
}

fn one(extra: &str) -> (Reader, String) {
    let b = format!(r#"{{{}"type":"move"}}"#, extra);
    let r = Reader::new([b.as_bytes()]);
    let id = r.ids().remove(0);
    (r, id)
}

#[test]
fn cites_follow_the_page() {
    let (a, b) = ("a".repeat(64), "b".repeat(64));
    for bad in [r#""cites":[],"#.to_string(), format!(r#""cites":["{}","{}"],"#, b, a), format!(r#""cites":["{}","{}"],"#, a, a), r#""cites":["x"],"#.to_string(), format!(r#""cites":["{}/"],"#, a), format!(r#""cites":["{}/00"],"#, a), r#""cites":{},"#.to_string()] {
        let (r, id) = one(&bad);
        assert_eq!(r.move_answer(&id), MoveAnswer::Breaks(1), "{}", bad);
    }
    // A pointer is never required: a cite of a move that is not given, or of a promise id, changes no answer.
    let (r, id) = one(&format!(r#""cites":["{}","{}/3"],"#, a, b));
    assert_eq!(r.move_answer(&id), MoveAnswer::Stands { keys: Some(vec![]) });
}

#[test]
fn only_the_slh_dsa_spelling_says_yes() {
    let k = format!("slh-dsa-sha2-128s:{}", "d7".repeat(32));
    let sig = "00".repeat(7856);
    assert!(!verify_yes(&k, &sig, b""), "a wrong signature opens nothing");
    assert!(!verify_yes(&k.to_uppercase(), &sig, b""));
    assert!(!verify_yes(&format!("ed25519:{}", "d7".repeat(32)), &"00".repeat(64), b""));
    assert!(!verify_yes(&format!("slh-dsa-sha2-128s:{}", "d7".repeat(31)), &sig, b""));
}

// ---- small signed worlds

fn rd(blocks: &[&Vec<u8>]) -> Reader {
    Reader::new(blocks.iter().map(|b| b.as_slice()))
}

#[test]
fn one_batched_yes_is_each_keys_yes_to_every_move_it_covers() {
    let (bea, harry) = (k(1), k(2));
    let alone = lst(vec![way(&[(&bea.key, 1)], 1)]);
    let hold = lst(vec![way(&[(&harry.key, 1)], 1)]);
    let (m1, id1) = mv(vec![], vec![fresh("GBP", "5", &alone, &hold, &alone)], None);
    let p = format!("{}/0", id1);
    // harry takes it: terms way is bea's, so bea must say yes to m2
    let (m2, id2) = mv(vec![take(&p, &alone, 0, None)], vec![carry("GBP", "5", &[(&p, "5")], &alone, &hold, &alone)], None);
    let (m3, id3) = mv(vec![take(&p, &alone, 0, None)], vec![carry("GBP", "5", &[(&p, "5")], &alone, &lst(vec![way(&[("eve", 1)], 1)]), &alone)], None);
    let r = rd(&[&m1, &m2, &m3]);
    assert_eq!(r.move_answer(&id1), MoveAnswer::LacksYeses { ways: vec!["issuer:0".into()] });
    // one signature covers m1, m2 and m3
    let y = bea.yes(&[&id1, &id2, &id3]);
    let r = rd(&[&m1, &m2, &m3, &y]);
    assert_eq!(r.refused(), 0);
    for id in [&id1, &id2, &id3] {
        assert_eq!(r.move_answer(id), MoveAnswer::Stands { keys: None });
    }
    match r.promise_answer(&p, 10).unwrap() {
        PromiseAnswer::TakenTwice { takers, keys, .. } => {
            assert_eq!(takers.len(), 2);
            assert_eq!(keys, vec![bea.key.clone()]);
        }
        a => panic!("{:?}", a),
    }
    // a yes cut down to one entry still covers that entry; a repeat of the same signature counts once
    let cut = {
        let v: serde_json::Value = serde_json::from_slice(&y).unwrap();
        let mut v = v;
        v["moves"].as_object_mut().unwrap().retain(|k, _| *k == id2);
        v.to_string().into_bytes()
    };
    let r = rd(&[&m1, &m2, &m3, &cut, &y]);
    assert_eq!(r.refused(), 0);
    assert_eq!(r.move_answer(&id1), MoveAnswer::Stands { keys: None });
    let r = rd(&[&m1, &m2, &m3, &cut]);
    assert_eq!(r.move_answer(&id1), MoveAnswer::LacksYeses { ways: vec!["issuer:0".into()] });
    assert_eq!(r.move_answer(&id3), MoveAnswer::LacksYeses { ways: vec!["terms:".to_string() + &p] });
    assert_eq!(r.move_answer(&id2), MoveAnswer::Stands { keys: None });
}

#[test]
fn a_yes_of_another_key_or_with_a_forged_entry_covers_nothing() {
    let (bea, eve) = (k(1), k(3));
    let alone = lst(vec![way(&[(&bea.key, 1)], 1)]);
    let (m1, id1) = mv(vec![], vec![fresh("GBP", "5", &alone, &alone, &alone)], None);
    let y = eve.yes(&[&id1]);
    assert_eq!(rd(&[&m1, &y]).move_answer(&id1), MoveAnswer::LacksYeses { ways: vec!["issuer:0".into()] });
    // eve's signature under bea's key text does not verify
    let forged = String::from_utf8(y.clone()).unwrap().replace(&eve.key, &bea.key).into_bytes();
    // (the replaced key is out of order only if the page's order changes: "key" comes before "moves", so it is still canonical)
    let r = rd(&[&m1, &forged]);
    assert_eq!(r.refused(), 0);
    assert_eq!(r.move_answer(&id1), MoveAnswer::LacksYeses { ways: vec!["issuer:0".into()] });
}

#[test]
fn a_fact_adds_weight_but_never_meets_a_way_alone() {
    let (farm, lab) = (k(4), k(5));
    // the lab's reading m1, and a pot with a way: farm(1) + the lab's yes to m1 (1), reach 2; and a way with the fact alone
    let (r1, rid) = mv(vec![], vec![], Some(&says_hash(b"listeria no")));
    let tfarm = lst(vec![way_with(vec![("facts", o(vec![(&rid, o(vec![(&lab.key, n(1))]))]))], &[(&farm.key, 1)], 2, s("any"))]);
    let tfact = lst(vec![o(vec![("facts", o(vec![(&rid, o(vec![(&lab.key, n(5))]))])), ("reach", n(3)), ("to", s("any")), ("keys", o(vec![("nobody", n(1))]))])]);
    let bank = lst(vec![way(&[("bank", 1)], 1)]);
    let (m2, id2) = mv(vec![], vec![fresh("GBP", "9", &bank, &bank, &tfarm), fresh("GBP", "9", &bank, &bank, &tfact)], None);
    let (m3, id3) = mv(vec![take(&format!("{}/0", id2), &tfarm, 0, None)], vec![], None);
    let (m4, id4) = mv(vec![take(&format!("{}/1", id2), &tfact, 0, None)], vec![], None);
    let blocks = [&r1, &m2, &m3, &m4];
    let w = |p: &str| vec![format!("terms:{}", p)];
    let r = rd(&blocks);
    assert_eq!(r.move_answer(&id3), MoveAnswer::LacksYeses { ways: w(&format!("{}/0", id2)) });
    // farm says yes to m3, and the lab says yes to the reading r1 (not to m3): the fact is met
    let yf = farm.yes(&[&id3, &id4]);
    let r = rd(&[&r1, &m2, &m3, &m4, &yf]);
    assert_eq!(r.move_answer(&id3), MoveAnswer::LacksYeses { ways: w(&format!("{}/0", id2)) });
    let yl = lab.yes(&[&rid]);
    let r = rd(&[&r1, &m2, &m3, &m4, &yf, &yl]);
    assert_eq!(r.move_answer(&id3), MoveAnswer::Stands { keys: None });
    assert_eq!(r.move_answer(&rid), MoveAnswer::Stands { keys: Some(vec![lab.key.clone()]) });
    // a fact alone (weight 5 from the lab, reach 3, key "nobody" never says yes) meets nothing
    let ln = lab.yes(&[&rid, &id4]);
    let r = rd(&[&r1, &m2, &m3, &m4, &ln]);
    assert_eq!(r.move_answer(&id4), MoveAnswer::LacksYeses { ways: w(&format!("{}/1", id2)) });
    // the fact is the lab's yes to the id even when no move with that id is given
    let r = rd(&[&m2, &m3, &yf, &yl]);
    assert_eq!(r.move_answer(&id3), MoveAnswer::Stands { keys: None });
    assert_eq!(r.move_answer(&rid), MoveAnswer::Missing);
}

#[test]
fn holder_counts_when_a_way_of_the_holders_list_is_met() {
    let (harry, wick) = (k(6), k(7));
    let kt = lst(vec![o(vec![("holder", n(1)), ("keys", o(vec![(&wick.key, n(1))])), ("reach", n(2)), ("to", s("any"))])]);
    let hold = lst(vec![way(&[(&harry.key, 1)], 1)]);
    let me = lst(vec![way(&[("x", 1)], 1)]);
    let (m1, id1) = mv(vec![], vec![fresh("sacks", "10", &me, &hold, &kt)], None);
    let p = format!("{}/0", id1);
    let (m2, id2) = mv(vec![take(&p, &kt, 0, Some((&hold, 0)))], vec![carry("sacks", "10", &[(&p, "10")], &me, &hold, &kt)], None);
    let (m3, id3) = mv(vec![take(&p, &kt, 0, None)], vec![carry("sacks", "10", &[(&p, "10")], &me, &hold, &kt)], None); // holder show absent: left unsaid
    let ys = [harry.yes(&[&id2, &id3]), wick.yes(&[&id2, &id3])];
    let r = rd(&[&m1, &m2, &m3, &ys[1]]);
    assert_eq!(r.move_answer(&id2), MoveAnswer::LacksYeses { ways: vec![format!("holder:{}", p), format!("terms:{}", p)] });
    assert_eq!(r.move_answer(&id3), MoveAnswer::LacksYeses { ways: vec![format!("terms:{}", p)] });
    let r = rd(&[&m1, &m2, &m3, &ys[0], &ys[1]]);
    assert_eq!(r.move_answer(&id2), MoveAnswer::Stands { keys: None });
    assert_eq!(r.move_answer(&id3), MoveAnswer::LacksYeses { ways: vec![format!("terms:{}", p)] });
}

#[test]
fn a_fence_with_no_none_takes_all_and_goes_only_where_it_says() {
    let (jo, leo) = (k(8), k(9));
    let me = lst(vec![way(&[("x", 1)], 1)]);
    let to_leo = lst(vec![way(&[(&leo.key, 1)], 1)]);
    let eve = lst(vec![way(&[("eve", 1)], 1)]);
    let t = lst(vec![way_to(&[(&jo.key, 1)], 1, a(vec![to_leo.head()]))]);
    let (m1, id1) = mv(vec![], vec![fresh("GBP", "9", &me, &me, &t)], None);
    let p = format!("{}/0", id1);
    let sub = |h: &L, v: &str| mv(vec![take(&p, &t, 0, None)], vec![carry("GBP", v, &[(&p, v)], &me, h, &t)], None);
    let (ok, id_ok) = sub(&to_leo, "9");
    let (wrong, id_w) = sub(&eve, "9");
    let (part, id_p) = sub(&to_leo, "4");
    let y = jo.yes(&[&id_ok, &id_w, &id_p]);
    let r = rd(&[&m1, &ok, &wrong, &part, &y]);
    assert_eq!(r.move_answer(&id_ok), MoveAnswer::Stands { keys: None });
    assert_eq!(r.move_answer(&id_w), MoveAnswer::Breaks(6));
    assert_eq!(r.move_answer(&id_p), MoveAnswer::Breaks(6));
}

#[test]
fn junk_yes_blocks_and_repeated_bad_signatures_stay_cheap() {
    let key = format!("slh-dsa-sha2-128s:{}", "ab".repeat(32));
    let me = lst(vec![way(&[(&key, 1)], 1)]);
    let (m1, id1) = mv(vec![], vec![fresh("GBP", "1", &me, &me, &me)], None);
    let mut leaf = vec![0u8];
    leaf.extend_from_slice(id1.as_bytes());
    let root = hex_lower(&sha256(&leaf));
    let mut blocks: Vec<Vec<u8>> = vec![m1];
    for i in 0..1500u32 {
        // the same key's yes to the same id, each with its own wrong signature
        blocks.push(format!(r#"{{"count":1,"key":"{key}","moves":{{"{id1}":{{"index":0,"proof":[]}}}},"root":"{root}","signature":"{:0>15712}","type":"yes"}}"#, i).into_bytes());
    }
    let t = std::time::Instant::now();
    let r = Reader::new(blocks.iter().map(|b| b.as_slice()));
    assert_eq!(r.refused(), 0);
    assert_eq!(r.move_answer(&id1), MoveAnswer::LacksYeses { ways: vec!["issuer:0".into()] });
    assert_eq!(r.move_answer(&id1), MoveAnswer::LacksYeses { ways: vec!["issuer:0".into()] });
    // each distinct bad signature is verified once, never again
    assert!(t.elapsed() < std::time::Duration::from_secs(60), "{:?}", t.elapsed());
}
