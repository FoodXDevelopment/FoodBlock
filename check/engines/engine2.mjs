// engine2.mjs -- FoodBlock 2.0, engine 2. Written from core.md alone, apart from engine 1. The literal reader: each sentence of the page is one small function.
// Plain Node, node:crypto only.
//
//   makeReader(blocks) -> { move(id), promise(id, bound), refused, ids(), effect(moveBytes, mine) }
//   slhVerify(key, signature, message) -> boolean        the signature section's test
//   getOps()                                              work counter
// Lists in answers are in ascending UTF-8 byte order of each id, key or way text.
import { createHash, createPublicKey, verify as cverify } from 'node:crypto';

export const LIMITS = { block_bytes: 65536, depth: 32, decimal_digits: 40 };
const MAXW = 2147483647, MAXSAFE = 9007199254740991;
let ops = 0; export const getOps = () => ops;
const sha = (b) => createHash('sha256').update(b).digest();
const hex = (b) => b.toString('hex');
const HEX64 = /^[0-9a-f]{64}$/;
const PIDRE = /^[0-9a-f]{64}\/(0|[1-9][0-9]{0,9})$/;
const isPid = (s) => typeof s === 'string' && PIDRE.test(s) && Number(s.slice(65)) <= MAXW;
const isHex64 = (s) => typeof s === 'string' && HEX64.test(s);
const VALUE = /^(0\.[0-9]*[1-9]|[1-9][0-9]*(\.[0-9]*[1-9])?)$/;
class Refuse extends Error {}
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const U8 = (s) => Buffer.from(s, 'utf8');
const cmp = (a, b) => Buffer.compare(U8(a), U8(b));
export const byteSort = (a) => [...a].sort(cmp);
const exact = (o, req, opt = []) => isObj(o) && req.every((k) => k in o) && Object.keys(o).every((k) => req.includes(k) || opt.includes(k));
const whole = (n) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAXW;
const index31 = (n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAXW;

// ================= canonical bytes =================
function esc(s) {
  let o = '"';
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (ch === '"') o += '\\"';
    else if (ch === '\\') o += '\\\\';
    else if (c === 8) o += '\\b'; else if (c === 9) o += '\\t'; else if (c === 10) o += '\\n';
    else if (c === 12) o += '\\f'; else if (c === 13) o += '\\r';
    else if (c < 0x20) o += '\\u00' + c.toString(16).padStart(2, '0');
    else o += ch;
  }
  return o + '"';
}
export function canonical(v) {
  if (v === true) return 'true';
  if (v === false) return 'false';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return esc(v);
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  return '{' + byteSort(Object.keys(v)).map((k) => esc(k) + ':' + canonical(v[k])).join(',') + '}';
}
export const canonicalBytes = (v) => U8(canonical(v));

