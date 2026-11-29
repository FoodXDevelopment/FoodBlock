// BUILDER API. Builders shared by the tests and the differential test.
//   way(ks, reach, to = 'any')    a way is {reach, to} and, each only when not empty, keys, holder, facts. In `ks` a name is a key, 'holder' is the holder weight,
//                                 a fact token (from F or FACT) is a member of `facts`, `=text` is a key written out. `to` is 'any' or a list of lists, 'self' and 'none'.
//   list(...ways), show(l, i), own(n), ALONE, K(name), key(n)
//   F(name, says)  a fact token: the key of `name` and the id of the bare reading {type:'move', says: sha256hex(canon(says))}. F.id(says) is that id.
//   FACT(name, id) a fact token for any move id. FACTS maps a token to {key, id}; way() resolves it. There is no string parsing anywhere.
//   new B().move({ take, make, cite, yes, says, saysHash, mod, junk }) -> { id, mv, ps, words }
//     take : [{ ref, t, h }]            ref a promise of an earlier move's ps; t the terms way, h the holder way (omit h: no holder show)
//     make : [{ value, unit, issuer, issuerWay, holder, terms }]               a fresh promise ({show} is the shown way of the issuer list, default way 0)
//            [{ value, unit, carry, from, draw, holder }]                      a promise that carries on (issuer, terms and unit come from the first take it draws from)
//     cite : [moves]; yes : [names]
//     says : any JSON value: the words are canon(says) and the move's `says` is SHA-256 of those bytes; saysHash: a raw 64 hex (or any value) for `says`.
//     mod(mv) mutates the new flat move before its id is taken. junk : [{ key, signature, ...fields }] extra yes blocks over the move's id (bad ones; the fields override).
//   w.reading(name, says)  writes the reading of F(name, says): its id is the fact's id (w.move({ yes: [name], says })).
//   yesOf(id, name) -> a whole yes block {type, key, root, count, moves, signature} for one move. B.yes(move, name) / w.yes(move, name) write one more.
//   B.batchYes(name, [moves | ids]) -> a yes block over many ids, one signature, Merkle ways/index/proof; w.batchYes(...) writes it. pruneYes(y, ids), joinYes(a, b).
//   A yes signs canon({count, root, yes: true}) with the context 'foodblock'; the leaf of an id is SHA-256(00 || the 64 ASCII bytes of the id).
//   A block that is no move and no yes: w.blocks.push(...) as before. canon writes null as `null` (so a malformed block can hold one; the page has no null).
//   B.view / w.w.move(i, b): the second argument of move is ignored (move(id) takes no bound); promise(id, bound) keeps its bound.
// Builders shared by the tests and the differential test. They belong to neither engine: their own canonical writer,
// their own Merkle code, their own signing. A world is a list of blocks (strings); an engine reads them.
import { createHash } from 'node:crypto';
import { keyOf, sigOf } from './keysig.mjs';

