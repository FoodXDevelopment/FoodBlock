// What a JSON world cannot say, run against all four engines. Run: node props.mjs
// The source tests that ask what a file cannot hold (check/tests/runner-tests.json), and these properties over random worlds (2,200 in the full gate): monotonicity, determinism,
// conservation, boundedness, rejection. The questions with exact answers are in conformance/worlds and run by check/run/worlds.mjs.
import assert from 'node:assert/strict';
import { ENGINES } from '../engines/adapters.mjs';
import { readFileSync } from 'node:fs';
import { B, K_, ALONE, F, canon, cmp, idOf, key, list, own, way, malformedBlocks, randWorld, randWorld2, randWorld3, seeded, badYes } from '../lib/build.mjs';
import { readdirSync } from 'node:fs';
const NAMES = new Set(JSON.parse(readFileSync(new URL('../tests/runner-tests.json', import.meta.url), 'utf8')).tests);
const SRC = new URL('../sources/', import.meta.url), SOURCE_TESTS = [];   // every file of check/sources exports one list of [name, test]
for (const f of readdirSync(SRC).filter(f => f.endsWith('.mjs')).sort()) { const m = await import(new URL(f, SRC)); const arr = Object.values(m).find(Array.isArray); if (arr) SOURCE_TESTS.push(...arr); }
const RUNNER_TESTS = SOURCE_TESTS.filter(([n]) => NAMES.has(n));

const WORLDS = process.env.RUNNER_ONLY ? 0 : +(process.env.WORLDS ?? 2200), rnd = seeded(12345);
const pick = a => a[Math.floor(rnd() * a.length)], chance = p => rnd() < p;
const base = Array.from({ length: WORLDS }, (_, i) => i % 2 ? randWorld2(rnd) : randWorld(rnd)), worlds3 = Array.from({ length: Math.ceil(WORLDS / 2) }, () => randWorld3(rnd)), worlds = [...base, ...worlds3];   // worlds3 have merges, facts and cites
const subs = (a, b) => a.every(x => b.includes(x));
const SIGTXT = /"signature":"[0-9a-f]{15712}"/g;   // a signature is 15,712 hex of the same cost in every world: the work per byte is measured on the rest
const sizeOf = bl => bl.reduce((a, b) => a + Buffer.byteLength(b.replace(SIGTXT, '"signature":""')), 0);
const moveBytes = b => Buffer.byteLength(b);   // a block has one limit: its own bytes
const shuffle = a => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const cents = v => { const [i, f = ''] = String(v).split('.'); return BigInt(i + f.padEnd(2, '0').slice(0, 2)); };   // amounts in the random worlds have at most two decimals

const RANK = a => ({ 'incomplete': 1, 'past the bound': 1, 'no taker': 2, 'taken': 3, 'taken twice': 4 })[a.rung];   // the page's ladder, lowest first
function promLE(s, f, why) {             // s: answer from fewer blocks or a lower bound; f: from more
  if (s.rung === 'no such promise') return assert.equal(f.rung, 'no such promise', why);
  if (f.rung === 'no such promise') return assert.ok(RANK(s) === 1, why);
  assert.ok(RANK(s) <= RANK(f), why + ' rung');
  if (RANK(s) >= 2) {
    assert.ok(RANK(f) >= 2, why);
    for (const c of s.conflicts) { const g = f.conflicts.find(x => x.promise === c.promise); assert.ok(g && subs(c.takers, g.takers) && subs(c.keys, g.keys), why + ' conflict kept'); }
    if (RANK(s) >= 3) assert.ok(subs(s.takers, f.takers), why + ' takers'); if (RANK(s) >= 4 && RANK(f) >= 4) assert.ok(subs(s.keys, f.keys), why + ' keys');
  }
}
function moveLE(s, f, why) {
  if (s.answer === 'stands') assert.equal(f.answer, 'stands', why);
  if (s.answer === 'breaks') assert.equal(canon({ s: f.answer, r: f.rule ?? 0 }), canon({ s: s.answer, r: s.rule ?? 0 }), why);
  if (s.answer === 'lacks makers') assert.ok(['lacks makers', 'lacks yeses', 'stands'].includes(f.answer) || f.answer === 'breaks', why);
  if (s.answer === 'lacks yeses') { assert.ok(f.answer === 'lacks yeses' || f.answer === 'stands', why); if (f.ways) assert.ok(subs(f.ways, s.ways), why + ' lacks'); }
  if (s.answer === 'lacks makers' && f.makers) assert.ok(subs(f.makers, s.makers), why + ' makers shrink');
  if (s.answer === 'stands' && s.keys && f.keys) assert.ok(subs(s.keys, f.keys), why + ' keys grow');
}

