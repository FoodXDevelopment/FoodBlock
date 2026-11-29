// node check/tests/writer.mjs : the JavaScript writer (bindings/js): what it makes, the four readers read the same, and what it refuses to write.
import { keygen, makePromise, makeMove, sign, makeReader, effect, accountable, saysHash, openWords } from '../../bindings/js/index.js';
import { ENGINES } from '../engines/adapters.mjs';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const a = keygen(), b = keygen();
ok(/^slh-dsa-sha2-128s:[0-9a-f]{64}$/.test(a.key) && /^[0-9a-f]{128}$/.test(a.secretKey) && a.key !== b.key, 'keygen gives a key and a secret key in lowercase hex, and two keys differ');
const made = makeMove({ makes: [makePromise({ value: '105', unit: 'GBP', issuer: a.key, holder: b.key, terms: { holder: 1 } })], says: 'ab'.repeat(32) });
const [p] = made.makes;
const taken = makeMove({ takes: [p], makes: [makePromise({ from: [p], holder: a.key })] });
const blocks = [made.block, taken.block, await sign(a.secretKey, made.id), await sign(b.secretKey, taken.id)];
ok(made.block instanceof Uint8Array && /^[0-9a-f]{64}$/.test(made.id) && p.id === made.id + '/0', 'a move is bytes and an id; its promises have ids');
for (const E of ENGINES) { const v = E.view(blocks); ok(v.refused === 0 && v.move(taken.id).answer === 'stands' && v.promise(p.id, 10).rung === 'taken', E.name + ' reads what the writer wrote'); }
const r = makeReader([made.block, taken.block, await sign(a.secretKey, made.id)]);
ok(r.move(taken.id).answer === 'lacks yeses', 'without Amara\'s yes the move lacks yeses');
const bad1 = (f, m) => { try { f(); ok(false, m + ' should throw'); } catch { /* thrown */ } };
bad1(() => makePromise({ value: '1', issuer: a.key, holder: b.key, terms: { holder: 1 } }), 'a fresh promise with no unit');
bad1(() => makeMove({ makes: [makePromise({ value: '0', unit: 'GBP', issuer: a.key, holder: b.key, terms: { holder: 1 } })] }), 'an amount of nothing');
bad1(() => makeMove({ makes: [makePromise({ value: '1.50', unit: 'GBP', issuer: a.key, holder: b.key, terms: { holder: 1 } })] }), 'a trailing zero');
bad1(() => makeMove({ makes: [makePromise({ value: '1', unit: 'GBP', issuer: a.key, holder: b.key, terms: { holder: 1 } })], says: 'not 64 hex' }), 'a says that is no hash');
bad1(() => makeMove({ makes: [makePromise({ value: '1', unit: 'GBP', issuer: { holder: 1 }, holder: b.key, terms: { holder: 1 } })] }), 'a holder weight in an issuer way');
ok(saysHash(new TextEncoder().encode('abc')) === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'saysHash is the SHA-256 of her words');
const ac = accountable([{ keys: { [a.key]: 1, [b.key]: 1 }, reach: 2 }, { keys: { [a.key]: 2 }, reach: 2 }]);
ok(JSON.stringify(ac) === JSON.stringify([a.key]), 'accountable: the key needed in every way');
const eff = effect(taken.block, blocks, { keys: [b.key], holders: [] });
ok(eff.leaves.length === 1 && eff.leaves[0].value === '105' && eff.arrives.length === 0 && eff.ways.length === 2, 'effect: what leaves her, what arrives, the ways used');
const pair = await sign(a.secretKey, [made.id, taken.id]);
ok(makeReader([made.block, taken.block, pair]).move(made.id).answer === 'stands', 'one yes over two moves covers both');
{ const mk = o => makeMove({ makes: [makePromise({ value: '2', unit: 'GBP', issuer: a.key, holder: b.key, terms: { holder: 1 } })], ...o });
  const w1 = mk({ words: '2 loaves' }), w2 = mk({ words: '2 loaves' });
  ok(w1.wordsBytes.length === 32 + 8 && w1.wordsBytes !== w2.wordsBytes, 'words get 32 bytes of salt');
  ok(JSON.stringify(w1.block) !== JSON.stringify(w2.block) && w1.id !== w2.id, 'the same words twice give different says');
  ok(saysHash(w1.wordsBytes) === JSON.parse(new TextDecoder().decode(w1.block)).says, 'SHA-256(wordsBytes) equals says');
  const o = openWords(w1.wordsBytes); ok(o.salt.length === 32 && new TextDecoder().decode(o.content) === '2 loaves', 'openWords gives salt and content');
  const n1 = mk({ words: 'x', salt: false }); ok(n1.wordsBytes.length === 1, 'the salt can be turned off'); }
// native signing (node:crypto, OpenSSL) and the WebAssembly signer: the same shape, and each yes verifies on all four engines
{ const t = {};
  for (const native of [true, false]) {
    const t0 = performance.now(), ys = []; for (let i = 0; i < 4; i++) ys.push(await sign(a.secretKey, [made.id, taken.id], { native })); t[native ? 'native' : 'wasm'] = (performance.now() - t0) / 4;
    for (const y of ys) { const o = JSON.parse(new TextDecoder().decode(y));
      ok(JSON.stringify(Object.keys(o)) === JSON.stringify(['count', 'key', 'moves', 'root', 'signature', 'type']) && o.key === a.key && o.count === 2 && o.signature.length === 15712, (native ? 'native' : 'wasm') + ' yes has the one shape');
      for (const E of ENGINES) { const v = E.view([made.block, taken.block, y]); ok(v.refused === 0 && v.move(made.id).answer === 'stands', E.name + ' verifies the ' + (native ? 'native' : 'wasm') + ' yes'); } }
    await sign('00', made.id, { native }).then(() => ok(false, 'a short secret key throws'), () => {}); await sign(a.secretKey, 'zz', { native }).then(() => ok(false, 'an id that is no hash throws'), () => {}); await sign(a.secretKey, [], { native }).then(() => ok(false, 'no id throws'), () => {});
  }
  const yn = await sign(a.secretKey, made.id), yw = await sign(a.secretKey, made.id, { native: false });
  ok(yn.length === yw.length, 'native and wasm yes have the same length'); if (process.env.FBTIME) console.log('sign ms (a yes over two ids): native ' + t.native.toFixed(0) + ', wasm ' + t.wasm.toFixed(0)); }
await sign('00', made.id).then(() => ok(false, 'a short secret key should throw'), () => {});
console.log(bad ? bad + ' writer tests failed' : 'the writer: keys, moves and yeses read the same on every engine');
process.exit(bad ? 1 : 0);
