// node check/run/effects.mjs : every engine answers every case of conformance/effects.json exactly. No cache, no signing.
import { EFF, readEffects, runEffects } from '../engines/effects-lib.mjs';
const file = readEffects(); let bad = 0;
for (const [name, f] of EFF) { const r = runEffects(f, file); bad += r.bad.length; for (const m of r.bad.slice(0, 20)) console.log(`  ${name}: ${m}`); console.log(`${name}: ${r.n} effect cases, ${r.bad.length} wrong`); }
process.exit(bad ? 1 : 0);
