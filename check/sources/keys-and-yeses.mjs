// Keys, yeses and block types of core.md. A promise or a move with a field the page does not list breaks rule 1; a block of another type is refused.
// A yes is a key's signature on one root of many ids: batched under one signature, pruned, joined, forged, doubled, early. Only slh-dsa-sha2-128s says yes.
import assert from 'node:assert/strict';
import { B as B0, ALONE, K, K_, own, list, way, yesOf, canon, key, cmp, batchBlock, batchYes, pruneYes, joinYes, yesMsg, leafOf, merkleRoot, merkleProof, idOf, F } from '../lib/build.mjs';
import { signFresh, sigOf } from '../lib/keysig.mjs';
import vm from 'node:vm';

// the builder hands a list (ALONE, own(..)) into a move by reference: a `mod` must never write into a list the other worlds share, so the lists are copied first
class B extends B0 { move(o = {}) { if (!o.mod) return super.move(o); const f = o.mod; return super.move({ ...o, mod: m => { for (const p of m.makes ?? []) if (p && typeof p === 'object') for (const k of ['issuer', 'holder', 'terms']) if (p[k] && typeof p[k] === 'object' && !Array.isArray(p[k])) p[k] = { ...p[k] }; f(m); } }); } }

export const KEYS_AND_YESES = [];
const t = (name, fn) => KEYS_AND_YESES.push([name, fn]);
const BR = rule => ({ answer: 'breaks', rule });
const V = (w, E) => ({ move: i => E.view(w.blocks).move(i), promise: (i, b) => E.view(w.blocks).promise(i, b), get refused() { return E.view(w.blocks).refused; }, ids: () => E.view(w.blocks).ids() });
const make = (w, o = {}) => w.move({ make: [{ value: o.value ?? '5', issuer: own('a'), holder: own('b'), terms: ALONE, unit: o.unit }], yes: ['a'], says: o.says });
const stands = a => assert.equal(a.answer, 'stands', JSON.stringify(a).slice(0, 300));
const lacks = (a, ...ways) => { assert.equal(a.answer, 'lacks yeses', JSON.stringify(a).slice(0, 300)); assert.deepEqual(a.ways, ways); };
const TWO = list(way({ a: 1, b: 1 }, 2));                                                // a fresh promise whose issuer needs both a and b
const need2 = (w, says) => w.move({ make: [{ value: '5', issuer: TWO, holder: own('h'), terms: ALONE }], yes: [], says });

