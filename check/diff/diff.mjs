// Differential test (four engines: engine1, engine2, the Rust bin and the WebAssembly package). They read the same worlds, and every move answer and promise answer is compared
// field by field. A disagreement is a page gap or an engine bug. Run: node diff.mjs [random worlds] [seed]
import { ENGINES } from '../engines/adapters.mjs';
import { listWorldFiles, readWorldFile, unpackWorld } from '../lib/worlds.mjs';
import { B, canon, malformedBlocks, randWorld, randWorld2, randWorld3, seeded, idOf, K } from '../lib/build.mjs';

const [E1] = ENGINES, ALL = ENGINES, NRAND = +(process.argv[2] ?? 5000), rnd = seeded(+(process.argv[3] ?? 777));
const pick = a => a[Math.floor(rnd() * a.length)], chance = p => rnd() < p;
const DIST = new Map(); const tally = (k) => DIST.set(k, (DIST.get(k) ?? 0) + 1);
let CUR = null, worlds = 0, questions = 0, badQ = 0; const found = new Map();            // signature of a disagreement -> {count, first}

const leaves = (v, p = '') => {                                       // every leaf of an answer, by path
  if (v === null || typeof v !== 'object') return [[p, JSON.stringify(v)]];
  if (Array.isArray(v)) return v.length ? v.flatMap((x, i) => leaves(x, p + '[' + i + ']')).concat([[p + '.length', v.length]]) : [[p + '.length', 0]];
  return Object.keys(v).sort().flatMap(k => leaves(v[k], p + '.' + k));
};
const ask = (view, f) => { try { return { v: f(view) }; } catch (e) { return { threw: e.constructor.name }; } };
const js = v => JSON.stringify(leaves(v).sort());
function same3(label, ...xs) {                                       // the answers of all engines (the last argument is the context); a disagreement is logged for each pair that differs, and counted once as a question
  const ctx = xs.pop(), js_ = xs.map(js); if (js_.every(j => j === js_[0])) return; badQ++;
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) if (js_[i] !== js_[j]) same(label + ` [${i + 1}v${j + 1}]`, xs[i], xs[j], ctx);
}
function same(label, a, b, ctx) {
  const x = new Map(leaves(a)), y = new Map(leaves(b)), bad = [];
  for (const k of new Set([...x.keys(), ...y.keys()])) if (x.get(k) !== y.get(k)) bad.push(k);
  if (!bad.length) return;
  for (const k of bad) {
    const nz = v => String(v).replace(/[0-9a-f]{8,}/g, 'H').slice(0, 24), sig = label + ' ' + k.replace(/\[\d+\]/g, '[]') + ' | ' + nz(x.get(k)) + ' vs ' + nz(y.get(k));
    const f = found.get(sig) ?? { count: 0, first: { ...ctx, a: JSON.stringify(a).slice(0, 300), b: JSON.stringify(b).slice(0, 300) } }; f.count++; found.set(sig, f);
  }
}
const pidsOf = (blocks, ids) => {
  const i0 = ids[0] ?? 'a'.repeat(64), out = new Set(['zz', '', i0 + '/01', i0 + '/-1', i0, i0.toUpperCase() + '/0', 'f'.repeat(64) + '/0']);
  for (const i of ids) for (const k of [0, 1, 2, 3, 99]) out.add(i + '/' + k);
  for (const b of blocks) { try { const v = JSON.parse(b); for (const t of Object.keys(v?.takes ?? {})) out.add(t); } catch {} }
  return [...out];
};
function compare(name, blocks, opts = {}, bounds = [1, 2, 3, 5, 40]) {
  worlds++; CUR = blocks;
  const vs = ALL.map(E => E.view(blocks, opts)), v1 = vs[0];
  const ids = [...new Set(vs.flatMap(v => v.ids()))];
  const c0 = { name, block0: String(CUR[0] ?? '').slice(0, 900) }; same3('ids', ...vs.map(v => v.ids()), c0); same3('refused', ...vs.map(v => v.refused), c0);
  const mids = [...ids, 'd'.repeat(64)], pids = pidsOf(blocks, ids);
  for (const i of mids) { questions++; const a1 = ask(v1, v => v.move(i)); tally('move ' + (a1.v?.answer ?? a1.threw) + (a1.v?.rule ? ' ' + a1.v.rule : '')); same3('move', a1, ...vs.slice(1).map(v => ask(v, v => v.move(i))), { name, id: i.slice(0, 8), block0: String(CUR[0] ?? '').slice(0, 900) }); }   // a move has no bound
  for (const b of bounds) {
    for (const p of pids) { questions++; const p1 = ask(v1, v => v.promise(p, b)); tally('promise ' + (p1.v?.rung ?? p1.threw) + (p1.v?.conflicts?.length ? ' +conflict' : '')); same3('promise', p1, ...vs.slice(1).map(v => ask(v, v => v.promise(p, b))), { name, id: p.slice(0, 12), b, block0: String(CUR[0] ?? '').slice(0, 900) }); }
  }
  for (const bad of [0, -1, 1.5, '3', null, undefined, NaN, Infinity, [3], {}]) { questions++; same3('bad bound p', ...vs.map(v => ask(v, v => v.promise(pids[0], bad))), { name }); }
  for (const odd of [undefined, null, 7, {}, [], true]) { questions++; same3('odd id', ...vs.map(v => ask(v, v => v.move(odd))), { name }); same3('odd id p', ...vs.map(v => ask(v, v => v.promise(odd, 5))), { name }); }
}