export const cmp = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b));
export const canon = v => {
  if (typeof v === 'string') return JSON.stringify(v);
  if (v === null || typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  return '{' + Object.keys(v).sort(cmp).map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
};
export const sha = (...b) => createHash('sha256').update(Buffer.concat(b.map(x => Buffer.from(x)))).digest();
export const sha256hex = x => sha(x).toString('hex');
export const idOf = move => sha(canon(move)).toString('hex');

// Merkle: leaf 00||chunk, node 01||left||right, an odd last hash carried up. Built bottom up, proof read off by index.
export function merkleRoot(chunks) { let lv = chunks.map(c => sha([0], c)); while (lv.length > 1) { const up = []; for (let i = 0; i < lv.length; i += 2) up.push(i + 1 < lv.length ? sha([1], lv[i], lv[i + 1]) : lv[i]); lv = up; } return lv[0].toString('hex'); }
export function merkleProof(chunks, i) {
  let lv = chunks.map(c => sha([0], c)); const proof = [];
  while (lv.length > 1) { const sib = i ^ 1; if (sib < lv.length) proof.push(lv[sib].toString('hex')); const up = []; for (let k = 0; k < lv.length; k += 2) up.push(k + 1 < lv.length ? sha([1], lv[k], lv[k + 1]) : lv[k]); lv = up; i >>= 1; }
  return proof;
}

// ---- yeses: a yes is a key's signature on one root of many ids. The message is canon({count, root, yes: true}).
export const yesMsg = (root, count) => Buffer.from(canon({ count, root, yes: true }));
export const leafOf = id => sha([0], id).toString('hex');                 // the root of a yes for one id
export const yesBytes = id => yesMsg(leafOf(id), 1);                      // the message a single yes signs
export const batchBlock = (key, ids, signature, o = {}) => {              // the yes block of ids (distinct, in this order); o.root / o.count override
  const u = [...new Set(ids)], chunks = u.length ? u : [''];
  return { type: 'yes', key, root: merkleRoot(chunks), count: chunks.length, moves: Object.fromEntries(u.map((id, i) => [id, { index: i, proof: merkleProof(chunks, i) }])), signature, ...o };
};

// ---- names are keys; a list remembers its ways so a move can show one
export const K = n => keyOf(n);   // a name is a key by rule: see keysig.mjs and the page's Keys paragraph
export const key = n => n === 'holder' ? n : n[0] === '=' ? n.slice(1) : K(n).pub;   // `=text` is a key written out in full
// a fact is a (key, id) pair. F and FACT give a token that stands in the keys object of way(); the token is looked up in FACTS, never read.
export const FACTS = new Map(), FACT_AT = new Map();
export const FACT = (name, id) => { const k = name + '\n' + id; if (!FACT_AT.has(k)) { const t = '\u0001fact' + FACTS.size; FACTS.set(t, { key: key(name), id }); FACT_AT.set(k, t); } return FACT_AT.get(k); };
const readingId = says => idOf({ type: 'move', says: sha256hex(canon(says)) });   // the id of the bare reading of these words
export const F = (name, says) => FACT(name, readingId(says));
F.id = readingId;
export const LISTS = new Map();
export const way = (ks, reach, to = 'any') => {
  const keys = {}, facts = {}; let holder;
  for (const [n, wt] of Object.entries(ks)) { if (n === 'holder') holder = wt; else if (FACTS.has(n)) { const f = FACTS.get(n); (facts[f.id] ??= {})[f.key] = wt; } else keys[key(n)] = wt; }
  const o = { reach, to }; if (Object.keys(keys).length) o.keys = keys; if (holder !== undefined) o.holder = holder; if (Object.keys(facts).length) o.facts = facts; return o;
};
export const list = (...ways) => { const l = { ways: ways.length, root: merkleRoot(ways.map(canon)) }; LISTS.set(l.root, ways); return l; };
export const show = (l, i) => ({ index: i, proof: merkleProof(LISTS.get(l.root).map(canon), i), way: JSON.parse(JSON.stringify(LISTS.get(l.root)[i])) });
export const own = n => list(way({ [n]: 1 }, 1)), ALONE = list(way({ holder: 1 }, 1));
export const yesOf = (id, n) => { const root = leafOf(id); return batchBlock(K(n).pub, [id], sigOf(n, yesMsg(root, 1))); };
export const K_ = ns => ns.map(n => K(n).pub).sort(cmp);
export const batchYes = (name, ms) => { const ids = ms.map(m => typeof m === 'string' ? m : m.id), u = [...new Set(ids)], chunks = u.length ? u : ['']; return batchBlock(K(name).pub, u, sigOf(name, yesMsg(merkleRoot(chunks), chunks.length))); };
export const pruneYes = (y, ids) => ({ ...y, moves: Object.fromEntries(Object.entries(y.moves).filter(([id]) => ids.some(m => (typeof m === 'string' ? m : m.id) === id))) });
export const joinYes = (a, ...rest) => ({ ...a, moves: Object.assign({}, a.moves, ...rest.map(y => y.moves)) });

// B builds a world a move at a time. view(blocks) is set by the runner: it gives {move, promise, refused} of one engine.
export class B {
  static view = null; static all = [];
  static batchYes = batchYes;
  static yes(w, m, n) { return w.yes(m, n); }
  blocks = [];
  constructor() { B.all.push(this); }
  // take: [{ref, t: terms way, h: holder way}], cite: [moves], make: [{value, issuer, issuerWay, holder, terms, unit, carry, from, draw}], yes: [names]
  // A carry on draws `draw: [[ref, amount], ...]`, or `from: ref` (the whole amount from that take); with neither, the amount is drawn from the takes of that root that are not apart,
  // in order. A take is apart when a way it uses is fenced with no "none": all of it must be drawn, by a promise that draws from nothing else.
  move({ take = [], make = [], cite = [], yes = [], says, saysHash, mod, junk = [] }) {
    const tk = [...take].sort((a, b) => cmp(a.ref.id, b.ref.id));
    const dn = v => { const [i, f = ''] = String(v).split('.'); return BigInt(i + f.padEnd(45, '0')); };
    const dt = n => { const s = n.toString().padStart(46, '0'), i = s.slice(0, -45).replace(/^0+(?=\d)/, ''), f = s.slice(-45).replace(/0+$/, ''); return f ? i + '.' + f : i; };
    const wayOf = (l, i) => LISTS.get(l.root)[i ?? 0];
    const apart = x => make.some(s => s.from && s.from.id === x.ref.id) || [wayOf(x.ref.p.terms, x.t), x.h !== undefined ? wayOf(x.ref.p.holder, x.h) : null].some(w => w && Array.isArray(w.to) && !w.to.includes('none'));
    const room = new Map(tk.map(x => [x.ref.id, dn(x.ref.p.amount.value)]));
    const drawOf = s => {
      if (s.draw) return s.draw;
      if (s.from) return [[s.from, s.value]];
      const root = tk.filter(x => x.ref.root === s.carry.root), pool = root.filter(x => !apart(x)); let left = dn(s.value); const out = [];
      for (const x of pool) { if (left <= 0n) break; const r = room.get(x.ref.id), d = r < left ? r : left; if (d > 0n) { out.push([x.ref, dt(d)]); room.set(x.ref.id, r - d); left -= d; } }
      if (left > 0n) { const x = pool.at(-1) ?? root[0]; const ref = x ? x.ref : s.carry; const i = out.findIndex(o => o[0].id === ref.id); if (i >= 0) out[i] = [ref, dt(dn(out[i][1]) + left)]; else out.push([ref, dt(left)]); }
      return out;
    };
    const makes = make.map(s => {
      const dw = s.carry || s.draw || s.from ? (s.draw ?? (s.from ? [[s.from]] : null)) : null, parent = s.carry ?? (dw ? dw[0][0] : null);
      const p = { amount: { unit: s.unit ?? (s.draw && !s.carry ? parent.p.amount.unit : 'GBP'), value: s.value }, issuer: parent ? parent.p.issuer : s.issuer, holder: s.holder, terms: parent ? parent.p.terms : s.terms };
      if (parent) p.from = Object.fromEntries(drawOf(s).map(([r, v]) => [r.id, v]));
      else p.show = show(s.issuer, s.issuerWay ?? 0);
      return p;
    });
    const mv = { type: 'move' };
    if (tk.length) mv.takes = Object.fromEntries(tk.map(x => { const e = { terms: show(x.ref.p.terms, x.t ?? 0) }; if (x.h !== undefined) e.holder = show(x.ref.p.holder, x.h); return [x.ref.id, e]; }));
    if (cite.length) mv.cites = cite.map(m => m.id).sort(cmp);
    if (makes.length) mv.makes = makes;
    let words; if (says !== undefined) { words = canon(says); mv.says = sha256hex(words); } if (saysHash !== undefined) mv.says = saysHash;
    if (mod) mod(mv);
    const id = idOf(mv), ys = yes.map(n => yesOf(id, n));   // the yes blocks follow the order of `yes`
    this.blocks.push(canon(mv)); [...ys, ...junk.map(j => ({ ...yesBlockOf(id, j.key, j.signature), ...j }))].forEach(y => this.blocks.push(canon(y)));
    return { id, mv, words, ps: makes.map((p, i) => ({ id: id + '/' + i, p, root: make[i].carry ? make[i].carry.root : make[i].draw ? make[i].draw[0][0].root : make[i].from ? make[i].from.root : id + '/' + i })) };
  }
  reading(name, says, extra = {}) { return this.move({ yes: [name], says, ...extra }); }   // its id is F(name, says)'s id
  yes(m, n) { this.blocks.push(canon(yesOf(m.id, n))); }
  batchYes(name, ms) { const y = batchYes(name, ms); this.blocks.push(canon(y)); return y; }
  get w() { const bl = this.blocks, V = B.view; return { move: (i) => V(bl).move(i), promise: (i, b) => V(bl).promise(i, b), get refused() { return V(bl).refused; } }; }   // the world is read when asked, not when w is taken
}
export const badYes = (id, key, signature) => yesBlockOf(id, key, signature);
const yesBlockOf = (id, key, signature) => ({ type: 'yes', key, root: leafOf(id), count: 1, moves: { [id]: { index: 0, proof: [] } }, signature });

// ---- seeded random
export const seeded = s0 => { let seed = s0; return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; };

// ---- random well formed worlds, a few moves of takes, makes, fences, holder keys and conflicts
const dec = x => { const v = Math.floor(x * 100) / 100; return String(v >= 0.01 ? v : 0.01); };   // an amount in pence at most
const NAMES = ['a', 'b', 'c', 'd', 'e'];
function gen_randWorld(rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)], chance = p => rnd() < p;
  const w = new B(), own_ = NAMES.map(own), pYes = pick([0.5, 1, 1, 0.8]);
  const Hs = [...own_, list(way({ a: 1, b: 1 }, 2)), list(way({ a: 1 }, 1, [own('b'), 'none']), way({ c: 1 }, 1)), list(way({ d: 1, e: 1 }, 1))];
  const Ts = [ALONE, list(way({ holder: 1, d: 1 }, 2), way({ e: 1 }, 1)), list(way({ holder: 1 }, 1), way({ e: 1 }, 1, ['self'])), list(way({ holder: 1 }, 1), way({ e: 1 }, 1, ['self', 'none'])), list(way({ holder: 1 }, 1, [own('a'), 'self']))];
  const pool = [], moves = [], n = 3 + Math.floor(rnd() * 8);
  for (let i = 0; i < n; i++) {
    const take = [], make = [];
    if (pool.length && chance(0.75)) {
      const seen = new Set(); for (let j = 0; j < 1 + Math.floor(rnd() * 2); j++) { const ref = pick(pool); if (seen.has(ref.id)) continue; seen.add(ref.id); const ways = LISTS.get(ref.p.terms.root), tt = Math.floor(rnd() * ways.length), hs = LISTS.get(ref.p.holder.root); take.push({ ref, t: tt, h: ways[tt].holder !== undefined || chance(0.8) ? Math.floor(rnd() * hs.length) : undefined }); }
      const roots = new Map(); for (const x of take) { const r = roots.get(x.ref.root) ?? { ref: x.ref, sum: 0 }; r.sum += +x.ref.p.amount.value; roots.set(x.ref.root, r); }
      for (const r of roots.values()) {
        const rt = take.filter(x => x.ref.root === r.ref.root);
        if (chance(0.4)) { for (const x of rt) for (let k = 0; k < 1 + (chance(0.25) ? 1 : 0); k++) if (chance(0.92)) make.push({ value: dec(+x.ref.p.amount.value * (chance(0.8) ? 1 / (k + 1) : rnd() * 1.3)), carry: r.ref, from: x.ref, holder: pick(Hs) }); }   // one bucket for each take: the way with no "none"
        else for (let k = 0; k < 1 + Math.floor(rnd() * 2); k++) if (chance(0.9)) make.push({ value: dec(r.sum * (chance(0.93) ? rnd() / (k ? 2 : 1.2) : 1.5)), carry: r.ref, from: chance(0.3) ? pick(rt).ref : undefined, holder: pick(Hs) });
      }
    }
    if (!pool.length || chance(0.35)) for (let k = 0; k < 1 + Math.floor(rnd() * 2); k++) make.push({ value: chance(0.5) ? String(1 + Math.floor(rnd() * 40)) : dec(0.01 + rnd() * 40), unit: chance(0.9) ? 'GBP' : 'EUR', issuer: pick([...own_, list(way({ a: 1, b: 1 }, 2))]), holder: pick(Hs), terms: pick(Ts) });
    const yes = chance(0.1) ? [] : NAMES.filter(() => chance(pYes)); if (chance(0.1)) yes.push(...yes);
    const m = w.move({ take, make, yes, junk: chance(0.1) ? [{ key: key('a'), signature: 'ab'.repeat(64) }] : [] }); moves.push(m); pool.push(...m.ps);
  }
  return { w, moves, pool };
}

