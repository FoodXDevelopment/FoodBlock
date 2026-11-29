//! A random-bytes and mutation loop (cargo-fuzz is not installed). It never expects an answer, only that nothing panics.
//! Usage: cargo run --release --features cli --example fuzz -- <seconds> [seeds.json] [rng seed]
//! Seeds (check/fuzz/fuzz-seeds.json, made by check/fuzz/seeds.mjs) are the worlds of conformance/worlds and random worlds (blocks as text or {"hex"}); each round mutates one, or makes blocks of pure junk, builds a reader and asks everything.
use foodblock_core::*;
use serde_json::Value;
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::time::{Duration, Instant};

struct Rng(u64);
impl Rng {
    fn next(&mut self) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0
    }
    fn below(&mut self, n: usize) -> usize {
        if n == 0 { 0 } else { (self.next() % n as u64) as usize }
    }
}

fn mutate(r: &mut Rng, b: &mut Vec<u8>, donor: &[u8]) {
    for _ in 0..1 + r.below(4) {
        let n = b.len();
        match r.below(11) {
            0 if n > 0 => { let i = r.below(n); b[i] ^= 1 << r.below(8); }
            1 if n > 0 => { let i = r.below(n); b[i] = r.next() as u8; }
            2 => b.truncate(r.below(n + 1)),
            3 if n > 0 => { let i = r.below(n); let j = (i + r.below(40)).min(n); b.drain(i..j); }
            4 => { let i = r.below(n + 1); let k = r.below(8); for _ in 0..k { b.insert(i, r.next() as u8); } }
            5 if n > 0 => { let i = r.below(n); let j = (i + r.below(60)).min(n); let s: Vec<u8> = b[i..j].to_vec(); let at = r.below(n + 1); b.splice(at..at, s); }
            6 if !donor.is_empty() => { let i = r.below(donor.len()); let j = (i + r.below(80)).min(donor.len()); let at = r.below(n + 1); b.splice(at..at, donor[i..j].iter().copied()); }
            7 if n > 0 => { let i = r.below(n); b.splice(i..i, b"{[\"".iter().copied().cycle().take(1 + r.below(50))); }
            8 if n > 0 => { let i = r.below(n); if let Some(p) = b[i..].iter().position(|c| c.is_ascii_digit()) { b[i + p] = b"0123456789-"[r.below(11)]; } }
            9 => { let i = r.below(n + 1); const M: [&str; 6] = ["é", "€", "😀", "key:aé", "\u{0301}", "ß:"]; let s = M[r.below(M.len())].as_bytes().to_vec(); b.splice(i..i, s); }   // multi-byte text at any offset: keys, units, ids
            10 if n > 0 => { let i = r.below(n); if b[i].is_ascii_alphanumeric() { b.splice(i..i + 1, "é".bytes()); } }
            _ => {}
        }
    }
}

fn blocks_of(w: &Value) -> Vec<Vec<u8>> {
    w.as_array().unwrap().iter().map(|b| match b {
        Value::String(s) => s.as_bytes().to_vec(),
        Value::Object(o) => unhex(o["hex"].as_str().unwrap()).unwrap(),
        _ => vec![],
    }).collect()
}

