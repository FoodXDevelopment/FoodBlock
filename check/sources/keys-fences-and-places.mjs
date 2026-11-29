// Fences and `none`, keys, batched yeses, decimals and places, and the signature cases of core.md.
// Every test takes an engine E (adapters.mjs) and is asserted on all of them. A block is a move or a yes, told by its `type`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { B, ALONE, F, K, canon, key, list, own, show, way, cmp, yesOf, pruneYes, joinYes, batchYes } from '../lib/build.mjs';

export const KEYS_FENCES_AND_PLACES = [];
const t = (name, fn) => KEYS_FENCES_AND_PLACES.push([name, fn]);
const BR = rule => ({ answer: 'breaks', rule });
const V = (w, E, o) => ({ move: (i, b) => E.view(w.blocks, o).move(i, b), promise: (i, b) => E.view(w.blocks, o).promise(i, b), get refused() { return E.view(w.blocks, o).refused; }, ids: () => E.view(w.blocks, o).ids() });
const NOTAKER = { rung: 'no taker', conflicts: [] };
const K_ = ns => ns.map(n => K(n).pub).sort(cmp);
// a promise of `v` by a, held by h, under the terms T
const mk = (w, T, v = '10', o = {}) => w.move({ make: [{ value: v, issuer: o.issuer ?? own('a'), holder: o.holder ?? own('h'), terms: T }], yes: ['a'] }).ps[0];
// a take of p through way t, carried on whole to `holder`
const whole = (w, p, t, holder, yes, o = {}) => w.move({ take: [{ ref: p, t }], make: [{ value: p.p.amount.value, carry: p, from: p, holder }], yes, ...o });
// a reading no one signed, one for each text
const rd = (w, i) => w.move({ yes: [], says: 'reading ' + i });

// ---- a fence with no "none": the whole take is drawn, and a merge with a fake cannot destroy it
// world: Bea's £100 under a will way (to Leo, no none), and a £0.01 whose maker breaks rule 4 (its show is no way of its list), so it can never stand.
const will = Leo => way({ sam: 1, ola: 1, dee: 1, clock: 2 }, 4, [Leo]);
const estate = w => { const Leo = own('leo'), BL = list(way({ phone: 1 }, 1), will(Leo)), a100 = w.move({ make: [{ value: '100', issuer: own('bea'), holder: BL, terms: ALONE }], yes: ['bea'] }).ps[0];
  const fake = w.move({ make: [{ value: '0.01', issuer: own('bea'), holder: BL, terms: ALONE }], yes: [], mod: m => { m.makes[0].show.way = way({ x: 1 }, 1); } });
  return { Leo, BL, a100, d: fake.ps[0], fake }; };