// ---- malformed blocks: mutate a parsed block, truncate, insert bad characters
export function mutate(o, rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  const c = JSON.parse(JSON.stringify(o)), paths = []; (function walk(v, p) { paths.push(p); if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], [...p, k]); })(c, []);
  const p = pick(paths.filter(x => x.length)), par = p.slice(0, -1).reduce((v, k) => v[k], c), k = p.at(-1);
  const junk = [null, 1.5, -1, 0, '', [], {}, 'x', '0', '0.00', 1e21, true, false, 2 ** 31, 2 ** 31 - 1, 'holder', '0'.repeat(64), 'a'.repeat(64), -0, 'e'.repeat(64) + '/0', [1], { a: 1 }, ['a'.repeat(64)], [[]], 'self', 'any', 'slh-dsa-sha2-128s:' + 'a'.repeat(64), 'move', 'yes', { ['a'.repeat(64)]: { a: 1 } }, { ['a'.repeat(64) + '/0']: '1' }, { ['a'.repeat(64) + '/0']: 1 }, { index: 0, proof: [], way: { keys: { a: 1 }, reach: 1, to: 'any' } }, 'none'];
  const op = Math.floor(rnd() * 6);
  if (op === 0) { if (Array.isArray(par)) par.splice(k, 1); else delete par[k]; }
  else if (op === 1) par[k] = pick(junk);
  else if (op === 2) { if (!Array.isArray(par)) par.extra = 1; else par.push(pick(junk)); }
  else if (op === 3 && Array.isArray(par)) par.reverse();
  else if (op === 4 && typeof par[k] === 'string') par[k] = [par[k]];            // text wrapped in an array
  else if (typeof par[k] === 'string') par[k] = par[k].slice(1) + 'g';
  return c;
}
export function malformedBlocks(src, rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)], chance = p => rnd() < p, out = [];
  for (let i = 0; i < 4; i++) {
    const obj = mutate(JSON.parse(pick(src)), rnd); let s; try { s = canon(obj); } catch { s = JSON.stringify(obj); }
    out.push(s); if (chance(0.15)) out.push(JSON.stringify(obj));                // not canonical spelling of the same value
    if (chance(0.3)) out.push(s.slice(0, Math.floor(rnd() * s.length)));
    if (chance(0.1)) { const q = Math.floor(rnd() * s.length), bad = pick([[0xc0, 0xaf], [0xed, 0xa0, 0x80], [0xff], [0xc3], [0xef, 0xbb, 0xbf], [0xf4, 0x90, 0x80, 0x80]]); out.push(Buffer.concat([Buffer.from(s.slice(0, q)), Buffer.from(bad), Buffer.from(s.slice(q))])); }
    if (chance(0.2)) { const q = Math.floor(rnd() * s.length); out.push(s.slice(0, q) + pick(['"', '{', ']', '\\', '\u0000', ' ', 'é', '\\u0041', ' ', '\u007f']) + s.slice(q)); }
  }
  return out;
}

