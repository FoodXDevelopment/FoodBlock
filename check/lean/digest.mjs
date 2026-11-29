// The Lean model as a fifth reader. The Lean model (proofs/FoodBlock/Model.lean, run as Exec.lean) has no bytes, SHA-256,
// signature or Merkle. This script is the harness: it reads blocks as bytes, using the trusted crypto of engine1, and writes a DIGEST
// that holds only what the model reads: for each world,
//   blocks    each accepted block, as a move (its id, wf, and the shape fields the model reads) or a yes (key, id) that verified
//   opens     the shows (list, index, way) whose Merkle proof opens: the model's `opens` oracle
//   questions each question, with the expected answer (the model never sees `expect`; run.mjs compares)
//   names     the tables that map the numbers back to ids, keys, units, roots
// Oracle answers come from: engine1 (`makeReader` of the single block: refused, and "breaks rule 1" = the model's `wf`), node:crypto
// (SHA-256 for ids and Merkle, SLH-DSA verify through engine1's slhVerify), and the page's rules for batching (a yes block is batched
// at byte level: the model keeps `Yes B id k` as data, so a yes block is expanded here to one (key, id) per id it covers).
// Usage: node digest.mjs <world file | --stories> <out.json> [--limit N]
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { makeReader, slhVerify, canon } from '../engines/engine1.mjs';

const HEX64 = /^[0-9a-f]{64}$/, PID = /^([0-9a-f]{64})\/(0|[1-9][0-9]{0,9})$/;
const sha = (...b) => createHash('sha256').update(Buffer.concat(b)).digest();
const leaf = s => sha(Buffer.from([0]), Buffer.from(s)), node = (l, r) => sha(Buffer.from([1]), l, r);
function merkleOk(chunk, i, n, proof, root) {      // the page's Merkle rule
  if (!(i < n)) return false;
  let h = leaf(chunk), p = 0;
  for (let w = n; w > 1; w = Math.ceil(w / 2), i = Math.floor(i / 2)) {
    if (i % 2) { if (p >= proof.length) return false; h = node(Buffer.from(proof[p++], 'hex'), h); }
    else if (i + 1 < w) { if (p >= proof.length) return false; h = node(h, Buffer.from(proof[p++], 'hex')); }
  }
  return p === proof.length && h.toString('hex') === root;
}
const showOpens = (l, s) => { try { return Number.isInteger(s.index) && s.index < l.ways && merkleOk(canon(s.way), s.index, l.ways, s.proof, l.root); } catch { return false; } };
const SCALE = 40;
const amt = v => { const [i, f = ''] = v.split('.'); return (BigInt(i + f.padEnd(SCALE, '0'))).toString(); };

class Table { constructor() { this.m = new Map(); this.l = []; } id(x) { if (!this.m.has(x)) { this.m.set(x, this.l.length); this.l.push(x); } return this.m.get(x); } }

