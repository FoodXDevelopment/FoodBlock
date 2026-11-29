//! The writer: what a maker of blocks needs from the page and no more. Canonical bytes, an id, the Merkle root and proofs of a list, key generation
//! (FIPS 205 slh-keygen, from seeds the caller draws from secure randomness), and a yes block over many moves. No wallet, no policy, no storage.
use crate::json::{canon, V};
use crate::model::{is_hex64, leaf, node, way, Kind, BLOCK_BYTES};
use crate::reader::{MoveAnswer, Reader};
use crate::sig::{hex_lower, sha256, unhex, yes_message, CONTEXT};
use slh_dsa::signature::Keypair as _;
use slh_dsa::{Sha2_128s, SigningKey};
use std::collections::BTreeSet;

/// The canonical bytes of a value: object keys in ascending order of their UTF-8 bytes, nothing else changed.
pub fn canonical(v: &V) -> Vec<u8> {
    fn sorted(v: &V) -> V {
        match v {
            V::Arr(a) => V::Arr(a.iter().map(sorted).collect()),
            V::Obj(o) => {
                let mut m: Vec<(String, V)> = o.iter().map(|(k, x)| (k.clone(), sorted(x))).collect();
                m.sort_by(|a, b| a.0.as_bytes().cmp(b.0.as_bytes()));
                V::Obj(m)
            }
            x => x.clone(),
        }
    }
    let mut out = Vec::new();
    canon(&sorted(v), &mut out);
    out
}

/// A move block: its canonical bytes and its id. Before it is returned, the reader reads it alone: a block the reader refuses, or a move that breaks rule 1, is an error.
pub fn write_move(v: &V) -> Result<(Vec<u8>, String), String> {
    let bytes = canonical(v);
    let r = Reader::new([bytes.as_slice()]);
    if r.refused() > 0 {
        return Err("the reader refuses this block: it is not a move or a yes of this core, or it is too long or too deep".into());
    }
    let id = hex_lower(&sha256(&bytes));
    if v.get("type").and_then(V::as_str) != Some("move") {
        return Err("this block is not a move".into());
    }
    if let MoveAnswer::Breaks(1) = r.move_answer(&id) {
        return Err("the reader says this move breaks rule 1 (its shape)".into());
    }
    Ok((bytes, id))
}

fn merkle(leaves: Vec<[u8; 32]>) -> (String, Vec<Vec<String>>) {
    let n = leaves.len();
    let mut lv = leaves;
    let mut levels = vec![lv.clone()];
    while lv.len() > 1 {
        lv = lv
            .chunks(2)
            .map(|c| match c {
                [a, b] => node(a, b),
                [a] => *a,
                _ => unreachable!(),
            })
            .collect();
        levels.push(lv.clone());
    }
    let proofs = (0..n)
        .map(|mut i| {
            let mut p = Vec::new();
            for l in &levels {
                if l.len() < 2 {
                    break;
                }
                if i % 2 == 1 {
                    p.push(hex_lower(&l[i - 1]));
                } else if i + 1 < l.len() {
                    p.push(hex_lower(&l[i + 1]));
                }
                i /= 2;
            }
            p
        })
        .collect();
    (hex_lower(&lv[0]), proofs)
}

/// The Merkle root of a list of ways and, for each way, its proof (sibling hashes from the leaf up), all as lowercase hex.
pub fn list(ways: &[V]) -> Result<(String, Vec<Vec<String>>), String> {
    if ways.is_empty() {
        return Err("a list has at least one way".into());
    }
    Ok(merkle(ways.iter().map(|w| leaf(&canonical(w))).collect()))
}

/// FIPS 205 slh-keygen for SLH-DSA-SHA2-128s: 48 random bytes (SK.seed, SK.prf, PK.seed, 16 each) give the key pair.
/// Returns the key text (`slh-dsa-sha2-128s:` and 64 hex) and the secret key (64 bytes in 128 hex).
pub fn keygen(seeds: &[u8]) -> Option<(String, String)> {
    if seeds.len() != 48 {
        return None;
    }
    let sk = SigningKey::<Sha2_128s>::slh_keygen_internal(&seeds[..16], &seeds[16..32], &seeds[32..]);
    Some((format!("slh-dsa-sha2-128s:{}", hex_lower(&sk.verifying_key().to_vec())), hex_lower(&sk.to_vec())))
}

/// One yes block over a list of move ids: the Merkle root of the ids (a leaf is SHA-256 of 00 and the id's 64 ASCII bytes; one id is `count` 1, index 0, proof `[]`),
/// signed with the context `foodblock` and 16 random bytes (hedged signing, FIPS 205 slh-sign) over `{"count":N,"root":..,"yes":true}`. A repeated id is kept once, in the order first given.
/// An error when an id is not 64 lowercase hex, when there is none, or when the block would be longer than the limit.
pub fn yes_block(secret_hex: &str, ids: &[String], rand16: &[u8]) -> Result<Vec<u8>, String> {
    let sk = secret_of(secret_hex)?;
    if rand16.len() != 16 {
        return Err("16 random bytes".into());
    }
    let message = yes_to_sign(ids)?;
    let sig = sk.try_sign_with_context(&message, CONTEXT, Some(rand16)).map_err(|_| "signing failed")?;
    yes_assemble(&key_text(&sk), ids, &hex_lower(&sig.to_vec()))
}