// ---- wild worlds: more ways, reaches, fences and merges than randWorld, to find where two readers could part
function gen_randWorld2(rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)], chance = p => rnd() < p, ns = ['a', 'b', 'c', 'd', 'e', 'f'];
  const w = new B(), O = ns.map(own), pYes = pick([0.4, 0.7, 1]);
  const HL = [...O, list(way({ a: 1, b: 1 }, 2)), list(way({ a: 1, b: 2, c: 1 }, 3), way({ d: 1 }, 1)), list(way({ e: 1 }, 1, chance(0.5) ? [O[0], O[1], 'none'] : [O[0], O[1]]), way({ f: 1 }, 1))];
  const toPool = [...O.slice(0, 3), HL[6], HL[7]];
  const mkWay = () => { const ks = {}; for (const n of ns.filter(() => chance(0.35))) ks[n] = 1 + Math.floor(rnd() * 2); if (chance(0.5)) ks.holder = 1; if (!Object.keys(ks).length) ks.a = 1;
    const tot = Object.values(ks).reduce((x, y) => x + y, 0), to0 = pick(['any', 'any', [], ['self'], [pick(toPool)], [pick(toPool), 'self'], [pick(toPool), pick(toPool)].filter((x, i, a) => a.indexOf(x) === i)]), to = Array.isArray(to0) && chance(0.5) ? [...to0, 'none'] : to0; return way(ks, Math.max(1, Math.min(tot + (chance(0.1) ? 1 : 0), 1 + Math.floor(rnd() * 3))), to); };
  const Ts = Array.from({ length: 6 }, () => list(...Array.from({ length: 1 + Math.floor(rnd() * 3) }, mkWay)));
  const Iss = [...O.slice(0, 3), list(way({ a: 1, b: 1 }, 2)), list(way({ a: 1 }, 1), way({ b: 1 }, 1)), list(way({ c: 1 }, 1), way({ a: 1, b: 1 }, 1))];
  const pool = [], moves = [], n = 3 + Math.floor(rnd() * 9);
  for (let i = 0; i < n; i++) {
    const take = [], make = [], seen = new Set();
    if (pool.length && chance(0.8)) for (let j = 0; j < 1 + Math.floor(rnd() * 3); j++) {
      const ref = pick(pool); if (seen.has(ref.id)) continue; seen.add(ref.id);
      const ways = LISTS.get(ref.p.terms.root), tt = Math.floor(rnd() * ways.length), hs = LISTS.get(ref.p.holder.root), needs = ways[tt].holder !== undefined;
      take.push({ ref, t: tt, h: needs ? (chance(0.93) ? Math.floor(rnd() * hs.length) : undefined) : (chance(0.04) ? 0 : undefined) });
    }
    const roots = new Map(); for (const x of take) { const r = roots.get(x.ref.root) ?? { ref: x.ref, sum: 0 }; r.sum += +x.ref.p.amount.value; roots.set(x.ref.root, r); }
    for (const r of roots.values()) {
      const outs = pick([0, 1, 1, 2]), allowed = [], rt = take.filter(x => x.ref.root === r.ref.root);
      for (const x of rt) for (const wy of [LISTS.get(x.ref.p.terms.root)[x.t], x.h !== undefined ? LISTS.get(x.ref.p.holder.root)[x.h] : null]) if (wy && Array.isArray(wy.to)) for (const e of wy.to) if (e !== 'none') allowed.push(e === 'self' ? x.ref.p.holder : e);
      const mode = pick(['pool', 'pool', 'split', 'mixed']);
      if (mode === 'split') { for (const x of rt) { const al = []; for (const wy of [LISTS.get(x.ref.p.terms.root)[x.t], x.h !== undefined ? LISTS.get(x.ref.p.holder.root)[x.h] : null]) if (wy && Array.isArray(wy.to)) for (const e of wy.to) if (e !== 'none') al.push(e === 'self' ? x.ref.p.holder : e);
          for (let k = 0; k < pick([1, 1, 2]); k++) if (chance(0.93)) make.push({ value: dec(+x.ref.p.amount.value * (chance(0.8) ? 1 / (k + 1) : rnd() * 1.3)), carry: r.ref, from: x.ref, holder: al.length && chance(0.7) ? pick(al) : pick(HL) }); } continue; }
      for (let k = 0; k < outs; k++) make.push({ value: dec(chance(0.8) ? r.sum / outs : r.sum * (rnd() * 1.3)), carry: r.ref, from: mode === 'mixed' && chance(0.5) ? pick(rt).ref : undefined, holder: allowed.length && chance(0.7) ? pick(allowed) : pick(HL) });
    }
    if (!pool.length || chance(0.3)) for (let k = 0; k < 1 + Math.floor(rnd() * 2); k++) { const issuer = pick(Iss); make.push({ value: chance(0.5) ? String(1 + Math.floor(rnd() * 30)) : dec(0.01 + rnd() * 30), unit: pick(['GBP', 'GBP', 'GBP', 'EUR']), issuer, issuerWay: Math.floor(rnd() * LISTS.get(issuer.root).length), holder: pick(HL), terms: pick(Ts) }); }
    const yes = chance(0.08) ? [] : ns.filter(() => chance(pYes));
    const m = w.move({ take, make, yes, junk: chance(0.1) ? [{ key: key('a'), signature: 'ab'.repeat(64) }, { key: 'x', signature: 'y' }] : [] }); moves.push(m); pool.push(...m.ps);
  }
  return { w, moves, pool };
}

