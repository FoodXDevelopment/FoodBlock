//! Hand-built blocks for the tests: values of the page, lists with proofs, moves, and yes blocks signed with the writer.
#![allow(dead_code)]
use foodblock_core::write::{keygen, list, write_move, yes_block};
use foodblock_core::V;

pub fn s(x: &str) -> V {
    V::Str(x.into())
}
pub fn n(i: i64) -> V {
    V::Num(i)
}
pub fn o(m: Vec<(&str, V)>) -> V {
    V::Obj(m.into_iter().map(|(k, v)| (k.to_string(), v)).collect())
}
pub fn a(v: Vec<V>) -> V {
    V::Arr(v)
}

/// A way of keys with weights, open (`to` "any").
pub fn way(keys: &[(&str, i64)], reach: i64) -> V {
    way_to(keys, reach, s("any"))
}
pub fn way_to(keys: &[(&str, i64)], reach: i64, to: V) -> V {
    o(vec![("keys", o(keys.iter().map(|(k, w)| (*k, n(*w))).collect())), ("reach", n(reach)), ("to", to)])
}
pub fn way_with(extra: Vec<(&str, V)>, keys: &[(&str, i64)], reach: i64, to: V) -> V {
    let mut m = vec![("reach", n(reach)), ("to", to)];
    if !keys.is_empty() {
        m.push(("keys", o(keys.iter().map(|(k, w)| (*k, n(*w))).collect())));
    }
    m.extend(extra);
    o(m)
}

pub struct L {
    pub ways: Vec<V>,
    pub root: String,
    pub proofs: Vec<Vec<String>>,
}
pub fn lst(ways: Vec<V>) -> L {
    let (root, proofs) = list(&ways).unwrap();
    L { ways, root, proofs }
}
impl L {
    pub fn head(&self) -> V {
        o(vec![("ways", n(self.ways.len() as i64)), ("root", s(&self.root))])
    }
    pub fn show(&self, i: usize) -> V {
        o(vec![("index", n(i as i64)), ("proof", a(self.proofs[i].iter().map(|p| s(p)).collect())), ("way", self.ways[i].clone())])
    }
}

pub fn fresh(unit: &str, value: &str, issuer: &L, holder: &L, terms: &L) -> V {
    o(vec![("amount", o(vec![("unit", s(unit)), ("value", s(value))])), ("holder", holder.head()), ("issuer", issuer.head()), ("show", issuer.show(0)), ("terms", terms.head())])
}
pub fn carry(unit: &str, value: &str, from: &[(&str, &str)], issuer: &L, holder: &L, terms: &L) -> V {
    o(vec![("amount", o(vec![("unit", s(unit)), ("value", s(value))])), ("from", o(from.iter().map(|(p, x)| (*p, s(x))).collect())), ("holder", holder.head()), ("issuer", issuer.head()), ("terms", terms.head())])
}
/// A take of promise `pid` through way `ti` of `terms`, and way `hi` of `holder` when given.
pub fn take(pid: &str, terms: &L, ti: usize, holder: Option<(&L, usize)>) -> (String, V) {
    let mut e = vec![("terms", terms.show(ti))];
    if let Some((h, hi)) = holder {
        e.push(("holder", h.show(hi)));
    }
    (pid.to_string(), o(e))
}

/// A move block and its id.
pub fn mv(takes: Vec<(String, V)>, makes: Vec<V>, says: Option<&str>) -> (Vec<u8>, String) {
    let mut m = vec![("type", s("move"))];
    if !takes.is_empty() {
        m.push(("takes", V::Obj(takes)));
    }
    if !makes.is_empty() {
        m.push(("makes", V::Arr(makes)));
    }
    if let Some(x) = says {
        m.push(("says", s(x)));
    }
    write_move(&o(m)).unwrap()
}

pub struct K {
    pub key: String,
    pub secret: String,
}
pub fn k(seed: u8) -> K {
    let (key, secret) = keygen(&[seed; 48]).unwrap();
    K { key, secret }
}
impl K {
    pub fn yes(&self, ids: &[&str]) -> Vec<u8> {
        let ids: Vec<String> = ids.iter().map(|i| i.to_string()).collect();
        yes_block(&self.secret, &ids, &[9u8; 16]).unwrap()
    }
}