const yes3 = ['sam', 'ola', 'clock'];
t('fence: a take through a way with no none, merged with a fake take, is rule 6, so the fake cannot destroy it', E => {
  const w = new B(), { Leo, a100, d, fake } = estate(w);
  assert.deepEqual(V(w, E).move(fake.id), BR(4));
  const poison = w.move({ take: [{ ref: a100, t: 0, h: 1 }, { ref: d, t: 0, h: 1 }], make: [{ value: '100.01', draw: [[a100, '100'], [d, '0.01']], holder: Leo }], yes: yes3 });
  assert.deepEqual(V(w, E).move(poison.id), BR(6));                                         // breaks 6, and q is incomplete for ever
  assert.deepEqual(V(w, E).promise(a100.id, 50), NOTAKER);                                  // the promise is whole
  const good = w.move({ take: [{ ref: a100, t: 0, h: 1 }], make: [{ value: '100', carry: a100, from: a100, holder: Leo }], yes: yes3 });
  assert.equal(V(w, E).move(good.id).answer, 'stands'); assert.deepEqual(V(w, E).promise(good.id + '/0', 50), NOTAKER);   // it still reaches Leo, whole and clean
  const split = w.move({ take: [{ ref: a100, t: 0, h: 1 }], make: [{ value: '60', carry: a100, from: a100, holder: Leo }, { value: '40', carry: a100, from: a100, holder: Leo }], yes: yes3 });
  assert.equal(V(w, E).move(split.id).answer, 'stands');                                    // two promises from one take are no merge
});
t('fence: the same merge through a fake that stands (one more hop) is rule 6 too', E => {
  const w = new B(), { Leo, BL, a100, d } = estate(w);
  const hop = w.move({ take: [{ ref: d, t: 0, h: 0 }], make: [{ value: '0.01', carry: d, from: d, holder: BL }], yes: ['phone'] }); assert.equal(V(w, E).move(hop.id).answer, 'stands');   // a fake that stands by section 4
  const d1 = hop.ps[0];
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: a100, t: 0, h: 1 }, { ref: d1, t: 0, h: 1 }], make: [{ value: '100.01', draw: [[a100, '100'], [d1, '0.01']], holder: Leo }], yes: yes3 }).id), BR(6));
  assert.deepEqual(V(w, E).promise(a100.id, 50), NOTAKER);
});
t('fence: a fence with no none is under the merge rule in a terms way and in a holder way, and a way whose `to` is any is not', E => {
  const w = new B(), X = own('x'), T = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, [X])), p = mk(w, T), q = mk(w, T, '5');
  assert.equal(V(w, E).move(w.move({ take: [{ ref: p, t: 1 }, { ref: q, t: 1 }], make: [{ value: '10', carry: p, from: p, holder: X }, { value: '5', carry: q, from: q, holder: X }], yes: ['f'] }).id).answer, 'stands');
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: p, t: 1 }, { ref: q, t: 1 }], make: [{ value: '15', draw: [[p, '10'], [q, '5']], holder: X }], yes: ['f'] }).id), BR(6));
  const H = list(way({ g: 1 }, 1, [X])), r = w.move({ make: [{ value: '10', issuer: own('a'), holder: H, terms: ALONE }], yes: ['a'] }).ps[0], r2 = w.move({ make: [{ value: '5', issuer: own('a'), holder: H, terms: ALONE }], yes: ['a'] }).ps[0];
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: r, t: 0, h: 0 }, { ref: r2, t: 0, h: 0 }], make: [{ value: '15', draw: [[r, '10'], [r2, '5']], holder: X }], yes: ['g'] }).id), BR(6));   // the holder way is fenced
  const OPEN = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, 'any')), o1 = mk(w, OPEN), o2 = mk(w, OPEN, '5');
  assert.equal(V(w, E).move(w.move({ take: [{ ref: o1, t: 1 }, { ref: o2, t: 1 }], make: [{ value: '15', draw: [[o1, '10'], [o2, '5']], holder: X }], yes: ['f'] }).id).answer, 'stands');   // `to` any binds nothing
});
t('fence: with a none in `to` a take may be merged with a fake, and that is no harm the fence does not already allow', E => {
  // A none says less may come out than went in. Merging with a fake leaves Leo a promise that is incomplete: worth no more than the nothing the fenced party may send him anyway.
  const w = new B(), Leo = own('leo'), BL = list(way({ phone: 1 }, 1), way({ ai: 1 }, 1, [Leo, 'none'])), a100 = w.move({ make: [{ value: '100', issuer: own('bea'), holder: BL, terms: ALONE }], yes: ['bea'] }).ps[0];
  const fake = w.move({ make: [{ value: '0.01', issuer: own('bea'), holder: BL, terms: ALONE }], yes: [], mod: m => { m.makes[0].show.way = way({ x: 1 }, 1); } }), d = fake.ps[0];
  const merged = w.move({ take: [{ ref: a100, t: 0, h: 1 }, { ref: d, t: 0, h: 1 }], make: [{ value: '100.01', draw: [[a100, '100'], [d, '0.01']], holder: Leo }], yes: ['ai'] });
  assert.equal(V(w, E).move(merged.id).answer, 'stands'); assert.deepEqual(V(w, E).promise(merged.id + '/0', 50), { rung: 'incomplete', incomplete: [fake.id] });
  const burnt = w.move({ take: [{ ref: a100, t: 0, h: 1 }], make: [], yes: ['ai'] }); assert.equal(V(w, E).move(burnt.id).answer, 'stands');   // what none allows with no fake at all
  assert.deepEqual(V(w, E).promise(a100.id, 50), { rung: 'taken twice', takers: [burnt.id, merged.id].sort(cmp), keys: [K('ai').pub], conflicts: [] });
});
t('fence: a to of [none] only ends; an empty to lets nothing through, not even all of the take; any entry beside none is a draw that must meet it', E => {
  const w = new B(), X = own('x'), Y = own('y');
  const only = mk(w, list(way({ holder: 1 }, 1), way({ f: 1 }, 1, ['none'])));
  assert.equal(V(w, E).move(w.move({ take: [{ ref: only, t: 1 }], make: [], yes: ['f'] }).id).answer, 'stands');                // it may end
  for (const to of ['x', 'h']) assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: only, t: 1 }], make: [{ value: '10', carry: only, from: only, holder: own(to) }], yes: ['f'] }).id), BR(6));   // nothing may be drawn
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: only, t: 1 }], make: [{ value: '4', carry: only, from: only, holder: X }], yes: ['f'] }).id), BR(6));
  const none2 = mk(w, list(way({ holder: 1 }, 1), way({ f: 1 }, 1, []))), a = w.move({ take: [{ ref: none2, t: 1 }], make: [], yes: ['f'] });
  assert.deepEqual(V(w, E).move(a.id), BR(6));                                                                                     // no none: all must be drawn, and nothing is drawn
  for (const to of [X, own('h'), own('f')]) assert.deepEqual(V(w, E).move(whole(w, none2, 1, to, ['f']).id), BR(6));               // no list in to: nobody to draw to
  const withNone = mk(w, list(way({ holder: 1 }, 1), way({ f: 1 }, 1, [X, 'none'])));
  assert.equal(V(w, E).move(whole(w, withNone, 1, X, ['f']).id).answer, 'stands');
  assert.deepEqual(V(w, E).move(whole(w, withNone, 1, Y, ['f']).id), BR(6));                                                       // what is drawn must still meet an entry
  assert.equal(V(w, E).move(w.move({ take: [{ ref: withNone, t: 1 }], make: [{ value: '4', carry: withNone, from: withNone, holder: X }], yes: ['f'] }).id).answer, 'stands');   // part drawn, the rest ends
  assert.equal(V(w, E).move(w.move({ take: [{ ref: withNone, t: 1 }], make: [], yes: ['f'] }).id).answer, 'stands');
  const noNone = mk(w, list(way({ holder: 1 }, 1), way({ f: 1 }, 1, [X])));
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: noNone, t: 1 }], make: [], yes: ['f'] }).id), BR(6));                      // without none the take cannot end
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: noNone, t: 1 }], make: [{ value: '4', carry: noNone, from: noNone, holder: X }], yes: ['f'] }).id), BR(6));
});
t('fence: rule 3 comes before rule 6, and a fence is checked on the take it is used on, never on the one beside it', E => {
  const w = new B(), X = own('x'), T = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, [X])), p = mk(w, T), q = mk(w, T, '5');
  const m = w.move({ take: [{ ref: p, t: 1 }, { ref: q, t: 1 }], make: [{ value: '10', carry: p, from: p, holder: own('y') }], yes: ['f'] });   // p goes to y (rule 6), and q is left undrawn (rule 6 too)
  assert.deepEqual(V(w, E).move(m.id), BR(6));
  const m3 = w.move({ take: [{ ref: p, t: 1 }, { ref: q, t: 1 }], make: [{ value: '10', carry: p, from: p, holder: own('y') }], yes: ['f'], mod: mv => { mv.takes[q.id].terms.index = 0; } });   // q's show is no way of its list: rule 3 first
  assert.deepEqual(V(w, E).move(m3.id), BR(3));
});

