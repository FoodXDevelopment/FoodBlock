//! A move and a yes, read from a canonical value into the shape the page gives them. A move that does not fit is `None`: rule 1 is broken. A yes that does not fit is `None`: the block is refused.
use crate::dec::Dec;
use crate::json::{canon, V};
use crate::sig::{hex_lower, sha256, unhex};

/// The limits of the Blocks paragraph. They are fixed: no option sets them.
pub const BLOCK_BYTES: usize = 65536;
pub const DEPTH: usize = 32;
pub const DECIMAL_DIGITS: usize = 40;

const MAXW: i64 = 2147483647;

#[derive(Clone, Debug, PartialEq)]
pub struct List {
    pub ways: u64,
    pub root: String,
}
#[derive(Clone, Debug, PartialEq)]
pub enum ToEntry {
    SelfList,
    None,
    List(List),
}
#[derive(Clone, Debug)]
pub enum To {
    Any,
    Only(Vec<ToEntry>),
}
#[derive(Clone, Debug)]
pub struct Way {
    pub keys: Vec<(String, u64)>,
    pub holder: Option<u64>,
    /// (move id, key, weight), one for each pair.
    pub facts: Vec<(String, String, u64)>,
    pub reach: u64,
    pub to: To,
    pub to_v: V,
    pub canon: Vec<u8>,
}
impl Way {
    pub fn fenced(&self) -> bool {
        !matches!(self.to, To::Any)
    }
    /// A fence with no "none" must take all of what it fences.
    pub fn has_none(&self) -> bool {
        matches!(&self.to, To::Only(es) if es.contains(&ToEntry::None))
    }
}
#[derive(Clone, Debug)]
pub struct Show {
    pub index: u64,
    pub proof: Vec<[u8; 32]>,
    pub way: Way,
}
#[derive(Clone, Debug)]
pub struct Promise {
    pub unit: String,
    pub value: Dec,
    pub value_text: String,
    pub issuer: List,
    pub terms: List,
    pub holder: List,
    /// `from`: the takes it draws from and the amount from each, in the order written (ascending by id).
    pub from: Option<Vec<(String, Dec)>>,
    /// `show`: a fresh promise's way of its issuer.
    pub show: Option<Show>,
}
#[derive(Clone, Debug)]
pub struct Take {
    pub pid: String,
    pub terms: Show,
    pub holder: Option<Show>,
}
#[derive(Clone, Debug)]
pub struct Move {
    pub takes: Vec<Take>,
    pub makes: Vec<Promise>,
}
/// A yes of the right shape: the ids its entries cover (index below `count`, proof opening to `root`).
pub struct Yes {
    pub key: String,
    pub root: String,
    pub count: u64,
    pub signature: String,
    pub covered: Vec<String>,
}

pub fn is_hex64(s: &str) -> bool {
    s.len() == 64 && crate::sig::lower_hex(s)
}

/// A promise id: a move id, `/`, and a place, a whole number from 0 to 2,147,483,647 in decimal with no sign and no leading zero.
pub fn split_pid(s: &str) -> Option<(&str, u64)> {
    let (m, p) = s.split_once('/')?;
    if !is_hex64(m) || p.is_empty() || p.len() > 10 || !p.bytes().all(|c| c.is_ascii_digit()) || (p.len() > 1 && p.starts_with('0')) {
        return None;
    }
    let n: u64 = p.parse().ok()?;
    (n <= 2_147_483_647).then_some((m, n))
}

fn exact<'a>(v: &'a V, req: &[&str], opt: &[&str]) -> Option<&'a [(String, V)]> {
    let V::Obj(o) = v else { return None };
    if o.iter().any(|(k, _)| !req.contains(&k.as_str()) && !opt.contains(&k.as_str())) {
        return None;
    }
    if req.iter().any(|r| !o.iter().any(|(k, _)| k == r)) {
        return None;
    }
    Some(o)
}
fn g<'a>(o: &'a [(String, V)], k: &str) -> Option<&'a V> {
    o.iter().find(|(a, _)| a == k).map(|(_, v)| v)
}
fn int(v: &V, lo: i64, hi: i64) -> Option<u64> {
    match v {
        V::Num(n) if *n >= lo && *n <= hi => Some(*n as u64),
        _ => None,
    }
}
fn text(v: &V) -> Option<&str> {
    v.as_str()
}
fn hex64(v: &V) -> Option<&str> {
    text(v).filter(|s| is_hex64(s))
}
fn hash32(v: &V) -> Option<[u8; 32]> {
    <[u8; 32]>::try_from(unhex(hex64(v)?)?.as_slice()).ok()
}

