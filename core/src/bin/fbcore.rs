//! fbcore: the reader on the command line.
//!
//! One shot: a JSON world on stdin, the answers as JSON on stdout.
//!   {"blocks": [<text> | {"hex": "<bytes>"} | {"ill": true}, ...],   text is read as its UTF-8; "ill" is text that is not well formed
//!    "questions": [{"move": "<id>"}, {"promise": "<id>", "bound": 3}, {"effect": <block>, "mine": {"keys": [...], "holders": [...]}}, ...]}   a move has no bound
//! With no `questions`, every move read is asked.
//! Out: {"ids": [...], "refused": n, "answers": [{"question": {...}, "answer": {...}} | {"question": {...}, "error": "bound"}]}
//!
//! `fbcore --serve`: one JSON request a line, one JSON answer a line (for the differential test).
//!   {"op":"world", ...world...} -> {"world": h, "ids": [...], "refused": n}
//!   {"op":"move","world":h,"id":..} -> {"answer": {...}}
//!   {"op":"promise","world":h,"id":..,"bound":..} -> {"answer": {...}} or {"error":"bound"}
//!   {"op":"effect","move":<block>,"blocks":[...],"mine":{"keys":[..],"holders":[{"ways":n,"root":..}]}} -> {"answer": {...}} or {"error":"effect"}
//!   {"op":"story_key","name":..} (test keys only: the key of a name, a public seed) -> {"sk": "<64 bytes hex>", "pk": "<32 bytes hex>"}
//!   {"op":"verify","key":..,"signature":..,"message":"<hex>"} -> {"ok": bool}
use foodblock_core::*;
use serde_json::{json, Value};
use std::collections::VecDeque;
use std::io::{BufRead, Read, Write};

fn promise_json(a: &PromiseAnswer) -> Value {
    let conflicts = |c: &[Conflict]| c.iter().map(|c| json!({"promise": c.promise, "takers": c.takers, "keys": c.keys})).collect::<Vec<_>>();
    match a {
        PromiseAnswer::NoSuchPromise => json!({"rung": "no such promise"}),
        PromiseAnswer::PastTheBound => json!({"rung": "past the bound"}),
        PromiseAnswer::Incomplete(i) => json!({"rung": "incomplete", "incomplete": i}),
        PromiseAnswer::NoTaker { conflicts: c } => json!({"rung": "no taker", "conflicts": conflicts(c)}),
        PromiseAnswer::Taken { takers, conflicts: c } => json!({"rung": "taken", "takers": takers, "conflicts": conflicts(c)}),
        PromiseAnswer::TakenTwice { takers, keys, conflicts: c } => json!({"rung": "taken twice", "takers": takers, "keys": keys, "conflicts": conflicts(c)}),
    }
}
fn move_json(a: &MoveAnswer) -> Value {
    match a {
        MoveAnswer::Missing => json!({"answer": "missing"}),
        MoveAnswer::Breaks(r) => json!({"answer": "breaks", "rule": r}),
        MoveAnswer::LacksMakers { makers } => json!({"answer": "lacks makers", "makers": makers}),
        MoveAnswer::LacksYeses { ways } => json!({"answer": "lacks yeses", "ways": ways}),
        MoveAnswer::Stands { keys } => {
            let mut o = json!({"answer": "stands"});
            if let Some(k) = keys {
                o["keys"] = json!(k);
            }
            o
        }
    }
}

/// A value of the page as JSON (it has no null).
fn v_json(v: &V) -> Value {
    match v {
        V::Bool(b) => json!(b),
        V::Num(n) => json!(n),
        V::Str(s) => json!(s),
        V::Arr(a) => Value::Array(a.iter().map(v_json).collect()),
        V::Obj(o) => Value::Object(o.iter().map(|(k, x)| (k.clone(), v_json(x))).collect()),
    }
}

/// A bound is a whole number of at least 1. Anything else is no question.
fn bound_of(v: Option<&Value>) -> Option<u64> {
    let n = v?.as_number()?;
    if let Some(u) = n.as_u64() {
        return (u >= 1).then_some(u);
    }
    let f = n.as_f64()?;
    (f.fract() == 0.0 && f >= 1.0).then(|| f as u64)
}

fn block_bytes(b: &Value) -> Vec<u8> {
    match b {
        Value::String(s) => s.as_bytes().to_vec(),
        Value::Object(o) => match o.get("hex").and_then(Value::as_str).and_then(unhex) {
            Some(x) => x,
            None => vec![0xff], // "ill" or bad hex: bytes that are not UTF-8 are refused
        },
        _ => vec![0xff],
    }
}

fn reader_of(w: &Value) -> Reader {
    let blocks = blocks_of(w);
    Reader::new(blocks.iter().map(|b| b.as_slice()))
}