// ---- keys: only the scheme says yes; `holder` and a fact: text are ordinary keys; a key is any non empty text
t('keys: a key written as holder, or as fact:K:H, is an ordinary key in a way, inert and never read for meaning', E => {
  const w = new B(), FK = 'fact:' + K('lab').pub + ':' + 'a'.repeat(64), WEIRD = ['=holder', '=' + FK, '=fact:x:y', '=any', '=none', '=self'];
  for (const k of WEIRD) {
    const T = list(way({ [k]: 1, a: 1 }, 2)), p = mk(w, T);                                                      // the odd key beside `a`, reach 2: it never says yes
    assert.deepEqual(V(w, E).move(whole(w, p, 0, own('h'), ['a']).id).ways, ['terms:' + p.id], k);               // a alone is 1 of 2
    const T1 = list(way({ [k]: 1, a: 1 }, 1)), p1 = mk(w, T1);
    assert.equal(V(w, E).move(whole(w, p1, 0, own('h'), ['a']).id).answer, 'stands', k);                          // a alone reaches 1: the odd key counts for nothing
    const lone = list(way({ [k]: 1 }, 1)), pl = mk(w, lone);
    assert.deepEqual(V(w, E).move(whole(w, pl, 0, own('h'), ['a']).id).ways, ['terms:' + pl.id], k);
    const by = w.move({ make: [{ value: '5', issuer: lone, holder: own('b'), terms: ALONE }], yes: ['a'] });       // in an issuer show it is a key too, never a break
    assert.deepEqual(V(w, E).move(by.id).ways, ['issuer:0'], k);
    const by2 = w.move({ make: [{ value: '5', issuer: T1, holder: own('b'), terms: ALONE }], yes: ['a'] }); assert.equal(V(w, E).move(by2.id).answer, 'stands', k);
  }
  const hk = way({ ['=holder']: 1 }, 1); assert.equal(hk.keys.holder, 1); assert.equal(hk.holder, undefined);       // the builder wrote a key of the text holder, not the holder weight
});
t('keys: only the scheme slh-dsa-sha2-128s says yes; an unknown scheme, a bare key and the wrong spelling say no, and break nothing', E => {
  const w = new B(), pub = K('a').pub, raw = pub.slice(18), S = 'slh-dsa-sha2-128s:';
  const mkm = k => { const T = list(way({ ['=' + k]: 1 }, 1)), p = mk(w, T, '5', { issuer: own('bank') }); return w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['a'] }); };
  assert.equal(V(w, E).move(mkm(pub).id).answer, 'stands');
  for (const k of [raw, 'ed448:' + raw, 'p256:' + raw, 'dilithium3:' + raw, 'ed25519:' + raw, S + raw.toUpperCase(), S + raw.slice(1), S + raw + '0', 'SLH-DSA-SHA2-128S:' + raw, 'slh-dsa-sha2-128s ' + raw, '3030300b0609608648016503040314032100' + raw, S]) { const m = mkm(k); assert.equal(V(w, E).move(m.id).answer, 'lacks yeses', k); }
  const lone = w.move({ make: [], yes: [] }), lyes = { ...yesOf(lone.id, 'a'), key: S + raw.toUpperCase() };
  assert.deepEqual(V({ blocks: [...w.blocks, canon(lyes)] }, E).move(lone.id), { answer: 'stands', keys: [] });   // and a reading names no such key
  assert.equal(V({ blocks: [...w.blocks, canon(lyes)] }, E).refused, 0);                                          // a key is any text: the yes is no refused block
});
t('keys: a key of any other spelling, or a yes with an odd digit, is no yes even from a yes block of its own that names exactly that text', E => {
  const w = new B(), raw = K('a').pub.slice(18), S = 'slh-dsa-sha2-128s:';
  for (const k of ['Slh-dsa-sha2-128s:' + raw, 'SLH-DSA-SHA2-128S:' + raw, 'slh-dsa-sha2-128f:' + raw, 'slh-dsa-sha2-128r:' + raw, S + raw + '0', S + raw.toUpperCase(), raw, 'ed25519:' + raw]) {
    const T = list(way({ ['=' + k]: 1 }, 1)), p = mk(w, T, '5', { issuer: own('bank') }), m = w.move({ take: [{ ref: p, t: 0 }], make: [], yes: [] });
    w.blocks.push(canon({ ...yesOf(m.id, 'a'), key: k })); assert.equal(V(w, E).move(m.id).answer, 'lacks yeses', k);
  }
  const T = list(way({ a: 1 }, 1)), p = mk(w, T, '5', { issuer: own('bank') }), m = w.move({ take: [{ ref: p, t: 0 }], make: [], yes: [] });
  w.blocks.push(canon({ ...yesOf(m.id, 'a'), signature: yesOf(m.id, 'a').signature + '0' })); assert.equal(V(w, E).move(m.id).answer, 'lacks yeses');   // one hex digit too many
  w.blocks.push(canon({ ...yesOf(m.id, 'a'), signature: yesOf(m.id, 'a').signature.toUpperCase() })); assert.equal(V(w, E).move(m.id).answer, 'lacks yeses');   // capitals
  w.blocks.push(canon(yesOf(m.id, 'a'))); assert.equal(V(w, E).move(m.id).answer, 'stands'); assert.equal(V(w, E).refused, 0);
});

