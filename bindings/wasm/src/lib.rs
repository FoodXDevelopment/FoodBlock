//! FoodBlock 2.0 for JavaScript. Marshalling only: the page's reader call and answer shapes in and out of foodblock-core.
use foodblock_core::{effect, verify_yes, write, Conflict, List, MoveAnswer, PromiseAnswer, V};
use js_sys::{Array, Object, RangeError, Reflect, Uint8Array};
use wasm_bindgen::prelude::*;

/// Bytes (any `Uint8Array`, a `Buffer` too) go in as they are; text as its UTF-8. Text that is not well formed, and anything else, is
/// given as bytes that are not UTF-8, which the core refuses and counts.
fn block(v: &JsValue) -> Vec<u8> {
    if let Some(b) = v.dyn_ref::<Uint8Array>() {
        return b.to_vec();
    }
    match v.as_string() {
        Some(s) if !s.contains('\u{fffd}') || js_well_formed(v) => s.into_bytes(),
        _ => vec![0xff],
    }
}
fn js_well_formed(v: &JsValue) -> bool {
    js_sys::JsString::from(v.clone()).is_well_formed()
}

fn set(o: &Object, k: &str, v: impl Into<JsValue>) {
    let _ = Reflect::set(o, &JsValue::from_str(k), &v.into());
}
fn texts(v: &[String]) -> Array {
    v.iter().map(|s| JsValue::from_str(s)).collect()
}
fn conflicts(c: &[Conflict]) -> Array {
    c.iter()
        .map(|c| {
            let o = Object::new();
            set(&o, "promise", c.promise.as_str());
            set(&o, "takers", texts(&c.takers));
            set(&o, "keys", texts(&c.keys));
            JsValue::from(o)
        })
        .collect()
}
fn promise(a: &PromiseAnswer) -> Object {
    let o = Object::new();
    match a {
        PromiseAnswer::NoSuchPromise => set(&o, "rung", "no such promise"),
        PromiseAnswer::PastTheBound => set(&o, "rung", "past the bound"),
        PromiseAnswer::Incomplete(i) => {
            set(&o, "rung", "incomplete");
            set(&o, "incomplete", texts(i));
        }
        PromiseAnswer::NoTaker { conflicts: c } => {
            set(&o, "rung", "no taker");
            set(&o, "conflicts", conflicts(c));
        }
        PromiseAnswer::Taken { takers, conflicts: c } => {
            set(&o, "rung", "taken");
            set(&o, "takers", texts(takers));
            set(&o, "conflicts", conflicts(c));
        }
        PromiseAnswer::TakenTwice { takers, keys, conflicts: c } => {
            set(&o, "rung", "taken twice");
            set(&o, "takers", texts(takers));
            set(&o, "keys", texts(keys));
            set(&o, "conflicts", conflicts(c));
        }
    }
    o
}
fn mv(a: &MoveAnswer) -> Object {
    let o = Object::new();
    match a {
        MoveAnswer::Missing => set(&o, "answer", "missing"),
        MoveAnswer::Breaks(r) => {
            set(&o, "answer", "breaks");
            set(&o, "rule", *r as u32);
        }
        MoveAnswer::LacksMakers { makers } => {
            set(&o, "answer", "lacks makers");
            set(&o, "makers", texts(makers));
        }
        MoveAnswer::LacksYeses { ways } => {
            set(&o, "answer", "lacks yeses");
            set(&o, "ways", texts(ways));
        }
        MoveAnswer::Stands { keys } => {
            set(&o, "answer", "stands");
            if let Some(k) = keys {
                set(&o, "keys", texts(k));
            }
        }
    }
    o
}