// Reads exactly canonical bytes of an object, or throws Refuse.
export function parseCanonical(buf) {
  if (buf.length > LIMITS.block_bytes) throw new Refuse('size');
  const dec = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  const bad = (m) => { throw new Refuse(m); };
  let p = 0;
  const ESC = { 0x22: 0x22, 0x5c: 0x5c, 0x62: 8, 0x74: 9, 0x6e: 10, 0x66: 12, 0x72: 13 };
  const str = () => {
    if (buf[p] !== 0x22) bad('string expected');
    p++;
    const out = [];
    for (;;) {
      if (p >= buf.length) bad('unterminated');
      const c = buf[p++];
      if (c === 0x22) break;
      if (c < 0x20) bad('raw control');
      if (c === 0x5c) {
        const e = buf[p++];
        if (e in ESC) out.push(ESC[e]);
        else if (e === 0x75) {
          const s = buf.toString('latin1', p, p + 4);
          if (!/^00[01][0-9a-f]$/.test(s)) bad('escape');
          const v = parseInt(s, 16);
          if (v === 8 || v === 9 || v === 10 || v === 12 || v === 13) bad('escape');
          out.push(v); p += 4;
        } else bad('escape');
      } else out.push(c);
    }
    try { return dec.decode(Uint8Array.from(out)); } catch { return bad('not UTF-8'); }
  };
  const val = (d) => {
    const c = buf[p];
    if (c === 0x7b) {
      if (d + 1 > LIMITS.depth) bad('depth');
      p++;
      const o = Object.create(null);
      if (buf[p] === 0x7d) { p++; return o; }
      let prev = null;
      for (;;) {
        const k = str(), kb = U8(k);
        if (prev && Buffer.compare(prev, kb) >= 0) bad('key order');
        prev = kb;
        if (buf[p++] !== 0x3a) bad('colon');
        o[k] = val(d + 1);
        const n = buf[p++];
        if (n === 0x7d) return o;
        if (n !== 0x2c) bad('comma');
      }
    }
    if (c === 0x5b) {
      if (d + 1 > LIMITS.depth) bad('depth');
      p++;
      const a = [];
      if (buf[p] === 0x5d) { p++; return a; }
      for (;;) {
        a.push(val(d + 1));
        const n = buf[p++];
        if (n === 0x5d) return a;
        if (n !== 0x2c) bad('comma');
      }
    }
    if (c === 0x22) return str();
    if (buf.toString('latin1', p, p + 4) === 'true') { p += 4; return true; }
    if (buf.toString('latin1', p, p + 5) === 'false') { p += 5; return false; }
    if (c === 0x2d || (c >= 0x30 && c <= 0x39)) {
      const s = p;
      while (buf[p] === 0x2d || (buf[p] >= 0x30 && buf[p] <= 0x39)) p++;
      const t = buf.toString('latin1', s, p);
      if (!/^(0|-?[1-9][0-9]*)$/.test(t)) bad('number');
      const b = BigInt(t);
      if (b > BigInt(MAXSAFE) || b < -BigInt(MAXSAFE)) bad('number range');
      return Number(b);
    }
    return bad('value');   // includes null
  };
  if (buf[0] !== 0x7b) bad('not an object');
  const value = val(0);
  if (p !== buf.length) bad('trailing bytes');
  return value;
}

// ================= Merkle =================
const leafOf = (b) => sha(Buffer.concat([Buffer.from([0]), b]));
const nodeOf = (l, r) => sha(Buffer.concat([Buffer.from([1]), l, r]));
export function merkleRoot(items) {
  let lv = items.map(leafOf);
  while (lv.length > 1) {
    const nx = [];
    for (let i = 0; i < lv.length; i += 2) nx.push(i + 1 < lv.length ? nodeOf(lv[i], lv[i + 1]) : lv[i]);
    lv = nx;
  }
  return hex(lv[0]);
}
// Does `proof` open the leaf hash for item index i of n to root (hex)?
function opens(leaf, i, n, proof, root) {
  if (!(Number.isInteger(i) && i >= 0 && i < n)) return false;
  let h = leaf, w = n, k = 0;
  while (w > 1) {
    ops++;
    if (i % 2 === 1) { if (k >= proof.length) return false; h = nodeOf(Buffer.from(proof[k++], 'hex'), h); }
    else if (i + 1 < w) { if (k >= proof.length) return false; h = nodeOf(h, Buffer.from(proof[k++], 'hex')); }
    i = Math.floor(i / 2); w = Math.ceil(w / 2);
  }
  return k === proof.length && hex(h) === root;
}
const opensList = (list, show) => opens(leafOf(canonicalBytes(show.way)), show.index, list.ways, show.proof, list.root);