/// The key text of a secret key: `slh-dsa-sha2-128s:` and the 64 hex of its public key.
pub fn key_of_secret(secret_hex: &str) -> Result<String, String> {
    Ok(key_text(&secret_of(secret_hex)?))
}
fn secret_of(secret_hex: &str) -> Result<SigningKey<Sha2_128s>, String> {
    unhex(secret_hex).and_then(|b| SigningKey::<Sha2_128s>::try_from(b.as_slice()).ok()).ok_or_else(|| "the secret key is 64 bytes in lowercase hex".to_string())
}
fn key_text(sk: &SigningKey<Sha2_128s>) -> String {
    format!("slh-dsa-sha2-128s:{}", hex_lower(&sk.verifying_key().to_vec()))
}

/// The distinct ids of a yes, in the order first given. An error when there is none or one is not 64 lowercase hex.
fn yes_ids(ids: &[String]) -> Result<Vec<&String>, String> {
    let mut seen = BTreeSet::new();
    let ids: Vec<&String> = ids.iter().filter(|i| seen.insert(i.as_str())).collect();
    if ids.is_empty() || ids.iter().any(|i| !is_hex64(i)) {
        return Err("a yes covers one or more move ids, each 64 lowercase hex".into());
    }
    Ok(ids)
}

/// The message a key signs for a yes over these ids (the canonical bytes of `{"count":N,"root":..,"yes":true}`). Any signer that signs it with the context `foodblock` makes a yes.
pub fn yes_to_sign(ids: &[String]) -> Result<Vec<u8>, String> {
    let ids = yes_ids(ids)?;
    let (root, _) = merkle(ids.iter().map(|i| leaf(i.as_bytes())).collect());
    Ok(yes_message(&root, ids.len() as u64))
}

/// The yes block of `key` over these ids, with a signature (lowercase hex) made over `yes_to_sign(ids)` with the context `foodblock`, by whoever signed it.
pub fn yes_assemble(key: &str, ids: &[String], signature_hex: &str) -> Result<Vec<u8>, String> {
    let ids = yes_ids(ids)?;
    let (root, proofs) = merkle(ids.iter().map(|i| leaf(i.as_bytes())).collect());
    let count = ids.len() as u64;
    let moves = ids
        .iter()
        .zip(proofs)
        .enumerate()
        .map(|(i, (id, p))| (id.to_string(), V::Obj(vec![("index".into(), V::Num(i as i64)), ("proof".into(), V::Arr(p.into_iter().map(V::Str).collect()))])))
        .collect();
    let v = V::Obj(vec![
        ("type".into(), V::Str("yes".into())),
        ("key".into(), V::Str(key.to_string())),
        ("root".into(), V::Str(root)),
        ("count".into(), V::Num(count as i64)),
        ("moves".into(), V::Obj(moves)),
        ("signature".into(), V::Str(signature_hex.to_string())),
    ]);
    let bytes = canonical(&v);
    if bytes.len() > BLOCK_BYTES {
        return Err(format!("this yes would be {} bytes, over the block limit of {}: batch fewer ids", bytes.len(), BLOCK_BYTES));
    }
    Ok(bytes)
}

/// The SHA-256 of her words, 64 lowercase hex: what a move's `says` holds.
pub fn says_hash(words: &[u8]) -> String {
    hex_lower(&sha256(words))
}

/// Given the ways of a terms list (as values of the page), the keys that are in the `keys` of every way and needed in each: the weights of the way's other keys,
/// its `holder` and all its facts cannot reach its `reach` without that key. Sorted. Every double take of the promise then names each of them. An error when a way is not a way of terms, or there is none.
pub fn accountable(terms_ways: &[V]) -> Result<Vec<String>, String> {
    let mut out: Option<BTreeSet<String>> = None;
    for w in terms_ways {
        let w = way(w, Kind::Terms).ok_or("not a way of the page's shape")?;
        let rest = w.holder.unwrap_or(0) + w.facts.iter().map(|(_, _, x)| *x).sum::<u64>();
        let total: u64 = w.keys.iter().map(|(_, x)| *x).sum();
        let needed: BTreeSet<String> = w.keys.iter().filter(|(_, x)| rest + (total - *x) < w.reach).map(|(k, _)| k.clone()).collect();
        out = Some(match out {
            None => needed,
            Some(o) => o.intersection(&needed).cloned().collect(),
        });
    }
    out.map(|s| s.into_iter().collect()).ok_or_else(|| "a terms list has at least one way".into())
}