/// A bound is a whole number of at least 1, of any size. Anything else throws a RangeError, before the id is read.
fn bound(v: &JsValue) -> Result<u64, JsValue> {
    let bad = || JsValue::from(RangeError::new("bound is a whole number of at least 1"));
    if let Some(b) = v.dyn_ref::<js_sys::BigInt>() {
        // any size: past what a reader can walk, the bound is as good as the largest one
        let text = String::from(b.to_string(10).map_err(|_| bad())?);
        return match text.parse::<u64>() {
            Ok(n) if n >= 1 => Ok(n),
            Err(_) if text.bytes().all(|c| c.is_ascii_digit()) && !text.is_empty() => Ok(u64::MAX),
            _ => Err(bad()),
        };
    }
    match v.as_f64() {
        Some(f) if f.fract() == 0.0 && f >= 1.0 => Ok(f as u64),
        _ => Err(bad()),
    }
}

#[wasm_bindgen]
pub struct Reader(foodblock_core::Reader);

/// The most blocks one reader is given. A JavaScript array can claim up to 2^32 - 1 places and be empty (a sparse array): past this many, the blocks are not walked and the
/// reader refuses every one of them (counted in `refused`, as the page counts a block it cannot read).
const MAX_BLOCKS: u32 = 1 << 24;

#[wasm_bindgen(js_name = makeReader)]
pub fn make_reader(blocks: JsValue) -> Reader {
    if !Array::is_array(&blocks) {
        return Reader(foodblock_core::Reader::new(std::iter::empty::<Vec<u8>>()));
    }
    let a: Array = blocks.unchecked_into();
    if a.length() > MAX_BLOCKS {
        return Reader(foodblock_core::Reader::all_refused(a.length() as usize));
    }
    // One block at a time: each is turned into bytes, read, and let go (not all of them held at once).
    Reader(foodblock_core::Reader::new((0..a.length()).map(|i| block(&a.get(i)))))
}

#[wasm_bindgen]
impl Reader {
    #[wasm_bindgen(getter)]
    pub fn refused(&self) -> u32 {
        self.0.refused() as u32
    }
    #[wasm_bindgen(js_name = "move")]
    pub fn move_(&self, id: JsValue) -> Object {
        mv(&self.0.move_answer(&id.as_string().unwrap_or_default()))
    }
    pub fn promise(&self, id: JsValue, bound_: JsValue) -> Result<Object, JsValue> {
        let b = bound(&bound_)?;
        let a = self.0.promise_answer(&id.as_string().unwrap_or_default(), b).ok_or_else(|| JsValue::from(RangeError::new("bound")))?;
        Ok(promise(&a))
    }
}

/// The signature test: `key` and `signature` are text, `message` is bytes. Anything else opens nothing.
#[wasm_bindgen]
pub fn verify(key: JsValue, signature: JsValue, message: JsValue) -> bool {
    match (key.as_string(), signature.as_string(), message.dyn_ref::<Uint8Array>()) {
        (Some(k), Some(s), Some(m)) => verify_yes(&k, &s, &m.to_vec()),
        _ => false,
    }
}

// ---- the writer: marshalling only. The rules (canonical bytes, ids, Merkle, keys, signing, the reader's own check) are in foodblock-core's `write`.

/// A JavaScript value as a value of the page: true or false, a whole number within 2^53, well formed text, an array, a plain object (a member that is `undefined` is left out, as JSON does).
fn value(v: &JsValue, depth: u32) -> Result<V, JsValue> {
    let bad = |m: &str| JsValue::from(js_sys::TypeError::new(m));
    if depth > 40 {
        return Err(bad("too deep"));
    }
    if let Some(b) = v.as_bool() {
        return Ok(V::Bool(b));
    }
    if let Some(f) = v.as_f64() {
        if f.fract() == 0.0 && f.abs() <= 9007199254740991.0 && !(f == 0.0 && f.is_sign_negative()) {
            return Ok(V::Num(f as i64));
        }
        return Err(bad("a number is a whole number within 2^53"));
    }
    if v.is_string() {
        if !js_well_formed(v) {
            return Err(bad("text is not well formed"));
        }
        return Ok(V::Str(v.as_string().unwrap_or_default()));
    }
    if Array::is_array(v) {
        let a: Array = v.clone().unchecked_into();
        return (0..a.length()).map(|i| value(&a.get(i), depth + 1)).collect::<Result<Vec<_>, _>>().map(V::Arr);
    }
    if v.is_object() {
        let o: Object = v.clone().unchecked_into();
        let mut m = Vec::new();
        for k in Object::keys(&o).iter() {
            let x = Reflect::get(&o, &k)?;
            if x.is_undefined() {
                continue;
            }
            m.push((k.as_string().unwrap_or_default(), value(&x, depth + 1)?));
        }
        return Ok(V::Obj(m));
    }
    Err(bad("not a value of the page"))
}

