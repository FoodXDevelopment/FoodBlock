// The 28 signature cases: conformance/signatures.json must be what SPEC (check/record/signature-cases.mjs) and its base expand to, and every engine's verify must give each case its `expect`. node check/run/signatures.mjs
import { readFileSync } from 'node:fs';
import { ENGINES } from '../engines/adapters.mjs';
import { SPEC, expand } from '../record/signature-cases.mjs';
const json = JSON.parse(readFileSync(new URL('../../conformance/signatures.json', import.meta.url))); let bad = 0;
const fail = m => { bad++; console.log('FAIL', m); };
if (json.cases.length !== SPEC.length) fail(`SPEC has ${SPEC.length} cases, signatures.json ${json.cases.length}`);
SPEC.forEach(([k, s, m, e], i) => { const c = json.cases[i], x = expand(json.base, k, s, m); if (!c || c.n !== i + 1 || c.key !== x.key || c.signature !== x.signature || c.message !== x.message.toString('hex') || c.expect !== (e === 'T')) fail('case ' + (i + 1) + ' of signatures.json is not what SPEC says'); });
for (const E of ENGINES) { let ok = 0; for (const [i, c] of json.cases.entries()) { const got = E.verify(c.key, c.signature, Buffer.from(c.message, 'hex')); if (got === c.expect) ok++; else fail(`${E.name} case ${i + 1} gave ${got}`); } console.log(`${E.name}: ${ok}/${json.cases.length} signature cases`); }
process.exit(bad ? 1 : 0);