t('a promise with a field the page does not list breaks rule 1, fresh or carried, whatever it says', E => {
  const w = new B(), p = make(w).ps[0];
  for (const kind of ['owe', 'keep', 'debt', 5, ['owe'], false, '', {}]) {
    const f = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: m => { m.makes[0].kind = kind; } }); assert.deepEqual(V(w, E).move(f.id), BR(1), 'fresh ' + JSON.stringify(kind));
    const c = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '5', carry: p, from: p, holder: own('c') }], yes: ['b'], mod: m => { m.makes[0].kind = kind; } }); assert.deepEqual(V(w, E).move(c.id), BR(1), 'carried ' + JSON.stringify(kind));
  }
});
t('owe or keep: it is the maker\'s own words in `says`, which the core never reads: takes whose makers wrote either carry on together', E => {
  const w = new B(), a = make(w, { says: 'a debt of mine' }).ps[0], b = make(w, { says: { s: 'keep', of: 'flour' }, value: '7' }).ps[0], c = make(w, { value: '9' }).ps[0];
  const m = w.move({ take: [{ ref: a, h: 0 }, { ref: b, h: 0 }, { ref: c, h: 0 }], make: [{ value: '21', draw: [[a, '5'], [b, '7'], [c, '9']], holder: own('x') }], yes: ['b'] });
  assert.deepEqual(V(w, E).move(m.id), { answer: 'stands' });
});
t('a move with a field the page does not list breaks rule 1, valid hex or not', E => {
  for (const rs of ['ab'.repeat(32), 'x', 5]) { const w = new B(), m = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: x => { x.rule_set = rs; } }); assert.deepEqual(V(w, E).move(m.id), BR(1), String(rs)); }
});
t('another core: a refused block is nothing: its yes blocks pool for nothing, a yes block naming it does nothing, a repeat counts again, and a move that takes from it lacks makers', E => {
  const w = new B(), un = make(w, {}), other = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a', 'b'], mod: m => { m.type = 'move2'; } });
  w.yes(other, 'a'); w.blocks.push(canon(other.mv));   // the refused block again, and yes blocks naming it
  const v = V(w, E); assert.equal(v.refused, 2); assert.deepEqual(v.ids(), [un.id]); assert.deepEqual(v.move(other.id), { answer: 'missing' });
  const tk = w.move({ take: [{ ref: other.ps[0], h: 0 }, { ref: un.ps[0], h: 0 }], make: [], yes: ['b'] });
  assert.deepEqual(V(w, E).move(tk.id), { answer: 'lacks makers', makers: [other.id] });
  assert.deepEqual(V(w, E).promise(other.ps[0].id, 9), { rung: 'incomplete', incomplete: [other.id] }); assert.deepEqual(V(w, E).promise(un.ps[0].id, 9), { rung: 'no taker', conflicts: [] });
  const here = w.move({ take: [{ ref: un.ps[0], h: 0 }], make: [], yes: ['b'] }); assert.equal(V(w, E).move(here.id).answer, 'stands');   // it spoils nothing else
});

// ---- verify of a message that is not bytes
t('verify of a message that is not bytes opens nothing; bytes and a Buffer open', E => {
  const id = 'ab'.repeat(32), y = yesOf(id, 'a'), msg = yesMsg(y.root, y.count);
  assert.equal(E.verify(y.key, y.signature, msg), true); assert.equal(E.verify(y.key, y.signature, new Uint8Array(msg)), true);
  for (const bad of [null, undefined, msg.toString(), msg.toString('hex'), new ArrayBuffer(msg.length), new DataView(new ArrayBuffer(2)), [...msg], 5]) assert.equal(E.verify(y.key, y.signature, bad), false, String(bad));
  for (const bad of [null, undefined, 5, [y.key], {}]) { assert.equal(E.verify(bad, y.signature, msg), false); assert.equal(E.verify(y.key, bad, msg), false); }
});

// ---- the yes is SLH-DSA-SHA2-128s, and signing is randomized: one key may give one move yeses of different bytes
const yb = (id, name, sig) => canon(batchBlock(K(name).pub, [id], sig));
t('randomized yes: two different valid yeses of one key on one move are two blocks, and the key counts once', E => {
  const w = new B(), T = list(way({ a: 1, b: 1 }, 2)), p = w.move({ make: [{ value: '5', issuer: own('bank'), holder: own('h'), terms: T }], yes: ['bank'] }).ps[0];
  const m = w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['a'] }), y2 = signFresh('a', yesMsg(leafOf(m.id), 1)), y1 = yesOf(m.id, 'a').signature; assert.notEqual(y1, y2);
  const blocks = [...w.blocks, yb(m.id, 'a', y2)]; assert.equal(E.view(blocks).refused, 0);
  lacks(E.view(blocks).move(m.id), 'terms:' + p.id);                                         // a counts once: weight 1 of 2, however many yeses
  w.yes(m, 'b'); stands(E.view([...w.blocks, yb(m.id, 'a', y2)]).move(m.id));
  const rd = w.move({ make: [], yes: ['a'], says: 'r' }), r2 = signFresh('a', yesMsg(leafOf(rd.id), 1));
  assert.deepEqual(E.view([...w.blocks, yb(rd.id, 'a', r2)]).move(rd.id), { answer: 'stands', keys: [K('a').pub] });   // a reading names the key once
  const bad = r2.slice(0, 10) + (r2[10] === '0' ? '1' : '0') + r2.slice(11); assert.deepEqual(E.view([...w.blocks, yb(rd.id, 'a', bad)]).move(rd.id), { answer: 'stands', keys: [K('a').pub] });   // a bad second one spoils nothing
});
t('verify: the key is 32 bytes and the signature 7,856, and an unknown tag never verifies', E => {
  const id = 'cd'.repeat(32), y = yesOf(id, 'a'), msg = yesMsg(y.root, y.count);
  assert.equal(E.verify(y.key, y.signature, msg), true);
  for (const [k, s] of [[y.key.replace('slh-dsa-sha2-128s', 'slh-dsa-sha2-128f'), y.signature], ['ed25519:' + y.key.slice(18), y.signature], [y.key, y.signature.slice(2)], [y.key, y.signature + '00'], [y.key + '00', y.signature], [y.key.slice(0, -2), y.signature], ['', y.signature], [y.key, ''], [y.key.toUpperCase(), y.signature], [y.key, y.signature.toUpperCase()], [y.key.slice(18), y.signature], [y.key, 'g' + y.signature.slice(1)]]) assert.equal(E.verify(k, s, msg), false);
});