// ---- batched yeses: one signature over many moves
t('yes batch: one signature covers many moves, a pruned copy covers only the ids it holds, and two pruned copies join', E => {
  const w = new B(), rs = [0, 1, 2, 3, 4].map(i => rd(w, i)), y = batchYes('a', rs);
  assert.equal(y.count, 5); assert.deepEqual(Object.keys(y.moves).sort(), rs.map(r => r.id).sort());
  const solo = id => V({ blocks: [...w.blocks, canon(y)] }, E).move(id);
  for (const r of rs) assert.deepEqual(solo(r.id), { answer: 'stands', keys: [K('a').pub] });
  const one = pruneYes(y, [rs[2]]), W = [...w.blocks];
  assert.deepEqual(V({ blocks: [...W, canon(one)] }, E).move(rs[2].id).keys, [K('a').pub]);
  for (const i of [0, 1, 3, 4]) assert.deepEqual(V({ blocks: [...W, canon(one)] }, E).move(rs[i].id).keys, [], 'pruned ' + i);
  const j = joinYes(pruneYes(y, [rs[0]]), pruneYes(y, [rs[4]]));
  assert.deepEqual(Object.keys(j.moves).sort(), [rs[0].id, rs[4].id].sort());
  for (const [i, k] of [[0, 1], [1, 0], [2, 0], [3, 0], [4, 1]]) assert.equal(V({ blocks: [...W, canon(j)] }, E).move(rs[i].id).keys.length, k, 'joined ' + i);
  assert.deepEqual(V({ blocks: [...W, canon(pruneYes(y, [rs[1]])), canon(pruneYes(y, [rs[3]]))] }, E).move(rs[3].id).keys, [K('a').pub]);   // two blocks of one signature
  assert.equal(V({ blocks: [...W, canon(y)] }, E).refused, 0);
  const none = { ...y, moves: {} }; assert.equal(V({ blocks: [...W, canon(none)] }, E).refused, 0); assert.deepEqual(V({ blocks: [...W, canon(none)] }, E).move(rs[0].id).keys, []);   // `moves` may be empty
});
t('yes batch: a yes meets a way through a batch as through a single yes, and a batch of one move is the single yes', E => {
  const w = new B(), T = list(way({ a: 1, b: 1 }, 2)), p = mk(w, T, '10', { holder: own('h') }), m = whole(w, p, 0, own('h'), []), n = whole(w, p, 0, own('x'), []);
  assert.deepEqual(V(w, E).move(m.id).ways, ['terms:' + p.id]);
  w.batchYes('a', [m, n]); assert.deepEqual(V(w, E).move(m.id).ways, ['terms:' + p.id]);                 // a alone is 1 of 2
  w.batchYes('b', [m]); assert.equal(V(w, E).move(m.id).answer, 'stands'); assert.deepEqual(V(w, E).move(n.id).ways, ['terms:' + p.id]);   // b's batch has m only
  assert.deepEqual(batchYes('c', [m]).moves[m.id], { index: 0, proof: [] }); assert.equal(batchYes('c', [m]).count, 1);
  assert.equal(batchYes('c', [m]).root, yesOf(m.id, 'c').root);                                          // one id: its root is its leaf
});
t('yes batch: a bad proof, an index out of range, or a wrong index covers nothing, and the other ids of the block are still covered', E => {
  const w = new B(), rs = [0, 1, 2].map(i => rd(w, i)), y = batchYes('a', rs), W = [...w.blocks], ids = Object.keys(y.moves).sort((p, q) => cmp(p, q));
  const keysOf = (yy, r) => V({ blocks: [...W, canon(yy)] }, E).move(r.id).keys.length;
  const [x0, x1, x2] = ids.map(id => rs.find(r => r.id === id));
  const flip = h => (h[0] === '0' ? '1' : '0') + h.slice(1), cp = o => JSON.parse(JSON.stringify(o));
  { const b = cp(y); b.moves[x1.id].proof[0] = flip(b.moves[x1.id].proof[0]); assert.deepEqual([keysOf(b, x0), keysOf(b, x1), keysOf(b, x2)], [1, 0, 1]); }   // a wrong sibling hash
  { const b = cp(y); b.moves[x1.id].proof.pop(); assert.equal(keysOf(b, x1), 0); assert.equal(keysOf(b, x0), 1); }                                          // a proof too short
  { const b = cp(y); b.moves[x1.id].proof.push('00'.repeat(32)); assert.equal(keysOf(b, x1), 0); }                                                       // a proof too long
  { const b = cp(y); b.moves[x1.id].index = 3; assert.deepEqual([keysOf(b, x0), keysOf(b, x1)], [1, 0]); }                                                // an index of `ways` or more
  { const b = cp(y); b.moves[x1.id].index = 2147483647; assert.equal(keysOf(b, x1), 0); }
  { const b = cp(y); b.moves[x0.id].index = b.moves[x1.id].index; b.moves[x0.id].proof = cp(b.moves[x1.id].proof); assert.equal(keysOf(b, x0), 0); assert.equal(keysOf(b, x1), 1); }   // x0 with the place and proof of x1
  { const b = cp(y); b.moves[x0.id].proof = []; assert.equal(keysOf(b, x0), 0); }
  { const b = cp(y); [b.moves[x0.id], b.moves[x2.id]] = [b.moves[x2.id], b.moves[x0.id]]; assert.deepEqual([keysOf(b, x0), keysOf(b, x1), keysOf(b, x2)], [0, 1, 0]); }   // places swapped
  assert.deepEqual([keysOf(y, x0), keysOf(y, x1), keysOf(y, x2)], [1, 1, 1]);
});
t('yes batch: a wrong root, wrong count, or a signature over another root covers nothing at all', E => {
  const w = new B(), rs = [0, 1, 2].map(i => rd(w, i)), y = batchYes('a', rs), other = batchYes('a', rs.slice(0, 2)), W = [...w.blocks];
  const none = yy => rs.map(r => V({ blocks: [...W, canon(yy)] }, E).move(r.id).keys.length);
  assert.deepEqual(none(y), [1, 1, 1]);
  assert.deepEqual(none({ ...y, count: 4 }), [0, 0, 0]);                                // the signature is over count 3
  assert.deepEqual(none({ ...y, count: 2 }), [0, 0, 0]);
  assert.deepEqual(none({ ...y, root: '0'.repeat(64) }), [0, 0, 0]);
  assert.deepEqual(none({ ...y, root: other.root }), [0, 0, 0]);                       // the signature of another root
  assert.deepEqual(none({ ...y, signature: other.signature }), [0, 0, 0]);
  assert.deepEqual(none({ ...y, key: K('b').pub }), [0, 0, 0]);                        // the key of another signer
  assert.deepEqual(none({ ...y, root: y.root.toUpperCase() }), [0, 0, 0].map(() => 0));
  assert.equal(V({ blocks: [...W, canon({ ...y, count: 4 })] }, E).refused, 0);         // all well shaped: not refused, it only verifies nothing
  assert.equal(V({ blocks: [...W, canon({ ...y, root: '0'.repeat(64) })] }, E).refused, 0);
  const ys = batchYes('a', rs.slice(0, 1)); assert.deepEqual(none({ ...ys, moves: y.moves }), [0, 0, 0]);   // the ids and proofs of another batch: the root is not theirs
});
t('yes batch: a yes of a wrong shape is refused; a moves key that is not an id, or an entry that is not {index, proof}, is a refused block and spoils nothing', E => {
  const w = new B(), r = rd(w, 0), y = yesOf(r.id, 'a'), W = [...w.blocks], one = r.id, refusedBy = yy => V({ blocks: [...W, canon(yy)] }, E).refused;
  assert.equal(refusedBy(y), 0);
  const bads = [{ ...y, moves: { zz: { index: 0, proof: [] } } }, { ...y, moves: { [one.toUpperCase()]: { index: 0, proof: [] } } }, { ...y, moves: { [one + '/0']: { index: 0, proof: [] } } }, { ...y, moves: { [one.slice(1)]: { index: 0, proof: [] } } },
    { ...y, moves: { [one]: { index: 0 } } }, { ...y, moves: { [one]: { proof: [] } } }, { ...y, moves: { [one]: { index: 0, proof: [], x: 1 } } }, { ...y, moves: { [one]: { index: -1, proof: [] } } }, { ...y, moves: { [one]: { index: 2147483648, proof: [] } } },
    { ...y, moves: { [one]: { index: '0', proof: [] } } }, { ...y, moves: { [one]: { index: 0, proof: ['zz'] } } }, { ...y, moves: { [one]: { index: 0, proof: ['a'.repeat(63)] } } }, { ...y, moves: { [one]: { index: 0, proof: ['A'.repeat(64)] } } },
    { ...y, moves: { [one]: { index: 0, proof: 'x' } } }, { ...y, moves: { [one]: 5 } }, { ...y, moves: [] }, { ...y, moves: 'x' },
    { ...y, count: 0 }, { ...y, count: 2147483648 }, { ...y, count: '1' }, { ...y, count: 1.5 }, { ...y, root: 'a'.repeat(63) }, { ...y, root: 'A'.repeat(64) }, { ...y, root: 5 }, { ...y, key: 5 }, { ...y, signature: 5 }, { ...y, extra: 1 }];
  for (const [i, b] of bads.entries()) { assert.equal(refusedBy(b), 1, 'bad ' + i + ' ' + JSON.stringify(b).slice(0, 90)); assert.equal(V({ blocks: [...W, canon(b)] }, E).move(r.id).answer, 'stands'); }
  const { signature, ...noSig } = y, { moves, ...noMoves } = y, { key: kk, ...noKey } = y, { root, ...noRoot } = y, { count, ...noCount } = y;
  for (const b of [noSig, noMoves, noKey, noRoot, noCount]) assert.equal(refusedBy(b), 1, JSON.stringify(Object.keys(b)));   // a yes is exactly six members
  assert.equal(refusedBy({ ...y, moves: {} }), 0); assert.equal(refusedBy({ ...y, key: '' }), 1); assert.equal(refusedBy({ ...y, key: 'not a key' }), 0);   // empty moves are fine; a key is any non empty text, even a text that is no key; an empty key is refused
});
t('yes batch: a yes for ids not given is kept for when the move arrives; a yes before its move, and the same yes twice, count once', E => {
  const w = new B(), a = mk(w, ALONE, '5'), m = w.move({ take: [{ ref: a, h: 0 }], make: [], yes: [] }), ghost = 'd'.repeat(64);
  const y = batchYes('h', [m.id, ghost]), pm = w.blocks.slice(0, 2), mblock = w.blocks[2];
  assert.equal(V({ blocks: [...pm, canon(y)] }, E).move(m.id).answer, 'missing');                                       // the move is not given yet
  assert.equal(V({ blocks: [...pm, mblock] }, E).move(m.id).answer, 'lacks yeses');                                    // the move without the yes
  const T2 = [...pm, canon(y), mblock]; assert.equal(V({ blocks: T2 }, E).move(m.id).answer, 'stands');                // the yes came first and was kept
  assert.deepEqual(V({ blocks: T2 }, E).move(ghost), { answer: 'missing' });
  assert.equal(V({ blocks: [...T2, canon(y), canon(y)] }, E).move(m.id).answer, 'stands'); assert.equal(V({ blocks: [...T2, canon(y), canon(y)] }, E).refused, 0);   // a repeated block is read once
  // the same signature in two blocks, and two randomized signatures of one key, are one yes of that key: a way {h(1) + g(1)} reach 2 is not met by h twice
  const T = list(way({ h: 1, g: 1 }, 2)), p = mk(w, T, '10', { holder: own('z') }), n = whole(w, p, 0, own('z'), []), W = [...w.blocks];
  const yh = yesOf(n.id, 'h'), yh2 = { ...yesOf(n.id, 'h'), moves: { ...yesOf(n.id, 'h').moves } };
  assert.deepEqual(V({ blocks: [...W, canon(yh), canon(yh2), canon(yh), canon(batchYes('h', [n]))] }, E).move(n.id).ways, ['terms:' + p.id]);
  assert.equal(V({ blocks: [...W, canon(yh), canon(yh2), canon(yesOf(n.id, 'g'))] }, E).move(n.id).answer, 'stands');
});
t('yes batch: junk yes blocks over a move never verify, never spoil it, and are not refused', E => {
  const w = new B(), a = mk(w, ALONE, '5'), m = w.move({ take: [{ ref: a, h: 0 }], make: [], yes: ['h'], junk: [{ key: K('h').pub, signature: 'ab'.repeat(64) }, { key: 'x', signature: 'y' }, { key: K('h').pub, signature: 'f'.repeat(15712) }, { key: K('b').pub, signature: yesOf('c'.repeat(64), 'b').signature }] });
  assert.equal(V(w, E).move(m.id).answer, 'stands'); assert.equal(V(w, E).refused, 0);
  const w2 = new B(), a2 = mk(w2, ALONE, '5'), m2 = w2.move({ take: [{ ref: a2, h: 0 }], make: [], yes: [], junk: [{ key: K('h').pub, signature: 'ab'.repeat(64) }, { key: K('h').pub, signature: 'f'.repeat(15712) }] });
  assert.deepEqual(V(w2, E).move(m2.id).ways, ['holder:' + a2.id, 'terms:' + a2.id]); assert.equal(V(w2, E).refused, 0);          // junk is no yes
  const r = w2.move({ yes: [], says: 'r', junk: [{ key: K('h').pub, signature: 'ab'.repeat(64) }] }); assert.deepEqual(V(w2, E).move(r.id), { answer: 'stands', keys: [] });   // a reading names no junk key
  assert.equal(V(w2, E).move(w2.move({ yes: ['h'], says: 'r', junk: [{ key: K('h').pub, signature: 'ab'.repeat(64) }] }).id).keys.length, 1);
});

