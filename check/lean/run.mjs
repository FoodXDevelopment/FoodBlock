// Run the Lean model (`lake exe fbmodel`) on a world file as a fifth reader and compare with the file's answers.
// Usage: node check/lean/run.mjs <world file | --stories | --page FILE.md> [--limit N] [--show N]
// --stories builds the page's twelve stories in memory (nothing is written); --page does the same for a file of stories in the page's notation.
// The digest is built by digest.mjs; the Lean program prints, for each world, the model's answer to each question; this script maps the
// numbers back to ids and keys, sorts every list (the model's payloads are sets; the page's order is not modelled) and compares.
import { spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeReader } from '../engines/engine1.mjs';
import { digestFile, digestWorld } from './digest.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), PROOFS = join(HERE, '../../proofs');
const args = process.argv.slice(2), src = args[0];
const opt = (n, d) => { const i = args.indexOf(n); return i > 0 ? +args[i + 1] : d; };
const limit = opt('--limit', Infinity), show = opt('--show', 5);
let dig;
if (src === '--stories' || src === '--page') {
  const { extractStories } = await import('../lib/stories.mjs'), { lenient } = await import('../lib/notation.mjs');
  let page; if (src === '--page') { page = readFileSync(args[1], 'utf8'); lenient.ids = true; }
  const r = await extractStories({ view: b => makeReader(b) }, page);
  dig = { worlds: r.worlds.slice(0, limit).map(w => digestWorld(w.name, w.blocks, w.questions)) };
} else dig = digestFile(src, limit);

const dir = mkdtempSync(join(tmpdir(), 'fbmodel-')), path = join(dir, 'digest.json');
writeFileSync(path, JSON.stringify(dig));
const exe = process.env.FBMODEL ?? join(PROOFS, '.lake/build/bin/fbmodel');
if (!existsSync(exe)) { console.error('build it first: cd proofs && lake build fbmodel'); process.exit(2); }
const r = spawnSync(exe, [path], { encoding: 'utf8', maxBuffer: 1 << 30 });
rmSync(dir, { recursive: true, force: true });
if (r.status !== 0) { console.error(r.stderr); process.exit(2); }
const lines = r.stdout.trim().split('\n').map(l => JSON.parse(l));

const srt = a => [...a].sort();
const back = (w, l) => ({
  id: n => w.names.ids[n], key: n => w.names.keys[n], pid: p => w.names.ids[p[0]] + '/' + p[1],
  way: x => x[0] === 'issuer' ? 'issuer:' + x[1] : x[0] + ':' + w.names.ids[x[1][0]] + '/' + x[1][1],
});
function model(w, q, a) {   // the model's answer, in the page's shape, lists sorted
  const b = back(w);
  if (a.answer !== undefined) {
    if (a.answer === 'missing') return { answer: 'missing' };
    if (a.answer === 'breaks') return { answer: 'breaks', rule: a.rule };
    if (a.answer === 'lacks makers') return { answer: 'lacks makers', makers: srt(a.makers.map(b.id)) };
    if (a.answer === 'lacks yeses') return { answer: 'lacks yeses', ways: srt(a.ways.map(b.way)) };
    return { answer: 'stands', keys: srt(a.keys.map(b.key)) };
  }
  const cf = c => ({ promise: b.pid(c.promise), takers: srt(c.takers.map(b.id)), keys: srt(c.keys.map(b.key)) });
  const confs = a.conflicts ? a.conflicts.map(cf).sort((x, y) => x.promise < y.promise ? -1 : 1) : undefined;
  const o = { rung: a.rung };
  if (a.incomplete) o.incomplete = srt(a.incomplete.map(b.id));
  if (a.takers) o.takers = srt(a.takers.map(b.id));
  if (a.keys) o.keys = srt(a.keys.map(b.key));
  if (confs) o.conflicts = confs;
  return o;
}
function expected(e) {   // the page's expectation, lists sorted
  const o = { ...e };
  for (const f of ['makers', 'ways', 'keys', 'incomplete', 'takers']) if (Array.isArray(o[f])) o[f] = srt(o[f]);
  if (o.conflicts) o.conflicts = o.conflicts.map(c => ({ ...c, takers: srt(c.takers), keys: srt(c.keys) })).sort((x, y) => x.promise < y.promise ? -1 : 1);
  return o;
}
let agree = 0, bad = 0, shown = 0, skipped = 0;
dig.worlds.forEach((w, i) => {
  const out = lines[i];
  if (!out || out.error) { console.log('world', w.name, 'ERROR', out?.error); bad += w.questions.length; return; }
  w.questions.forEach((q, j) => {
    let got = model(w, q, out.answers[j]), exp = expected(q.expect);
    if (got.answer === 'stands' && exp.keys === undefined && got.keys.length === 0) delete got.keys;   // only a reading names keys: keys on any other move stay, and disagree
    if (JSON.stringify(got) === JSON.stringify(exp)) agree++;
    else { bad++; if (shown++ < show) console.log('DISAGREE', w.name, JSON.stringify(q.id ?? (q.mid + '/' + q.place)).slice(0, 20), '\n  model   ', JSON.stringify(got).slice(0, 400), '\n  expected', JSON.stringify(exp).slice(0, 400)); }
  });
  skipped += w.notes.skippedQuestions;
});
console.log(`${src}: ${dig.worlds.length} worlds, ${agree + bad} questions asked of the model: ${agree} agree, ${bad} disagree; ${skipped} questions outside the model (ids not spelt as ids)`);
process.exit(bad ? 1 : 0);