fn list(v: &V) -> Option<List> {
    let o = exact(v, &["ways", "root"], &[])?;
    Some(List { ways: int(g(o, "ways")?, 1, MAXW)?, root: hex64(g(o, "root")?)?.to_string() })
}

#[derive(Clone, Copy, PartialEq)]
pub enum Kind {
    Terms,
    Holder,
    Issuer,
}

/// A way, read in the place `kind` names: `holder` breaks rule 1 in a way of a holder or an issuer show, and facts in an issuer show.
pub fn way(v: &V, kind: Kind) -> Option<Way> {
    let o = exact(v, &["reach", "to"], &["keys", "holder", "facts"])?;
    let mut keys = Vec::new();
    if let Some(ks) = g(o, "keys") {
        let V::Obj(ks) = ks else { return None };
        if ks.is_empty() {
            return None;
        }
        for (k, w) in ks {
            if k.is_empty() {
                return None;
            }
            keys.push((k.clone(), int(w, 1, MAXW)?));
        }
    }
    let holder = match g(o, "holder") {
        Some(h) if kind == Kind::Terms => Some(int(h, 1, MAXW)?),
        Some(_) => return None,
        None => None,
    };
    if keys.is_empty() && holder.is_none() {
        return None;
    }
    let mut facts = Vec::new();
    if let Some(fs) = g(o, "facts") {
        let V::Obj(fs) = fs else { return None };
        if fs.is_empty() || kind == Kind::Issuer {
            return None;
        }
        for (id, ks) in fs {
            if !is_hex64(id) {
                return None;
            }
            let V::Obj(ks) = ks else { return None };
            if ks.is_empty() {
                return None;
            }
            for (k, w) in ks {
                if k.is_empty() {
                    return None;
                }
                facts.push((id.clone(), k.clone(), int(w, 1, MAXW)?));
            }
        }
    }
    let reach = int(g(o, "reach")?, 1, MAXW)?;
    let to_v = g(o, "to")?;
    let to = match to_v {
        V::Str(s) if s == "any" => To::Any,
        V::Arr(a) => {
            let mut es: Vec<ToEntry> = Vec::new();
            for e in a {
                let e = match e {
                    V::Str(s) if s == "self" => ToEntry::SelfList,
                    V::Str(s) if s == "none" => ToEntry::None,
                    V::Obj(_) => ToEntry::List(list(e)?),
                    _ => return None,
                };
                if es.contains(&e) {
                    return None;
                }
                es.push(e);
            }
            To::Only(es)
        }
        _ => return None,
    };
    let mut c = Vec::new();
    canon(v, &mut c);
    Some(Way { keys, holder, facts, reach, to, to_v: to_v.clone(), canon: c })
}

fn show(v: &V, kind: Kind) -> Option<Show> {
    let o = exact(v, &["index", "proof", "way"], &[])?;
    let index = int(g(o, "index")?, 0, MAXW)?;
    let V::Arr(ps) = g(o, "proof")? else { return None };
    let proof = ps.iter().map(hash32).collect::<Option<Vec<_>>>()?;
    Some(Show { index, proof, way: way(g(o, "way")?, kind)? })
}

fn promise(v: &V) -> Option<Promise> {
    let o = exact(v, &["amount", "holder", "issuer", "terms"], &["from", "show"])?;
    if g(o, "from").is_some() == g(o, "show").is_some() {
        return None; // one of them, never both and never neither
    }
    let from = match g(o, "from") {
        Some(V::Obj(f)) if !f.is_empty() => {
            let mut out = Vec::new();
            for (k, x) in f {
                split_pid(k)?;
                out.push((k.clone(), Dec::parse(text(x)?, DECIMAL_DIGITS)?));
            }
            Some(out)
        }
        Some(_) => return None,
        None => None,
    };
    let show = match g(o, "show") {
        Some(s) => Some(show(s, Kind::Issuer)?),
        None => None,
    };
    let a = exact(g(o, "amount")?, &["unit", "value"], &[])?;
    let unit = text(g(a, "unit")?).filter(|s| !s.is_empty())?.to_string();
    let value_text = text(g(a, "value")?)?.to_string();
    let value = Dec::parse(&value_text, DECIMAL_DIGITS)?;
    Some(Promise { unit, value, value_text, issuer: list(g(o, "issuer")?)?, terms: list(g(o, "terms")?)?, holder: list(g(o, "holder")?)?, from, show })
}

