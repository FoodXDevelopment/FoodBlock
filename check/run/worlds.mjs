// node check/run/worlds.mjs [engine] : every engine reads every world file of conformance/worlds and must give every question exactly its `expect`. No cache, no signing.
import { ENGINES } from '../engines/adapters.mjs';
import { listWorldFiles, readWorldFile, runFile } from '../lib/worlds.mjs';
const only = process.argv[2], files = listWorldFiles().map(f => [f, readWorldFile(f)]); let bad = 0;
for (const E of ENGINES.filter(E => !only || only.split(',').includes(E.name))) {
  let n = 0, nbad = 0; const t0 = Date.now();
  for (const [f, file] of files) { const r = runFile(E, file); n += r.n; nbad += r.nbad; for (const m of r.bad) console.log(`  ${E.name} ${f}: ${m}`); }
  bad += nbad; console.log(`${E.name}: ${n} questions in ${files.length} files, ${nbad} wrong (${Math.round((Date.now() - t0) / 100) / 10}s)`);
}
process.exit(bad ? 1 : 0);