fn fail(m: String) -> JsValue {
    JsValue::from(js_sys::Error::new(&m))
}

/// FIPS 205 key generation from 48 random bytes: { key, secretKey }.
#[wasm_bindgen]
pub fn keygen(seeds: &Uint8Array) -> Result<Object, JsValue> {
    let (key, secret) = write::keygen(&seeds.to_vec()).ok_or_else(|| fail("keygen takes 48 random bytes".into()))?;
    let o = Object::new();
    set(&o, "key", key);
    set(&o, "secretKey", secret);
    Ok(o)
}

/// The Merkle root of a list of ways and the proof of each: { ways, root, proofs }.
#[wasm_bindgen(js_name = listOf)]
pub fn list_of(ways: &JsValue) -> Result<Object, JsValue> {
    let V::Arr(ws) = value(ways, 0)? else { return Err(fail("a list is an array of ways".into())) };
    if ws.is_empty() {
        return Err(fail("a list has at least one way".into()));
    }
    let (root, proofs) = write::list(&ws).map_err(fail)?;
    let o = Object::new();
    set(&o, "ways", ws.len() as u32);
    set(&o, "root", root);
    set(&o, "proofs", proofs.iter().map(|p| JsValue::from(texts(p))).collect::<Array>());
    Ok(o)
}

/// A move's canonical bytes and id: { bytes, id }. Throws when the reader would refuse the block or the move breaks rule 1.
#[wasm_bindgen(js_name = writeMove)]
pub fn write_move(m: &JsValue) -> Result<Object, JsValue> {
    let (bytes, id) = write::write_move(&value(m, 0)?).map_err(fail)?;
    let o = Object::new();
    set(&o, "bytes", Uint8Array::from(bytes.as_slice()));
    set(&o, "id", id);
    Ok(o)
}

/// One yes block (bytes) over an array of move ids, signed with the secret key and 16 random bytes.
#[wasm_bindgen(js_name = signYes)]
pub fn sign_yes(secret_key: &str, move_ids: &JsValue, random: &Uint8Array) -> Result<Uint8Array, JsValue> {
    let ids = ids_of(move_ids)?;
    write::yes_block(secret_key, &ids, &random.to_vec()).map(|b| Uint8Array::from(b.as_slice())).map_err(fail)
}

fn ids_of(move_ids: &JsValue) -> Result<Vec<String>, JsValue> {
    if !Array::is_array(move_ids) {
        return Err(fail("move ids are an array of texts".into()));
    }
    let a: Array = move_ids.clone().unchecked_into();
    (0..a.length()).map(|i| a.get(i).as_string().ok_or_else(|| fail("a move id is text".into()))).collect()
}

/// The message a key signs for a yes over these ids, for a signer outside this package (the context is `foodblock`).
#[wasm_bindgen(js_name = yesToSign)]
pub fn yes_to_sign(move_ids: &JsValue) -> Result<Uint8Array, JsValue> {
    write::yes_to_sign(&ids_of(move_ids)?).map(|b| Uint8Array::from(b.as_slice())).map_err(fail)
}