// ---- keys: any non empty text, only the scheme slh-dsa-sha2-128s says yes; a key of another spelling says no yes and breaks nothing
t('keys: a key of another scheme or spelling says no yes, is no break, and its yes block is no refused block', E => {
  const w = new B(), pub = K('a').pub, hex = pub.slice(18);
  const other = [pub.toUpperCase(), 'slh-dsa-sha2-128s:' + hex.toUpperCase(), 'slh-dsa-sha2-128s:' + hex.slice(2), 'slh-dsa-sha2-128s:' + hex + '00', 'slh-dsa-sha2-128s:', 'slh-dsa-sha2-128s', hex, 'p256:' + hex, 'dilithium3:' + hex, 'ed25519:' + hex, 'SLH-DSA-SHA2-128S:' + hex, ' ' + pub, pub + ' ', 'slh-dsa-sha2-128s::' + hex];
  for (const k of other) {
    const L = list(way({ ['=' + k]: 1 }, 1)), m = w.move({ make: [{ value: '5', issuer: L, holder: own('b'), terms: ALONE }], yes: [], says: k });    // a key of that text in an issuer way: shape is fine
    const yes = batchBlock(k, [m.id], yesOf(m.id, 'a').signature);                                                                           // the signature of the real key under another text
    const v = E.view([...w.blocks, canon(yes)]); assert.equal(v.refused, 0, k); lacks(v.move(m.id), 'issuer:0');
  }
  const m = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: [], says: 'plain' }), real = yesOf(m.id, 'a');
  for (const k of other) assert.equal(E.verify(k, real.signature, yesMsg(real.root, real.count)), false, k);
  assert.equal(E.verify(real.key, real.signature, yesMsg(real.root, real.count)), true); assert.equal(E.view(w.blocks).refused, 0);
});
t('keys: a way may name any non empty text as a key; an empty key text breaks rule 1; a key that cannot sign leaves the way unmet, never broken', E => {
  const w = new B(), H = own('h');
  const empty = w.move({ make: [{ value: '5', issuer: list({ keys: { '': 1 }, reach: 1, to: 'any' }), holder: own('b'), terms: ALONE }], yes: ['a'] }); assert.deepEqual(V(w, E).move(empty.id), BR(1));
  const T = list(way({ ['=p256:abc']: 1, a: 1 }, 1), way({ ['=p256:abc']: 1, ['=dilithium3:zz']: 5 }, 6)), p = w.move({ make: [{ value: '5', issuer: own('x'), holder: H, terms: T }], yes: ['x'] }).ps[0];
  stands(V(w, E).move(w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['a'] }).id));
  lacks(V(w, E).move(w.move({ take: [{ ref: p, t: 1 }], make: [], yes: ['a', 'p256'] }).id), 'terms:' + p.id);
});
t('a key written like a fact is an ordinary key: fact:K:H, in any spelling, breaks nothing in an issuer show', E => {
  const H = '0f'.repeat(32), by = k => { const w = new B(), L = list(way({ a: 1, ['=' + k]: 1 }, 1)), m = w.move({ make: [{ value: '5', issuer: L, holder: own('b'), terms: ALONE }], yes: ['a'] }); return V(w, E).move(m.id); };
  for (const k of ['fact::' + H, 'fact:zz:' + H, 'fact:a:b:' + H, 'fact:zz:' + H.toUpperCase(), 'fact:' + H, 'fact:lab:' + H.slice(1), 'holder']) assert.deepEqual(by(k), { answer: 'stands' }, k);
});
t('a key counts once for a taker whichever of its shown ways it sits in, and is named when it is in two takers', E => {
  const w = new B(), T = list(way({ holder: 1 }, 1), way({ k: 1 }, 1)), H = list(way({ k: 1 }, 1), way({ z: 1 }, 1)), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: H, terms: T }], yes: ['a'] }).ps[0];
  w.move({ take: [{ ref: p, t: 1 }], make: [], yes: ['k'] }); w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [{ value: '5', carry: p, from: p, holder: own('c') }], yes: ['k'] });
  const a = V(w, E).promise(p.id, 9); assert.equal(a.rung, 'taken twice'); assert.deepEqual(a.keys, [K('k').pub]);                  // k is in a terms way of one taker and in the holder way of another
});
class Sub extends Uint8Array {}
t('bytes are `instanceof Uint8Array` (a subclass and a Buffer count, an array of another realm does not); a hole in blocks is a refused block, an Array subclass is an array', E => {
  const w = new B(), m = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }), b0 = w.blocks[0], sub = Sub.from(Buffer.from(b0));
  assert.equal(E.view([sub, w.blocks[1]]).refused, 0); assert.equal(E.view([sub, w.blocks[1]]).move(m.id).answer, 'stands');
  const other = vm.runInNewContext('new Uint8Array(3)'); assert.equal(E.view([other]).refused, 1);
  const holes = [b0, , w.blocks[1]]; assert.equal(E.view(holes).refused, 1); assert.equal(E.view(holes).move(m.id).answer, 'stands');
  class Arr extends Array {} const arr = Arr.from(w.blocks); assert.equal(E.view(arr).refused, 0); assert.equal(E.view(arr).move(m.id).answer, 'stands');
  const y = yesOf('ab'.repeat(32), 'a'); assert.equal(E.verify(y.key, y.signature, Sub.from(yesMsg(y.root, y.count))), true);
});