// ================= the signature =================
const CTX = Buffer.from('foodblock');
const SCHEME = 'slh-dsa-sha2-128s:', SIG_HEX_LEN = 2 * 7856, KEY_LEN = 32;
const SPKI_PREFIX = Buffer.concat([Buffer.from([0x30, 0x30, 0x30, 0x0b, 0x06, 0x09]), Buffer.from('608648016503040314', 'hex'), Buffer.from([0x03, 0x21, 0x00])]);
const lowerHex = (t) => /^[0-9a-f]*$/.test(t);
export function slhVerify(key, sigHex, msg, keyObjs) {
  try {
    if (!(msg instanceof Uint8Array) || typeof key !== 'string' || typeof sigHex !== 'string') return false;
    if (!key.startsWith(SCHEME) || key.length !== SCHEME.length + 2 * KEY_LEN || sigHex.length !== SIG_HEX_LEN) return false;
    const kh = key.slice(SCHEME.length); if (!lowerHex(kh) || !lowerHex(sigHex)) return false;
    ops++; let ko = keyObjs?.get(key); if (!ko) { ko = createPublicKey({ key: Buffer.concat([SPKI_PREFIX, Buffer.from(kh, 'hex')]), format: 'der', type: 'spki' }); keyObjs?.set(key, ko); }
    return cverify(null, msg, { key: ko, context: CTX }, Buffer.from(sigHex, 'hex'));
  } catch { return false; }
}

// ================= exact decimals =================
const SCALE = 40;
const dec = (s) => { const [i, f = ''] = s.split('.'); return BigInt(i + f.padEnd(SCALE, '0')); };
const decOk = (v) => typeof v === 'string' && VALUE.test(v) && v.replace(/[^0-9]/g, '').length <= LIMITS.decimal_digits;

// ================= rule 1: the shape of a move =================
const listOk = (l) => exact(l, ['ways', 'root']) && whole(l.ways) && isHex64(l.root);
const weightsOk = (o) => isObj(o) && Object.keys(o).length > 0 && Object.keys(o).every((k) => k !== '' && whole(o[k]));
// mode: 'terms' (holder and facts may stand), 'holder' (facts, no holder), 'issuer' (neither)
function wayOk(w, mode) {
  if (!exact(w, ['reach', 'to'], ['keys', 'holder', 'facts']) || !whole(w.reach)) return false;
  if ('keys' in w && !weightsOk(w.keys)) return false;
  if ('holder' in w && (!whole(w.holder) || mode !== 'terms')) return false;
  if (!('keys' in w) && !('holder' in w)) return false;
  if ('facts' in w) {
    if (mode === 'issuer' || !isObj(w.facts) || !Object.keys(w.facts).length) return false;
    for (const [f, ks] of Object.entries(w.facts)) if (!isHex64(f) || !weightsOk(ks)) return false;
  }
  if (w.to === 'any') return true;
  if (!Array.isArray(w.to)) return false;
  const seen = new Set();
  for (const e of w.to) {
    if (!(e === 'self' || e === 'none' || listOk(e))) return false;
    const c = canonical(e); if (seen.has(c)) return false; seen.add(c);
  }
  return true;
}
const showOk = (s, mode) => exact(s, ['index', 'proof', 'way']) && index31(s.index) && Array.isArray(s.proof) && s.proof.every(isHex64) && wayOk(s.way, mode);
function promiseOk(p) {
  if (!exact(p, ['amount', 'holder', 'issuer', 'terms'], ['from', 'show'])) return false;
  if (('from' in p) === ('show' in p)) return false;
  const a = p.amount;
  if (!exact(a, ['unit', 'value']) || typeof a.unit !== 'string' || a.unit === '' || !decOk(a.value)) return false;
  if (!listOk(p.issuer) || !listOk(p.terms) || !listOk(p.holder)) return false;
  if ('from' in p) {
    if (!isObj(p.from)) return false;
    const ks = Object.keys(p.from);
    return ks.length > 0 && ks.every((k) => isPid(k) && decOk(p.from[k]));
  }
  return showOk(p.show, 'issuer');
}
function citesOk(a) {
  if (!Array.isArray(a) || !a.length) return false;
  return a.every((x, i) => (isHex64(x) || isPid(x)) && (i === 0 || cmp(a[i - 1], x) < 0));
}
function moveShapeOk(m) {
  if (!exact(m, ['type'], ['takes', 'cites', 'makes', 'says']) || m.type !== 'move') return false;
  if ('takes' in m) {
    if (!isObj(m.takes) || !Object.keys(m.takes).length) return false;
    for (const [k, e] of Object.entries(m.takes)) {
      if (!isPid(k) || !exact(e, ['terms'], ['holder']) || !showOk(e.terms, 'terms') || ('holder' in e && !showOk(e.holder, 'holder'))) return false;
    }
  }
  if ('cites' in m && !citesOk(m.cites)) return false;
  if ('makes' in m && !(Array.isArray(m.makes) && m.makes.length > 0 && m.makes.every(promiseOk))) return false;
  if ('says' in m && !isHex64(m.says)) return false;
  return true;
}
const yesShapeOk = (y) => {
  if (!exact(y, ['type', 'key', 'root', 'count', 'moves', 'signature']) || y.type !== 'yes') return false;
  if (typeof y.key !== 'string' || y.key.length === 0 || typeof y.signature !== 'string' || !isHex64(y.root) || !whole(y.count) || !isObj(y.moves)) return false;
  return Object.entries(y.moves).every(([id, e]) => isHex64(id) && exact(e, ['index', 'proof']) && index31(e.index) && Array.isArray(e.proof) && e.proof.every(isHex64));
};

