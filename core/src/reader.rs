//! The reader of core.md: blocks in, the page's answers out. Every check reads only the blocks given and stops at the bound.
use crate::dec::Dec;
use crate::json::{self, V};
use crate::model::{is_hex64, opens, parse_move, parse_yes, split_pid, Move, Promise, To, ToEntry, Way, BLOCK_BYTES, DEPTH};
use crate::sig::{hex_lower, sha256, verify_yes, can_verify, yes_message};
use std::cell::{Cell, RefCell};
use std::cmp::Ordering;
use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::rc::Rc;

#[derive(Clone, Debug, PartialEq)]
pub struct Conflict {
    pub promise: String,
    pub takers: Vec<String>,
    pub keys: Vec<String>,
}
#[derive(Clone, Debug, PartialEq)]
pub enum PromiseAnswer {
    NoSuchPromise,
    PastTheBound,
    Incomplete(Vec<String>),
    NoTaker { conflicts: Vec<Conflict> },
    Taken { takers: Vec<String>, conflicts: Vec<Conflict> },
    TakenTwice { takers: Vec<String>, keys: Vec<String>, conflicts: Vec<Conflict> },
}
#[derive(Clone, Debug, PartialEq)]
pub enum MoveAnswer {
    Missing,
    Breaks(u8),
    LacksMakers { makers: Vec<String> },
    LacksYeses { ways: Vec<String> },
    Stands { keys: Option<Vec<String>> },
}

#[derive(Clone, Debug, PartialEq)]
enum Status {
    Missing,
    Breaks(u8),
    LacksMakers(Vec<String>),
    LacksYeses(Vec<String>),
    Stands,
}

/// One distinct `(key, root, count, signature)`: verified at most once, when first asked.
struct Group {
    key: String,
    root: String,
    count: u64,
    signature: String,
    ok: Cell<Option<bool>>,
}

pub struct Reader {
    /// None: rule 1 is broken
    moves: HashMap<String, Option<Move>>,
    groups: Vec<Group>,
    /// id -> key -> the groups of that key that cover the id by their Merkle entries (not yet verified).
    covers: HashMap<String, BTreeMap<String, Vec<usize>>>,
    taken_by: HashMap<String, Vec<String>>,
    refused: usize,
    status: RefCell<HashMap<String, Rc<Status>>>,
    said: RefCell<HashMap<(String, String), bool>>,
}

fn sorted(s: impl IntoIterator<Item = String>) -> Vec<String> {
    s.into_iter().collect::<BTreeSet<_>>().into_iter().collect()
}

impl Reader {
    pub fn new<B: AsRef<[u8]>>(blocks: impl IntoIterator<Item = B>) -> Reader {
        let mut r = Reader {
            moves: HashMap::new(),
            groups: Vec::new(),
            covers: HashMap::new(),
            taken_by: HashMap::new(),
            refused: 0,
            status: RefCell::new(HashMap::new()),
            said: RefCell::new(HashMap::new()),
        };
        let mut group_ix: HashMap<(String, String, u64, String), usize> = HashMap::new();
        let mut seen: HashSet<(usize, String)> = HashSet::new();
        for b in blocks {
            if !r.load(b.as_ref(), &mut group_ix, &mut seen) {
                r.refused += 1;
            }
        }
        let mut idx: HashMap<String, Vec<String>> = HashMap::new();
        for (id, rec) in &r.moves {
            if let Some(mv) = rec {
                for t in &mv.takes {
                    idx.entry(t.pid.clone()).or_default().push(id.clone());
                }
            }
        }
        r.taken_by = idx;
        r
    }

    /// A reader that was given `n` blocks and read none: all of them are refused (a caller that will not walk a huge or sparse list says so here).
    pub fn all_refused(n: usize) -> Reader {
        let mut r = Reader::new(std::iter::empty::<Vec<u8>>());
        r.refused = n;
        r
    }