// ---- batched yeses: one signature over many moves
const world3 = () => { const w = new B(), ms = ['m1', 'm2', 'm3'].map(s => need2(w, s)); return { w, ms }; };
const stood = (w, E, m) => V(w, E).move(m.id).answer === 'stands';
t('batched yes: one signature over many moves is the yes of that key to each of them', E => {
  const { w, ms } = world3(), ya = w.batchYes('a', ms);
  assert.equal(Object.keys(ya.moves).length, 3); assert.equal(ya.count, 3);
  for (const m of ms) lacks(V(w, E).move(m.id), 'issuer:0');                                 // only a said yes: weight 1 of 2
  w.batchYes('b', ms); for (const m of ms) stands(V(w, E).move(m.id));
  assert.equal(V(w, E).refused, 0);
  const one = new B(), m1 = need2(one, 'x'); one.batchYes('a', [m1]); one.yes(m1, 'b'); stands(V(one, E).move(m1.id));   // a batch of one is the yes of one move, and mixes with single yeses
  const dup = world3(); dup.w.batchYes('a', [dup.ms[0], dup.ms[0], dup.ms[1]]); dup.w.batchYes('b', dup.ms.slice(0, 2)); assert.deepEqual(dup.ms.map(m => stood(dup.w, E, m)), [true, true, false]);
});
t('batched yes: a yes pruned to one move still covers it, and two pruned blocks of the one signature join', E => {
  const { w, ms } = world3(), ya = B0.batchYes('a', ms), yb2 = B0.batchYes('b', ms);
  for (const y of [yb2, pruneYes(ya, [ms[0]])]) w.blocks.push(canon(y));
  assert.deepEqual(ms.map(m => stood(w, E, m)), [true, false, false]);                      // a's yes pruned to m1: only m1 has both
  w.blocks.push(canon(pruneYes(ya, [ms[2]]))); assert.deepEqual(ms.map(m => stood(w, E, m)), [true, false, true]);
  const only = new B(), ms2 = ['p', 'q'].map(s => need2(only, s)), y = B0.batchYes('a', ms2), yy = B0.batchYes('b', ms2);
  only.blocks.push(canon(yy), canon(pruneYes(y, [ms2[1]]))); assert.deepEqual(ms2.map(m => stood(only, E, m)), [false, true]);
  const joined = joinYes(pruneYes(y, [ms2[0]]), pruneYes(y, [ms2[1]])); assert.deepEqual(Object.keys(joined.moves).sort(), Object.keys(y.moves).sort());
  const j = new B(); const ms3 = ['p', 'q'].map(s => need2(j, s)); j.blocks.push(canon(B0.batchYes('b', ms3)), canon(joinYes(pruneYes(B0.batchYes('a', ms3), [ms3[0]]), pruneYes(B0.batchYes('a', ms3), [ms3[1]])))); assert.deepEqual(ms3.map(m => stood(j, E, m)), [true, true]);
  const empty = pruneYes(ya, []); assert.deepEqual(empty.moves, {}); assert.equal(R(E, [canon(empty)]).refused, 0);   // `moves` may be empty: it covers nothing and is no refused block
});
const R = (E, blocks) => E.view(blocks);
t('batched yes: a bad proof covers nothing, and only the entry it belongs to', E => {
  const { w, ms } = world3(), yb3 = B0.batchYes('b', ms), ya = B0.batchYes('a', ms); w.blocks.push(canon(yb3));
  const flip = h => (h[0] === '0' ? '1' : '0') + h.slice(1), id = i => ms[i].id;
  const mods = [
    ['a flipped proof entry', y => { y.moves[id(1)].proof[0] = flip(y.moves[id(1)].proof[0]); }],
    ['a missing proof entry', y => { y.moves[id(1)].proof = []; }],
    ['an extra proof entry', y => { y.moves[id(1)].proof.push('0'.repeat(64)); }],
    ['the proof of another move', y => { y.moves[id(1)] = y.moves[id(0)]; }],
    ['the index of another move', y => { y.moves[id(1)].index = 2; }],
    ['an index past ways', y => { y.moves[id(1)].index = y.count; }],
    ['an index far past ways', y => { y.moves[id(1)].index = 2 ** 31 - 1; }],
    ['proof entries swapped', y => { y.moves[id(1)].proof.reverse(); y.moves[id(1)].index = 1; }],
  ];
  for (const [nm, mod] of mods) {
    const y = JSON.parse(JSON.stringify(ya)); mod(y); const v = E.view([...w.blocks, canon(y)]); assert.equal(v.refused, 0, nm);
    const got = ms.map(m => v.move(m.id).answer === 'stands'); assert.equal(got[1], false, nm); assert.equal(got[0], nm === 'the proof of another move' ? true : true, nm);
    if (nm !== 'the index of another move' && nm !== 'proof entries swapped') assert.deepEqual(got, [true, false, true], nm);
  }
  const y = JSON.parse(JSON.stringify(ya)); y.moves[id(1)].proof = []; y.moves[id(0)].proof = []; assert.deepEqual(ms.map((m, i) => E.view([...w.blocks, canon(y)]).move(m.id).answer === 'stands'), [false, false, true]);
});
t('batched yes: the signature binds root and count: another root, another count, or a signature over another root covers nothing', E => {
  const { w, ms } = world3(), ya = B0.batchYes('a', ms); w.blocks.push(canon(B0.batchYes('b', ms)));
  const none = y => { const v = E.view([...w.blocks, canon(y)]); assert.equal(v.refused, 0); assert.deepEqual(ms.map(m => v.move(m.id).answer), ['lacks yeses', 'lacks yeses', 'lacks yeses']); };
  none({ ...ya, count: ya.count + 1 }); none({ ...ya, count: 4 }); none({ ...ya, count: 2 ** 31 - 1 }); none({ ...ya, root: '0'.repeat(64) }); none({ ...ya, root: ya.root.slice(0, 63) + (ya.root[63] === '0' ? '1' : '0') });
  const lone = ms[0].id, sigOfRoot = signFresh('a', yesMsg(leafOf(lone), 1)); none({ ...ya, signature: sigOfRoot });                      // a signature of one move's root under the root of the three
  none({ ...ya, signature: ya.signature.slice(0, -1) + (ya.signature.at(-1) === '0' ? '1' : '0') }); none({ ...ya, signature: '0'.repeat(15712) }); none({ ...ya, signature: ya.signature.slice(2) }); none({ ...ya, signature: ya.signature.toUpperCase() }); none({ ...ya, signature: 'x' });
  none({ ...ya, key: K('c').pub });                                                           // a's signature under c's key
  const ok = E.view([...w.blocks, canon(ya)]); assert.deepEqual(ms.map(m => ok.move(m.id).answer), ['stands', 'stands', 'stands']);
  const ids = ms.map(m => m.id), re = [ids[1], ids[0], ids[2]], y2 = batchBlock(K('a').pub, re, sigOf('a', yesMsg(merkleRoot(re), 3)));   // the same ids in another order: another root, signed again, a yes of its own
  assert.notEqual(y2.root, ya.root); assert.deepEqual(ms.map(m => E.view([...w.blocks, canon(y2)]).move(m.id).answer), ['stands', 'stands', 'stands']);
  const wide = batchBlock(K('a').pub, [ids[0]], sigOf('a', yesMsg(leafOf(ids[0]), 1)), {}); assert.equal(wide.count, 1); assert.deepEqual(wide.moves[ids[0]], { index: 0, proof: [] });
});
t('batched yes: a yes of a wrong shape is refused whole, and the other blocks are read as if it were never given', E => {
  const { w, ms } = world3(), ya = B0.batchYes('a', ms), id0 = ms[0].id; w.blocks.push(canon(B0.batchYes('b', ms)));
  const bad = [
    { ...ya, moves: { ...ya.moves, zz: { index: 0, proof: [] } } }, { ...ya, moves: { ...ya.moves, [id0.toUpperCase()]: { index: 0, proof: [] } } }, { ...ya, moves: { ...ya.moves, [id0.slice(1)]: { index: 0, proof: [] } } },
    { ...ya, moves: { ...ya.moves, [id0 + '/0']: { index: 0, proof: [] } } }, { ...ya, moves: { ...ya.moves, [''.padEnd(64, 'g')]: { index: 0, proof: [] } } },
    { ...ya, moves: { [id0]: { index: -1, proof: [] } } }, { ...ya, moves: { [id0]: { index: 2 ** 31, proof: [] } } }, { ...ya, moves: { [id0]: { index: '0', proof: [] } } }, { ...ya, moves: { [id0]: { proof: [] } } }, { ...ya, moves: { [id0]: { index: 0 } } },
    { ...ya, moves: { [id0]: { index: 0, proof: [], x: 1 } } }, { ...ya, moves: { [id0]: { index: 0, proof: '' } } }, { ...ya, moves: { [id0]: { index: 0, proof: ['0'.repeat(63)] } } }, { ...ya, moves: { [id0]: { index: 0, proof: ['F'.repeat(64)] } } },
    { ...ya, moves: { [id0]: { index: 0, proof: [5] } } }, { ...ya, moves: { [id0]: { index: 0, proof: [['0'.repeat(64)]] } } }, { ...ya, moves: { [id0]: [0, []] } }, { ...ya, moves: { [id0]: 0 } }, { ...ya, moves: [id0] },
    { ...ya, count: 0 }, { ...ya, count: 2 ** 31 }, { ...ya, count: '3' }, { ...ya, root: 'x' }, { ...ya, root: '0'.repeat(63) }, { ...ya, key: 5 }, { ...ya, key: '' }, { ...ya, signature: 5 },
    { type: 'yes', key: '', moves: {}, root: '0'.repeat(64), signature: '', count: 1 }, { type: 'yes', key: 'k', moves: { ['0'.repeat(64)]: { extra: 1, index: 0, proof: [] } }, root: '0'.repeat(64), signature: '', count: 1 },
  ];
  for (const [i, b] of bad.entries()) assert.equal(E.view([canon(b)]).refused, 1, 'bad ' + i);
  const v = E.view([...w.blocks, ...bad.map(canon), canon(ya)]); assert.equal(v.refused, bad.length); assert.deepEqual(ms.map(m => v.move(m.id).answer), ['stands', 'stands', 'stands']);
  const ok = [{ ...ya, moves: {} }, { ...ya, count: 2 ** 31 - 1 }, { ...ya, key: 'any text' }, { ...ya, signature: '' }, { ...ya, root: '0'.repeat(64) }, { ...ya, moves: { [id0]: { index: 2 ** 31 - 1, proof: ['0'.repeat(64)] } } }, { ...ya, moves: { ['f'.repeat(64)]: { index: 0, proof: [] } } }];
  for (const [i, b] of ok.entries()) assert.equal(E.view([canon(b)]).refused, 0, 'ok ' + i);
});
t('batched yes: a yes block that comes before its move, or names an id that is no move, is kept for when the move arrives, and counts as a fact\'s', E => {
  const w = new B(), early = new B(), mm = need2(w, 'early'), ya = B0.batchYes('a', [mm]), yb2 = B0.batchYes('b', [mm]);
  assert.deepEqual(E.view([canon(ya), canon(yb2)]).ids(), []);                                  // yeses alone: no moves
  const v = E.view([canon(ya), canon(yb2), w.blocks[0]]); stands(v.move(mm.id)); assert.equal(v.refused, 0);
  const late = E.view([w.blocks[0], canon(ya), canon(yb2)]); stands(late.move(mm.id)); void early;
  const T = list(way({ k: 1, [F('lab', 'the words')]: 1 }, 2)), p = w.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T }], yes: ['x'] }).ps[0];
  const spend = w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['k'] }), fid = F.id('the words');
  lacks(V(w, E).move(spend.id), 'terms:' + p.id);
  const fy = canon(batchBlock(K('lab').pub, [fid], sigOf('lab', yesMsg(leafOf(fid), 1))));      // the lab's yes to an id of a move nobody gave
  stands(E.view([...w.blocks, fy]).move(spend.id)); assert.equal(E.view([...w.blocks, fy]).ids().includes(fid), false);
  const rd = w.move({ make: [], yes: ['lab'], says: 'the words' }); assert.equal(rd.id, fid); assert.deepEqual(E.view([...w.blocks, fy]).move(spend.id), { answer: 'stands' });   // the reading arrives later: still met
});
t('batched yes: the same signature in two blocks counts once, and a repeated or reshaped block adds no weight', E => {
  const { w, ms } = world3(), ya = B0.batchYes('a', ms);
  w.blocks.push(canon(ya), canon(ya), canon(pruneYes(ya, [ms[0]])), canon(pruneYes(ya, [ms[0], ms[1]])), canon(joinYes(pruneYes(ya, [ms[0]]), pruneYes(ya, [ms[0]]))));
  for (const m of ms) lacks(V(w, E).move(m.id), 'issuer:0');                                 // a once: weight 1 of 2
  assert.equal(V(w, E).refused, 0);
  const again = signFresh('a', yesMsg(ya.root, ya.count)); w.blocks.push(canon({ ...ya, signature: again })); for (const m of ms) lacks(V(w, E).move(m.id), 'issuer:0');   // a second signature of the same key: the key counts once
  const rd = w.move({ make: [], yes: [], says: 'who' }); w.blocks.push(canon(B0.batchYes('a', [rd])), canon(B0.batchYes('a', [rd, ms[0]]))); assert.deepEqual(V(w, E).move(rd.id), { answer: 'stands', keys: [K('a').pub] });
});
t('batched yes: junk yes blocks that never verify cover nothing and spoil nothing, however many and wherever they sit', E => {
  const { w, ms } = world3(), ya = B0.batchYes('a', ms), yb2 = B0.batchYes('b', ms), junk = [];
  for (let i = 0; i < 6; i++) junk.push(canon({ ...ya, signature: '0'.repeat(15712 - i) + '' }), canon({ ...yb2, signature: String(i).repeat(15712) }), canon({ ...ya, key: 'k' + i }));
  w.blocks.unshift(...junk.slice(0, 9)); w.blocks.push(...junk.slice(9));
  for (const m of ms) lacks(V(w, E).move(m.id), 'issuer:0', ...[]); assert.equal(V(w, E).refused, 0);
  const keyed = junk.length; void keyed;
  w.blocks.push(canon(ya), canon(yb2)); for (const m of ms) stands(V(w, E).move(m.id));
});
t('batched yes: a power-of-two and an odd number of moves both open; the yes of a key to a move is read for any index of 1 to 9 moves', E => {
  for (const n of [1, 2, 3, 4, 5, 7, 8, 9]) {
    const w = new B(), ms = Array.from({ length: n }, (_, i) => need2(w, 'n' + n + '-' + i)); w.batchYes('a', ms); w.batchYes('b', ms);
    assert.deepEqual(ms.map(m => V(w, E).move(m.id).answer), ms.map(() => 'stands'), 'n=' + n);
    const y = B0.batchYes('a', ms); assert.equal(y.count, n); assert.equal(y.root, merkleRoot(ms.map(m => m.id))); assert.deepEqual(y.moves[ms.at(-1).id].proof, merkleProof(ms.map(m => m.id), n - 1));
  }
});
t('a signature is checked as the page says: the key is slh-dsa-sha2-128s in lowercase hex, the signature 15,712 lowercase hex, the message the canonical bytes of {count, root, yes}', E => {
  const w = new B(), m = need2(w, 's'), root = leafOf(m.id), good = sigOf('a', yesMsg(root, 1)), other = [`{"count":1,"root":"${root}","yes":false}`, `{"root":"${root}","count":1,"yes":true}`, `{"count":1,"root":"${root}","yes":true} `, `{"root":"${root}","yes":true}`, `{"count":"1","root":"${root}","yes":true}`, m.id];
  for (const msg of other) { const sig = signFresh('a', Buffer.from(msg)); const v = E.view([...w.blocks, canon(batchBlock(K('a').pub, [m.id], sig))]); lacks(v.move(m.id), 'issuer:0'); }   // a signature of another message is no yes of this move
  stands(E.view([...w.blocks, canon(batchBlock(K('a').pub, [m.id], good)), canon(batchBlock(K('b').pub, [m.id], sigOf('b', yesMsg(root, 1))))]).move(m.id));
});
