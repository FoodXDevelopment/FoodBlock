// FoodBlock 2.0, engine 1. Plain Node, node:crypto only. Written from core.md alone: parse a block (a move or a yes), the six rules
// (a move stands), the yeses (batched under a Merkle root), and the answers (a move, a promise with its rungs), in the answer shapes of the page.
import { createHash, createPublicKey, verify as nodeVerify } from 'node:crypto';

export const LIMITS = { block_bytes: 65536, depth: 32, decimal_digits: 40 };
const MAXW = 2147483647, HEX64 = /^[0-9a-f]{64}$/, PID = /^[0-9a-f]{64}\/(0|[1-9][0-9]{0,9})$/;
const hex64 = v => typeof v === 'string' && HEX64.test(v), pidOk = v => typeof v === 'string' && PID.test(v) && +v.slice(65) <= MAXW;
const DEC = /^(0\.[0-9]*[1-9]|[1-9][0-9]*(\.[0-9]*[1-9])?)$/;
const KEY_SAYS_YES = /^slh-dsa-sha2-128s:[0-9a-f]{64}$/, SIG = /^[0-9a-f]{15712}$/;
const SPKI = '3030300b0609608648016503040314032100', rawOf = key => Buffer.from(key.slice(18), 'hex');
export const CTX = Buffer.from('foodblock');
let ops = 0; export const getOps = () => ops;                       // work counter, for the boundedness test

