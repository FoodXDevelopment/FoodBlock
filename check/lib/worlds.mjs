// World files: the codec and the writer. A file is { about, pool, worlds }. `pool` is every distinct block of the file, once (a block is its text, or {"hex": ...} when it is
// bytes); a world lists its blocks as places in the pool, so a block that many worlds share is stored once. A world is { name, why, blocks, refused, questions }, and a
// question is { move: id, expect } or { promise: id, bound, expect }, where `expect` is exactly the answer shape of core.md's reader section.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
export const WORLDS_DIR = fileURLToPath(new URL('../../conformance/worlds/', import.meta.url));
const enc = b => typeof b === 'string' ? b : { hex: Buffer.from(b).toString('hex') };
const dec = b => typeof b === 'string' ? b : new Uint8Array(Buffer.from(b.hex, 'hex'));
// A block can be written down if it is well formed text or bytes. Anything else (a unpaired surrogate, a hole, an object) cannot be a JSON world: its tests stay in JavaScript.
export const writable = b => (typeof b === 'string' && b.isWellFormed()) || b instanceof Uint8Array;
export function packFile(about, worlds) {          // worlds: [{ name, why, blocks: [text | bytes], refused, questions }]
  const pool = [], at = new Map(); const place = b => { const e = enc(b), k = typeof e === 'string' ? 't' + e : 'x' + e.hex; if (!at.has(k)) { at.set(k, pool.length); pool.push(e); } return at.get(k); };
  return { about, pool, worlds: worlds.map(w => ({ name: w.name, why: w.why, blocks: w.blocks.map(place), ...(w.refused ? { refused: w.refused } : {}), questions: w.questions })) };
}
export const unpackWorld = (file, w) => ({ ...w, blocks: w.blocks.map(i => dec(file.pool[i])) });
export const listWorldFiles = () => readdirSync(WORLDS_DIR).filter(f => f.endsWith('.json')).sort();
export const readWorldFile = f => JSON.parse(readFileSync(join(WORLDS_DIR, f), 'utf8'));
export const writeWorldFile = (f, obj) => writeFileSync(join(WORLDS_DIR, f), JSON.stringify(obj));
// deep equality of two answers, key order free
export const sameAnswer = (a, b) => { if (a === b) return true; if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false; if (Array.isArray(a) !== Array.isArray(b)) return false; const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every(k => k in b && sameAnswer(a[k], b[k])); };
// Runs every question of a file on one engine; returns the failures (an empty list means the engine matches the file exactly).
export function runFile(E, file, limit = 20) {
  const bad = []; let n = 0;
  for (const w of file.worlds) {
    const world = unpackWorld(file, w), v = E.view(world.blocks);
    if (w.refused !== undefined && v.refused !== w.refused) bad.push(`${w.name}: refused ${v.refused}, expected ${w.refused}`);
    for (const q of w.questions) { n++; const got = 'move' in q ? v.move(q.move) : v.promise(q.promise, q.bound); if (!sameAnswer(got, q.expect)) bad.push(`${w.name}: ${'move' in q ? 'move' : 'promise'} ${String('move' in q ? q.move : q.promise).slice(0, 12)}${'move' in q ? '' : ' @' + q.bound}: got ${JSON.stringify(got).slice(0, 200)} expected ${JSON.stringify(q.expect).slice(0, 200)}`); }
  }
  return { n, bad: bad.slice(0, limit), nbad: bad.length };
}
