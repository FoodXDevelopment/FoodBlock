// The twelve stories of core.md as world files. The page is the only truth: every story is read from its text (notation.mjs), every world is built from it, and every
// expectation written on the page is checked against engine1's answer in the page's own notation. The expected answer in the file is the exact answer shape.
// extractStories(E) returns the worlds. check() (the gate) rebuilds them without signing and compares them with conformance/worlds/stories.json.
import { readFileSync } from 'node:fs';
import { storiesOf, buildStory, fmt, norm, keyName } from './notation.mjs';
import { readWorldFile, unpackWorld } from './worlds.mjs';
const PAGE = new URL('../../core.md', import.meta.url);
const nameOfKey = k => keyName.get(k) ?? k;
export async function extractStories(E, page = readFileSync(PAGE, 'utf8')) {   // E null: no reader is asked, nothing needs a real signature (FBNOSIGN=1); each question carries the page's text
  const out = [], wrong = [];
  for (const [si, lines] of storiesOf(page).entries()) {
    const worlds = new Map(); let nth = 0;
    for (const ev of buildStory(lines)) {
      if (ev.world) continue;
      let a, refused = 0;
      if (E) { const v = E.view(ev.blocks); a = ev.kind === 'move' ? v.move(ev.id) : v.promise(ev.id, ev.bound); refused = v.refused; const got = fmt(a, ev.names, nameOfKey); if (norm(ev.exp) !== norm(got)) wrong.push(`story ${si + 1} ${ev.label}: the page says [${ev.exp}] and the reader says [${got}]`); }
      const snap = Array.from(ev.blocks), key = snap.join('\n'); if (!worlds.has(key)) worlds.set(key, { blocks: snap, refused, questions: [], n: ++nth });
      worlds.get(key).questions.push({ [ev.kind]: ev.id, ...(ev.kind === 'promise' ? { bound: ev.bound } : {}), expect: E ? JSON.parse(JSON.stringify(a)) : null, text: ev.exp, names: ev.names });
    }
    for (const w of worlds.values()) out.push({ name: `story ${si + 1} #${w.n}`, why: `the page's story ${si + 1}, as written: its worlds are built from the notation and every answer on the page is asked`, blocks: w.blocks, refused: w.refused, questions: w.questions });
  }
  if (wrong.length) { const e = new Error(wrong.length + ' answers of the page differ from the reader:\n  ' + wrong.join('\n  ')); e.wrong = wrong; throw e; }
  return { worlds: out };
}
// The check of the gate: the committed stories.json is what the page says. Nothing is signed: signatures are the one thing a rebuild changes (a yes is randomized), so they
// are left out of the comparison (every reader verifies the committed ones when it runs the file), and each committed answer must read, in the page's notation, as the page says.
const bare = b => typeof b === 'string' ? b.replace(/"signature":"[0-9a-f]*"/g, '"signature":""') : b;
export async function checkStories() {
  const fresh = (await extractStories(null)).worlds, file = readWorldFile('stories.json'), have = file.worlds.map(w => unpackWorld(file, w)), bad = [];
  if (fresh.length !== have.length) bad.push(`the page makes ${fresh.length} worlds, stories.json holds ${have.length}`);
  fresh.forEach((f, i) => { const h = have[i]; if (!h) return;
    if (JSON.stringify(f.blocks.map(bare)) !== JSON.stringify(h.blocks.map(bare))) bad.push(`${f.name}: the blocks differ from the page's story`);
    if (f.questions.length !== h.questions.length) { bad.push(`${f.name}: ${f.questions.length} questions on the page, ${h.questions.length} in the file`); return; }
    f.questions.forEach((q, j) => { const c = h.questions[j], kind = 'move' in q ? 'move' : 'promise';
      if (q[kind] !== c[kind] || q.bound !== c.bound || !(kind in c) || (kind === 'move' && 'bound' in c)) bad.push(`${f.name} question ${j + 1}: a different question than the page's`);
      else if (norm(fmt(c.expect, q.names, nameOfKey)) !== norm(q.text)) bad.push(`${f.name} question ${j + 1}: the page says [${q.text}] and the file's answer reads [${fmt(c.expect, q.names, nameOfKey)}]`); }); });
  return bad;
}