// ---- the place of a promise id
t('place: a promise id has a place from 0 to 2,147,483,647, and a larger place is no spelling of one', E => {
  const w = new B(), ZERO = '0'.repeat(64), pid = n => ZERO + '/' + n, shell = o => w.move({ yes: [], mod: m => { if (o.cites) m.cites = o.cites; if (o.takes) m.takes = Object.fromEntries(o.takes.map(i => [i, { terms: show(ALONE, 0) }])); } });   // a take comes with its show, so only the spelling is tried
  const okTop = shell({ cites: [pid('2147483647')] }), over = shell({ cites: [pid('2147483648')] }), huge = shell({ cites: [pid('9'.repeat(40))] });
  assert.deepEqual(V(w, E).move(okTop.id), { answer: 'stands', keys: [] });
  assert.deepEqual(V(w, E).move(over.id), BR(1)); assert.deepEqual(V(w, E).move(huge.id), BR(1));
  assert.deepEqual(V(w, E).move(shell({ takes: [pid('2147483648')] }).id), BR(1)); assert.deepEqual(V(w, E).move(shell({ takes: [pid('9'.repeat(40))] }).id), BR(1));   // never rule 2
  assert.equal(V(w, E).move(shell({ takes: [pid('2147483647')] }).id).answer, 'lacks makers');
  assert.deepEqual(V(w, E).promise(pid('2147483648'), 9), { rung: 'no such promise' }); assert.deepEqual(V(w, E).promise(pid('9'.repeat(40)), 9), { rung: 'no such promise' });
  assert.deepEqual(V(w, E).promise(pid('2147483647'), 9), { rung: 'incomplete', incomplete: [ZERO] });   // spelt right, its maker is not given
  const m = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] });
  assert.deepEqual(V(w, E).promise(m.id + '/2147483647', 9), { rung: 'no such promise' });             // spelt right, past the end of `makes`
  assert.deepEqual(V(w, E).promise(m.id + '/1', 9), { rung: 'no such promise' });
  assert.deepEqual(V(w, E).promise(m.id + '/02', 9), { rung: 'no such promise' }); assert.deepEqual(V(w, E).promise(m.id + '/-1', 9), { rung: 'no such promise' });
  assert.deepEqual(V(w, E).promise(m.id + '/+1', 9), { rung: 'no such promise' }); assert.deepEqual(V(w, E).promise(m.id + '/1.0', 9), { rung: 'no such promise' });
});

