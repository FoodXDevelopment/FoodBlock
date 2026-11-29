import { readFileSync } from 'node:fs'; import { MUTANTS } from './mutant-list.mjs';
const src = { 1: readFileSync(new URL('../engines/engine1.mjs', import.meta.url), 'utf8'), 2: readFileSync(new URL('../engines/engine2.mjs', import.meta.url), 'utf8') }; let ok = 0; const bad = [];
for (const m of MUTANTS) { let s = src[m.engine], good = true; for (const [a] of m.patches) { const n = s.split(a).length - 1; if (n !== 1) { good = false; bad.push(`e${m.engine} ${m.name}: matched ${n}`); break; } } if (good) ok++; }
console.log(ok + ' apply, ' + bad.length + ' do not'); console.log(bad.join('\n'));