/// A move: exactly `type` and, each only when it is not empty, `takes`, `cites`, `makes` and `says`.
pub fn parse_move(v: &V) -> Option<Move> {
    let o = exact(v, &["type"], &["takes", "cites", "makes", "says"])?;
    if text(g(o, "type")?) != Some("move") {
        return None;
    }
    let mut takes = Vec::new();
    if let Some(t) = g(o, "takes") {
        let V::Obj(t) = t else { return None };
        if t.is_empty() {
            return None;
        }
        for (pid, e) in t {
            split_pid(pid)?;
            let eo = exact(e, &["terms"], &["holder"])?;
            let terms = show(g(eo, "terms")?, Kind::Terms)?;
            let holder = match g(eo, "holder") {
                Some(h) => Some(show(h, Kind::Holder)?),
                None => None,
            };
            takes.push(Take { pid: pid.clone(), terms, holder });
        }
    }
    if let Some(c) = g(o, "cites") {
        // Each a move id or a promise id, in ascending order of its UTF-8 bytes, without repeat, and not empty. Only their spelling is checked.
        let V::Arr(a) = c else { return None };
        if a.is_empty() {
            return None;
        }
        let mut last: Option<&str> = None;
        for x in a {
            let s = text(x).filter(|s| is_hex64(s) || split_pid(s).is_some())?;
            if last.map_or(false, |l| l.as_bytes() >= s.as_bytes()) {
                return None;
            }
            last = Some(s);
        }
    }
    let mut makes = Vec::new();
    if let Some(m) = g(o, "makes") {
        let V::Arr(m) = m else { return None };
        if m.is_empty() {
            return None;
        }
        makes = m.iter().map(promise).collect::<Option<Vec<_>>>()?;
    }
    if let Some(s) = g(o, "says") {
        hex64(s)?;
    }
    Some(Move { takes, makes })
}

/// A yes: exactly `{type, key, root, count, moves, signature}`. An entry that covers nothing is kept out of `covered`; an entry of the wrong shape makes the whole block of the wrong shape.
pub fn parse_yes(v: &V) -> Option<Yes> {
    let o = exact(v, &["type", "key", "root", "count", "moves", "signature"], &[])?;
    if text(g(o, "type")?) != Some("yes") {
        return None;
    }
    let key = text(g(o, "key")?)?.to_string();
    if key.is_empty() {
        return None;
    }
    let signature = text(g(o, "signature")?)?.to_string();
    let root = hex64(g(o, "root")?)?.to_string();
    let count = int(g(o, "count")?, 1, MAXW)?;
    let V::Obj(ms) = g(o, "moves")? else { return None };
    let mut covered = Vec::new();
    for (id, e) in ms {
        if !is_hex64(id) {
            return None;
        }
        let eo = exact(e, &["index", "proof"], &[])?;
        let index = int(g(eo, "index")?, 0, MAXW)?;
        let V::Arr(ps) = g(eo, "proof")? else { return None };
        let proof = ps.iter().map(hash32).collect::<Option<Vec<_>>>()?;
        if index < count && merkle_open(leaf(id.as_bytes()), index, count, &proof, &root) {
            covered.push(id.clone());
        }
    }
    Some(Yes { key, root, count, signature, covered })
}

/// The leaf of an item: SHA-256 of the byte 00 and then its bytes.
pub fn leaf(item: &[u8]) -> [u8; 32] {
    let mut x = vec![0u8];
    x.extend_from_slice(item);
    sha256(&x)
}
pub fn node(a: &[u8; 32], b: &[u8; 32]) -> [u8; 32] {
    let mut x = vec![1u8];
    x.extend_from_slice(a);
    x.extend_from_slice(b);
    sha256(&x)
}

/// The Merkle rule: start with the leaf, width `n` and index `i`; while the width is above 1, an odd `i` takes the next sibling as the left, else if `i + 1` is below the width it takes it as the right, else none;
/// then `i` halves down and the width halves up. The proof must be used up exactly, and the hash must be the root.
pub fn merkle_open(leaf: [u8; 32], index: u64, ways: u64, proof: &[[u8; 32]], root: &str) -> bool {
    let (mut h, mut i, mut width) = (leaf, index, ways);
    let mut it = proof.iter();
    while width > 1 {
        if i % 2 == 1 {
            let Some(sib) = it.next() else { return false };
            h = node(sib, &h);
        } else if i + 1 < width {
            let Some(sib) = it.next() else { return false };
            h = node(&h, sib);
        }
        i /= 2;
        width = (width + 1) / 2;
    }
    it.next().is_none() && hex_lower(&h) == root
}

/// Does the show open to the list: index below `ways`, and the proof used up exactly to reach `root`?
pub fn opens(s: &Show, l: &List) -> bool {
    s.index < l.ways && merkle_open(leaf(&s.way.canon), s.index, l.ways, &s.proof, &l.root)
}