// ================= the reader =================
const sameList = (a, b) => a.ways === b.ways && a.root === b.root;
const MKEY = (k, id) => id + '\n' + k;

class Reader {
  constructor(blocks) {
    this.refused = 0;
    this.moves = new Map();        // id -> { v, ok }
    this.cands = new Map();        // id -> Map(key -> [candidate])
    this.sigMemo = new Map();      // [key,root,count,sig] -> bool
    this.saidMemo = new Map();
    this.keyObjs = new Map();
    this.moveMemo = new Map();
    this.takesOf = new Map();      // promise id -> [move ids that take it]
    const seen = new Set();
    for (const b of Array.isArray(blocks) ? blocks : []) this.add(b, seen);
  }
  add(b, seen) {
    let buf;
    if (typeof b === 'string') { if (!b.isWellFormed()) { this.refused++; return; } buf = U8(b); } else if (b instanceof Uint8Array) buf = Buffer.from(b); else { this.refused++; return; }
    let v;
    try { v = parseCanonical(buf); } catch (e) { if (!(e instanceof Refuse)) throw e; this.refused++; return; }
    if (typeof v.type !== 'string') { this.refused++; return; }
    if (v.type === 'move') {
      const id = hex(sha(buf));
      if (seen.has(id)) return; seen.add(id);
      const ok = moveShapeOk(v);
      this.moves.set(id, { v, ok });
      if (ok && v.takes) for (const p of Object.keys(v.takes)) (this.takesOf.get(p) ?? this.takesOf.set(p, []).get(p)).push(id);
    } else if (v.type === 'yes') {
      if (!yesShapeOk(v)) { this.refused++; return; }
      const h = hex(sha(buf)); if (seen.has(h)) return; seen.add(h);
      for (const [id, e] of Object.entries(v.moves)) {
        let byKey = this.cands.get(id); if (!byKey) this.cands.set(id, byKey = new Map());
        let l = byKey.get(v.key); if (!l) byKey.set(v.key, l = []);
        l.push({ key: v.key, root: v.root, count: v.count, sig: v.signature, index: e.index, proof: e.proof });
      }
    } else this.refused++;
  }
  ids() { return byteSort([...this.moves.keys()]); }