/// Every answer to every question, written out; the same blocks must always give the same text, in any order of the blocks.
fn ask_all(blocks: &[Vec<u8>]) -> (usize, String) {
    let r = Reader::new(blocks.iter().map(|b| b.as_slice()));
    let (mut n, mut out) = (0, format!("refused {}\n", r.refused()));
    for id in r.ids() {
        out.push_str(&format!("{:?}\n", r.move_answer(&id)));
        n += 1;
        for bound in [1u64, 3, 40] {
            for p in 0..3 {
                out.push_str(&format!("{:?}\n", r.promise_answer(&format!("{}/{}", id, p), bound)));
                n += 1;
            }
        }
    }
    // effect reads each block as an unsigned move.
    for b in blocks.iter().take(8) {
        out.push_str(&format!("{:?}\n", effect(b, blocks.iter().map(|x| x.as_slice()), &["a".to_string()], &[])));
        n += 1;
    }
    (n, out)
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let secs: u64 = args.get(1).and_then(|s| s.parse().ok()).unwrap_or(10);
    let seeds: Vec<Vec<Vec<u8>>> = args.get(2).and_then(|p| std::fs::read_to_string(p).ok()).and_then(|s| serde_json::from_str::<Value>(&s).ok()).map(|v| v.as_array().unwrap().iter().map(blocks_of).collect()).unwrap_or_default();
    let mut rng = Rng(args.get(3).and_then(|s| s.parse().ok()).unwrap_or(0x9e3779b97f4a7c15));
    std::panic::set_hook(Box::new(|_| {})); // a panic is counted, and its input printed below
    let (t0, mut worlds, mut questions, mut panics, mut refused_total) = (Instant::now(), 0u64, 0usize, 0u64, 0usize);
    let (mut unstable, mut slow, mut slowest) = (0u64, 0u64, Duration::ZERO);
    while t0.elapsed() < Duration::from_secs(secs) {
        let mut blocks: Vec<Vec<u8>> = Vec::new();
        match (rng.below(10), seeds.is_empty()) {
            (0..=1, _) | (_, true) => { // pure junk: random bytes, and random bytes after a valid opening
                for _ in 0..1 + rng.below(4) {
                    let mut b: Vec<u8> = (0..rng.below(300)).map(|_| rng.next() as u8).collect();
                    match rng.below(3) { 0 => { let mut p = b"{\"type\":\"move\",".to_vec(); p.extend(b); b = p; } 1 => { let mut p = b"{\"type\":\"yes\",\"key\":".to_vec(); p.extend(b); b = p; } _ => {} }
                    blocks.push(b);
                }
            }
            _ => {
                let w = &seeds[rng.below(seeds.len())];
                blocks = w.clone();
                let donor = w.get(rng.below(w.len().max(1))).cloned().unwrap_or_default();
                for _ in 0..1 + rng.below(3) {
                    if blocks.is_empty() { break; }
                    let i = rng.below(blocks.len());
                    match rng.below(10) {
                        0 => { blocks.remove(i); }
                        1 => { let c = blocks[i].clone(); blocks.push(c); }
                        _ => mutate(&mut rng, &mut blocks[i], &donor),
                    }
                }
            }
        }
        worlds += 1;
        let started = Instant::now();
        let run = catch_unwind(AssertUnwindSafe(|| {
            let first = ask_all(&blocks);
            let mut rev = blocks.clone();
            rev.reverse();
            let second = ask_all(&rev); // the same blocks in another order, a fresh reader
            (first, second)
        }));
        let took = started.elapsed();
        slowest = slowest.max(took);
        if took > Duration::from_secs(2) {
            slow += 1;
            if slow <= 3 { eprintln!("SLOW ({:?}) world {}: {} blocks, {} bytes", took, worlds, blocks.len(), blocks.iter().map(|b| b.len()).sum::<usize>()); }
        }
        match run {
            Ok(((n, a), (_, b))) => {
                questions += n;
                if a != b {
                    unstable += 1;
                    if unstable <= 3 { eprintln!("DIFFERENT ANSWERS on a second read of world {}: {:?}", worlds, blocks.iter().map(|b| String::from_utf8_lossy(b).into_owned()).collect::<Vec<_>>()); }
                }
            }
            Err(_) => {
                panics += 1;
                if panics <= 3 { eprintln!("PANIC on world {}: {:?}", worlds, blocks.iter().map(|b| String::from_utf8_lossy(b).into_owned()).collect::<Vec<_>>()); }
            }
        }
        refused_total += blocks.len();
    }
    println!("fuzz: {} worlds ({} blocks), {} questions, {} panics, {} unstable (answers differ on a second read in reversed block order), {} slow (over 2s; slowest {:?}) in {}s", worlds, refused_total, questions, panics, unstable, slow, slowest, secs);
    std::process::exit(if panics + unstable + slow > 0 { 1 } else { 0 });
}
