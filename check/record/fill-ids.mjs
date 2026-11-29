// node check/record/fill-ids.mjs [page.md] : rewrites every `id <16 hex | TBD>` at the end of a story move line of the page with the first 16 hex of the move's real id,
// built from the page's own notation. Nothing is signed (FBNOSIGN=1) and no reader is asked: an id is the hash of the move alone. It changes nothing else on the page.
// With --check it only reports the lines whose id is wrong or TBD.
process.env.FBNOSIGN = '1';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { buildStory, created, lenient } = await import('../lib/notation.mjs');
lenient.ids = true;
const args = process.argv.slice(2), check = args.includes('--check'), file = args.find(a => !a.startsWith('--')) ?? fileURLToPath(new URL('../../core.md', import.meta.url));
const md = readFileSync(file, 'utf8'), a = md.indexOf('\n## Stories') + 1, head = md.slice(0, a), sec = md.slice(a); let changed = 0, nmoves = 0;
const out = sec.replace(/```\n([\s\S]*?)```/g, (whole, body) => {
  const raw = body.split('\n'), clean = raw.map(l => l.replace(/\s+#.*$/, '').trimEnd()), keep = clean.filter(l => l.trim()), at = [];
  raw.forEach((l, i) => { if (clean[i].trim() && /^m\d+( |$)/.test(clean[i])) at.push(i); });
  const n0 = created.length; for (const _ of buildStory(keep)) void _;
  const ids = created.slice(n0); if (ids.length !== at.length) throw new Error(`a story has ${at.length} move lines and built ${ids.length} moves`);
  at.forEach((i, k) => { nmoves++; const real = ids[k][1].slice(0, 16), m = /( id )([0-9a-fA-F]{16}|TBD)(\s+#.*)?$/.exec(raw[i]); if (!m) throw new Error('no id on: ' + raw[i]);
    if (m[2] !== real) { changed++; if (check) console.log(`${ids[k][0]}: page says ${m[2]}, the move is ${real}`); raw[i] = raw[i].slice(0, m.index) + m[1] + real + (m[3] ?? ''); } });
  return '```\n' + raw.join('\n') + '```';
});
if (!check && changed) writeFileSync(file, head + out);
console.log(`${nmoves} move lines, ${changed} ids ${check ? 'wrong' : 'written'}`);
process.exit(check && changed ? 1 : 0);