  // ---- yeses ----
  sigOk(c) {
    const k = JSON.stringify([c.key, c.root, c.count, c.sig]);
    let r = this.sigMemo.get(k);
    if (r === undefined) r = this.sigMemo.set(k, slhVerify(c.key, c.sig, U8(`{"count":${c.count},"root":"${c.root}","yes":true}`), this.keyObjs)).get(k);
    return r;
  }
  said(key, id) {
    const mk = MKEY(key, id);
    let r = this.saidMemo.get(mk);
    if (r !== undefined) return r;
    r = false;
    const l = this.cands.get(id)?.get(key);
    if (l) {
      const leaf = leafOf(U8(id));
      for (const c of l) if (opens(leaf, c.index, c.count, c.proof, c.root) && this.sigOk(c)) { r = true; break; }
    }
    this.saidMemo.set(mk, r);
    return r;
  }
  yesKeys(id) {
    const out = [];
    for (const k of this.cands.get(id)?.keys() ?? []) if (this.said(k, id)) out.push(k);
    return byteSort(out);
  }
  // a way is met: weights of what said yes reach `reach`, with a key or the holder among them
  metWay(w, id, holderMet) {
    let weight = 0, main = false;
    for (const [k, wt] of Object.entries(w.keys ?? {})) if (this.said(k, id)) { weight += wt; main = true; }
    if (w.holder !== undefined && holderMet) { weight += w.holder; main = true; }
    for (const [f, ks] of Object.entries(w.facts ?? {})) for (const [k, wt] of Object.entries(ks)) if (this.said(k, f)) weight += wt;
    return main && weight >= w.reach;
  }

  // ---- a promise as its maker made it ----
  made(pid) {
    const mk = this.moves.get(pid.slice(0, 64));
    if (!mk) return { given: false };
    if (!mk.ok) return { given: true, bad: true };
    const p = (mk.v.makes ?? [])[Number(pid.slice(65))];
    return p ? { given: true, p, mk } : { given: true, bad: true };
  }

  // ---- a move, judged alone (section 4 and the answer order of section 6) ----
  move(id) {
    if (typeof id !== 'string' || !HEX64.test(id) || !this.moves.has(id)) return { answer: 'missing' };
    let a = this.moveMemo.get(id);
    if (!a) this.moveMemo.set(id, a = this.judge(id));
    return a;
  }
  judge(id) {
    const { v: m, ok } = this.moves.get(id);
    if (!ok) return { answer: 'breaks', rule: 1 };
    const takes = Object.entries(m.takes ?? {}), makes = m.makes ?? [];
    // rule 2, and the makers that are missing
    const info = new Map(), missing = new Set();
    for (const [pid, entry] of takes) {
      const r = this.made(pid);
      if (r.given && r.bad) return { answer: 'breaks', rule: 2 };
      if (!r.given) missing.add(pid.slice(0, 64)); else info.set(pid, { p: r.p, entry });
    }
    if (missing.size) return { answer: 'lacks makers', makers: byteSort([...missing]) };
    // the permanent failures, rule by rule
    const broken = new Set();
    const fenced = [];   // { pid, way }
    for (const [pid, { p, entry }] of info) {
      const tw = entry.terms.way;
      if (!opensList(p.terms, entry.terms)) broken.add(3);
      if (entry.holder) {
        if (tw.holder === undefined) broken.add(3);
        if (!opensList(p.holder, entry.holder)) broken.add(3);
      }
      if (tw.to !== 'any') fenced.push({ pid, way: tw });
      if (entry.holder && entry.holder.way.to !== 'any') fenced.push({ pid, way: entry.holder.way });
    }
    makes.forEach((p) => { if (p.show && (!opensList(p.issuer, p.show) || p.show.way.to !== 'any')) broken.add(4); });
    // rule 5
    const drawn = new Map();   // take id -> exact sum drawn
    for (const p of makes) {
      if (!p.from) continue;
      let sum = 0n;
      for (const [k, x] of Object.entries(p.from)) {
        const t = info.get(k);
        if (!t) { broken.add(5); continue; }
        sum += dec(x);
        drawn.set(k, (drawn.get(k) ?? 0n) + dec(x));
        const tp = t.p;
        if (tp.amount.unit !== p.amount.unit || !sameList(tp.issuer, p.issuer) || !sameList(tp.terms, p.terms)) broken.add(5);
      }
      if (sum !== dec(p.amount.value)) broken.add(5);
    }
    for (const [k, s] of drawn) if (info.get(k) && s > dec(info.get(k).p.amount.value)) broken.add(5);
    // rule 6
    for (const { pid, way } of fenced) {
      const t = info.get(pid), draws = makes.filter((p) => p.from && pid in p.from);
      const allowed = way.to.filter((e) => e !== 'none').map((e) => (e === 'self' ? t.p.holder : e));
      for (const p of draws) if (!allowed.some((l) => sameList(l, p.holder))) broken.add(6);
      if (!way.to.includes('none')) {
        if ((drawn.get(pid) ?? 0n) !== dec(t.p.amount.value)) broken.add(6);
        for (const p of draws) if (Object.keys(p.from).length > 1) broken.add(6);
      }
    }
    for (const r of [3, 4, 5, 6]) if (broken.has(r)) return { answer: 'breaks', rule: r };
    // yeses
    const lacks = [];
    for (const [pid, { entry }] of info) {
      const hm = entry.holder ? this.metWay(entry.holder.way, id, false) : false;
      if (!this.metWay(entry.terms.way, id, hm)) lacks.push('terms:' + pid);
      if (entry.holder && !hm) lacks.push('holder:' + pid);
    }
    makes.forEach((p, i) => { if (p.show && !this.metWay(p.show.way, id, false)) lacks.push('issuer:' + i); });
    if (lacks.length) return { answer: 'lacks yeses', ways: byteSort(lacks) };
    if (!takes.length && !makes.length) return { answer: 'stands', keys: this.yesKeys(id) };
    return { answer: 'stands' };
  }
  stands(id) { return this.move(id).answer === 'stands'; }

