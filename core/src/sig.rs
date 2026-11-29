//! The yes: SLH-DSA-SHA2-128s (FIPS 205), exactly as the page's signature paragraph states it.
#[cfg(feature = "story-keys")]
use slh_dsa::signature::Keypair as _;
#[cfg(feature = "story-keys")]
use slh_dsa::SigningKey;
use slh_dsa::{Sha2_128s, Signature, VerifyingKey};
use sha2::{Digest, Sha256};

/// The context string of every yes: "foodblock" (9 ASCII bytes).
pub const CONTEXT: &[u8] = b"foodblock";

pub fn hex_lower(b: &[u8]) -> String {
    const H: &[u8; 16] = b"0123456789abcdef";
    let mut s = String::with_capacity(b.len() * 2);
    for &x in b {
        s.push(H[(x >> 4) as usize] as char);
        s.push(H[(x & 15) as usize] as char);
    }
    s
}

/// Lowercase hex only; anything else is no hex.
pub fn unhex(s: &str) -> Option<Vec<u8>> {
    let b = s.as_bytes();
    if b.len() % 2 != 0 {
        return None;
    }
    let h = |c: u8| match c {
        b'0'..=b'9' => Some(c - b'0'),
        b'a'..=b'f' => Some(c - b'a' + 10),
        _ => None,
    };
    b.chunks(2).map(|p| Some(h(*p.first()?)? * 16 + h(*p.get(1)?)?)).collect()
}

/// What a yes signs: the canonical bytes of `{"count":<count>,"root":"<root>","yes":true}`.
pub fn yes_message(root: &str, count: u64) -> Vec<u8> {
    format!("{{\"count\":{},\"root\":\"{}\",\"yes\":true}}", count, root).into_bytes()
}

/// A key spelt as the signature section says (`slh-dsa-sha2-128s:` and 64 lowercase hex): the only kind that can say yes.
pub fn key_can_say_yes(key: &str) -> bool {
    key.strip_prefix("slh-dsa-sha2-128s:").is_some_and(|h| h.len() == 64 && lower_hex(h))
}
pub(crate) fn lower_hex(s: &str) -> bool {
    s.bytes().all(|c| matches!(c, b'0'..=b'9' | b'a'..=b'f'))
}
/// A key that is not `slh-dsa-sha2-128s:` and 64 lowercase hex, or a signature that is not 15,712 lowercase hex, can never verify.
pub fn can_verify(key: &str, sig: &str) -> bool {
    key_can_say_yes(key) && sig.len() == 15712 && lower_hex(sig)
}

pub fn sha256(b: &[u8]) -> [u8; 32] {
    Sha256::digest(b).into()
}

/// A key is `slh-dsa-sha2-128s:` and a 32 byte public key in 64 lowercase hex; a signature is 7,856 bytes in 15,712 lowercase hex.
/// FIPS 205 slh-verify, pure, with the context string `foodblock`. Any other key text (an unknown scheme tag too), and any other spelling of this one, says no yes.
pub fn verify_yes(key: &str, signature: &str, msg: &[u8]) -> bool {
    if !can_verify(key, signature) {
        return false;
    }
    let (Some(k), Some(s)) = (unhex(&key["slh-dsa-sha2-128s:".len()..]), unhex(signature)) else { return false };
    let Ok(vk) = VerifyingKey::<Sha2_128s>::try_from(k.as_slice()) else { return false };
    let Ok(sg) = Signature::<Sha2_128s>::try_from(s.as_slice()) else { return false };
    vk.try_verify_with_context(msg, CONTEXT, &sg).is_ok()
}

/// TEST KEYS ONLY, behind the feature `story-keys`. Not key generation: a name is a public seed, so anyone can make this key. The page's Keys paragraph gives the rule so that
/// stories and tests have keys everyone can reproduce. The key of a name: SK.seed, SK.prf and PK.seed are the first 16 bytes of SHA-256 of the name's UTF-8 and the byte 0, 1 and 2. Returns (private key 64 bytes, public key 32 bytes).
#[cfg(feature = "story-keys")]
pub fn story_key_from_name(name: &str) -> (Vec<u8>, Vec<u8>) {
    let part = |b: u8| {
        let mut m = name.as_bytes().to_vec();
        m.push(b);
        sha256(&m)[..16].to_vec()
    };
    let sk = SigningKey::<Sha2_128s>::slh_keygen_internal(&part(0), &part(1), &part(2));
    (sk.to_vec(), sk.verifying_key().to_vec())
}
