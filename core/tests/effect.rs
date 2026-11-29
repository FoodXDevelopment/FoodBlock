//! `effect(move, blocks, mine)` over hand-built blocks. Nothing here is signed: effect reads shapes and arithmetic only.
mod common;
use common::*;
use foodblock_core::*;

fn row(promise: &str, unit: &str, value: &str, issuer: &L, terms: &L, holder: &L) -> V {
    o(vec![("promise", s(promise)), ("unit", s(unit)), ("value", s(value)), ("issuer", issuer.head()), ("terms", terms.head()), ("holder", holder.head())])
}
fn list_of(l: &L) -> List {
    List { ways: l.ways.len() as u64, root: l.root.clone() }
}
fn field(r: &V, k: &str) -> V {
    r.get(k).unwrap().clone()
}
/// A key that can say yes: the scheme and 64 lowercase hex.
fn key(c: char) -> String {
    format!("slh-dsa-sha2-128s:{}", c.to_string().repeat(64))
}
fn none() -> std::iter::Empty<Vec<u8>> {
    std::iter::empty()
}

#[test]
fn leaves_arrives_owes_others_and_ways() {
    let (bea, ola, ben, eve_k) = (key('b'), key('c'), key('d'), key('e'));
    let bank = lst(vec![way(&[(&ben, 1)], 1)]);
    let hold = lst(vec![way(&[(&bea, 1)], 1), way(&[(&key('f'), 1)], 1)]);
    let terms = lst(vec![way(&[(&bea, 1), (&ola, 1)], 2)]);
    let (m1, id1) = mv(vec![], vec![fresh("GBP", "10", &bank, &hold, &terms)], None);
    let p = format!("{}/0", id1);
    let mine = lst(vec![way(&[(&bea, 1)], 1)]);
    let mine_issuer = lst(vec![way(&[(&bea, 1)], 1), way(&[(&key('a'), 1)], 1)]);
    let eve = lst(vec![way(&[(&eve_k, 1)], 1)]);
    let (x, idx) = mv(
        vec![take(&p, &terms, 0, None)],
        vec![
            carry("GBP", "6", &[(&p, "6")], &bank, &hold, &terms), // to the holder list of a take that has me
            carry("GBP", "4", &[(&p, "4")], &bank, &eve, &terms),  // to eve
            fresh("GBP", "3", &mine_issuer, &mine, &eve),           // owed by me, and arriving: its holder is the one way list of my key
        ],
        None,
    );
    let pid = |i: usize| format!("{}/{}", idx, i);
    let keys = |ks: &[&String]| ks.iter().map(|k| k.to_string()).collect::<Vec<_>>();
    // only her key: the holder list of a take that names her is NOT hers; only her own one way list arrives
    let r = effect(&x, [m1.as_slice()], &keys(&[&bea]), &[]).unwrap();
    assert_eq!(field(&r, "move"), s(&idx));
    assert_eq!(field(&r, "leaves"), a(vec![row(&p, "GBP", "10", &bank, &terms, &hold)]));
    assert_eq!(field(&r, "arrives"), a(vec![row(&pid(2), "GBP", "3", &mine_issuer, &eve, &mine)]));
    assert_eq!(field(&r, "others"), a(vec![row(&pid(0), "GBP", "6", &bank, &terms, &hold), row(&pid(1), "GBP", "4", &bank, &terms, &eve)]));
    assert_eq!(field(&r, "owes"), a(vec![row(&pid(2), "GBP", "3", &mine_issuer, &eve, &mine)]));
    assert!(r.get("says").is_none());
    assert_eq!(
        field(&r, "ways"),
        a(vec![
            o(vec![("alone", V::Bool(false)), ("others", a(vec![])), ("to", s("any")), ("use", s("issuer:2"))]),
            o(vec![("alone", V::Bool(false)), ("others", a(vec![s(&ola)])), ("to", s("any")), ("use", s(&format!("terms:{}", p)))]),
        ])
    );
    // she names the holder list as hers: now it arrives
    let r = effect(&x, [m1.as_slice()], &keys(&[&ola]), &[list_of(&hold)]).unwrap();
    assert_eq!(field(&r, "leaves"), a(vec![row(&p, "GBP", "10", &bank, &terms, &hold)]));
    assert_eq!(field(&r, "arrives"), a(vec![row(&pid(0), "GBP", "6", &bank, &terms, &hold)]));
    assert_eq!(field(&r, "owes"), a(vec![]));
    // a stranger: nothing at all arrives or leaves; everything made is in others
    let r = effect(&x, [m1.as_slice()], &keys(&[&key('9')]), &[]).unwrap();
    assert_eq!((field(&r, "leaves"), field(&r, "arrives"), field(&r, "owes")), (a(vec![]), a(vec![]), a(vec![])));
    let V::Arr(oth) = field(&r, "others") else { panic!() };
    assert_eq!(oth.len(), 3);
    // with the maker not among the blocks the take is missing
    let r = effect(&x, none(), &keys(&[&bea]), &[]).unwrap();
    assert_eq!(field(&r, "leaves"), a(vec![o(vec![("missing", V::Bool(true)), ("promise", s(&p))])]));
}