  // ---- a promise ----
  promise(id, bound) {
    if (!(typeof bound === 'bigint' ? bound >= 1n : typeof bound === 'number' && Number.isInteger(bound) && bound >= 1)) throw new RangeError('bound must be a whole number of at least 1');
    if (!isPid(id)) return { rung: 'no such promise' };
    const first = this.made(id);
    if (first.given && first.bad) return { rung: 'no such promise' };
    // the walk: each promise once, each move behind counted once
    const behind = new Set(), seenP = new Set([id]), stack = [id], came = [];
    while (stack.length) {
      const q = stack.pop();
      behind.add(q.slice(0, 64));
      if (behind.size > bound) return { rung: 'past the bound' };
      const r = this.made(q);
      if (!r.given || !this.stands(q.slice(0, 64))) continue;
      for (const f of Object.keys(r.p.from ?? {})) if (!seenP.has(f)) { seenP.add(f); came.push(f); stack.push(f); }
    }
    const incomplete = byteSort([...behind].filter((m) => !this.moves.has(m) || !this.stands(m)));
    if (incomplete.length) return { rung: 'incomplete', incomplete };
    const conflicts = [];
    for (const q of byteSort(came)) {
      const t = this.takers(q);
      if (t.length >= 2) conflicts.push({ promise: q, takers: t, keys: this.blame(q, t) });
    }
    const takers = this.takers(id);
    if (!takers.length) return { rung: 'no taker', conflicts };
    if (takers.length === 1) return { rung: 'taken', takers, conflicts };
    return { rung: 'taken twice', takers, keys: this.blame(id, takers), conflicts };
  }
  takers(q) { return byteSort((this.takesOf.get(q) ?? []).filter((m) => this.stands(m))); }
  // keys that, in at least two takers, are among the `keys` of a way shown for q and said yes to that taker
  blame(q, takers) {
    const count = new Map();
    for (const t of takers) {
      const e = this.moves.get(t).v.takes[q], mine = new Set();
      for (const w of [e.terms.way, e.holder?.way]) for (const k of Object.keys(w?.keys ?? {})) if (this.said(k, t)) mine.add(k);
      for (const k of mine) count.set(k, (count.get(k) ?? 0) + 1);
    }
    return byteSort([...count].filter(([, n]) => n >= 2).map(([k]) => k));
  }

