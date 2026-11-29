// node seeds.mjs : writes fuzz-seeds.json (not in git), the blocks of every world of conformance/worlds and of 700 random worlds, as seeds for
// `cargo run --release -p foodblock-core --features cli --example fuzz` (a block is its text, or {"hex"} for bytes).
import fs from 'node:fs';
import { listWorldFiles, readWorldFile, unpackWorld } from '../lib/worlds.mjs';
import { randWorld, randWorld2, randWorld3, seeded } from '../lib/build.mjs';
const rnd = seeded(4242), out = [];
const enc = b => typeof b === 'string' ? b : { hex: Buffer.from(b).toString('hex') };
for (const f of listWorldFiles()) { const file = readWorldFile(f); for (const w of file.worlds) out.push(unpackWorld(file, w).blocks.map(enc)); }
const fromFiles = out.length;
for (let i = 0; i < 400; i++) out.push((i % 2 ? randWorld2(rnd) : randWorld(rnd)).w.blocks.map(enc));
for (let i = 0; i < 300; i++) out.push(randWorld3(rnd).w.blocks.map(enc));   // multi-take draws, cites and fact keys
fs.writeFileSync(new URL('./fuzz-seeds.json', import.meta.url), JSON.stringify(out));
console.log(out.length + ' seed worlds (' + fromFiles + ' from the world files)');