    /// False when the block is refused. Every block has one limit: 65,536 bytes and 32 levels. The parser takes canonical bytes only.
    /// A block is a move or a yes by its `type` text; any other text, no type, and a yes of a wrong shape, are refused.
    fn load(&mut self, bytes: &[u8], group_ix: &mut HashMap<(String, String, u64, String), usize>, seen: &mut HashSet<(usize, String)>) -> bool {
        if bytes.len() > BLOCK_BYTES {
            return false;
        }
        let Some(v) = json::parse(bytes, DEPTH) else { return false };
        let Some(V::Str(t)) = v.get("type") else { return false };
        match t.as_str() {
            "move" => {
                let id = hex_lower(&sha256(bytes));
                self.moves.entry(id).or_insert_with(|| parse_move(&v));
                true
            }
            "yes" => {
                let Some(y) = parse_yes(&v) else { return false };
                // A yes that can never verify, or covers nothing, changes no answer.
                if y.covered.is_empty() || !can_verify(&y.key, &y.signature) {
                    return true;
                }
                let gi = *group_ix.entry((y.key.clone(), y.root.clone(), y.count, y.signature.clone())).or_insert_with(|| {
                    self.groups.push(Group { key: y.key.clone(), root: y.root.clone(), count: y.count, signature: y.signature.clone(), ok: Cell::new(None) });
                    self.groups.len() - 1
                });
                for id in y.covered {
                    if seen.insert((gi, id.clone())) {
                        self.covers.entry(id).or_default().entry(y.key.clone()).or_default().push(gi);
                    }
                }
                true
            }
            _ => false,
        }
    }

    /// The ids of the moves read, ascending.
    pub fn ids(&self) -> Vec<String> {
        sorted(self.moves.keys().cloned())
    }
    pub fn refused(&self) -> usize {
        self.refused
    }

    fn group_ok(&self, gi: usize) -> bool {
        let g = &self.groups[gi];
        if let Some(b) = g.ok.get() {
            return b;
        }
        let b = verify_yes(&g.key, &g.signature, &yes_message(&g.root, g.count));
        g.ok.set(Some(b));
        b
    }

    /// Has `key` said yes to `id`: a yes of that key that verifies covers it.
    pub(crate) fn said(&self, id: &str, key: &str) -> bool {
        let memo = (id.to_string(), key.to_string());
        if let Some(b) = self.said.borrow().get(&memo) {
            return *b;
        }
        let b = self.covers.get(id).and_then(|m| m.get(key)).map_or(false, |gs| gs.iter().any(|&gi| self.group_ok(gi)));
        self.said.borrow_mut().insert(memo, b);
        b
    }

    /// Every key that has said yes to `id`, ascending.
    fn signers(&self, id: &str) -> Vec<String> {
        self.covers.get(id).into_iter().flat_map(|m| m.keys()).filter(|k| self.said(id, k)).cloned().collect()
    }

    /// The promise a take names, when its maker is read, passes rule 1 and has that place.
    pub(crate) fn maker_promise(&self, t: &str) -> Option<&Promise> {
        let (m, p) = split_pid(t)?;
        self.moves.get(m)?.as_ref()?.makes.get(usize::try_from(p).ok()?)
    }

    fn status(&self, id: &str) -> Rc<Status> {
        if let Some(s) = self.status.borrow().get(id) {
            return s.clone();
        }
        let s = Rc::new(self.compute_status(id));
        self.status.borrow_mut().insert(id.to_string(), s.clone());
        s
    }