#[test]
fn a_way_is_alone_when_the_others_the_holder_and_the_facts_reach_without_me() {
    let id = "1".repeat(64);
    let (me_k, a_k, lab_k) = (key('1'), key('2'), key('3'));
    let me = me_k.as_str();
    let fact = |w: i64| o(vec![(&id, o(vec![(lab_k.as_str(), n(w))]))]);
    let t = lst(vec![
        way(&[(me, 1), (&a_k, 2)], 2),                                                                                          // a alone reaches
        way(&[(me, 1), (&a_k, 1)], 2),                                                                                          // not alone
        o(vec![("holder", n(1)), ("keys", o(vec![(me, n(1))])), ("reach", n(1)), ("to", s("any"))]),                           // holder alone reaches
        o(vec![("facts", fact(3)), ("keys", o(vec![(me, n(1))])), ("reach", n(2)), ("to", s("any"))]),                         // a fact alone is not enough: no other key and no holder
        o(vec![("facts", fact(3)), ("keys", o(vec![(me, n(1)), (&a_k, n(1))])), ("reach", n(4)), ("to", a(vec![s("self"), s("none")]))]), // a and the fact reach
    ]);
    let hold = lst(vec![way(&[(me, 1)], 1)]);
    let (m1, id1) = mv(vec![], vec![fresh("GBP", "9", &hold, &hold, &t)], None);
    let p = format!("{}/0", id1);
    for (i, want) in [(0, true), (1, false), (2, true), (3, false), (4, true)] {
        let (x, _) = mv(vec![take(&p, &t, i, None)], vec![], None);
        let r = effect(&x, [m1.as_slice()], &[me.to_string()], &[]).unwrap();
        let V::Arr(w) = field(&r, "ways") else { panic!() };
        assert_eq!(w.len(), 1);
        assert_eq!(w[0].get("alone"), Some(&V::Bool(want)), "way {}", i);
        if i == 4 {
            assert_eq!(w[0].get("to"), Some(&a(vec![s("self"), s("none")])));
        }
    }
}

#[test]
fn bytes_that_are_not_a_move_fail() {
    assert!(effect(b"{", none(), &[], &[]).is_none());
    assert!(effect(br#"{"type":"yes"}"#, none(), &[], &[]).is_none());
    assert!(effect(br#"{"extra":1,"type":"move"}"#, none(), &[], &[]).is_none());
    assert!(effect(br#"{"type": "move"}"#, none(), &[], &[]).is_none());
    // a reading is a move: nothing leaves, arrives or is owed
    let r = effect(br#"{"type":"move"}"#, none(), &["k".to_string()], &[]).unwrap();
    assert_eq!(field(&r, "leaves"), a(vec![]));
    assert_eq!(field(&r, "others"), a(vec![]));
}