// ---- a promise that carried on keeps its terms: holder and a fact in them work as in the first
t('keys: holder and a fact stand in a way of the terms of a promise that carried on, as in the first', E => {
  const SAYS = { batch: 'b7', listeria: 'no' }, F1 = F('lab', SAYS), T = list(way({ holder: 1 }, 1), way({ farm: 1, [F1]: 1 }, 2, [own('farm')]), way({ jo: 1 }, 1, ['self', 'none']));
  const w = new B(), pot = w.move({ make: [{ value: '500', issuer: own('bank'), holder: own('chee'), terms: T }], yes: ['bank'] }).ps[0];
  const carry = holder => w.move({ take: [{ ref: pot, t: 2 }], make: [{ value: '500', carry: pot, from: pot, holder }], yes: ['jo'] });
  const a = carry(own('chee')); assert.equal(V(w, E).move(a.id).answer, 'stands');                       // the terms went on unchanged, the fact and holder in them
  const out = () => w.move({ take: [{ ref: a.ps[0], t: 1 }], make: [{ value: '500', carry: a.ps[0], from: a.ps[0], holder: own('farm') }], yes: ['farm'] });
  const noRead = out(); assert.deepEqual(V(w, E).move(noRead.id).ways, ['terms:' + a.ps[0].id]);          // the lab has not said yes to that id
  w.reading('lab', SAYS);                                                                                 // and the carried on promise is moved by that fact and its key
  assert.equal(V(w, E).move(noRead.id).answer, 'stands');
  const inBy = w.move({ make: [{ value: '1', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: m => { m.makes[0].show.way = way({ holder: 1 }, 1); } }); assert.deepEqual(V(w, E).move(inBy.id), BR(1));   // not in an issuer show
});

// ---- more questions of fences, places and keys
t('decimals: one spelling for each number, in an amount and in `from`; 40 digits in both; sums are exact', E => {
  const w = new B(), mkv = v => w.move({ make: [{ value: v, issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] });
  for (const v of ['0.2', '1.2', '1.25', '10', '0.001', '9'.repeat(40), '0.' + '1'.repeat(39), '100', '1000.5']) assert.equal(V(w, E).move(mkv(v).id).answer, 'stands', v);
  for (const v of ['0.20', '1.20', '1.0', '10.0', '0.10', '1.250', '0.' + '1'.repeat(38) + '0', '0.' + '1'.repeat(40), '9'.repeat(41), '0', '0.00', '00.5', '1.', '.5', '', '-1', '+1', '1e3', '1E3', ' 1', '1 ', '0x1', '1,5', '٣']) assert.deepEqual(V(w, E).move(mkv(v).id), BR(1), JSON.stringify(v));
  for (const v of [5, 0, true, [], {}, ['1']]) assert.deepEqual(V(w, E).move(w.move({ make: [{ value: '1', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: [], mod: m => { m.makes[0].amount.value = v; } }).id), BR(1), JSON.stringify(v));   // a decimal is text
  const p = mkv('0.3').ps[0], from = f => w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [{ value: '0.3', carry: p, holder: own('c') }], yes: ['b'], mod: m => { m.makes[0].from = f; } });
  assert.equal(V(w, E).move(from({ [p.id]: '0.3' }).id).answer, 'stands'); assert.deepEqual(V(w, E).move(from({ [p.id]: '0.30' }).id), BR(1));
  for (const bad of [0, '0', '0.0', '', '.3', 3]) assert.deepEqual(V(w, E).move(from({ [p.id]: bad }).id), BR(1), JSON.stringify(bad));
  const two = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [{ value: '0.1', carry: p, holder: own('c') }, { value: '0.2', carry: p, holder: own('c') }], yes: ['b'] }); assert.equal(V(w, E).move(two.id).answer, 'stands');   // 0.1 + 0.2 = 0.3 exactly
  const over = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [{ value: '0.4', carry: p, holder: own('c') }, { value: '0.1', carry: p, holder: own('c') }], yes: ['b'], mod: m => { m.makes[0].from = { [p.id]: '0.4' }; } }); assert.deepEqual(V(w, E).move(over.id), BR(5));   // more drawn than the take has
  const amt = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [{ value: '0.3', carry: p, from: p, holder: own('c') }], yes: ['b'], mod: m => { m.makes[0].amount.value = '0.31'; } }); assert.deepEqual(V(w, E).move(amt.id), BR(5));   // the amount is the sum
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [{ value: '0.3', carry: p, from: p, holder: own('c') }], yes: ['b'], mod: m => { m.makes[0].amount.unit = ''; } }).id), BR(1));   // a unit is non empty text
});
t('decimals: the unit is text compared byte for byte, and takes drawn together must have the same unit', E => {
  const w = new B(), mku = (u, v = '5') => w.move({ make: [{ value: v, unit: u, issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0];
  for (const u of ['GBP', 'gbp', 'é', '😀', 'GBP ', ' GBP', 'a'.repeat(300)]) assert.equal(V(w, E).move(w.move({ make: [{ value: '5', unit: u, issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).id).answer, 'stands', u);
  for (const bad of [5, true, [], {}, '']) assert.deepEqual(V(w, E).move(w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: [], mod: m => { m.makes[0].amount.unit = bad; } }).id), BR(1), JSON.stringify(bad));
  const g = mku('GBP'), g2 = mku('gbp');
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: g, h: 0 }, { ref: g2, h: 0 }], make: [{ value: '10', draw: [[g, '5'], [g2, '5']], holder: own('c') }], yes: ['b'] }).id), BR(5));
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: g, h: 0 }], make: [{ value: '5', carry: g, from: g, holder: own('c') }], yes: ['b'], mod: m => { m.makes[0].amount.unit = 'gbp'; } }).id), BR(5));   // a carry on in another unit
});
t('to: a repeated entry breaks rule 1, "self" and a list equal to the holder may both stand', E => {
  const w = new B(), X = own('x'), mkt = to => { const T = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, to)), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: T }], yes: ['a'] }).ps[0]; return w.move({ take: [{ ref: p, t: 1 }], make: [{ value: '5', carry: p, from: p, holder: own('h') }], yes: ['f'] }); };
  assert.deepEqual(V(w, E).move(mkt([X, X]).id), BR(1)); assert.deepEqual(V(w, E).move(mkt(['self', 'self']).id), BR(1)); assert.deepEqual(V(w, E).move(mkt(['none', 'none']).id), BR(1)); assert.deepEqual(V(w, E).move(mkt([X, 'self', X]).id), BR(1));
  assert.equal(V(w, E).move(mkt(['self', own('h')]).id).answer, 'stands'); assert.equal(V(w, E).move(mkt([X, own('h')]).id).answer, 'stands');
  assert.equal(V(w, E).move(mkt(['self', 'none']).id).answer, 'stands'); assert.deepEqual(V(w, E).move(mkt([X, 'none']).id), BR(6));   // none ends, but what is drawn (to h) still meets no entry
});
t('to: a fence is any, or an array of self, none and lists; anything else breaks rule 1, even where the way is never used', E => {
  const w = new B();
  for (const to of ['none', 'self', 'ANY', 'all', '', 5, true, {}, ['any'], [5], ['none', 'x'], [{ ways: 1 }], [{ ways: 0, root: '0'.repeat(64) }], [{ ways: 1, root: 'zz' }], [{ ways: 1, root: '0'.repeat(64), x: 1 }], [[]]]) {
    const m = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: [], mod: mv => { mv.makes[0].show.way.to = to; } });
    assert.deepEqual(V(w, E).move(m.id), BR(1), JSON.stringify(to));
  }
});
t('reading: a reading with no yes stands and its answer has `keys: []`', E => {
  const w = new B(), r = w.move({ make: [], yes: [], says: 'nobody signed' });
  assert.deepEqual(V(w, E).move(r.id), { answer: 'stands', keys: [] });
  const a = rd(w, 1); w.yes(a, 'b'); w.yes(a, 'a'); w.yes(a, 'a'); assert.deepEqual(V(w, E).move(a.id).keys, K_(['a', 'b']));   // each key once, in order of bytes
});
t('reader: blocks that is no array is no blocks; the array is read once; bytes are a Uint8Array only; a hole is a refused block', E => {
  const w = new B(), m = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] });
  for (const odd of [5, null, undefined, 'abc', {}, { length: 1, 0: w.blocks[0] }, true]) { const v = E.view(odd); assert.equal(v.refused, 0); assert.deepEqual(v.move(m.id), { answer: 'missing' }); assert.deepEqual(v.ids(), []); }
  const arr = [...w.blocks], v = E.view(arr); arr.length = 0; arr.push('garbage'); assert.equal(v.refused, 0); assert.equal(v.move(m.id).answer, 'stands');
  const bytes = Buffer.from(w.blocks[0]), ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
  assert.equal(E.view([new Uint8Array(bytes)]).refused, 0); assert.equal(E.view([bytes]).refused, 0);
  for (const no of [ab, new DataView(ab), new Float32Array(4), new Uint16Array(ab, 0, 4), new Int8Array(ab), new Uint8ClampedArray(ab)]) assert.equal(E.view([no]).refused, 1, Object.prototype.toString.call(no));
  for (const bad of [new Number(3), Object(3), 0, -1, 1.5, '3', null, NaN]) assert.throws(() => E.view(w.blocks).promise(m.id + '/0', bad), RangeError);   // move takes no bound: only promise judges one
});
t('signatures.json: the 28 signature cases, each a test of verify(key, signature, message), and every engine gives each its `expect`; a key or a signature that is no text opens nothing', E => {
  const json = JSON.parse(readFileSync(new URL('../../conformance/signatures.json', import.meta.url))), { base, cases } = json;
  assert.equal(cases.length, 28); assert.deepEqual(cases.map(c => c.n), cases.map((c, i) => i + 1));
  for (const c of cases) assert.equal(E.verify(c.key, c.signature, new Uint8Array(Buffer.from(c.message, 'hex'))), c.expect, 'case ' + c.n);
  for (const odd of [[undefined, 'a'.repeat(15712), new Uint8Array(2)], [5, 'a'.repeat(15712), new Uint8Array(2)], [base.K1, undefined, new Uint8Array(2)], [base.K1, 5, new Uint8Array(2)], [base.K1, base.S1, 'text'], [base.K1, base.S1, undefined]]) assert.equal(E.verify(...odd), false);   // a key or a signature that is no text, or a message that is no bytes, opens nothing
});

