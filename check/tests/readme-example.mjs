// node check/tests/readme-example.mjs : runs the example of README.md (the js block after `<!-- example -->`) against bindings/js and checks what it prints.
// The example must judge by promise answers, never by a move's own answer alone (a move's "stands" is no verdict on the history): so its code asks `.promise(` (id, bound), and it
// prints exactly one line, the rung it read, `taken` (the promise it made first is taken by the move that carries it on), or `stands` when it has walked the rungs of every promise the move takes.
import { readFileSync } from 'node:fs';
const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8');
const m = /<!-- example -->\n```js\n([\s\S]*?)```/.exec(readme);
if (!m) { console.log('no example in README.md'); process.exit(1); }
const code = m[1].replace("from 'foodblock'", `from '${new URL('../../bindings/js/index.js', import.meta.url).href}'`);
const out = []; const log = console.log; console.log = (...a) => out.push(a.join(' '));
try { await import('data:text/javascript,' + encodeURIComponent(code)); } finally { console.log = log; }
const judgesByPromise = /\.promise\(/.test(code), ok = judgesByPromise && out.length === 1 && (out[0] === 'taken' || out[0] === 'stands');
console.log(ok ? `the README example reads "${out[0]}" from promise answers (${m[1].trim().split('\n').length} lines)` : judgesByPromise ? 'the README example printed ' + JSON.stringify(out) + ' (one line, taken or stands, wanted)' : 'the README example never asks promise(id, bound): it must judge by promise answers');
process.exit(ok ? 0 : 1);