    fn compute_status(&self, id: &str) -> Status {
        let mv = match self.moves.get(id) {
            None => return Status::Missing,
            Some(None) => return Status::Breaks(1),
            Some(Some(m)) => m,
        };
        // Rule 2 and the makers. Cites are pointers: never read here.
        let (mut broken, mut lacking) = (false, BTreeSet::new());
        for t in &mv.takes {
            let Some((m, p)) = split_pid(&t.pid) else { continue }; // parse_move checked the spelling
            match self.moves.get(m) {
                None => {
                    lacking.insert(m.to_string());
                }
                Some(None) => broken = true,
                Some(Some(mm)) => {
                    if usize::try_from(p).map_or(true, |p| p >= mm.makes.len()) {
                        broken = true
                    }
                }
            }
        }
        if broken {
            return Status::Breaks(2);
        }
        if !lacking.is_empty() {
            return Status::LacksMakers(lacking.into_iter().collect());
        }
        let tp: Vec<&Promise> = mv.takes.iter().filter_map(|t| self.maker_promise(&t.pid)).collect();
        // Rules 3 to 6, the lowest, over all takes before any yes.
        let f3 = mv.takes.iter().enumerate().any(|(i, t)| !opens(&t.terms, &tp[i].terms) || t.holder.as_ref().map_or(false, |h| t.terms.way.holder.is_none() || !opens(h, &tp[i].holder)));
        if f3 {
            return Status::Breaks(3);
        }
        let f4 = mv.makes.iter().any(|m| m.show.as_ref().map_or(false, |s| !opens(s, &m.issuer) || s.way.fenced()));
        if f4 {
            return Status::Breaks(4);
        }
        if Self::rule5(mv, &tp) {
            return Status::Breaks(5);
        }
        if Self::rule6(mv, &tp) {
            return Status::Breaks(6);
        }
        // Yeses. A way is met when the weights of what said yes reach `reach`, and at least one is a key that said yes to this move or `holder`, never a fact alone.
        let met = |w: &Way, holder: bool| -> bool {
            let (mut sum, mut anchored) = (0u64, false);
            for (k, x) in &w.keys {
                if self.said(id, k) {
                    sum += *x;
                    anchored = true;
                }
            }
            if let (true, Some(h)) = (holder, w.holder) {
                sum += h;
                anchored = true;
            }
            for (fid, fk, x) in &w.facts {
                if self.said(fid, fk) {
                    sum += *x;
                }
            }
            anchored && sum >= w.reach
        };
        let mut ways = BTreeSet::new();
        for t in &mv.takes {
            let hm = t.holder.as_ref().map(|h| met(&h.way, false));
            if hm == Some(false) {
                ways.insert(format!("holder:{}", t.pid));
            }
            if !met(&t.terms.way, hm == Some(true)) {
                ways.insert(format!("terms:{}", t.pid));
            }
        }
        for (pl, m) in mv.makes.iter().enumerate() {
            if let Some(s) = &m.show {
                if !met(&s.way, false) {
                    ways.insert(format!("issuer:{}", pl));
                }
            }
        }
        if ways.is_empty() {
            Status::Stands
        } else {
            Status::LacksYeses(ways.into_iter().collect())
        }
    }

    /// True when rule 5 is broken.
    fn rule5(mv: &Move, tp: &[&Promise]) -> bool {
        let mut drawn: Vec<Dec> = vec![Dec::zero(); mv.takes.len()];
        for m in &mv.makes {
            let Some(from) = &m.from else { continue };
            let mut sum = Dec::zero();
            let mut idx = Vec::new();
            for (k, amt) in from {
                let Some(j) = mv.takes.iter().position(|t| &t.pid == k) else { return true };
                sum = sum.add(amt);
                drawn[j] = drawn[j].add(amt);
                idx.push(j);
            }
            if sum.cmp(&m.value) != Ordering::Equal {
                return true;
            }
            // the unit, issuer and terms of every take it draws from are its own
            if idx.iter().any(|&j| tp[j].unit != m.unit || tp[j].issuer != m.issuer || tp[j].terms != m.terms) {
                return true;
            }
        }
        drawn.iter().zip(tp).any(|(d, p)| d.cmp(&p.value) == Ordering::Greater)
    }

    /// True when rule 6 is broken: a fenced way, in terms or holder, is checked on its own take against every promise that draws from it.
    fn rule6(mv: &Move, tp: &[&Promise]) -> bool {
        for (i, t) in mv.takes.iter().enumerate() {
            let drawing: Vec<(&Promise, &Dec)> = mv.makes.iter().filter_map(|m| m.from.as_ref().and_then(|f| f.iter().find(|(k, _)| *k == t.pid)).map(|(_, a)| (m, a))).collect();
            for s in std::iter::once(&t.terms).chain(t.holder.iter()) {
                let To::Only(es) = &s.way.to else { continue };
                for (m, _) in &drawing {
                    // "none" meets no holder
                    if !es.iter().any(|e| match e {
                        ToEntry::SelfList => m.holder == tp[i].holder,
                        ToEntry::None => false,
                        ToEntry::List(l) => m.holder == *l,
                    }) {
                        return true;
                    }
                }
                if !s.way.has_none() {
                    let sum = drawing.iter().fold(Dec::zero(), |a, (_, x)| a.add(x));
                    // no "none": all of it, and no promise drawn from it draws from another take
                    if sum.cmp(&tp[i].value) != Ordering::Equal || drawing.iter().any(|(m, _)| m.from.as_ref().map_or(false, |f| f.len() > 1)) {
                        return true;
                    }
                }
            }
        }
        false
    }