fn ask(r: &Reader, kind: &str, id: Option<&Value>, bound: Option<&Value>) -> Value {
    // A move takes no bound. A promise's bound is judged before the id. An id that is not text is not spelt as an id.
    let id = id.and_then(Value::as_str).unwrap_or("");
    if kind == "move" {
        return json!({"answer": move_json(&r.move_answer(id))});
    }
    let Some(b) = bound_of(bound) else { return json!({"error": "bound"}) };
    r.promise_answer(id, b).map_or(json!({"error": "bound"}), |a| json!({"answer": promise_json(&a)}))
}

/// `effect(move, blocks, mine)`: `move` is a block (text or {"hex"}), `blocks` as in a world, `mine` is {"keys": [...], "holders": [{"ways", "root"}, ...]}.
fn effect_of(q: &Value, blocks: &[Vec<u8>]) -> Value {
    let m = q.get("mine");
    let keys: Vec<String> = m.and_then(|m| m.get("keys")).and_then(Value::as_array).map(|a| a.iter().filter_map(|k| k.as_str().map(String::from)).collect()).unwrap_or_default();
    let holders: Vec<List> = m
        .and_then(|m| m.get("holders"))
        .and_then(Value::as_array)
        .map(|a| {
            a.iter()
                .filter_map(|h| {
                    let o = h.as_object()?;
                    if o.len() != 2 {
                        return None;
                    }
                    Some(List { ways: o.get("ways")?.as_u64()?, root: o.get("root")?.as_str()?.to_string() })
                })
                .collect()
        })
        .unwrap_or_default();
    let mv = q.get("move").map(block_bytes).unwrap_or_default();
    match effect(&mv, blocks.iter().map(|b| b.as_slice()), &keys, &holders) {
        Some(v) => json!({"answer": v_json(&v)}),
        None => json!({"error": "effect"}),
    }
}

fn blocks_of(w: &Value) -> Vec<Vec<u8>> {
    w.get("blocks").and_then(Value::as_array).map(|a| a.iter().map(block_bytes).collect()).unwrap_or_default()
}

fn once() {
    let mut s = String::new();
    let _ = std::io::stdin().read_to_string(&mut s);
    let Ok(w) = serde_json::from_str::<Value>(&s) else {
        eprintln!("fbcore: stdin is not JSON");
        std::process::exit(2);
    };
    let r = reader_of(&w);
    let qs: Vec<Value> = match w.get("questions").and_then(Value::as_array) {
        Some(q) => q.clone(),
        None => r.ids().iter().map(|i| json!({"move": i})).collect(),
    };
    let answers: Vec<Value> = qs
        .iter()
        .map(|q| {
            let mut o = if q.get("effect").is_some() {
                effect_of(&json!({"move": q["effect"], "mine": q.get("mine")}), &blocks_of(&w))
            } else {
                let (kind, id) = if q.get("move").is_some() { ("move", q.get("move")) } else { ("promise", q.get("promise")) };
                ask(&r, kind, id, q.get("bound"))
            };
            o["question"] = q.clone();
            o
        })
        .collect();
    println!("{}", json!({"ids": r.ids(), "refused": r.refused(), "answers": answers}));
}

fn serve() {
    let (mut worlds, mut next): (VecDeque<(u64, Reader)>, u64) = (VecDeque::new(), 0);
    let out = std::io::stdout();
    let mut out = out.lock();
    for line in std::io::stdin().lock().lines() {
        let Ok(line) = line else { break };
        let reply = match serde_json::from_str::<Value>(&line) {
            Err(_) => json!({"error": "json"}),
            Ok(q) => match q.get("op").and_then(Value::as_str) {
                Some("world") => {
                    let r = reader_of(&q);
                    let o = json!({"world": next, "ids": r.ids(), "refused": r.refused()});
                    worlds.push_back((next, r));
                    next += 1;
                    if worlds.len() > 8 {
                        worlds.pop_front();
                    }
                    o
                }
                Some(k @ ("move" | "promise")) => match q.get("world").and_then(Value::as_u64).and_then(|h| worlds.iter().find(|(x, _)| *x == h)) {
                    Some((_, r)) => ask(r, k, q.get("id"), q.get("bound")),
                    None => json!({"error": "world"}),
                },
                Some("effect") => effect_of(&q, &blocks_of(&q)),
                Some("story_key") => match q.get("name").and_then(Value::as_str) {
                    Some(n) => { let (sk, pk) = story_key_from_name(n); json!({"sk": hex_lower(&sk), "pk": hex_lower(&pk)}) }
                    None => json!({"error": "name"}),
                },
                Some("verify") => {
                    let m = q.get("message").and_then(Value::as_str).and_then(unhex);
                    match (q.get("key").and_then(Value::as_str), q.get("signature").and_then(Value::as_str), m) {
                        (Some(k), Some(s), Some(m)) => json!({"ok": verify_yes(k, s, &m)}),
                        _ => json!({"ok": false}),
                    }
                }
                _ => json!({"error": "op"}),
            },
        };
        if writeln!(out, "{}", reply).and_then(|_| out.flush()).is_err() {
            break;
        }
    }
}

fn main() {
    if std::env::args().any(|a| a == "--serve") {
        serve()
    } else {
        once()
    }
}