// ---- worlds: merges (one promise drawn from several takes), facts and cites, readings
function gen_randWorld3(rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)], chance = p => rnd() < p, ns = ['a', 'b', 'c', 'd', 'e', 'f'];
  const w = new B(), O = ns.map(own), pYes = pick([0.5, 0.8, 1]);
  const S = [{ batch: 'b7', listeria: 'no' }, { batch: 'b7', listeria: 'yes' }, { batch: 'b8' }], F1 = F('lab', S[0]), F2 = F('lab', S[1]), F3 = F('eve', S[0]);
  const HL = [...O, list(way({ a: 1, b: 1 }, 2)), list(way({ a: 1, [F1]: 1 }, 2), way({ c: 1 }, 1)), list(way({ d: 1, [F2]: 1 }, 1))];
  const Ts = [ALONE, ALONE,
    list(way({ holder: 1 }, 1), way({ e: 1 }, 1)),
    list(way({ holder: 1 }, 1), way({ f: 1 }, 1, ['self']), way({ d: 1, e: 1 }, 2)),
    list(way({ holder: 1, [F1]: 1 }, 2), way({ d: 1 }, 1, [O[0], 'self', 'none'])),
    list(way({ a: 1, [F1]: 1 }, 2, [O[1]]), way({ c: 1 }, 1)),
    list(way({ a: 1, [F1]: 1, [F2]: 1 }, 2), way({ a: 1 }, 1)),
    list(way({ holder: 1, [F3]: 1 }, 1), way({ b: 1, c: 1 }, 2))];
  const pool = [], readings = [], moves = [], n = 4 + Math.floor(rnd() * 9), cents = v => { const [i, f = ''] = String(v).split('.'); return BigInt(i + f.padEnd(2, '0').slice(0, 2)); }, dtx = c => { const s = c.toString().padStart(3, '0'); return (s.slice(0, -2) + '.' + s.slice(-2)).replace(/\.?0+$/, ''); };
  for (let i = 0; i < n; i++) {
    const take = [], make = [], cite = [], seen = new Set(); let says, signers;
    if (chance(0.3)) {                                                   // a reading, signed by the lab, or by someone else, or by nobody
      says = pick([...S, ...S, 'x']); signers = pick([['lab'], ['lab'], ['lab', 'eve'], ['eve'], []]);
      const m = w.move({ take: [], make: [], cite: chance(0.1) && readings.length ? [pick(readings)] : [], yes: signers, says }); moves.push(m); readings.push(m); continue;
    }
    if (pool.length && chance(0.85)) for (let j = 0; j < 1 + Math.floor(rnd() * 3); j++) {
      const ref = pick(pool); if (seen.has(ref.id)) continue; seen.add(ref.id);
      const ways = LISTS.get(ref.p.terms.root), tt = Math.floor(rnd() * ways.length), hs = LISTS.get(ref.p.holder.root);
      take.push({ ref, t: tt, h: ways[tt].holder !== undefined ? (chance(0.9) ? Math.floor(rnd() * hs.length) : undefined) : (chance(0.03) ? 0 : undefined) });
    }
    const groups = new Map(); for (const x of take) { const k = x.ref.p.amount.unit + x.ref.p.issuer.root + x.ref.p.terms.root; groups.set(k, [...(groups.get(k) ?? []), x]); }
    if (chance(0.1) && take.length > 1) groups.set('mix', take);          // a draw across unlike takes
    for (const g of groups.values()) {
      const outs = pick([1, 1, 2]), allowed = []; for (const x of g) for (const wy of [LISTS.get(x.ref.p.terms.root)[x.t], x.h !== undefined ? LISTS.get(x.ref.p.holder.root)[x.h] : null]) if (wy && Array.isArray(wy.to)) for (const e of wy.to) if (e !== 'none') allowed.push(e === 'self' ? x.ref.p.holder : e);
      for (let k = 0; k < outs; k++) {
        const draw = g.filter(() => chance(0.85)).map(x => [x.ref, dtx(chance(0.8) ? cents(x.ref.p.amount.value) / BigInt(outs) || 1n : chance(0.5) ? cents(x.ref.p.amount.value) : cents(x.ref.p.amount.value) * 13n / 10n)]).filter(d => cents(d[1]) > 0n);
        if (!draw.length) continue;
        make.push({ value: dtx(draw.reduce((a, d) => a + cents(d[1]), 0n) + (chance(0.04) ? 1n : 0n)), draw, holder: allowed.length && chance(0.7) ? pick(allowed) : pick(HL) });
      }
    }
    if (!pool.length || chance(0.3)) for (let k = 0; k < 1 + Math.floor(rnd() * 2); k++) make.push({ value: chance(0.5) ? String(1 + Math.floor(rnd() * 30)) : dtx(1n + BigInt(Math.floor(rnd() * 3000))), unit: pick(['GBP', 'GBP', 'EUR']), issuer: pick(O.slice(0, 3)), holder: pick(HL), terms: pick(Ts) });
    for (const r of readings) if (chance(0.5)) cite.push(r); if (chance(0.03)) cite.push({ id: 'e'.repeat(64) }); if (chance(0.05) && moves.length) cite.push(pick(moves)); if (chance(0.1) && pool.length) cite.push(pick(pool));   // links to moves, to promises, to nothing
    const uniq = [...new Map(cite.map(c => [c.id, c])).values()];
    const yes = chance(0.08) ? [] : [...ns, 'lab', 'eve'].filter(() => chance(pYes));
    const m = w.move({ take, make, cite: uniq, yes }); moves.push(m); pool.push(...m.ps);
  }
  return { w, moves, pool, merges: true };
}

// A yes is a 7,856 byte signature that takes 130 ms to make, so the random worlds are drawn from three fixed banks of 120 worlds (built once from a fixed seed, their yeses signed once and kept in cache/).
// A diff or a test that asks for a random world gets one of the bank, so its moves and signatures repeat from world to world; what varies is the choice, and every cut-down, mutation, shuffle and repeat made on it.
// FBBANK: the quick gate draws from the first 20 of each bank (the same worlds, a prefix), so a cold checkout signs 60 worlds, not 360.
const BANK = +(process.env.FBBANK ?? 120), bankOf = (gen, seed) => { let b = null; return rnd => { b ??= (r => Array.from({ length: BANK }, () => gen(r)))(seeded(seed)); return b[Math.floor(rnd() * BANK)]; }; };
export const randWorld = bankOf(gen_randWorld, 1001), randWorld2 = bankOf(gen_randWorld2, 1002), randWorld3 = bankOf(gen_randWorld3, 1003);