export function digestWorld(name, rawBlocks, questions) {
  const ids = new Table(), keys = new Table(), units = new Table(), roots = new Table();
  const notes = { refused: 0, yesBlocks: 0, yesBad: 0, movesBad: 0, skippedQuestions: 0 };
  const parsed = [];   // { kind, text, obj, id, wf }
  for (const b of rawBlocks) {
    const r = makeReader([b]);
    if (r.refused) { notes.refused++; continue; }
    const text = typeof b === 'string' ? b : Buffer.from(b).toString('utf8');
    const obj = JSON.parse(text);
    if (obj.type === 'yes') { parsed.push({ kind: 'yes', obj }); continue; }
    if (obj.type !== 'move') continue;
    const id = sha(Buffer.from(typeof b === 'string' ? b : b)).toString('hex');
    const a = r.move(id);
    parsed.push({ kind: 'move', obj, id, wf: !(a.answer === 'breaks' && a.rule === 1) });
  }
  // the promises of the world, by id, to find the list a show opens to
  const proms = new Map();
  for (const p of parsed) if (p.kind === 'move' && p.wf && Array.isArray(p.obj.makes)) p.obj.makes.forEach((m, i) => proms.set(p.id + '/' + i, m));
  const lref = l => [l.ways, roots.id(l.root)];
  const opens = new Map(); let dummy = 0;
  const jway = w => {
    const to = w.to === 'any' ? 'any' : w.to.map(e => e === 'self' || e === 'none' ? e : lref(e));
    return {
      keys: Object.entries(w.keys ?? {}).map(([k, v]) => [keys.id(k), v]),
      holder: w.holder ?? null,
      facts: Object.entries(w.facts ?? {}).flatMap(([id, km]) => Object.entries(km).map(([k, v]) => [ids.id(id), keys.id(k), v])),
      reach: w.reach, to,
    };
  };
  // a show; `list` is the list it must open to (null if unknown: the maker is not given); a failing show gets a dummy way no list holds
  const jshow = (s, list) => {
    const ok = list && showOpens(list, s);
    if (list && !ok) return { index: s.index, way: { keys: [], holder: null, facts: [], reach: 2000000000 + (++dummy), to: 'any' } };
    const o = { index: s.index, way: jway(s.way) };
    if (ok) opens.set(JSON.stringify([lref(list), o]), { list: lref(list), index: o.index, way: o.way });
    return o;
  };
  const pidOf = pid => { const m = PID.exec(pid); return [ids.id(m[1]), +m[2]]; };
  const blocks = [], yesSeen = new Set();
  const sigCache = new Map();
  for (const p of parsed) {
    if (p.kind === 'move') {
      const mid = ids.id(p.id);
      if (!p.wf) { notes.movesBad++; blocks.push({ k: 'move', id: mid, wf: false, move: { takes: [], makes: [], fresh: [] } }); continue; }
      const m = p.obj;
      const takes = Object.entries(m.takes ?? {}).map(([pid, e]) => {
        const pr = proms.get(pid);
        return { p: pidOf(pid), terms: jshow(e.terms, pr ? pr.terms : null), holder: e.holder ? jshow(e.holder, pr ? pr.holder : null) : null };
      });
      const makes = (m.makes ?? []).map(q => ({
        amount: amt(q.amount.value), unit: units.id(q.amount.unit), issuer: lref(q.issuer), terms: lref(q.terms), holder: lref(q.holder),
        from: Object.entries(q.from ?? {}).map(([pid, v]) => [...pidOf(pid), amt(v)]),
      }));
      const fresh = (m.makes ?? []).filter(q => q.show).map(q => jshow(q.show, q.issuer));
      blocks.push({ k: 'move', id: mid, wf: true, move: { takes, makes, fresh } });
    } else {
      const y = p.obj; notes.yesBlocks++;
      const sk = [y.key, y.signature, y.root, y.count].join('|');
      if (!sigCache.has(sk)) sigCache.set(sk, slhVerify(y.key, y.signature, Buffer.from(`{"count":${y.count},"root":"${y.root}","yes":true}`)));
      if (!sigCache.get(sk)) { notes.yesBad++; continue; }
      for (const [id, e] of Object.entries(y.moves)) {
        if (!(e.index < y.count && merkleOk(id, e.index, y.count, e.proof, y.root))) continue;
        const t = y.key + '|' + id; if (yesSeen.has(t)) continue; yesSeen.add(t);
        blocks.push({ k: 'yes', id: ids.id(id), key: keys.id(y.key) });
      }
    }
  }
  const qs = [];
  for (const q of questions) {
    if (q.move !== undefined) {
      if (typeof q.move !== 'string' || !HEX64.test(q.move)) { notes.skippedQuestions++; continue; }
      qs.push({ q: 'move', id: ids.id(q.move), expect: q.expect, text: q.text });
    } else {
      const m = typeof q.promise === 'string' && PID.exec(q.promise);
      if (!m || +m[2] > 2147483647 || !(typeof q.bound === 'number' && q.bound >= 1)) { notes.skippedQuestions++; continue; }
      qs.push({ q: 'promise', mid: ids.id(m[1]), place: +m[2], bound: q.bound, expect: q.expect, text: q.text });
    }
  }
  return { name, blocks, opens: [...opens.values()], questions: qs, names: { ids: ids.l, keys: keys.l, units: units.l, roots: roots.l }, notes };
}

export function digestFile(file, limit = Infinity) {
  const f = JSON.parse(readFileSync(file, 'utf8')), dec = b => typeof b === 'string' ? b : Buffer.from(b.hex, 'hex');
  const out = [];
  for (const w of f.worlds.slice(0, limit)) out.push(digestWorld(w.name, w.blocks.map(i => dec(f.pool[i])), w.questions));
  return { worlds: out };
}

if (process.argv[1] && process.argv[1].endsWith('digest.mjs')) {
  const [src, outPath] = process.argv.slice(2), li = process.argv.indexOf('--limit'), limit = li > 0 ? +process.argv[li + 1] : Infinity;
  let d;
  if (src === '--stories') {
    const { extractStories } = await import('../lib/stories.mjs');
    const r = await extractStories({ view: b => makeReader(b) });
    d = { worlds: r.worlds.slice(0, limit).map(w => digestWorld(w.name, w.blocks, w.questions)) };
  } else d = digestFile(src, limit);
  writeFileSync(outPath, JSON.stringify(d));
  console.log(`${d.worlds.length} worlds, ${d.worlds.reduce((a, w) => a + w.questions.length, 0)} questions -> ${outPath}`);
}
