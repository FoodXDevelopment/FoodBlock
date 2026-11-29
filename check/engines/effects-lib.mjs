// The effect door of every engine, and the reader of conformance/effects.json (the data: blocks, move bytes, mine and the exact answer of each question).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { effect as effect1 } from './engine1.mjs';
import { makeReader as make2 } from './engine2.mjs';
import { ENGINES } from './adapters.mjs';
export const EFFECTS_FILE = fileURLToPath(new URL('../../conformance/effects.json', import.meta.url));
// every engine that exposes effect: engine1 and engine2 natively (engine2 through its reader), the Rust binary and WebAssembly through the adapters
export const EFF = [['engine1', (m, bl, mine) => effect1(m, bl, mine)], ['engine2', (m, bl, mine) => make2(bl).effect(m, mine)], ...ENGINES.filter(E => E.effect && E.name !== 'engine1' && E.name !== 'engine2').map(E => [E.name, E.effect])];
const dec = b => typeof b === 'string' ? b : new Uint8Array(Buffer.from(b.hex, 'hex'));
export const sameAnswer = (a, b) => { if (a === b) return true; if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false; if (Array.isArray(a) !== Array.isArray(b)) return false; const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every(k => k in b && sameAnswer(a[k], b[k])); };
export const readEffects = () => JSON.parse(readFileSync(EFFECTS_FILE, 'utf8'));
// runs every case on one engine; returns the failures
export function runEffects(f, file) {
  const bad = []; let n = 0;
  for (const c of file.cases) {
    n++; const blocks = c.blocks.map(i => dec(file.pool[i])), move = dec(file.pool[c.move]);
    let got, threw = false; try { got = JSON.parse(JSON.stringify(f(move, blocks, c.mine))); } catch { threw = true; }
    if (c.fails) { if (!threw) bad.push(`${c.name}: gave an answer, expected none`); } else if (threw) bad.push(`${c.name}: gave no answer`); else if (!sameAnswer(got, c.expect)) bad.push(`${c.name}: got ${JSON.stringify(got).slice(0, 300)} expected ${JSON.stringify(c.expect).slice(0, 300)}`);
  }
  return { n, bad };
}
