// node check/record/record.mjs : writes conformance/worlds/*.json from the test worlds in check/sources and from the twelve stories of core.md.
// Each source test is run on engine1 with a recording door: every question it asks of a reader, with the blocks as they were then, becomes one question of a world, and the
// expected answer is the answer engine1 gave (the test's own assertions passed on it as it ran, and the gate runs every engine against the file). A test that asks
// something a JSON file cannot hold (a bound that is not a whole number, an id that is not text, a block that is not text or bytes, a call that throws) stays a test in
// JavaScript: it is listed in check/tests/runner-tests.json and run by check/props/props.mjs, and the questions of it that can be written down are written down too.
import { writeFileSync } from 'node:fs';
import { ENGINES } from '../engines/adapters.mjs';
import { B } from '../lib/build.mjs';
import { readdirSync, unlinkSync } from 'node:fs';
import { packFile, writable, writeWorldFile, listWorldFiles } from '../lib/worlds.mjs';
import { extractStories } from '../lib/stories.mjs';

const E1 = ENGINES[0];
// which file a test goes to: by what it tests, read from its name
const TOPICS = [
  ['story-steps', /^story \d/], ['food', /^food \d/],
  ['bytes', /refus|surrogate|BOM|UTF|bytes|spelling|another core|instanceof|Uint8Array|blocks that is no array|hole/i],
  ['keys', /yes|SLH|verify|key|scheme|signature/i],
  ['facts', /fact|cite|reading|lab/i],
  ['fences', /fence|none|holder|self|merge|batching|from:|\bfrom\b|rule 6|to\b/i],
  ['limits', /limit|2\^31|depth|digits|decimals|amount|Merkle|sort|walk|bound|ladder|rung|answers/i],
];
const topicOf = (list, name) => { if (list === 'stories-and-attacks') return /^story \d/.test(name) ? 'story-steps' : 'attacks'; if (list === 'food') return 'food'; for (const [t, re] of TOPICS) if (re.test(name)) return t; return 'attacks'; };
// every file of check/sources is one list of [name, test]: the first array it exports (its file name is the list's name)
const SRC = new URL('../sources/', import.meta.url), LISTS = [];
for (const f of readdirSync(SRC).filter(f => f.endsWith('.mjs')).sort()) { const m = await import(new URL(f, SRC)); const arr = Object.values(m).find(Array.isArray); if (arr) LISTS.push([f.replace(/\.mjs$/, ''), arr]); }
// tests the page or signatures.json already carries: the twelve stories as the page writes them, and the 28 signature cases
const COVERED = [/^the twelve stories of the page, as written/];

const files = new Map(), runner = [], covered = [], perList = {}; let nq = 0, ntests = 0;
for (const [lname, list] of LISTS) for (const [name, f] of list) {
  ntests++; if (COVERED.some(re => re.test(name))) { covered.push([lname, name]); continue; }
  const topic = topicOf(lname, name), worlds = new Map(); let unwritable = false;
  const view = blocks => {
    const v = E1.view(blocks), ok = Array.isArray(blocks) && Array.from({ length: blocks.length }, (_, i) => i in blocks && writable(blocks[i])).every(Boolean), snap = ok ? Array.from(blocks) : null;
    if (!ok) unwritable = true;
    const world = () => { const key = snap.map(b => typeof b === 'string' ? 't' + b : 'x' + Buffer.from(b).toString('hex')).join('\n'); if (!worlds.has(key)) worlds.set(key, { blocks: snap, refused: v.refused, questions: [], seen: new Set() }); return worlds.get(key); };
    if (ok) world();   // a world is kept for what the reader refuses of it, even when no question is asked of it
    const rec = (kind, id, bound, ans) => {   // a move question has no bound; a promise question keeps its
      if (!ok || typeof id !== 'string' || (kind === 'promise' && (!Number.isSafeInteger(bound) || bound < 1))) { unwritable = true; return; }
      const w = world(), qk = kind + id + (kind === 'promise' ? '@' + bound : ''); if (w.seen.has(qk)) return; w.seen.add(qk);
      w.questions.push({ [kind]: id, ...(kind === 'promise' ? { bound } : {}), expect: JSON.parse(JSON.stringify(ans)) });
    };
    return { ids: () => v.ids(), get refused() { return v.refused; }, move: i => { const a = ((() => { try { return v.move(i); } catch (e) { unwritable = true; throw e; } })()); rec('move', i, null, a); return a; }, promise: (i, b) => { const a = ((() => { try { return v.promise(i, b); } catch (e) { unwritable = true; throw e; } })()); rec('promise', i, b, a); return a; } };
  };
  B.view = view; let threw = null; try { f({ ...E1, view }); } catch (e) { threw = e; }
  if (threw) { console.log('TEST FAILED ON ENGINE 1: ' + lname + ': ' + name + ': ' + String(threw.message).split('\n')[0]); process.exitCode = 1; }
  if (unwritable || ![...worlds.values()].some(w => w.questions.length || w.refused)) runner.push([lname, name]);   // no question to write down (a verify call, say): the test stays in JavaScript
  const arr = files.get(topic) ?? []; files.set(topic, arr);
  let k = 0; for (const w of worlds.values()) { if (!w.questions.length && !w.refused) continue; k++; nq += w.questions.length; perList[lname] = (perList[lname] ?? 0) + w.questions.length; arr.push({ name: `${lname}: ${name.slice(0, 70)} #${k}`, why: name, blocks: w.blocks, refused: w.refused, questions: w.questions }); }
}
const ABOUT = 'Worlds for core.md, made by check/record/record.mjs. See conformance/README.md for the format.';
let ex; try { ex = await extractStories(E1); } catch (e) { console.log('THE PAGE AND ENGINE 1 DISAGREE: ' + e.message); process.exit(1); }
for (const w of ex.worlds) for (const q of w.questions) { delete q.text; delete q.names; } files.set('stories', ex.worlds); nq += ex.worlds.reduce((a, w) => a + w.questions.length, 0);
const written = new Set(); let total = 0; for (const [topic, worlds] of [...files].sort()) { if (!worlds.length) continue; const obj = packFile(ABOUT, worlds); writeWorldFile(topic + '.json', obj); written.add(topic + '.json'); const n = worlds.reduce((a, w) => a + w.questions.length, 0); total += n; console.log(topic.padEnd(12), String(worlds.length).padStart(5), 'worlds', String(n).padStart(6), 'questions', String(obj.pool.length).padStart(5), 'blocks'); }
for (const f of listWorldFiles()) if (!written.has(f) && !process.exitCode) { unlinkSync(new URL(f, new URL('../../conformance/worlds/', import.meta.url))); console.log('removed the old', f); }
writeFileSync(new URL('../tests/runner-tests.json', import.meta.url), JSON.stringify({ about: 'Tests whose asks a JSON world cannot hold; check/props/props.mjs runs them on every engine.', tests: runner.map(([l, n]) => n), coveredElsewhere: covered.map(([l, n]) => n) }, null, 1));
console.log('questions by source: ' + Object.entries(perList).map(([k, v]) => k + ' ' + v).join(', '));
console.log(`${ntests} source tests; ${runner.length} also stay as JavaScript tests; ${covered.length} covered by the page stories or signatures.json; ${total} questions`);