  // ---- effect: arithmetic for a signer ----
  // mine is { keys: [text], holders: [{ways, root}] }; a member that is not of that shape names nothing.
  effect(bytes, mine) {
    const buf = typeof bytes === 'string' ? U8(bytes) : Buffer.from(bytes);
    const m = parseCanonical(buf);
    if (!moveShapeOk(m)) throw new Error('not a move');
    const id = hex(sha(buf)), mi = mine && typeof mine === 'object' ? mine : {}, list = (x) => (Array.isArray(x) ? x : []);
    const me = new Set(list(mi.keys).filter((k) => typeof k === 'string' && k !== ''));
    const hasMe = (w) => Object.keys(w.keys ?? {}).some((k) => me.has(k));
    const lst = (l) => ({ ways: l.ways, root: l.root });
    const row = (pid, p) => ({ promise: pid, unit: p.amount.unit, value: p.amount.value, issuer: lst(p.issuer), terms: lst(p.terms), holder: lst(p.holder) });
    const leaves = [];
    for (const [pid, e] of Object.entries(m.takes ?? {})) {
      const r = this.made(pid);
      if (!(hasMe(e.terms.way) || (e.holder && hasMe(e.holder.way)))) continue;
      leaves.push(!r.given || r.bad ? { promise: pid, missing: true } : row(pid, r.p));
    }
    const own = [...me].map((k) => { const w = { keys: { [k]: 1 }, reach: 1, to: 'any' }; return { ways: 1, root: hex(leafOf(canonicalBytes(w))) }; });
    for (const h of list(mi.holders)) if (isObj(h) && Object.keys(h).length === 2 && Number.isSafeInteger(h.ways) && h.ways >= 0 && typeof h.root === 'string') own.push({ ways: h.ways, root: h.root });
    const arrives = [], owes = [], others = [];
    (m.makes ?? []).forEach((p, i) => {
      const pid = id + '/' + i;
      (own.some((l) => sameList(l, p.holder)) ? arrives : others).push(row(pid, p));
      if (p.show && hasMe(p.show.way)) owes.push(row(pid, p));
    });
    const ways = [];
    const describe = (use, w) => {
      const oth = byteSort(Object.keys(w.keys ?? {}).filter((k) => !me.has(k)));
      let K = 0, F = 0;
      for (const k of oth) if (k.startsWith(SCHEME) && k.length === SCHEME.length + 2 * KEY_LEN && lowerHex(k.slice(SCHEME.length))) K += w.keys[k];
      const H = w.holder ?? 0;
      for (const ks of Object.values(w.facts ?? {})) for (const x of Object.values(ks)) F += x;
      ways.push({ use, to: w.to, others: oth, alone: K + H + F >= w.reach && (K > 0 || H > 0) });
    };
    for (const [pid, e] of Object.entries(m.takes ?? {})) { describe('terms:' + pid, e.terms.way); if (e.holder) describe('holder:' + pid, e.holder.way); }
    (m.makes ?? []).forEach((p, i) => { if (p.show) describe('issuer:' + i, p.show.way); });
    const by = (f) => (a, b) => cmp(f(a), f(b)), P = by((x) => x.promise);
    return { move: id, ...(m.says !== undefined ? { says: m.says } : {}), leaves: leaves.sort(P), arrives: arrives.sort(P), owes: owes.sort(P), others: others.sort(P), ways: ways.sort(by((x) => x.use)) };
  }
}

export function makeReader(blocks) {
  const r = new Reader(blocks);
  return { move: (i) => r.move(i), promise: (i, b) => r.promise(i, b), refused: r.refused, ids: () => r.ids(), effect: (m, mine) => r.effect(m, mine) };
}