// ---------- mutation audit: a sum of decimals is exact past 20 fractional digits (the limit is 40 digits, every digit counted)
t('decimals: amounts are summed exactly with more than 20 fractional digits (31 and 39 of them, within the 40 digit limit)', E => {
  const w = new B(), tiny = n => '0.' + '0'.repeat(n - 1) + '1', mkTwo = (a, b) => [mk(w, ALONE, a), mk(w, ALONE, b)];
  for (const [n, tail] of [[31, '0.1' + '0'.repeat(29) + '1'], [39, '0.1' + '0'.repeat(37) + '1'], [25, '0.1' + '0'.repeat(23) + '1'], [21, '0.1' + '0'.repeat(19) + '1']]) {
    const [p1, p2] = mkTwo('0.1', tiny(n)), join = value => w.move({ take: [{ ref: p1, h: 0 }, { ref: p2, h: 0 }], make: [{ value, draw: [[p1, '0.1'], [p2, tiny(n)]], holder: own('c') }], yes: ['h'] });
    assert.deepEqual(V(w, E).move(join(tail).id), { answer: 'stands' }, 'the sum at ' + n);
    assert.deepEqual(V(w, E).move(join(tail.slice(0, -1) + '2').id), BR(5), 'one unit in the last place too much');
    assert.deepEqual(V(w, E).move(join('0.1').id), BR(5), 'the tiny one left out');
    assert.deepEqual(V(w, E).move(join(tiny(n)).id), BR(5));
  }
  const [q1, q2] = mkTwo('0.' + '0'.repeat(29) + '1', '0.' + '0'.repeat(29) + '2'), three = w.move({ take: [{ ref: q1, h: 0 }, { ref: q2, h: 0 }], make: [{ value: '0.' + '0'.repeat(29) + '3', draw: [[q1, '0.' + '0'.repeat(29) + '1'], [q2, '0.' + '0'.repeat(29) + '2']], holder: own('c') }], yes: ['h'] });
  assert.deepEqual(V(w, E).move(three.id), { answer: 'stands' });           // two small decimals of 30 digits each, no big one
  const over = w.move({ take: [{ ref: q1, h: 0 }], make: [{ value: '0.' + '0'.repeat(29) + '2', draw: [[q1, '0.' + '0'.repeat(29) + '2']], holder: own('c') }], yes: ['h'] });
  assert.deepEqual(V(w, E).move(over.id), BR(5));                           // more drawn than the amount of the take, at the 30th digit
  const [r1, r2] = mkTwo('1.5', '0.' + '0'.repeat(30) + '1'), carry = w.move({ take: [{ ref: r1, h: 0 }, { ref: r2, h: 0 }], make: [{ value: '1.5' + '', draw: [[r1, '1.4'], [r2, '0.1']], holder: own('c') }], yes: ['h'] });
  assert.deepEqual(V(w, E).move(carry.id), BR(5));                          // 1.4 + 0.1 is 1.5, but r2 has only 0.0...01
});
