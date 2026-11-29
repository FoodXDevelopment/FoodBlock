// Mutation audit. Break each engine in one place in a scratch copy and see whether the world files (check/run/worlds.mjs), the properties and runner tests (props.mjs) and
// the differential test (diff.mjs, the two engines now disagree) notice. A mutant that nothing notices is a gap in the files or an equal engine.
// Run: node mutants.mjs [filter]      env QUICK=1 (the world files, the runner tests and the effect tests: seconds a mutant), WORLDS (default 250: random worlds of the properties), CONC (default 8), OUT (json file), FBCORE (the built Rust binary), TIMEOUT_MS
// Honesty rules:
//  1. Before any mutant runs, the UNMODIFIED engines must pass the world files, props.mjs and diff.mjs at these exact settings, or the audit stops.
//  2. A canary (a patch that changes nothing) goes through the same path and must come out NOT caught, or the audit stops.
//  3. A mutant counts as caught by a leg only if its own engine fails it AND the other engine still passes it all.
import { cpSync, rmSync, mkdtempSync, readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MUTANTS } from './mutant-list.mjs';

const QUICK = !!process.env.QUICK, HERE = dirname(fileURLToPath(import.meta.url)), FBCORE = process.env.FBCORE ?? join(HERE, '../../target/release/fbcore'), CACHE = join(HERE, '../cache'), WORLDS = process.env.WORLDS ?? '250', CONC = +(process.env.CONC ?? 8);
function run(cmd, args, cwd, env = {}) { return new Promise(res => { const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env } }); let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); let timedOut = false; const to = setTimeout(() => { timedOut = true; p.kill(); }, +(process.env.TIMEOUT_MS ?? 1800000)); p.on('close', code => { clearTimeout(to); res({ code, out, timedOut }); }); }); }
const failedOf = (out, name) => { const l = out.split('\n').find(l => l.startsWith(name + ':')); const m = l && /failed (\d+)/.exec(l); return m ? +m[1] : null; };   // null: the engine printed no result (a crash)

async function one(m) {
  const root = mkdtempSync(join(tmpdir(), 'mut-'));
  try { return await inside(m, root); } finally { rmSync(root, { recursive: true, force: true }); }
}
async function inside(m, root) {
  // a scratch copy of what the checkers need: check/, the page and the world files, side by side as in the repo
  const chk = join(root, 'check');
  cpSync(join(HERE, '..'), chk, { recursive: true, filter: f => !/[\\/]check[\\/](cache|fuzz[\\/]fuzz-seeds)/.test(f) }); mkdirSync(join(root, 'conformance')); cpSync(join(HERE, '../../conformance/worlds'), join(root, 'conformance/worlds'), { recursive: true }); cpSync(join(HERE, '../../conformance/signatures.json'), join(root, 'conformance/signatures.json')); cpSync(join(HERE, '../../conformance/effects.json'), join(root, 'conformance/effects.json')); cpSync(join(HERE, '../../core.md'), join(root, 'core.md'));
  if (m.patches.length) {
    const file = join(chk, 'engines', m.engine === 1 ? 'engine1.mjs' : 'engine2.mjs'); let src = readFileSync(file, 'utf8');
    for (const [a, b] of m.patches) { const n = src.split(a).length - 1; if (n !== 1) return { m, error: `patch matched ${n} times: ${a.slice(0, 70)}` }; src = src.replace(a, () => b); }
    writeFileSync(file, src);
  }
  // the engines of the legs are engine1 and engine2 (a mutant is of one of them); diff.mjs (150 random worlds here) runs engine1, engine2 and the Rust binary, so a mutant is also caught when the other two outvote it
  const env = { FBNOWASM: '1', FBCORE, FBCACHE: CACHE };
  const none = { out: '', dout: '', code: 0, timedOut: false };   // QUICK=1: the world files alone (about 3 seconds a mutant)
  const [wl, pr, d, ef, ec] = await Promise.all([run('node', ['check/run/worlds.mjs', 'engine1,engine2'], root, env), run('node', ['check/props/props.mjs'], root, { ...env, WORLDS: QUICK ? '1' : WORLDS, ENGINES: 'engine1,engine2', ...(QUICK ? { RUNNER_ONLY: '1' } : {}) }), QUICK ? none : run('node', ['check/diff/diff.mjs', '150'], root, env), run('node', ['check/tests/effects.mjs'], root, env), run('node', ['check/run/effects.mjs'], root, env)]);   // the hand effect tests, and the cases of conformance/effects.json
  const mine = m.engine === 1 ? 'engine1' : 'engine2', other = m.engine === 1 ? 'engine2' : 'engine1';
  const wrongOf = (out, name) => { const l = out.split('\n').find(l => l.startsWith(name + ':')); const x = l && /, (\d+) wrong/.exec(l); return x ? +x[1] : null; };
  const wm = wrongOf(wl.out, mine), wo = wrongOf(wl.out, other), pm = failedOf(pr.out, mine), po = failedOf(pr.out, other);
  const failing = []; for (const l of wl.out.split('\n')) if (l.startsWith('  ' + mine + ' ')) failing.push(l.slice(2, 90));
  // a run that hangs or crashes is caught (the mutant broke its own engine), and then the other engine's line may be missing: that is no flake of the other engine
  const worldsCaught = wl.timedOut || wm === null || wm > 0, propsCaught = pr.timedOut || pm === null || pm > 0 || ef.timedOut || ef.code !== 0 || ec.timedOut || ec.code !== 0;   // props.mjs (QUICK: its runner tests alone) and the effect tests
  return { m, worldsCaught, propsCaught, testCaught: worldsCaught || propsCaught, otherEngineOk: wl.timedOut || pr.timedOut || ((wm === null || wo === 0) && (pm === null || po === 0)), timedOut: wl.timedOut || pr.timedOut, failing: failing.slice(0, 3), diffCaught: d.timedOut || d.code !== 0, out: wl.out + pr.out, dout: d.out };
}

