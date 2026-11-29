//! `effect(move, blocks, mine)`: pure arithmetic for a signer to read before she signs (the page's reader section). It judges nothing.
use crate::json::{self, canon, V};
use crate::model::{leaf, parse_move, List, Way, BLOCK_BYTES, DEPTH};
use crate::reader::Reader;
use crate::sig::{hex_lower, key_can_say_yes, sha256};
use std::collections::BTreeSet;

fn s(x: &str) -> V {
    V::Str(x.to_string())
}
fn obj(m: Vec<(&str, V)>) -> V {
    V::Obj(m.into_iter().map(|(k, v)| (k.to_string(), v)).collect())
}
fn texts<'a>(x: impl IntoIterator<Item = &'a String>) -> V {
    V::Arr(x.into_iter().map(|t| s(t)).collect())
}
fn by_bytes(a: &V, b: &V, field: &str) -> std::cmp::Ordering {
    let f = |v: &V| v.get(field).and_then(V::as_str).unwrap_or("").as_bytes().to_vec();
    f(a).cmp(&f(b))
}

/// The list of the one way `{keys: {<key>: 1}, reach: 1, to: "any"}`.
fn key_list(key: &str) -> List {
    let w = obj(vec![("keys", obj(vec![(key, V::Num(1))])), ("reach", V::Num(1)), ("to", s("any"))]);
    let mut c = Vec::new();
    canon(&w, &mut c);
    List { ways: 1, root: hex_lower(&leaf(&c)) }
}

/// `None` when the bytes are not a move of the page's shape (canonical, within the block limits, rule 1 kept). Otherwise `{move, says?, leaves, arrives, owes, others, ways}`.
/// `mine_keys` are her keys, `mine_holders` the holder lists she knows to be hers; nothing else is hers.
pub fn effect<B: AsRef<[u8]>>(move_bytes: &[u8], blocks: impl IntoIterator<Item = B>, mine_keys: &[String], mine_holders: &[List]) -> Option<V> {
    if move_bytes.len() > BLOCK_BYTES {
        return None;
    }
    let v = json::parse(move_bytes, DEPTH)?;
    if v.get("type").and_then(V::as_str) != Some("move") {
        return None;
    }
    let mv = parse_move(&v)?;
    let id = hex_lower(&sha256(move_bytes));
    let reader = Reader::new(blocks);
    let mine: BTreeSet<&str> = mine_keys.iter().map(|k| k.as_str()).filter(|k| !k.is_empty()).collect();
    let has_me = |w: &Way| w.keys.iter().any(|(k, _)| mine.contains(k.as_str()));
    let list_v = |l: &List| obj(vec![("ways", V::Num(l.ways as i64)), ("root", s(&l.root))]);
    let entry = |pid: &str, unit: &str, value: &str, issuer: &List, terms: &List, holder: &List| {
        obj(vec![("promise", s(pid)), ("unit", s(unit)), ("value", s(value)), ("issuer", list_v(issuer)), ("terms", list_v(terms)), ("holder", list_v(holder))])
    };

    let mut leaves = Vec::new();
    for t in &mv.takes {
        if !(has_me(&t.terms.way) || t.holder.as_ref().map_or(false, |h| has_me(&h.way))) {
            continue;
        }
        match reader.maker_promise(&t.pid) {
            Some(p) => leaves.push(entry(&t.pid, &p.unit, &p.value_text, &p.issuer, &p.terms, &p.holder)),
            None => leaves.push(obj(vec![("missing", V::Bool(true)), ("promise", s(&t.pid))])),
        }
    }
    let my_lists: Vec<List> = mine.iter().map(|k| key_list(k)).chain(mine_holders.iter().cloned()).collect();
    let (mut arrives, mut owes, mut others) = (Vec::new(), Vec::new(), Vec::new());
    for (i, m) in mv.makes.iter().enumerate() {
        let pid = format!("{}/{}", id, i);
        let e = entry(&pid, &m.unit, &m.value_text, &m.issuer, &m.terms, &m.holder);
        if my_lists.contains(&m.holder) {
            arrives.push(e.clone());
        } else {
            others.push(e.clone());
        }
        if m.show.as_ref().map_or(false, |sh| has_me(&sh.way)) {
            owes.push(e);
        }
    }
    let way_row = |use_: String, w: &Way| {
        let others: BTreeSet<String> = w.keys.iter().filter(|(k, _)| !mine.contains(k.as_str())).map(|(k, _)| k.clone()).collect();
        let k: u64 = w.keys.iter().filter(|(k, _)| !mine.contains(k.as_str()) && key_can_say_yes(k)).map(|(_, x)| *x).sum();
        let h = w.holder.unwrap_or(0);
        let f: u64 = w.facts.iter().map(|(_, _, x)| *x).sum();
        let alone = k + h + f >= w.reach && (k > 0 || h > 0);
        obj(vec![("alone", V::Bool(alone)), ("others", texts(&others)), ("to", w.to_v.clone()), ("use", s(&use_))])
    };
    let mut ways = Vec::new();
    for t in &mv.takes {
        ways.push(way_row(format!("terms:{}", t.pid), &t.terms.way));
        if let Some(h) = &t.holder {
            ways.push(way_row(format!("holder:{}", t.pid), &h.way));
        }
    }
    for (i, m) in mv.makes.iter().enumerate() {
        if let Some(sh) = &m.show {
            ways.push(way_row(format!("issuer:{}", i), &sh.way));
        }
    }
    leaves.sort_by(|a, b| by_bytes(a, b, "promise"));
    arrives.sort_by(|a, b| by_bytes(a, b, "promise"));
    owes.sort_by(|a, b| by_bytes(a, b, "promise"));
    others.sort_by(|a, b| by_bytes(a, b, "promise"));
    ways.sort_by(|a, b| by_bytes(a, b, "use"));
    let mut out = vec![("arrives", V::Arr(arrives)), ("leaves", V::Arr(leaves)), ("move", s(&id)), ("others", V::Arr(others)), ("owes", V::Arr(owes)), ("ways", V::Arr(ways))];
    if let Some(sy) = v.get("says") {
        out.push(("says", sy.clone()));
    }
    Some(obj(out))
}