// ---- the signature: SLH-DSA-SHA2-128s (FIPS 205), pure, context "foodblock". Node does it; the spellings are checked here.
const koOf = key => createPublicKey({ key: Buffer.concat([Buffer.from(SPKI, 'hex'), rawOf(key)]), format: 'der', type: 'spki' });
export function slhVerify(keyHex, sigHex, msg, ko) {
  if (!(msg instanceof Uint8Array) || typeof keyHex !== 'string' || typeof sigHex !== 'string' || !KEY_SAYS_YES.test(keyHex) || !SIG.test(sigHex)) return false;
  ops++; try { return nodeVerify(null, msg, { key: ko ?? koOf(keyHex), context: CTX }, Buffer.from(sigHex, 'hex')); } catch { return false; }
}
export const cmp = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b));   // ids and keys sort by UTF-8 bytes
const sha = (...b) => createHash('sha256').update(Buffer.concat(b)).digest();
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// ---- canonical bytes (no null, whole numbers within 2^53, sorted keys, well-formed text)
export function canon(v) {
  ops++;
  if (typeof v === 'string') { if (!v.isWellFormed()) throw new Error('text'); return JSON.stringify(v); }
  if (typeof v === 'number') { if (!Number.isSafeInteger(v) || Object.is(v, -0)) throw new Error('number'); return String(v); }
  if (typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (isObj(v)) return '{' + Object.keys(v).sort(cmp).map(k => canon(k) + ':' + canon(v[k])).join(',') + '}';
  throw new Error('type');   // null, undefined, anything else
}
export const idOf = move => sha(Buffer.from(canon(move))).toString('hex');
const yesMsg = (root, count) => Buffer.from(`{"count":${count},"root":"${root}","yes":true}`);

// ---- Merkle: leaf 00||item, node 01||l||r, an odd last hash is carried up
const leaf = s => sha(Buffer.from([0]), Buffer.from(s)), node = (l, r) => sha(Buffer.from([1]), l, r);
function levels(chunks) { let lv = chunks.map(leaf); const all = [lv]; while (lv.length > 1) { const nx = []; for (let i = 0; i < lv.length; i += 2) nx.push(i + 1 < lv.length ? node(lv[i], lv[i + 1]) : lv[i]); all.push(lv = nx); } return all; }
export const merkleRoot = chunks => levels(chunks).at(-1)[0].toString('hex');
export function merkleProof(chunks, i) {
  const pr = []; for (const lv of levels(chunks)) { if (lv.length < 2) break; if (i % 2) pr.push(lv[i - 1].toString('hex')); else if (i + 1 < lv.length) pr.push(lv[i + 1].toString('hex')); i >>= 1; } return pr;
}
function merkleOk(chunk, i, n, proof, root) {
  if (!(i < n)) return false;
  let h = leaf(chunk), p = 0;
  for (let w = n; w > 1; w = Math.ceil(w / 2), i = Math.floor(i / 2)) {
    ops++;
    if (i % 2) { if (p >= proof.length) return false; h = node(Buffer.from(proof[p++], 'hex'), h); }
    else if (i + 1 < w) { if (p >= proof.length) return false; h = node(h, Buffer.from(proof[p++], 'hex')); }
  }
  return p === proof.length && h.toString('hex') === root;
}

// ---- shapes. Everything throws BAD on a wrong shape; nothing else is thrown. Every test is on the type first.
const BAD = Symbol('shape');
const need = c => { ops++; if (!c) throw BAD; };
const exact = (o, req, opt = []) => { need(isObj(o)); const k = Object.keys(o); need(req.every(x => own(o, x)) && k.every(x => req.includes(x) || opt.includes(x))); };
const int = (v, lo, hi = MAXW) => need(typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi);
const lk = l => l.ways + ':' + l.root;                                       // a list as one comparable text
const vList = l => { exact(l, ['ways', 'root']); int(l.ways, 1); need(hex64(l.root)); };
const nonEmpty = o => isObj(o) && Object.keys(o).length > 0;
function vWay(w, mode) {                                                     // mode: 'terms' (holder, facts), 'holder' (facts), 'issuer' (neither)
  exact(w, ['reach', 'to'], ['keys', 'holder', 'facts']); int(w.reach, 1);
  if (own(w, 'keys')) { need(nonEmpty(w.keys)); for (const [k, v] of Object.entries(w.keys)) { need(k !== ''); int(v, 1); } }
  if (own(w, 'holder')) { need(mode === 'terms'); int(w.holder, 1); }
  need(own(w, 'keys') || own(w, 'holder'));
  if (own(w, 'facts')) {
    need(mode !== 'issuer' && nonEmpty(w.facts));
    for (const [id, km] of Object.entries(w.facts)) { need(hex64(id) && nonEmpty(km)); for (const [k, v] of Object.entries(km)) { need(k !== ''); int(v, 1); } }
  }
  if (w.to !== 'any') {
    need(Array.isArray(w.to)); w.to.forEach(e => { if (e !== 'self' && e !== 'none') vList(e); });
    need(new Set(w.to.map(e => typeof e === 'string' ? e : lk(e))).size === w.to.length);
  }
}
const vShow = (s, mode) => { exact(s, ['index', 'proof', 'way']); int(s.index, 0); need(Array.isArray(s.proof) && s.proof.every(hex64)); vWay(s.way, mode); };
const dec = v => need(typeof v === 'string' && DEC.test(v) && v.replace('.', '').length <= LIMITS.decimal_digits);
function vPromise(p) {
  exact(p, ['amount', 'holder', 'issuer', 'terms'], ['from', 'show']); need(own(p, 'from') !== own(p, 'show'));
  exact(p.amount, ['unit', 'value']); need(typeof p.amount.unit === 'string' && p.amount.unit !== ''); dec(p.amount.value);
  vList(p.issuer); vList(p.holder); vList(p.terms);
  if (own(p, 'from')) { need(nonEmpty(p.from)); for (const [k, v] of Object.entries(p.from)) { need(pidOk(k)); dec(v); } }
  else vShow(p.show, 'issuer');
}
function vMove(m) {
  exact(m, ['type'], ['takes', 'cites', 'makes', 'says']); need(m.type === 'move');
  if (own(m, 'takes')) {
    need(nonEmpty(m.takes));
    for (const [k, e] of Object.entries(m.takes)) { need(pidOk(k)); exact(e, ['terms'], ['holder']); vShow(e.terms, 'terms'); if (own(e, 'holder')) vShow(e.holder, 'holder'); }
  }
  if (own(m, 'cites')) { const c = m.cites; need(Array.isArray(c) && c.length > 0 && c.every((t, i) => (hex64(t) || pidOk(t)) && (i === 0 || cmp(c[i - 1], t) < 0))); }
  if (own(m, 'makes')) { need(Array.isArray(m.makes) && m.makes.length > 0); m.makes.forEach(vPromise); }
  if (own(m, 'says')) need(hex64(m.says));
}
function vYes(y) {
  exact(y, ['type', 'key', 'root', 'count', 'moves', 'signature']); need(y.type === 'yes' && typeof y.key === 'string' && y.key.length > 0 && typeof y.signature === 'string' && hex64(y.root));
  int(y.count, 1); need(isObj(y.moves));
  for (const [id, e] of Object.entries(y.moves)) { need(hex64(id)); exact(e, ['index', 'proof']); int(e.index, 0); need(Array.isArray(e.proof) && e.proof.every(hex64)); }
}
const depthOf = s => { let d = 0, m = 0, q = false; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '\\') i++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{' || c === '[') m = Math.max(m, ++d); else if (c === '}' || c === ']') d = Math.max(0, d - 1); } return m; };
const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

// parse one block (bytes or text). Never throws. {refused} has no id; {yes}; or a move {id, m, err} where err says it breaks rule 1.
export function parse(input) {
  try {
    let s = input;
    if (input instanceof Uint8Array) { try { s = UTF8.decode(input); } catch { return { refused: 1 }; } }
    if (typeof s !== 'string' || Buffer.byteLength(s) > LIMITS.block_bytes || depthOf(s) > LIMITS.depth) return { refused: 1 };
    let v; try { v = JSON.parse(s); } catch { return { refused: 1 }; }
    try { if (canon(v) !== s) return { refused: 1 }; } catch { return { refused: 1 }; }
    if (!isObj(v) || typeof v.type !== 'string' || (v.type !== 'move' && v.type !== 'yes')) return { refused: 1 };
    if (v.type === 'yes') { try { vYes(v); } catch (x) { if (x !== BAD) throw x; return { refused: 1 }; } return { yes: v }; }
    const e = { id: sha(Buffer.from(s)).toString('hex'), m: v, err: false };
    try { vMove(v); } catch (x) { if (x !== BAD) throw x; e.err = true; }
    return e;
  } catch { return { refused: 1 }; }
}

const amt = v => { const [i, f = ''] = v.split('.'); return BigInt(i + f.padEnd(LIMITS.decimal_digits, '0')); };
const split = pid => { const k = pid.indexOf('/'); return [pid.slice(0, k), pid.slice(k + 1)]; };
const lo = (l, s) => s.index < l.ways && merkleOk(canon(s.way), s.index, l.ways, s.proof, l.root);   // a show opens to its list
const bnd = b => { if (!(typeof b === 'bigint' ? b >= 1n : typeof b === 'number' && Number.isInteger(b) && b >= 1)) throw new RangeError('bound is a whole number of at least 1'); };

// ---- a reader: the blocks it is given, read once. Order never matters; yeses are pooled by key and id.
export function world(blocks) {
  const mv = new Map(), idx = new Map(), taker = new Map(), seen = new Set(); let refused = 0;
  for (const b of Array.isArray(blocks) ? [...blocks] : []) {
    ops++; const r = parse(b);
    if (r.refused) { refused++; continue; }
    const key = typeof b === 'string' ? b : Buffer.from(b).toString('latin1'); if (seen.has(key)) continue; seen.add(key);
    if (r.yes) {
      const y = r.yes;
      for (const [id, e] of Object.entries(y.moves)) {
        if (!(e.index < y.count)) continue;
        let km = idx.get(id); if (!km) idx.set(id, km = new Map());
        let a = km.get(y.key); if (!a) km.set(y.key, a = []);
        a.push({ y, e });
      }
    } else if (!mv.has(r.id)) mv.set(r.id, r);
  }
  for (const e of mv.values()) if (!e.err) for (const t of Object.keys(e.m.takes ?? {})) { ops++; if (!taker.has(t)) taker.set(t, []); taker.get(t).push(e.id); }

  // a key has said yes to an id when a yes of that key, covering it, verifies. Each distinct (key, root, count, signature) is verified once, and only when asked.
  const VC = new Map(), KO = new Map(), SD = new Map();
  const sigOk = (key, y) => {
    const ck = key + '|' + y.root + '|' + y.count + '|' + y.signature; let r = VC.get(ck);
    if (r === undefined) {
      r = false;
      if (KEY_SAYS_YES.test(key) && SIG.test(y.signature)) { let ko = KO.get(key); if (!ko) KO.set(key, ko = koOf(key)); r = slhVerify(key, y.signature, yesMsg(y.root, y.count), ko); }
      VC.set(ck, r);
    }
    return r;
  };
  const said = (id, key) => {
    const ck = id + '|' + key; let r = SD.get(ck); if (r !== undefined) return r;
    r = false;
    for (const { y, e } of idx.get(id)?.get(key) ?? []) { ops++; if (merkleOk(id, e.index, y.count, e.proof, y.root) && sigOk(key, y)) { r = true; break; } }
    SD.set(ck, r); return r;
  };
  const signers = id => [...(idx.get(id)?.keys() ?? [])].filter(k => said(id, k)).sort(cmp);

  // a way is met when the weights that said yes reach `reach`; a fact only adds weight; holder counts only where its way is met
  const met = (w, id, hm) => {
    let s = 0, real = false;
    for (const [k, v] of Object.entries(w.keys ?? {})) { ops++; if (said(id, k)) { s += v; real = true; } }
    if (w.holder !== undefined && hm) { s += w.holder; real = true; }
    for (const [fid, km] of Object.entries(w.facts ?? {})) for (const [k, v] of Object.entries(km)) { ops++; if (said(fid, k)) s += v; }
    return real && s >= w.reach;
  };

  const J = new Map();
  const judge = id => { let r = J.get(id); if (!r) J.set(id, r = judge1(id)); return r; };
  function judge1(id) {
    const e = mv.get(id); if (!e) return { status: 'missing' };
    if (e.err) return { status: 'breaks', rule: 1 };
    const m = e.m, tk = Object.entries(m.takes ?? {}), mk = m.makes ?? [];
    const miss = new Set(); let bad = false;
    const T = tk.map(([pid, s]) => {                                          // rule 2
      ops++; const [mid, ix] = split(pid), me = mv.get(mid);
      if (!me) { miss.add(mid); return null; }
      if (me.err || +ix >= (me.m.makes ?? []).length) { bad = true; return null; }
      return { pid, p: me.m.makes[+ix], s, a: amt(me.m.makes[+ix].amount.value) };
    });
    if (bad) return { status: 'breaks', rule: 2 };
    if (miss.size) return { status: 'lacks makers', makers: [...miss].sort(cmp) };
    for (const t of T) {                                                      // rule 3
      ops++; if (!lo(t.p.terms, t.s.terms)) return { status: 'breaks', rule: 3 };
      if (t.s.holder !== undefined && !(t.s.terms.way.holder !== undefined && lo(t.p.holder, t.s.holder))) return { status: 'breaks', rule: 3 };
    }
    for (const p of mk) if (p.show !== undefined) { ops++; if (!(lo(p.issuer, p.show) && p.show.way.to === 'any')) return { status: 'breaks', rule: 4 }; }   // rule 4
    const byPid = new Map(T.map(t => [t.pid, t])), drawn = new Map(), outs = new Map();   // rule 5
    for (const p of mk) if (p.from !== undefined) {
      let sum = 0n;
      for (const [q, v] of Object.entries(p.from)) {
        ops++; const t = byPid.get(q); if (!t) return { status: 'breaks', rule: 5 };
        if (t.p.amount.unit !== p.amount.unit || lk(t.p.issuer) !== lk(p.issuer) || lk(t.p.terms) !== lk(p.terms)) return { status: 'breaks', rule: 5 };
        const a = amt(v); sum += a; drawn.set(q, (drawn.get(q) ?? 0n) + a);
        if (!outs.has(q)) outs.set(q, []); outs.get(q).push(p);
      }
      if (sum !== amt(p.amount.value)) return { status: 'breaks', rule: 5 };
    }
    for (const [q, v] of drawn) if (v > byPid.get(q).a) return { status: 'breaks', rule: 5 };
    for (const t of T) for (const w of [t.s.terms.way, t.s.holder?.way]) if (w && w.to !== 'any') {   // rule 6
      ops++; const os = outs.get(t.pid) ?? [], allow = new Set(w.to.filter(x => x !== 'none').map(x => lk(x === 'self' ? t.p.holder : x)));
      for (const p of os) if (!allow.has(lk(p.holder))) return { status: 'breaks', rule: 6 };
      if (!w.to.includes('none') && ((drawn.get(t.pid) ?? 0n) !== t.a || os.some(p => Object.keys(p.from).length > 1))) return { status: 'breaks', rule: 6 };
    }
    const lack = [];                                                          // the yeses
    for (const t of T) {
      const hm = t.s.holder ? met(t.s.holder.way, id, false) : false;
      if (t.s.holder && !hm) lack.push('holder:' + t.pid);
      if (!met(t.s.terms.way, id, hm)) lack.push('terms:' + t.pid);
    }
    mk.forEach((p, i) => { if (p.show !== undefined && !met(p.show.way, id, false)) lack.push('issuer:' + i); });
    if (lack.length) return { status: 'lacks yeses', ways: lack.sort(cmp) };
    return { status: 'stands', reading: !tk.length && !mk.length ? signers(id) : undefined };
  }

  // who took a promise: moves that stand; the keys named are those in a way shown for it that said yes to the taker, in two or more takers
  function info(q) {
    const ts = (taker.get(q) ?? []).filter(x => judge(x).status === 'stands').sort(cmp), n = new Map();
    for (const x of ts) {
      const s = mv.get(x).m.takes[q], ks = new Set([...Object.keys(s.terms.way.keys ?? {}), ...Object.keys(s.holder?.way.keys ?? {})]);
      for (const k of ks) if (said(x, k)) n.set(k, (n.get(k) ?? 0) + 1);
    }
    return { takers: ts, keys: [...n].filter(([, c]) => c > 1).map(([k]) => k).sort(cmp) };
  }

  function promise(pid, bound) {
    bnd(bound); ops++;
    if (!pidOk(pid)) return { rung: 'no such promise' };
    const [mid, ix] = split(pid), me = mv.get(mid);
    if (me && (me.err || +ix >= (me.m.makes ?? []).length)) return { rung: 'no such promise' };
    const S = new Set([mid]), q = [pid], seenP = new Set([pid]), conf = new Set();
    for (let h = 0; h < q.length && S.size <= bound; h++) {                   // the moves behind it: its maker, and, while makers stand, the makers of what it came from
      ops++; const [m, i] = split(q[h]); if (judge(m).status !== 'stands') continue;
      const p = mv.get(m).m.makes[+i]; if (p.from === undefined) continue;
      for (const t of Object.keys(p.from)) { ops++; S.add(split(t)[0]); if (!seenP.has(t)) { seenP.add(t); conf.add(t); q.push(t); } }
    }
    if (S.size > bound) return { rung: 'past the bound' };
    const incomplete = [...S].filter(x => judge(x).status !== 'stands').sort(cmp);
    if (incomplete.length) return { rung: 'incomplete', incomplete };
    const o = info(pid), conflicts = [...conf].sort(cmp).map(c => ({ promise: c, ...info(c) })).filter(c => c.takers.length > 1);
    if (o.takers.length === 0) return { rung: 'no taker', conflicts };
    if (o.takers.length === 1) return { rung: 'taken', takers: o.takers, conflicts };
    return { rung: 'taken twice', takers: o.takers, keys: o.keys, conflicts };
  }
  function move(id) {
    if (typeof id !== 'string' || !hex64(id)) return { answer: 'missing' };
    const j = judge(id);
    if (j.status === 'missing') return { answer: 'missing' };
    if (j.status === 'breaks') return { answer: 'breaks', rule: j.rule };
    if (j.status === 'lacks makers') return { answer: 'lacks makers', makers: j.makers };
    if (j.status === 'lacks yeses') return { answer: 'lacks yeses', ways: j.ways };
    return j.reading ? { answer: 'stands', keys: j.reading } : { answer: 'stands' };
  }
  const promiseOf = pid => { const [a, b] = split(pid), e = mv.get(a); return e && !e.err ? e.m.makes?.[+b] : undefined; };
  return { move, promise, promiseOf, ids: () => [...mv.keys()].sort(cmp), refused };
}

// the call the page names, makeReader(blocks) -> { move, promise, refused }
export function makeReader(blocks) { const w = world(blocks); return { move: i => w.move(i), promise: (i, b) => w.promise(i, b), refused: w.refused, ids: () => w.ids() }; }

// effect(move, blocks, mine): the arithmetic a signer reads before she signs. Fails (throws) if the bytes are not a move of the shape.
// mine is { keys: [text], holders: [{ways, root}] }: a member that is not of that shape names nothing.
export function effect(moveBytes, blocks, mine) {
  const r = parse(moveBytes); if (r.refused || r.yes || r.err) throw new Error('not a move');
  const m = r.m, W = world(blocks), arr = x => Array.isArray(x) ? x : [], mm = mine && typeof mine === 'object' ? mine : {};
  const M = new Set(arr(mm.keys).filter(k => typeof k === 'string' && k !== '')), listOne = k => lk({ ways: 1, root: leaf(canon({ keys: { [k]: 1 }, reach: 1, to: 'any' })).toString('hex') });
  const goodList = h => h && typeof h === 'object' && !Array.isArray(h) && Object.keys(h).length === 2 && Number.isSafeInteger(h.ways) && h.ways >= 0 && typeof h.root === 'string';
  const mineL = new Set([...M].map(listOne)); for (const h of arr(mm.holders)) if (goodList(h)) mineL.add(lk({ ways: h.ways, root: h.root }));
  const has = w => Object.keys(w.keys ?? {}).some(k => M.has(k));
  const L = l => ({ ways: l.ways, root: l.root }), item = (pid, p) => ({ promise: pid, unit: p.amount.unit, value: p.amount.value, issuer: L(p.issuer), terms: L(p.terms), holder: L(p.holder) });
  const leaves = [], ways = [], arrives = [], owes = [], others = [];
  for (const [pid, s] of Object.entries(m.takes ?? {})) {
    const p = W.promiseOf(pid);
    if (has(s.terms.way) || (s.holder && has(s.holder.way))) leaves.push(p ? item(pid, p) : { promise: pid, missing: true });
    ways.push({ use: 'terms:' + pid, way: s.terms.way }); if (s.holder) ways.push({ use: 'holder:' + pid, way: s.holder.way });
  }
  (m.makes ?? []).forEach((p, i) => { if (p.show) ways.push({ use: 'issuer:' + i, way: p.show.way }); });
  (m.makes ?? []).forEach((p, i) => {
    const pid = r.id + '/' + i; (mineL.has(lk(p.holder)) ? arrives : others).push(item(pid, p));
    if (p.show && has(p.show.way)) owes.push(item(pid, p));
  });
  const sumw = o => Object.values(o).reduce((a, b) => a + b, 0), canSay = k => KEY_SAYS_YES.test(k);
  const out = ways.map(({ use, way: w }) => {
    const oth = Object.keys(w.keys ?? {}).filter(k => !M.has(k)).sort(cmp);
    const K = oth.filter(canSay).reduce((a, k) => a + w.keys[k], 0), H = w.holder ?? 0, F = Object.values(w.facts ?? {}).reduce((a, km) => a + sumw(km), 0);
    return { use, to: w.to, others: oth, alone: K + H + F >= w.reach && (K > 0 || H > 0) };
  }).sort((a, b) => cmp(a.use, b.use));
  const byP = (a, b) => cmp(a.promise, b.promise);
  return { move: r.id, ...(m.says !== undefined ? { says: m.says } : {}), leaves: leaves.sort(byP), arrives: arrives.sort(byP), owes: owes.sort(byP), others: others.sort(byP), ways: out };
}