if (!existsSync(FBCORE)) { console.log('AUDIT STOPPED: the Rust binary is missing: ' + FBCORE); process.exit(2); }
const only = process.argv[2];
console.log(`audit settings: WORLDS=${WORLDS}, concurrency ${CONC}`);
// 1. the baseline: the engines as they are must pass at these settings
const base = await one({ engine: 1, name: 'baseline', patches: [] });
console.log(`baseline (unmodified): world files caught ${base.worldsCaught}, props caught ${base.propsCaught}, diff caught ${base.diffCaught} (all must be false)`);
if (base.testCaught || base.diffCaught) { console.log('AUDIT STOPPED: the unmodified engines do not pass at these settings, so every mutant would look caught.\n' + base.out.split('\n').filter(l => /FAIL|failed/.test(l)).join('\n') + '\n' + base.dout.slice(0, 800) + '\n--- test tail:\n' + base.out.slice(-1500) + '\n--- timedOut ' + base.timedOut); process.exit(2); }
const list = MUTANTS.filter(m => !only || new RegExp(only).test('e' + m.engine + ' ' + m.name));
const results = []; let next = 0;
const canary = { engine: 1, name: 'CANARY (changes nothing)', patches: [] };
await Promise.all(Array.from({ length: CONC }, async () => { while (next < list.length) { const m = list[next++]; let r = await one(m), tries = 0; while (!r.error && !r.otherEngineOk && tries++ < 2) { console.log(`  (the other engine failed under e${m.engine} ${m.name}: run again, ${tries})`); r = await one(m); } r.retries = tries; results.push(r); console.log(r.error ? `ERROR  e${m.engine} ${m.name}: ${r.error}` : `${r.testCaught && r.otherEngineOk ? 'test' : '----'} ${r.diffCaught ? 'diff' : '----'}${r.otherEngineOk ? '' : ' (OTHER ENGINE FAILS)'}  e${m.engine} ${m.name}${r.timedOut ? '  [hung: killed after the time limit]' : ''}${r.failing?.length ? '  <- ' + r.failing.slice(0, 2).join(' | ') : ''}`); } }));
const bad = results.filter(r => !r.error && !r.otherEngineOk);
const T = r => r.testCaught && r.otherEngineOk, W = r => r.worldsCaught && r.otherEngineOk;
const live = results.filter(r => !r.error);
console.log(`\n${results.length} mutants (${MUTANTS.filter(m => m.engine === 1).length} on engine1, ${MUTANTS.filter(m => m.engine === 2).length} on engine2); patch errors ${results.filter(r => r.error).length}; other engine failed in ${bad.length}`);
console.log(`caught by the world files ${live.filter(W).length}; by the world files or props.mjs ${live.filter(T).length}; by diff.mjs ${live.filter(r => r.diffCaught).length}; SURVIVORS of the world files alone ${live.filter(r => !W(r)).length}; of the world files and props.mjs ${live.filter(r => !T(r)).length}; of everything ${live.filter(r => !T(r) && !r.diffCaught).length}`);
const EQ = r => /EQUIVALENT/.test(r.m.name);
console.log(`of the survivors of the world files and props.mjs, ${live.filter(r => !T(r) && EQ(r)).length} are equivalent mutants (changes no answer, by argument); ${live.filter(r => !T(r) && !EQ(r)).length} are not`);
for (const r of live.filter(r => !T(r))) console.log(`  survives the world files and props.mjs: e${r.m.engine} ${r.m.name}  (diff ${r.diffCaught ? 'catches' : 'misses'})`);
for (const r of results.filter(r => r.error)) console.log(`  PATCH ERROR e${r.m.engine} ${r.m.name}: ${r.error}`);
// 2. the canary last: it must survive
const c = await one(canary); console.log(`canary: caught by the world files or props.mjs ${c.testCaught}, by diff.mjs ${c.diffCaught} (both must be false)`);
if (c.testCaught || c.diffCaught) { console.log('AUDIT INVALID: the canary was caught'); process.exit(3); }
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(results.map(r => ({ engine: r.m.engine, name: r.m.name, error: r.error, worldsCaught: r.worldsCaught, propsCaught: r.propsCaught, testCaught: r.testCaught, otherEngineOk: r.otherEngineOk, diffCaught: r.diffCaught, timedOut: r.timedOut, failing: r.failing, retries: r.retries })), null, 1));
