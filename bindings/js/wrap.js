// The page's reader, and a tiny writer. The reader has no logic here: the Rust core does the reading, canonical bytes, ids, Merkle, key generation and signing, and this gives its answers back as plain objects.
// The writer helpers below only put the pieces of a move in the places the page names (a key text as a one-key way, a carried promise's amount, the holder show, the salt of her words, the native signer). No wallet, no policy, no storage, no transport.
import { makeReader as make, listOf, writeMove, signYes, yesToSign, yesAssemble, keyOfSecret, keygen as kg, accountable as acc, saysHash } from './pkg/foodblock.js';
export { verify, effect, saysHash } from './pkg/foodblock.js';

// free() lets go of the reader's memory at once. Without it the memory is let go when the garbage collector runs, which needs the event loop to turn.
export const makeReader = blocks => {
  const r = make(blocks);
  return { move: id => r.move(id), promise: (id, bound) => r.promise(id, bound), refused: r.refused, free: () => r.free(), [Symbol.dispose]: () => r.free() };
};

// ---- the writer
const random = n => crypto.getRandomValues(new Uint8Array(n));
/** FIPS 205 key generation from secure randomness: { key, secretKey }. */
export const keygen = () => kg(random(48));
// A native signer, where there is one: Node's own `node:crypto` (OpenSSL's SLH-DSA-SHA2-128s, pure, with the context "foodblock"). A browser has none, and signs with the WebAssembly (the Rust slh-dsa crate).
// The yes block is the same either way: the Rust core makes the message to sign and the block around the signature; only the signature itself comes from OpenSSL.
const PKCS8_PREFIX = '3052020100300b06096086480165030403140440';   // PKCS#8 of id-slh-dsa-sha2-128s (2.16.840.1.101.3.4.3.20), then the 64 byte secret key
let native;                                                       // undefined: not tried yet; null: there is none; else { createPrivateKey, sign }
const nativeSigner = async () => {
  if (native !== undefined) return native;
  native = null;
  try {
    if (typeof process === 'undefined' || !process.versions?.node) return native;
    const c = await import(/* @vite-ignore */ 'node:' + 'crypto');
    const probe = c.createPrivateKey({ key: Buffer.from(PKCS8_PREFIX + '00'.repeat(64), 'hex'), format: 'der', type: 'pkcs8' });   // throws where OpenSSL has no SLH-DSA
    void probe; native = c;
  } catch { native = null; }
  return native;
};
const CONTEXT = new TextEncoder().encode('foodblock');
/** One yes block (bytes) over a move id or an array of move ids (a batch under one signature). Async: signing takes a moment.
 *  It signs with Node's native SLH-DSA (OpenSSL) whenever it is available, and with the WebAssembly signer where it is not (browsers). `{ native: false }` forces the WebAssembly. The yes has the same shape either way. */
export const sign = async (secretKey, moveIds, { native: useNative = true } = {}) => {
  const ids = [].concat(moveIds), c = useNative ? await nativeSigner() : null;
  if (!c) return signYes(secretKey, ids, random(16));
  const key = keyOfSecret(secretKey), message = yesToSign(ids);
  const priv = c.createPrivateKey({ key: Buffer.from(PKCS8_PREFIX + secretKey, 'hex'), format: 'der', type: 'pkcs8' });
  const signature = await new Promise((ok, no) => c.sign(null, message, { key: priv, context: CONTEXT }, (e, sig) => e ? no(e) : ok(sig)));
  return yesAssemble(key, ids, signature.toString('hex'));
};

// A way is a key text (that key alone), or { keys: {key: weight}, holder, facts: {id: {key: weight}}, reach, to } with reach 1 and to 'any' unless written.
// A `to` is 'any', or an array of 'self', 'none' and lists.
const list = l => { const ways = (Array.isArray(l) ? l : [l]).map(way), r = listOf(ways); return { ways, root: r.root, proofs: r.proofs }; };
const head = l => ({ ways: l.ways.length, root: l.root });
const way = w => {
  if (typeof w === 'string') return { keys: { [w]: 1 }, reach: 1, to: 'any' };
  const to = w.to ?? 'any';
  return { ...w, reach: w.reach ?? 1, to: to === 'any' ? to : to.map(e => e === 'self' || e === 'none' ? e : head(list(e))) };
};
const show = (l, i) => ({ index: i, proof: l.proofs[i], way: l.ways[i] });