// 1. every world of conformance/worlds, with every id of it asked (a promise at several bounds) on every engine (the files' own questions are run by check/run/worlds.mjs)
const perFile = [];
for (const f of listWorldFiles()) { const file = readWorldFile(f), w0 = worlds; for (const w of file.worlds) compare(f.replace('.json', '') + ': ' + w.name, unpackWorld(file, w).blocks); perFile.push(f.replace('.json', '') + ' ' + (worlds - w0)); }

// 2. random worlds: well formed, then with blocks left out, then with malformed blocks added, then with a move of another core, then repeated blocks
for (let i = 0; i < NRAND; i++) {
  const x = i % 3 === 2 ? randWorld3(rnd) : i % 2 ? randWorld2(rnd) : randWorld(rnd), bl = x.w.blocks, kind = i % 5;
  if (kind === 0) compare('rand' + i, bl, {}, [1, 3, 40]);
  else if (kind === 1) compare('rand-sub' + i, bl.filter(() => chance(0.7)), {}, [1, 2, 40]);
  else if (kind === 2) compare('rand-bad' + i, [...bl, ...malformedBlocks(bl, rnd), ...(chance(0.5) ? ['', '[]', 'null', '{"move":{},"yeses":[]}', '{"key":"k","move":42,"signature":"s"}', '{"key":"k","move":"m","signature":"s"}', '['.repeat(40) + ']'.repeat(40), 'x'.repeat(70000)] : [])], {}, [1, 4, 40]);
  else if (kind === 3) compare('rand-other' + i, [...bl, canon(chance(0.5) ? { type: 'move2', makes: [] } : { type: 'move', makes: [] })], {}, [1, 40]);
  else compare('rand-dup' + i, [...bl, ...bl.slice(0, 3)].sort(() => rnd() - 0.5), {}, [2, 40]);
}

// 3. blocks alone: every mutation of a block, read as a world of one and as a world with its source
for (let i = 0; i < Math.min(1500, NRAND * 2); i++) {
  const x = i % 3 === 2 ? randWorld3(rnd) : i % 2 ? randWorld2(rnd) : randWorld(rnd), bl = x.w.blocks, bad = malformedBlocks(bl, rnd);
  for (const b of bad) compare('one-block' + i, [b], {}, [1, 40]);
  compare('mutated-set' + i, [...bl.filter(() => chance(0.8)), ...bad.slice(0, 2)], {}, [3]);
}

const total = [...found.values()].reduce((a, f) => a + f.count, 0);
console.log(`worlds compared ${worlds} (from the world files: ${perFile.join(', ')}; random and malformed ${worlds - perFile.reduce((a, x) => a + +x.split(' ')[1], 0)}); questions asked ${questions}; disagreeing answers ${badQ}; field disagreements ${total} in ${found.size} kinds`);
for (const [sig, f] of [...found].sort((a, b) => b[1].count - a[1].count).slice(0, +(process.env.TOP ?? 12))) console.log(`  x${f.count}  ${sig}\n      e.g. ${JSON.stringify(f.first).slice(0, 700)}`);
console.log('answers seen (engine1): ' + [...DIST].sort().map(([k, v]) => k + ' ' + v).join('; '));
process.exit(total || badQ ? 1 : 0);
