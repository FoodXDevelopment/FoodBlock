// node check/record/slh-gen.mjs : makes conformance/signatures.json, the 28 signature cases, with Node's own crypto (the signatures, context 'foodblock') and the key rule of keysig.mjs.
// Four signatures are made and every case is an edit of one of them (signature-cases.mjs holds the edit notation and the 28 lines). The Rust test reads the json and checks each case with the slh-dsa crate.
import { writeFileSync } from 'node:fs';
import { sign } from 'node:crypto';
import { keyOf, CTX } from '../lib/keysig.mjs';
import { leafOf, yesMsg } from '../lib/build.mjs';
import { expand, SPEC } from './signature-cases.mjs';
const k1 = keyOf('sig1'), k2 = keyOf('sig2'), id = '5e1f0b0c2d3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c';
const root = leafOf(id), M1 = yesMsg(root, 1), sg = (m, k, context) => sign(null, m, { key: k.priv, context }).toString('hex');
const base = { K1: k1.pub, K2: k2.pub, id, root, S1: sg(M1, k1, CTX), S2: sg(M1, k1, CTX), S3: sg(Buffer.alloc(0), k2, CTX), S4: sg(M1, k1, Buffer.alloc(0)) };
if (base.S1 === base.S2) throw new Error('signing was not randomized');
const cases = SPEC.map(([key, sig, msg, expect], i) => { const e = expand(base, key, sig, msg); return { n: i + 1, spec: [key, sig, msg, expect], key: e.key, signature: e.signature, message: e.message.toString('hex'), expect: expect === 'T' }; });
writeFileSync(new URL('../../conformance/signatures.json', import.meta.url), JSON.stringify({ base, cases }, null, 1));
console.log(cases.length + ' cases written');