    /// The move, judged alone: it takes no bound and says nothing of the moves behind its takes.
    pub fn move_answer(&self, id: &str) -> MoveAnswer {
        if !is_hex64(id) {
            return MoveAnswer::Missing;
        }
        match &*self.status(id) {
            Status::Missing => MoveAnswer::Missing,
            Status::Breaks(r) => MoveAnswer::Breaks(*r),
            Status::LacksMakers(m) => MoveAnswer::LacksMakers { makers: m.clone() },
            Status::LacksYeses(w) => MoveAnswer::LacksYeses { ways: w.clone() },
            Status::Stands => {
                let reading = matches!(self.moves.get(id), Some(Some(m)) if m.takes.is_empty() && m.makes.is_empty());
                MoveAnswer::Stands { keys: if reading { Some(self.signers(id)) } else { None } }
            }
        }
    }

    pub fn promise_answer(&self, id: &str, bound: u64) -> Option<PromiseAnswer> {
        if bound < 1 {
            None
        } else {
            Some(self.promise_inner(id, bound))
        }
    }

    /// The moves that stand and take this promise.
    fn takers(&self, p: &str) -> Vec<String> {
        sorted(self.taken_by.get(p).into_iter().flatten().filter(|m| matches!(*self.status(m), Status::Stands)).cloned())
    }

    /// Keys in a way a taker shows for `p` that said yes to that taker, in at least two takers. `holder` and a fact are never named.
    fn named_keys(&self, p: &str, takers: &[String]) -> Vec<String> {
        let mut count: BTreeMap<String, usize> = BTreeMap::new();
        for t in takers {
            let Some(Some(mv)) = self.moves.get(t) else { continue };
            let Some(tk) = mv.takes.iter().find(|x| x.pid == p) else { continue };
            let mine: BTreeSet<&String> = std::iter::once(&tk.terms).chain(tk.holder.iter()).flat_map(|s| s.way.keys.iter()).map(|(k, _)| k).filter(|k| self.said(t, k)).collect();
            for k in mine {
                *count.entry(k.clone()).or_default() += 1;
            }
        }
        count.into_iter().filter(|(_, n)| *n >= 2).map(|(k, _)| k).collect()
    }

    fn promise_inner(&self, pid: &str, bound: u64) -> PromiseAnswer {
        let Some((mid, place)) = split_pid(pid) else { return PromiseAnswer::NoSuchPromise };
        match self.moves.get(mid) {
            Some(None) => return PromiseAnswer::NoSuchPromise,
            Some(Some(mv)) if usize::try_from(place).map_or(true, |p| p >= mv.makes.len()) => return PromiseAnswer::NoSuchPromise,
            _ => {}
        }
        // The walk: each promise once, each move once; a maker that does not stand ends it there.
        let mut behind: BTreeSet<String> = BTreeSet::new();
        let mut incomplete: BTreeSet<String> = BTreeSet::new();
        let mut seen: HashSet<String> = HashSet::from([pid.to_string()]);
        let mut order: Vec<String> = Vec::new();
        let mut stack = vec![pid.to_string()];
        while let Some(p) = stack.pop() {
            let Some((m, pl)) = split_pid(&p) else { continue };
            order.push(p.clone());
            behind.insert(m.to_string());
            if behind.len() as u64 > bound {
                return PromiseAnswer::PastTheBound;
            }
            if !matches!(*self.status(m), Status::Stands) {
                incomplete.insert(m.to_string());
                continue;
            }
            let Some(Some(mv)) = self.moves.get(m) else { continue };
            let Some(q) = usize::try_from(pl).ok().and_then(|i| mv.makes.get(i)) else { continue };
            let Some(from) = &q.from else { continue };
            for (s, _) in from {
                if seen.insert(s.clone()) {
                    stack.push(s.clone());
                }
            }
        }
        if !incomplete.is_empty() {
            return PromiseAnswer::Incomplete(incomplete.into_iter().collect());
        }
        let mut conflicts: Vec<Conflict> = order
            .iter()
            .filter(|p| p.as_str() != pid)
            .filter_map(|p| {
                let takers = self.takers(p);
                (takers.len() >= 2).then(|| Conflict { promise: p.clone(), keys: self.named_keys(p, &takers), takers })
            })
            .collect();
        conflicts.sort_by(|a, b| a.promise.as_bytes().cmp(b.promise.as_bytes()));
        let takers = self.takers(pid);
        match takers.len() {
            0 => PromiseAnswer::NoTaker { conflicts },
            1 => PromiseAnswer::Taken { takers, conflicts },
            _ => PromiseAnswer::TakenTwice { keys: self.named_keys(pid, &takers), takers, conflicts },
        }
    }
}
