// The 28 signature cases of conformance/signatures.json, written as edits of a few base values and expanded by `expand` (slh-gen.mjs writes the json from SPEC; check/run/signatures.mjs checks
// the json is what SPEC and the base expand to, and that every engine gives each case its `expect`).
// EDIT NOTATION (for conformance/README.md): two keys K1, K2, an id, its root and four signatures S1..S4 are written in full in `base`. S1 and S2 are two signatures of K1 over M1, the message
// of a yes to that one id, `{"count":1,"root":"<root>","yes":true}` with `root` the leaf of the id (they differ because signing is randomized), both with the context `foodblock`. S3 is K2's signature of the empty message M0, with the context `foodblock`.
// S4 is K1's signature of M1 with the EMPTY context, so it is no yes. Each case is [key, signature, message, expect]: every field is one of those, edited.
// After a name: `^n` flips bit n of its bytes (bit n is `1 << (n % 8)` of byte `n >> 3`; of the 32 key bytes, the 7,856 signature bytes or the message bytes), `-` drops the last byte,
// `+` appends the byte 00, `U` writes its hex in capitals, `G` makes its first hex digit `g` (for a key the hex after the tag: the tag stays), `!` drops the scheme tag, `~tag` writes
// another tag in its place (`~ed25519` makes `ed25519:` and the key bytes). `E` is the empty text. `T` is true, `F` is false. The cases, in order: 1 to 3 open (two signatures of
// one message, and the empty message); 4 to 6 a flipped bit of the signature, first, middle and last; 7 and 8 of the key; 9 and 10 of the message; 11 another key; 12 a signature
// made with the empty context; 13 the wrong key for the empty message and 14 the wrong message; 15 and 16 a signature one byte short and one byte long; 17 an empty signature;
// 18 and 19 a signature that is not lowercase hex; 20 and 21 a key of 31 and 33 bytes; 22 a key in capitals, 23 a key with no tag and 24 a key that is not hex; 25 to 27 an unknown or
// other tag; 28 an empty key. The json: { base, cases: [{ n, key, signature, message (hex), expect }] }.
export const SPEC = [
  ['K1', 'S1', 'M1', 'T'], ['K1', 'S2', 'M1', 'T'], ['K2', 'S3', 'M0', 'T'],
  ['K1', 'S1^0', 'M1', 'F'], ['K1', 'S1^31424', 'M1', 'F'], ['K1', 'S1^62847', 'M1', 'F'],
  ['K1^0', 'S1', 'M1', 'F'], ['K1^255', 'S1', 'M1', 'F'], ['K1', 'S1', 'M1^0', 'F'], ['K1', 'S1', 'M1^503', 'F'],
  ['K2', 'S1', 'M1', 'F'], ['K1', 'S4', 'M1', 'F'], ['K1', 'S3', 'M0', 'F'], ['K1', 'S1', 'M0', 'F'],
  ['K1', 'S1-', 'M1', 'F'], ['K1', 'S1+', 'M1', 'F'], ['K1', 'E', 'M1', 'F'], ['K1', 'S1G', 'M1', 'F'], ['K1', 'S1U', 'M1', 'F'],
  ['K1-', 'S1', 'M1', 'F'], ['K1+', 'S1', 'M1', 'F'], ['K1U', 'S1', 'M1', 'F'], ['K1!', 'S1', 'M1', 'F'], ['K1G', 'S1', 'M1', 'F'],
  ['K1~slh-dsa-sha2-128f', 'S1', 'M1', 'F'], ['K1~ed25519', 'S1', 'M1', 'F'], ['K1~SLH-DSA-SHA2-128S', 'S1', 'M1', 'F'], ['E', 'S1', 'M1', 'F'],
];
const TAG = 'slh-dsa-sha2-128s:';
const flip = (b, n) => { const c = Buffer.from(b); c[n >> 3] ^= 1 << (n % 8); return c; };
// one edit chain on text (a key or a signature, as hex with an optional tag) or on bytes (a message)
function editText(txt, ops, isKey) {
  let tag = '', hex = txt; if (isKey) { tag = TAG; hex = txt.slice(TAG.length); }
  while (ops.length) {
    const m = /^(\^\d+|-|\+|U|G|!|~[^~^]*)/.exec(ops); if (!m) throw new Error('bad edit ' + ops); const o = m[1]; ops = ops.slice(o.length);
    if (o[0] === '^') hex = flip(Buffer.from(hex, 'hex'), +o.slice(1)).toString('hex');
    else if (o === '-') hex = hex.slice(0, -2); else if (o === '+') hex += '00'; else if (o === 'U') { hex = hex.toUpperCase(); }
    else if (o === 'G') hex = 'g' + hex.slice(1); else if (o === '!') tag = ''; else tag = o.slice(1) + ':';
  }
  return tag + hex;
}
export function expand(base, key, sig, msg) {
  const get = (f, isKey) => { if (f === 'E') return ''; const m = /^([KS]\d)(.*)$/.exec(f); return editText(base[m[1]], m[2], isKey); };
  let m; { const mm = /^(M[01])(.*)$/.exec(msg); let b = mm[1] === 'M0' ? Buffer.alloc(0) : Buffer.from(`{"count":1,"root":"${base.root}","yes":true}`); let o = mm[2]; while (o) { const x = /^\^(\d+)/.exec(o); b = flip(b, +x[1]); o = o.slice(x[0].length); } m = b; }
  return { key: get(key, true), signature: get(sig, false), message: m };
}