/// The yes block of `key` over these ids with a signature (lowercase hex) made over `yesToSign(ids)` with the context `foodblock`.
#[wasm_bindgen(js_name = yesAssemble)]
pub fn yes_assemble(key: &str, move_ids: &JsValue, signature: &str) -> Result<Uint8Array, JsValue> {
    write::yes_assemble(key, &ids_of(move_ids)?, signature).map(|b| Uint8Array::from(b.as_slice())).map_err(fail)
}

/// The key text of a secret key.
#[wasm_bindgen(js_name = keyOfSecret)]
pub fn key_of_secret(secret_key: &str) -> Result<String, JsValue> {
    write::key_of_secret(secret_key).map_err(fail)
}

/// The SHA-256 of her words (bytes), 64 lowercase hex: what a move's `says` holds.
#[wasm_bindgen(js_name = saysHash)]
pub fn says_hash(words: &Uint8Array) -> String {
    write::says_hash(&words.to_vec())
}

/// The keys in the `keys` of every way of a terms list and needed in each (an array of ways, as values of the page).
#[wasm_bindgen]
pub fn accountable(ways: &JsValue) -> Result<Array, JsValue> {
    let V::Arr(ws) = value(ways, 0)? else { return Err(fail("a terms list is an array of ways".into())) };
    write::accountable(&ws).map(|k| texts(&k)).map_err(fail)
}

/// A value of the page as a JavaScript value.
fn js(v: &V) -> JsValue {
    match v {
        V::Bool(b) => JsValue::from_bool(*b),
        V::Num(n) => JsValue::from_f64(*n as f64),
        V::Str(s) => JsValue::from_str(s),
        V::Arr(a) => a.iter().map(js).collect::<Array>().into(),
        V::Obj(o) => {
            let r = Object::new();
            for (k, x) in o {
                set(&r, k, js(x));
            }
            r.into()
        }
    }
}

/// `effect(move, blocks, mine)`: pure arithmetic for a signer to read before she signs. `move` is the bytes (or text) of an unsigned move, `blocks` as for `makeReader`,
/// `mine` is `{keys: [text], holders: [{ways, root}]}`. A member that is not of that shape names nothing. Throws when the bytes are not a move of the page's shape.
#[wasm_bindgen(js_name = effect)]
pub fn effect_(move_: &JsValue, blocks: &JsValue, mine: &JsValue) -> Result<JsValue, JsValue> {
    let blocks: Vec<Vec<u8>> = if Array::is_array(blocks) {
        let a: Array = blocks.clone().unchecked_into();
        if a.length() > MAX_BLOCKS {
            return Err(fail("too many blocks".into()));
        }
        (0..a.length()).map(|i| block(&a.get(i))).collect()
    } else {
        Vec::new()
    };
    let member = |name: &str| -> Array {
        if !mine.is_object() {
            return Array::new();
        }
        match Reflect::get(mine, &JsValue::from_str(name)) {
            Ok(v) if Array::is_array(&v) => v.unchecked_into(),
            _ => Array::new(),
        }
    };
    let (ks, hs) = (member("keys"), member("holders"));
    let text = |v: JsValue| v.as_string().filter(|_| js_well_formed(&v));
    let keys: Vec<String> = (0..ks.length()).filter_map(|i| text(ks.get(i))).collect();
    let holders: Vec<List> = (0..hs.length())
        .filter_map(|i| {
            let h = hs.get(i);
            if !h.is_object() || Array::is_array(&h) || Object::keys(h.unchecked_ref::<Object>()).length() != 2 {
                return None;
            }
            let ways = Reflect::get(&h, &JsValue::from_str("ways")).ok()?.as_f64()?;
            let root = text(Reflect::get(&h, &JsValue::from_str("root")).ok()?)?;
            if ways.fract() != 0.0 || ways < 0.0 || ways > 9007199254740991.0 {
                return None;
            }
            Some(List { ways: ways as u64, root })
        })
        .collect();
    effect(&block(move_), blocks.iter().map(|b| b.as_slice()), &keys, &holders).map(|v| js(&v)).ok_or_else(|| fail("not a move of the page's shape".into()))
}