/** The keys in the `keys` of every way of a terms list and needed in each: every double take of the promise names them. */
export const accountable = terms => acc((Array.isArray(terms) ? terms : [terms]).map(way));

/** A promise to put in a move. Fresh: { value, unit, issuer, holder, terms } (each a way or a list of ways); way 0 of its issuer list is shown, so it must be open.
 *  Carrying on: { from: [promise, ...] or [[promise, amount], ...], holder, value? }: it has their issuer, unit and terms, and the whole amount of one take unless `value` is written. */
export const makePromise = ({ value, unit, issuer, holder, terms, from }) => {
  const h = list(holder);
  if (!from && !unit) throw new Error('a fresh promise needs a unit: the protocol has no default unit');
  if (!from) return { amount: { unit, value }, issuer: list(issuer), holder: h, terms: list(terms) };
  const src = from.map(f => Array.isArray(f) ? f : [f, f.amount.value]), p = src[0][0];
  return { amount: { unit: p.amount.unit, value: value ?? src[0][1] }, from: Object.fromEntries(src.map(([q, a]) => [q.id, a])), issuer: p.issuer, holder: h, terms: p.terms };
};

/** Her words as bytes, a writer convention (never a core rule): 32 bytes of secure randomness, then the text (UTF-8) or bytes she gives, so a hash of short words cannot be guessed. */
const wordsOf = (words, salt) => { const b = typeof words === 'string' ? new TextEncoder().encode(words) : words, s0 = salt ? random(32) : new Uint8Array(0), out = new Uint8Array(s0.length + b.length); out.set(s0); out.set(b, s0.length); return out; };
/** The reverse of the convention: { salt, content } of words made with the salt on (the first 32 bytes, and the rest). */
export const openWords = wordsBytes => { if (!(wordsBytes instanceof Uint8Array) || wordsBytes.length < 32) throw new Error('words made with the salt are at least 32 bytes'); return { salt: wordsBytes.slice(0, 32), content: wordsBytes.slice(32) }; };
/** A move: { takes: [promise | { promise, terms = 0, holder }], makes: [promise], cites: [id], says }. A take shows way `terms` of its terms, and way 0 of its holder list when that way has a `holder` weight
 *  (or whichever `holder` index is written). `says` is the 64 hex of the hash of her words (`saysHash(bytes)`).
 *  Returns { id, block, makes } (block is the canonical bytes; makes are the promises with their ids). It throws when the reader would refuse the block or the move breaks rule 1. */
export const makeMove = ({ takes = [], makes = [], cites = [], says, words, salt = true } = {}) => {
  if (words !== undefined && says !== undefined) throw new Error('give her words or their hash (says), not both');
  const wordsBytes = words === undefined ? undefined : wordsOf(words, salt);
  if (wordsBytes) says = saysHash(wordsBytes);
  const tk = takes.map(t => t.promise ? { terms: 0, ...t } : { promise: t, terms: 0 });
  const m = { type: 'move' };
  if (tk.length) m.takes = Object.fromEntries(tk.map(({ promise: p, terms, holder }) => { const e = { terms: show(p.terms, terms) }; if (holder !== undefined || 'holder' in p.terms.ways[terms]) e.holder = show(p.holder, holder ?? 0); return [p.id, e]; }));
  if (cites.length) m.cites = [...cites].sort();
  if (makes.length) m.makes = makes.map(p => ({ amount: p.amount, ...(p.from ? { from: p.from } : { show: show(p.issuer, 0) }), holder: head(p.holder), issuer: head(p.issuer), terms: head(p.terms) }));
  if (says !== undefined) m.says = says;
  const { id, bytes } = writeMove(m);
  return { id, block: bytes, makes: makes.map((p, i) => ({ ...p, id: id + '/' + i })), ...(wordsBytes ? { wordsBytes } : {}) };
};