// An engine with no work counter is held to the clock: 4 times the input must take under 12 times as long
// (linear is 4, quadratic 16), best of 5, for chains, diamonds, a fence of 320 holders, and 8 times the junk yeses under 24 times.
const best = f => { let b = 1e9; for (let r = 0; r < 5; r++) { const t0 = performance.now(); f(); b = Math.min(b, performance.now() - t0); } return b; };
function timedBounds(E) {
  const chain = n => { const w = new B(); let cur = w.move({ make: [{ value: '9', issuer: own('a'), holder: own('c0'), terms: ALONE }], yes: ['a'] }).ps[0]; for (let i = 1; i <= n; i++) cur = w.move({ take: [{ ref: cur, h: 0 }], make: [{ value: '9', carry: cur, holder: own('c' + i) }], yes: ['c' + (i - 1)] }).ps[0]; return best(() => assert.equal(E.view(w.blocks).promise(cur.id, 1e9).rung, 'no taker')); };
  const c1 = chain(30), c2 = chain(120); assert.ok(c2 / c1 < 12, `chain 30 -> 120 took ${c1.toFixed(1)} -> ${c2.toFixed(1)} ms`);
  const diamond = n => { const w = new B(); let top = w.move({ make: [{ value: '1024', issuer: own('a'), holder: own('c'), terms: ALONE }], yes: ['a'] }).ps[0]; for (let i = 0; i < n; i++) { const m = w.move({ take: [{ ref: top, h: 0 }], make: [{ value: '512', carry: top, holder: own('c') }, { value: '512', carry: top, holder: own('c') }], yes: ['c'] }); const m2 = w.move({ take: [{ ref: m.ps[0], h: 0 }, { ref: m.ps[1], h: 0 }], make: [{ value: '1024', carry: top, holder: own('c') }], yes: ['c'] }); top = m2.ps[0]; } return best(() => assert.equal(E.view(w.blocks).promise(top.id, 1e9).rung, 'no taker')); };
  const d1 = diamond(10), d2 = diamond(40); assert.ok(d2 / d1 < 12, `diamond 10 -> 40 took ${d1.toFixed(1)} -> ${d2.toFixed(1)} ms`);
  const fence = n => { const w = new B(), To = Array.from({ length: n }, (_, i) => own('t' + i)), T = list(way({ f: 1 }, 1, To)), p = w.move({ make: [{ value: '90', issuer: own('a'), holder: own('h'), terms: T }], yes: ['a'] }).ps[0];
    const big = w.move({ take: [{ ref: p }], make: Array.from({ length: 60 }, (_, i) => ({ value: i < 59 ? '1' : '31', carry: p, from: p, holder: To[n - 1] })), yes: ['f'] }); return best(() => assert.equal(E.view(w.blocks).move(big.id).answer, 'stands')); };
  const f1 = fence(80), f2 = fence(320); assert.ok(f2 / f1 < 12, `fence 80 -> 320 took ${f1.toFixed(1)} -> ${f2.toFixed(1)} ms`);
}
function timedYeses(E) {
  const clock = n => { const w = new B(), m = w.move({ make: [], yes: [], says: 'r', junk: Array.from({ length: n }, (_, i) => ({ key: 'k' + i, signature: 'x' })) }); return best(() => E.view(w.blocks).move(m.id)); };
  clock(2000); const c1 = clock(4000), c2 = clock(32000); assert.ok(c2 / c1 < 24, `time for 4,000 and 32,000 junk yeses: ${c1.toFixed(1)} ms, ${c2.toFixed(1)} ms`);
  const dup = n => { const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0], m = w.move({ take: [{ ref: p, h: 0 }], make: [], yes: [] });
    for (let i = 0; i < n; i++) w.blocks.push(canon(badYes(m.id, key('b'), 'ab'.repeat(64)))); return best(() => E.view(w.blocks).move(m.id)); };
  const d1 = dup(1000), d2 = dup(8000); assert.ok(d2 / d1 < 24, `one bad signature 1,000 and 8,000 times: ${d1.toFixed(1)} -> ${d2.toFixed(1)} ms`);
}
function suite(E) {
  let passed = 0, failed = 0; const failures = [];
  const t = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; failures.push(name + ': ' + String(e && e.message || e).split('\n').slice(0, 6).join(' | ') + ' @' + ((e.stack || '').match(/(?:props|[a-z-]+)\.mjs:(\d+)/) || [])[1]); } };
  for (const [n, f] of RUNNER_TESTS) { B.view = E.view; t(n, () => f(E)); }   // the source tests a JSON world cannot hold (see runner-tests.json): every engine runs them here
  if (process.env.RUNNER_ONLY) { console.log(`${E.name}: passed ${passed}, failed ${failed}   (the tests the world files cannot hold)`); for (const f of failures) console.log('  FAIL ' + f); return { passed, failed }; }
  B.view = E.view;
  const ANS = (blocks, ids, pids, b) => { const x = E.view(blocks); return { m: Object.fromEntries(ids.map(i => [i, x.move(i, b)])), p: Object.fromEntries(pids.map(i => [i, x.promise(i, b)])) }; };
  let standing = 0, conflicted = 0, maxRatio = 0, globalChecked = 0, bucketsChecked = 0;
  t('random: every random world builds with no refusals', () => { for (const x of worlds) assert.equal(x.w.w.refused, 0); });
  t(`random: monotonicity over ${WORLDS} worlds (fewer blocks, lower bound)`, () => {
    for (const [wi, x] of worlds.entries()) {
      const ids = x.moves.map(m => m.id), pids = [...x.pool.map(p => p.id), ids[0] + '/99', 'zz'], bl = x.w.blocks;
      const full = ANS(bl, ids, pids, 40);
      for (const v of Object.values(full.p)) if (v.rung === 'incomplete') assert.equal('conflicts' in v, false, 'rung 1 lists no conflict');
      for (const v of Object.values(full.p)) { if (RANK(v) >= 2) standing++; if (v.conflicts?.length || v.rung === 'taken twice') conflicted++; if (v.rung === 'no taker') assert.equal(v.takers, undefined); if (v.rung === 'taken') assert.equal(v.takers.length, 1); if (v.rung === 'taken twice') assert.ok(v.takers.length >= 2); }
      for (let r = 0; r < 2; r++) {
        const keep = bl.filter(() => chance(0.7)), sub = ANS(keep, ids, pids, 40);
        for (const i of pids) promLE(sub.p[i], full.p[i], `w${wi} p ${i.slice(0, 6)}`); for (const i of ids) moveLE(sub.m[i], full.m[i], `w${wi} m ${i.slice(0, 6)}`);
      }
      const lo = ANS(bl, ids, pids, 1 + Math.floor(rnd() * 4)), hi = ANS(bl, ids, pids, 40); for (const i of pids) promLE(lo.p[i], hi.p[i], `w${wi} bound`); for (const i of ids) moveLE(lo.m[i], hi.m[i], `w${wi} move bound`);
      for (const b of [1, 2, 3, 5, 9]) { const a = ANS(bl, [], pids, b), c = ANS(bl, [], pids, b + 1); for (const i of pids) promLE(a.p[i], c.p[i], `w${wi} bound ${b}`); }
    }
    assert.ok(standing > WORLDS * 0.9 && conflicted > WORLDS * 0.045, `worlds too dull: ${standing} ${conflicted}`);
  });
  t('random: determinism, shuffled blocks and repeated reads give identical answers', () => {
    for (const x of worlds) { const ids = x.moves.map(m => m.id), pids = x.pool.map(p => p.id), b = pick([1, 3, 40]); const a = canon(ANS(x.w.blocks, ids, pids, b)); assert.equal(canon(ANS(shuffle(x.w.blocks), ids, pids, b)), a); assert.equal(canon(ANS([...x.w.blocks, ...x.w.blocks], ids, pids, b)), a); }
  });
  t('random: conservation, per move and per root, in exact amounts', () => {
    for (const x of worlds) {
      const wd = x.w.w, made = new Map(); for (const m of x.moves) m.ps.forEach(p => { made.set(p.id, p); });
      const st = new Map(x.moves.map(m => [m.id, wd.move(m.id).answer === 'stands']));
      const fresh = new Map(), takenBy = new Map(), roots = new Map();
      for (const m of x.moves) { for (const p of m.ps) { roots.set(p.root, [...(roots.get(p.root) ?? []), m.id]); if (p.p.from === undefined) fresh.set(p.root, cents(p.p.amount.value)); } for (const tk of Object.keys(m.mv.takes ?? {})) { roots.set(made.get(tk).root, [...(roots.get(made.get(tk).root) ?? []), m.id]); if (st.get(m.id)) takenBy.set(tk, [...(takenBy.get(tk) ?? []), m.id]); } }
      for (const m of x.moves) if (st.get(m.id)) {
        const RK = r => x.merges ? 'all' : r, io = new Map(); for (const tk of Object.keys(m.mv.takes ?? {})) io.set(RK(made.get(tk).root), (io.get(RK(made.get(tk).root)) ?? 0n) + cents(made.get(tk).p.amount.value));
        const out = new Map(); for (const p of m.ps) if (p.p.from !== undefined) out.set(RK(p.root), (out.get(RK(p.root)) ?? 0n) + cents(p.p.amount.value));
        for (const [r, v] of out) assert.ok(v <= (io.get(r) ?? 0n), 'a root grew inside a standing move');
        const fromSum = new Map(); for (const p of m.mv.makes ?? []) if (p.from !== undefined) { let s = 0n; for (const [q, v] of Object.entries(p.from)) { fromSum.set(q, (fromSum.get(q) ?? 0n) + cents(v)); s += cents(v); } assert.equal(s, cents(p.amount.value), 'a standing promise is the sum of what it draws'); }
        for (const [q, v] of fromSum) assert.ok(made.has(q) && v <= cents(made.get(q).p.amount.value), 'a bucket grew inside a standing move'); bucketsChecked += fromSum.size;
      }
      if (x.merges) continue;   // the root of a merge is not one root: worlds have the per move sums above
      for (const [r, ms] of roots) {
        if (!ms.every(i => st.get(i)) || ![...made.values()].filter(p => p.root === r).every(p => (takenBy.get(p.id) ?? []).length < 2)) continue; globalChecked++;
        const unspent = [...made.values()].filter(p => p.root === r && !(takenBy.get(p.id) ?? []).length).reduce((a, p) => a + cents(p.p.amount.value), 0n);
        assert.ok(unspent <= fresh.get(r), `root ${r.slice(0, 6)} grew: ${unspent} > ${fresh.get(r)}`);
      }
    }
    assert.ok(globalChecked > WORLDS * 0.1, 'too few clean roots checked: ' + globalChecked); assert.ok(bucketsChecked > WORLDS * 0.1, 'too few `from` buckets checked: ' + bucketsChecked);
  });
  t('random: boundedness, work is linear in bytes (random worlds, chains, diamonds, a 64 KB fence)', () => {
    if (!E.ops) return timedBounds(E);   // an engine with no work counter: it is held to the wall clock instead
    for (const x of worlds) { const bl = x.w.blocks, by = sizeOf(bl); const o = E.ops(); const wd = E.view(bl); for (const p of x.pool.slice(0, 1)) wd.promise(p.id, 1000); maxRatio = Math.max(maxRatio, (E.ops() - o) / by); }
    assert.ok(maxRatio < 1.5, 'ops per byte ' + maxRatio);
    const chain = n => { const w = new B(); let cur = w.move({ make: [{ value: '9', issuer: own('a'), holder: own('c0'), terms: ALONE }], yes: ['a'] }).ps[0]; for (let i = 1; i <= n; i++) cur = w.move({ take: [{ ref: cur, h: 0 }], make: [{ value: '9', carry: cur, holder: own('c' + i) }], yes: ['c' + (i - 1)] }).ps[0]; const o = E.ops(); const a = E.view(w.blocks).promise(cur.id, 1e9); assert.equal(a.rung, 'no taker'); return [E.ops() - o, sizeOf(w.blocks)]; };
    const [o1, b1] = chain(30), [o2, b2] = chain(120); assert.ok(o2 / o1 < (b2 / b1) * 1.2, `chain ${o1}/${b1} -> ${o2}/${b2}`);
    const diamond = n => { const w = new B(); let top = w.move({ make: [{ value: '1024', issuer: own('a'), holder: own('c'), terms: ALONE }], yes: ['a'] }).ps[0]; for (let i = 0; i < n; i++) { const m = w.move({ take: [{ ref: top, h: 0 }], make: [{ value: '512', carry: top, holder: own('c') }, { value: '512', carry: top, holder: own('c') }], yes: ['c'] }); const m2 = w.move({ take: [{ ref: m.ps[0], h: 0 }, { ref: m.ps[1], h: 0 }], make: [{ value: '1024', carry: top, holder: own('c') }], yes: ['c'] }); top = m2.ps[0]; } const o = E.ops(); const a = E.view(w.blocks).promise(top.id, 1e9); assert.equal(a.rung, 'no taker'); return [E.ops() - o, sizeOf(w.blocks)]; };
    const [d1, e1] = diamond(10), [d2, e2] = diamond(40); assert.ok(d2 / d1 < (e2 / e1) * 1.2, `diamond ${d1}/${e1} -> ${d2}/${e2}`);
    // one standing 64 KB move that uses a fence of 320 holders and makes 60 outputs to the last of them
    const w = new B(), To = Array.from({ length: 320 }, (_, i) => own('t' + i)), T = list(way({ f: 1 }, 1, To)), p = w.move({ make: [{ value: '90', issuer: own('a'), holder: own('h'), terms: T }], yes: ['a'] }).ps[0];
    const big = w.move({ take: [{ ref: p, h: 0, t: 0 }].map(x => ({ ref: x.ref })), make: Array.from({ length: 60 }, (_, i) => ({ value: i < 59 ? '1' : '31', carry: p, from: p, holder: To[319] })), yes: ['f'] });
    const bytes = moveBytes(w.blocks.at(-1)); assert.ok(bytes < 65536, 'move ' + bytes);
    const o = E.ops(); const a = E.view(w.blocks).move(big.id); assert.equal(a.answer, 'stands'); assert.ok((E.ops() - o) / sizeOf(w.blocks) < 1.5, 'ops per byte on the fence ' + (E.ops() - o) / sizeOf(w.blocks));
  });
  t('boundedness: doubling the yeses, the takes, the outputs or the fenced ways at most doubles the work (ops, per byte for the fences, and for the yeses also time)', () => {
    if (!E.ops) return timedYeses(E);
    const run = (blocks, f) => { const o = E.ops(), v = E.view(blocks), o2 = E.ops(); f(v); return [E.ops() - o, sizeOf(blocks), E.ops() - o2]; };   // [all the work, bytes, the work of the question alone: the blocks are read before it]
    const doubles = (label, f, ns, factor = 2.4) => { const r = ns.map(n => f(n)[0]); for (let i = 1; i < r.length; i++) assert.ok((r[i - 1] === 0 && r[i] === 0) || r[i] / r[i - 1] < factor * (ns[i] / ns[i - 1]) / 2, `${label}: ${ns[i - 1]} -> ${ns[i]} took ${r[i - 1]} -> ${r[i]} ops`); };
    const perByte = (label, f, ns, limit = 1.35) => { const r = ns.map(n => { const [, b, q] = f(n); return q / b; }); assert.ok(r.at(-1) / r[0] < limit, `${label}: ops per byte ${r.map(x => x.toFixed(3)).join(', ')} for ${ns.join(', ')}`); };
    // 1. a reading with N junk entries in yeses, each a distinct key with a signature that is no signature
    const junk = n => { const w = new B(), m = w.move({ make: [], yes: [], says: 'r', junk: Array.from({ length: n }, (_, i) => ({ key: 'k' + i, signature: 'x' })) }); return run(w.blocks, v => v.move(m.id)); };
    doubles('junk yeses on a reading', junk, [1000, 2000, 4000, 8000]);
    // 2. the same bad signature of a required key, N times in N yes blocks
    const dup = n => { const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0], m = w.move({ take: [{ ref: p, h: 0 }], make: [], yes: [] });
      for (let i = 0; i < n; i++) w.blocks.push(canon(badYes(m.id, key('b'), 'ab'.repeat(64)))); w.blocks.push(canon(badYes(m.id, key('b'), 'cd'.repeat(64)))); return run(w.blocks, v => v.move(m.id)); };
    doubles('one bad signature N times', dup, [500, 1000, 2000, 4000]);
    // 3. wall clock for the yeses, from outside the engine's own counter: 4 times the entries must not take much more than 4 times as long
    const clock = n => { const w = new B(), m = w.move({ make: [], yes: [], says: 'r', junk: Array.from({ length: n }, (_, i) => ({ key: 'k' + i, signature: 'x' })) }); let best = 1e9; for (let r = 0; r < 5; r++) { const t0 = performance.now(); E.view(w.blocks).move(m.id); best = Math.min(best, performance.now() - t0); } return best; };
    clock(2000); const c1 = clock(4000), c2 = clock(32000); assert.ok(c2 / c1 < 24, `time for 4,000 and 32,000 junk yeses: ${c1.toFixed(1)} ms, ${c2.toFixed(1)} ms`);   // 8 times the entries: linear is about 8 times as long, quadratic 64 (an early engine 2 took 37 times as long)
    // 4. one move with N fenced takes of one root and N outputs, in the pool and in buckets of their own: the work for each byte must not grow with N
    const T = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, ['self', 'none'])), TB = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, ['self']));
    const fence = (n, terms, isolated) => { const w = new B(), H = own('hx'), root = w.move({ make: [{ value: String(n * 10), issuer: own('a'), holder: H, terms }], yes: ['a'] }).ps[0];
      const cut = w.move({ take: [{ ref: root, t: 0, h: 0 }], make: Array.from({ length: n }, () => ({ value: '10', carry: root, holder: H })), yes: ['hx'] });
      const mv = w.move({ take: cut.ps.map(ref => ({ ref, t: 1 })), make: cut.ps.map(ref => ({ value: '10', carry: root, from: isolated ? ref : undefined, holder: H })), yes: ['f'] });
      assert.ok(w.blocks.every(x => moveBytes(x) < 65536), 'a block of ' + n); return run(w.blocks, v => { assert.equal(v.move(mv.id).answer, 'stands'); v.promise(mv.id + '/0', 999); }); };
    perByte('fenced takes and outputs in the pool', n => fence(n, T, false), [10, 40, 72]);
    perByte('fenced takes and outputs, each its own bucket', n => fence(n, TB, true), [10, 40, 72]);
    // 5. N takes of one root named by one output, asked as a promise: the walk reads each promise once
    const wide = n => { const w = new B(), H = own('hx'), root = w.move({ make: [{ value: String(n * 10), issuer: own('a'), holder: H, terms: ALONE }], yes: ['a'] }).ps[0];
      const cut = w.move({ take: [{ ref: root, h: 0 }], make: Array.from({ length: n }, () => ({ value: '10', carry: root, holder: H })), yes: ['hx'] });
      const mv = w.move({ take: cut.ps.map(ref => ({ ref, h: 0 })), make: [{ value: String(n * 10), carry: root, holder: H }], yes: ['hx'] }); return run(w.blocks, v => assert.equal(v.promise(mv.id + '/0', 9999).rung, 'no taker')); };
    doubles('one output of N takes', wide, [25, 50, 100]);
  });
  t('boundedness: N fact keys against N cites, one promise drawn from N takes: work stays linear in bytes', () => {
    const SAYS = i => ({ i });
    const facts = n => { const w = new B(), rs = Array.from({ length: n }, (_, i) => w.move({ make: [], yes: ['lab'], says: SAYS(i) })), ks = { farm: 1 }; for (let i = 0; i < n; i++) ks[F('lab', SAYS(i + 5000))] = 1;
      const p = w.move({ make: [{ value: '5', issuer: own('bank'), holder: own('farm'), terms: list(way(ks, 2)) }], yes: ['bank'] }).ps[0], m = w.move({ take: [{ ref: p, t: 0 }], cite: rs, make: [], yes: ['farm'] }); return [w, m.id, E => assert.equal(E.view(w.blocks).move(m.id).answer, 'lacks yeses')]; };
    const merge = n => { const w = new B(), ps = Array.from({ length: n }, (_, i) => w.move({ make: [{ value: String(1 + i), issuer: own('a'), holder: own('h'), terms: ALONE }], yes: ['a'] }).ps[0]);
      const m = w.move({ take: ps.map(ref => ({ ref, h: 0 })), make: [{ value: String(n * (n + 1) / 2), draw: ps.map((r, i) => [r, String(1 + i)]), holder: own('h') }], yes: ['h'] }); return [w, m.id, E => { assert.equal(E.view(w.blocks).move(m.id).answer, 'stands'); E.view(w.blocks).promise(m.id + '/0', 9999); }]; };
    for (const [name, gen, ns] of [['facts', facts, [40, 80, 160]], ['merge', merge, [20, 40, 80]]]) {
      const rows = ns.map(n => { const [w, id, run] = gen(n), by = sizeOf(w.blocks); if (E.ops) { const o = E.ops(); run(E); return (E.ops() - o) / by; } return best(() => run(E)) / by; });
      assert.ok(rows.at(-1) / rows[0] < (E.ops ? 1.5 : 3.5), name + ': work per byte ' + rows.map(x => x.toFixed(4)).join(', ') + ' for ' + ns.join(', '));
    }
  });
  t('rejection: mutated, cut and junk blocks never crash and classify the same way every time', () => {
    const classes = new Set(); let made = 0;
    const cls = s => { const v = E.view([s]); if (v.refused) return 'refused'; const ids = v.ids(); if (!ids.length) return 'yes'; const a = v.move(ids[0]); return a.answer === 'breaks' && a.rule === 1 ? 'rule 1' : 'ok'; };
    for (const x of worlds.slice(0, 600)) {
      const mutated = malformedBlocks(x.w.blocks, rnd);
      mutated.push('', '[]', 'null', '{"move":{},"yeses":[]}', '{"key":"k","move":42,"signature":"s"}', canon({ type: 'move', makes: [] }), canon({ type: 'move2', makes: [] }), canon({ type: 'yes', key: 'k', root: '0'.repeat(64), count: 1, moves: {}, signature: 's' }), canon({ type: 'yes', key: 'k' }), '['.repeat(200) + ']'.repeat(200), 'x'.repeat(70000), '{"key":"k","move":"m","signature":"s"}');
      for (const s of mutated) { const c1 = cls(s); assert.equal(cls(s), c1); classes.add(c1); made++; }
      const ids = x.moves.map(m => m.id), pids = x.pool.map(p => p.id), bl = [...x.w.blocks, ...mutated], a = ANS(bl, ids, pids, 40);
      assert.equal(canon(ANS(shuffle(bl), ids, pids, 40)), canon(a));
      const w = E.view(bl); for (const i of w.ids()) { w.move(i); w.promise(i + '/0', 5); }
    }
    for (const c of ['refused', 'yes', 'rule 1', 'ok']) assert.ok(classes.has(c), 'class never seen: ' + c);
    assert.ok(made > 2000);
  });
  console.log(`${E.name}: passed ${passed}, failed ${failed}   (random worlds ${WORLDS}; promises at rung 2 or more ${standing}; conflicted ${conflicted}; clean roots ${globalChecked}; from buckets ${bucketsChecked}; max ops per byte ${E.ops ? maxRatio.toFixed(3) : 'not counted (timed)'})`);
  for (const f of failures) console.log('  FAIL ' + f);
  return { passed, failed };
}
let bad = 0, count = 0;
const ONLY = process.env.ENGINES ? process.env.ENGINES.split(',') : null;   // the mutation audit breaks engine1 and engine2 only, and runs them without the slow Rust and WebAssembly readers
for (const E of ENGINES.filter(E => !ONLY || ONLY.includes(E.name))) { const r = suite(E); bad += r.failed; count += r.passed; }
console.log(`total passed ${count}, failed ${bad}`);
process.exit(bad ? 1 : 0);
