// Tests new in one world for each change of the page (facts and cites; the explicit `from`, merges and the fence `to` with its `none`; typed ways; terms fixed for a promise's life;
// a move that is not read spoils nothing; a promise made fresh has no past; the answers; owe and keep).
// Every test takes an engine E (adapters.mjs) and is asserted on all of them.
// A fact is (id, key, weight): it has said yes when that key's yes to that id is among the blocks. A cite is a plain pointer and changes no answer.
import assert from 'node:assert/strict';
import { B, ALONE, F, FACT, K, sha256hex, canon, key, list, own, show, way, yesOf, batchYes, cmp } from '../lib/build.mjs';

export const FACTS_MERGES = [];
const t = (name, fn) => FACTS_MERGES.push([name, fn]);
const BR = rule => ({ answer: 'breaks', rule });
const SAYS = { batch: 'b7', listeria: 'no' }, Fk = F('lab', SAYS);
const PT = list(way({ chee: 1, farm: 1 }, 2), way({ farm: 1, [Fk]: 1 }, 2, [own('farm')]));
const pot = w => w.move({ make: [{ value: '500', issuer: own('bank'), holder: own('chee'), terms: PT }], yes: ['bank'] }).ps[0];
const reading = (w, says = SAYS, yes = ['lab'], o = {}) => w.move({ make: [], yes, says, ...o });
const pay = (w, p, cite, yes = ['farm'], o = {}) => w.move({ take: [{ ref: p, t: 1 }], cite, make: [{ value: '500', carry: p, from: p, holder: own('farm') }], yes, ...o });
const V = (w, E, o) => ({ move: (i, b) => E.view(w.blocks, o).move(i, b), promise: (i, b) => E.view(w.blocks, o).promise(i, b), get refused() { return E.view(w.blocks, o).refused; }, ids: () => E.view(w.blocks, o).ids() });   // the world is read when asked
const mkp = (w, T, v = '10', o = {}) => w.move({ make: [{ value: v, issuer: o.issuer ?? own('a'), holder: o.holder ?? own('h'), terms: T }], yes: ['a'] }).ps[0];
const lacks = (a, ...ways) => { assert.equal(a.answer, 'lacks yeses'); assert.deepEqual(a.ways, ways); };
const U = () => 'u' + (U.n = (U.n ?? 0) + 1);   // a fresh `says`, so two moves of a test that take the same promise are not one move
const ghost = { id: 'c'.repeat(64) }, ghostP = { id: 'c'.repeat(64) + '/3' };

// ---- facts and cites
t('fact: a lab\'s yes to the id releases a payment the lab never signs; the reading is neither cited nor taken', E => {
  const w = new B(), p = pot(w), m = pay(w, p, []);
  lacks(V(w, E).move(m.id), 'terms:' + p.id);                                   // the lab has not said yes to the id yet
  const r = reading(w), a = V(w, E).move(m.id);
  assert.deepEqual(a, { answer: 'stands' });
  assert.deepEqual(V(w, E).move(r.id), { answer: 'stands', keys: [K('lab').pub] });
  assert.deepEqual(V(w, E).promise(p.id, 9), { rung: 'taken', takers: [m.id], conflicts: [] });
  assert.equal(r.id, F.id(SAYS));                                               // the fact's id is the id of the bare reading
});
t('fact: a reading that says another thing, or has another key\'s yes, or no yes, meets nothing; a cite meets nothing either', E => {
  const w = new B(), p = pot(w), same = r => lacks(V(w, E).move(pay(w, p, [r], ['farm'], { says: 'p' + r.id.slice(0, 6) }).id), 'terms:' + p.id);
  same(reading(w, { batch: 'b7', listeria: 'yes' }));                           // another thing said
  same(reading(w, SAYS, ['eve']));                                              // another key's yes: the fact is the lab's
  same(reading(w, SAYS, ['farm', 'chee', 'bank']));                             // every key but the lab's
  same(reading(w, { listeria: 'no', batch: 'b7 ' }));
  lacks(V(w, E).move(pay(w, p, []).id), 'terms:' + p.id);
  const extra = w.move({ make: [], yes: ['lab'], says: SAYS, cite: [ghost] });    // the same words but a cite: another id, so another move, so no fact
  assert.notEqual(extra.id, F.id(SAYS)); lacks(V(w, E).move(pay(w, p, [extra], ['farm'], { says: 'again' }).id), 'terms:' + p.id);
  const noSays = w.move({ make: [], yes: ['lab'] }); lacks(V(w, E).move(pay(w, p, [noSays], ['farm'], { says: 'again2' }).id), 'terms:' + p.id);
  const rd = reading(w, SAYS, ['lab']);
  assert.equal(V(w, E).move(pay(w, p, [], ['farm'], { says: 'last' }).id).answer, 'stands');   // the lab's yes to that id, cited or not
  assert.equal(V(w, E).move(pay(w, p, [rd], ['farm'], { says: 'last2' }).id).answer, 'stands');
});
t('fact: a lab\'s yes to an id of a move that is not given still meets the fact, and a fact never anchors a move: no block is needed', E => {
  const w = new B(), p = pot(w), m = pay(w, p, []);
  lacks(V(w, E).move(m.id), 'terms:' + p.id);
  w.blocks.push(canon(yesOf(F.id(SAYS), 'lab')));                                 // only the yes: its move is nowhere in the blocks
  assert.equal(V(w, E).move(F.id(SAYS)).answer, 'missing'); assert.equal(V(w, E).move(m.id).answer, 'stands'); assert.equal(V(w, E).refused, 0);
  assert.deepEqual(V(w, E).promise(p.id, 9), { rung: 'taken', takers: [m.id], conflicts: [] });
  const w2 = new B(), p2 = pot(w2), m2 = pay(w2, p2, []);
  w2.blocks.push(canon(batchYes('lab', [{ id: F.id(SAYS) }, { id: 'e'.repeat(64) }])));  // one signature over the fact's id and another id, neither move given
  assert.equal(V(w2, E).move(m2.id).answer, 'stands');
});
t('fact: the lab\'s yes may come later, as a yes block of its own, in a batch, or before the reading, and more blocks only turn lacks into stands', E => {
  const w = new B(), p = pot(w), r = reading(w, SAYS, []), m = pay(w, p, []);
  assert.equal(V(w, E).move(m.id).answer, 'lacks yeses'); w.yes(r, 'lab'); assert.equal(V(w, E).move(m.id).answer, 'stands');
  const w2 = new B(), p2 = pot(w2), m2 = pay(w2, p2, []), r2 = reading(w2, SAYS, []);
  w2.batchYes('lab', [r2, m2]); assert.equal(V(w2, E).move(m2.id).answer, 'stands');                                  // one signature over the reading and the payment: the lab said yes to both
  const w3 = new B(), p3 = pot(w3), m3 = pay(w3, p3, []), y = batchYes('lab', [r2]);
  assert.equal(V(w3, E).move(m3.id).answer, 'lacks yeses'); w3.blocks.push(canon(y)); assert.equal(V(w3, E).move(m3.id).answer, 'stands');
  const bad = { ...y, moves: {} }; const w4 = new B(), p4 = pot(w4), m4 = pay(w4, p4, []); w4.blocks.push(canon(bad)); assert.equal(V(w4, E).move(m4.id).answer, 'lacks yeses');   // a block that covers nothing
});
t('fact: a cite is a plain pointer: a missing, refused, broken or no-reading move cited changes no answer, and a yes of the lab reached by cite alone is no fact', E => {
  const w = new B(), p = pot(w);
  const same = (m, ways = ['terms:' + p.id]) => lacks(V(w, E).move(m.id), ...ways);
  same(pay(w, p, [ghost])); same(pay(w, p, [ghostP]));                                              // missing: unsaid, never lacks makers
  const un = w.move({ make: [], yes: ['lab'], says: SAYS, mod: m => { m.type = 'move2'; } });
  same(pay(w, p, [un], ['farm'], { says: 'u' }));                                                    // refused (a move of another core)
  const maker = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a', 'lab'], says: SAYS });
  same(pay(w, p, [maker], ['farm'], { says: 'm' }));                                                 // a move that makes is no reading, and it is no fact either: its id is not the bare reading's
  const taker = w.move({ take: [{ ref: maker.ps[0], h: 0 }], make: [], yes: ['b', 'lab'], says: SAYS }); same(pay(w, p, [taker], ['farm'], { says: 't' }));
  const bad = w.move({ make: [], yes: ['lab'], says: SAYS, mod: m => { m.extra = 1; } }); same(pay(w, p, [bad], ['farm'], { says: 'b' }));   // breaks rule 1
  const r = reading(w, SAYS, ['lab']);
  assert.equal(V(w, E).move(pay(w, p, [ghost, bad, un, maker], ['farm'], { says: 'many' }).id).answer, 'stands');   // the lab's yes to the id is there: the pointers change nothing
  const links = w.move({ make: [], yes: ['lab'], says: { batch: 'other' }, cite: [r] }); assert.equal(V(w, E).move(links.id).answer, 'stands');   // a reading may cite
  const lk = w.move({ make: [], yes: [], says: 'a recall', cite: [ghost, ghostP, p, maker] }); assert.deepEqual(V(w, E).move(lk.id), { answer: 'stands', keys: [] });   // a reading that points at what it is about
  const w2 = new B(), p2 = pot(w2), x = reading(w2, SAYS, []), y = pay(w2, p2, [x]);
  lacks(V(w2, E).move(y.id), 'terms:' + p2.id);                                                       // cited, with the right words and no yes
});
t('fact: a fact never meets a way alone; with `holder` or a key that said yes it adds its weight', E => {
  const w = new B(), FT = list(way({ farm: 1, [Fk]: 1 }, 1)), q = w.move({ make: [{ value: '5', issuer: own('bank'), holder: own('farm'), terms: FT }], yes: ['bank'] }).ps[0], r = reading(w);
  assert.equal(V(w, E).move(w.move({ take: [{ ref: q, t: 0 }], make: [], says: U(), yes: ['farm'] }).id).answer, 'stands');                  // the key and the fact reach 1
  for (const yes of [[], ['lab'], ['eve', 'lab', 'bank']]) lacks(V(w, E).move(w.move({ take: [{ ref: q, t: 0 }], make: [], says: U(), yes }).id), 'terms:' + q.id);   // the fact is met and weighs 1 = reach: still no way, a key must say yes
  const W2 = list(way({ farm: 1, [Fk]: 2 }, 2)), q2 = mkp(w, W2, '5', { issuer: own('bank') });
  lacks(V(w, E).move(w.move({ take: [{ ref: q2, t: 0 }], make: [], says: U(), yes: [] }).id), 'terms:' + q2.id);                               // the fact alone weighs 2 = reach, and is no way
  assert.equal(V(w, E).move(w.move({ take: [{ ref: q2, t: 0 }], make: [], says: U(), yes: ['farm'] }).id).answer, 'stands');                 // 1 + 2 >= 2
  const wn = new B(), q3 = mkp(wn, W2, '5', { issuer: own('bank') }), m3 = wn.move({ take: [{ ref: q3, t: 0 }], make: [], yes: ['farm'] });
  lacks(V(wn, E).move(m3.id), 'terms:' + q3.id);                                                                                          // the key alone weighs 1 of 2: the lab has not said yes to the id
  wn.reading('lab', SAYS); assert.equal(V(wn, E).move(m3.id).answer, 'stands');
  const HT = list(way({ holder: 1, [Fk]: 1 }, 2)), h = w.move({ make: [{ value: '5', issuer: own('bank'), holder: own('farm'), terms: HT }], yes: ['bank'] }).ps[0];
  assert.equal(V(w, E).move(w.move({ take: [{ ref: h, t: 0, h: 0 }], make: [], says: U(), yes: ['farm'] }).id).answer, 'stands');
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: h, t: 0, h: 0 }], make: [], yes: ['eve'], says: 'other move' }).id).ways, ['holder:' + h.id, 'terms:' + h.id]);
  const rw = new B(), hh = rw.move({ make: [{ value: '5', issuer: own('bank'), holder: own('farm'), terms: HT }], yes: ['bank'] }).ps[0];
  lacks(V(rw, E).move(rw.move({ take: [{ ref: hh, t: 0, h: 0 }], make: [], says: U(), yes: ['farm'] }).id), 'terms:' + hh.id);   // holder met, no yes of the lab: 1 of 2
  const FH = list(way({ farm: 1, [Fk]: 1 }, 2)), g = w.move({ make: [{ value: '5', issuer: own('bank'), holder: FH, terms: ALONE }], yes: ['bank'] }).ps[0];   // a fact in a holder way
  assert.equal(V(w, E).move(w.move({ take: [{ ref: g, t: 0, h: 0 }], make: [], says: U(), yes: ['farm'] }).id).answer, 'stands');
  const fw = new B(), g2 = fw.move({ make: [{ value: '5', issuer: own('bank'), holder: FH, terms: ALONE }], yes: ['bank'] }).ps[0];
  assert.deepEqual(V(fw, E).move(fw.move({ take: [{ ref: g2, t: 0, h: 0 }], make: [], says: U(), yes: ['farm'] }).id).ways, ['holder:' + g2.id, 'terms:' + g2.id]);
});
t('fact: a way with only facts is no way: it breaks rule 1, and so does a fact in an `issuer` show; a text that only begins fact: is an inert key', E => {
  const w = new B(), r = reading(w), only = list(way({ [Fk]: 1 }, 1)), q = mkp(w, only, '5', { issuer: own('bank') });
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: q, t: 0 }], make: [], yes: ['lab', 'farm'] }).id), BR(1));                    // neither keys nor holder
  const by = list(way({ farm: 1, [Fk]: 1 }, 2)), m = w.move({ make: [{ value: '5', issuer: by, holder: own('b'), terms: ALONE }], yes: ['farm', 'lab'] }); assert.deepEqual(V(w, E).move(m.id), BR(1));
  const holderOnly = list(way({ holder: 1, [Fk]: 1 }, 2)); assert.deepEqual(V(w, E).move(w.move({ make: [{ value: '5', issuer: holderOnly, holder: own('b'), terms: ALONE }], yes: [] }).id), BR(1));   // `holder` in an issuer show
  const FK = id => '=fact:' + K('lab').pub + ':' + id, odd = list(way({ farm: 1, [FK(F.id(SAYS))]: 1, [FK('A'.repeat(64))]: 1, ['=fact::' + '0'.repeat(64)]: 1, ['=fact:' + K('lab').pub]: 1 }, 2)), o = mkp(w, odd, '5', { issuer: own('bank') });
  lacks(V(w, E).move(w.move({ take: [{ ref: o, t: 0 }], make: [], yes: ['farm', 'lab'] }).id), 'terms:' + o.id);                      // lab said yes to that very id: the text is no fact
  const byOdd = list(way({ farm: 1, [FK(F.id(SAYS))]: 1 }, 1)); assert.equal(V(w, E).move(w.move({ make: [{ value: '5', issuer: byOdd, holder: own('b'), terms: ALONE }], yes: ['farm'] }).id).answer, 'stands');   // an ordinary key in an issuer show, breaking nothing
});
t('fact: the facts of a way are pairs: one key in two facts counts twice (each yes is its own pair), and a yes to one id is not a yes to another', E => {
  const w = new B(), S1 = { n: 1 }, S2 = { n: 2 }, f1 = F('lab', S1), f2 = F('lab', S2), g1 = F('eve', S1);
  const T = list(way({ farm: 1, [f1]: 1, [f2]: 1 }, 3)), p = mkp(w, T, '5', { issuer: own('bank'), holder: own('farm') });
  const go = (yes, says) => w.move({ take: [{ ref: p, t: 0 }], make: [], yes, says });
  const m1 = go(['farm'], 'one'); lacks(V(w, E).move(m1.id), 'terms:' + p.id);
  w.reading('lab', S1); lacks(V(w, E).move(m1.id), 'terms:' + p.id);                                   // 1 + 1 of 3
  assert.equal(V(w, E).move(go(['farm'], 'two').id).answer, 'lacks yeses');
  w.reading('lab', S2); assert.equal(V(w, E).move(m1.id).answer, 'stands');                              // 1 + 1 + 1: the one key in two facts counts twice
  const T2 = list(way({ farm: 1, [f1]: 1, [g1]: 1 }, 3)), p2 = mkp(w, T2, '5', { issuer: own('bank'), holder: own('farm') }), m2 = w.move({ take: [{ ref: p2, t: 0 }], make: [], yes: ['farm'] });
  lacks(V(w, E).move(m2.id), 'terms:' + p2.id);                                                         // the lab's pair is met, the other key's is not
  w.reading('eve', S1); assert.equal(V(w, E).move(m2.id).answer, 'stands');                              // two keys on one id: each pair counts
  const T3 = way({ a: 1, [f1]: 1, [g1]: 1 }, 1); assert.deepEqual(Object.values(T3.facts[F.id(S1)]).sort(), [1, 1]); assert.equal(Object.keys(T3.facts).length, 1);   // one id, two keys: one entry
});
t('fact: weights past 32 bits add exactly, and the top weight and reach are 2^31-1', E => {
  const w = new B(), MAX = 2147483647;
  const go = (W, yes, says) => { const p = mkp(w, list(W), '5', { issuer: own('bank'), holder: own('farm') }); return [V(w, E).move(w.move({ take: [{ ref: p, t: 0 }], make: [], yes, says }).id), p]; };
  assert.equal(go(way({ a: MAX, b: MAX, c: MAX }, MAX), ['a', 'b', 'c'], 's1')[0].answer, 'stands');            // 3 * (2^31-1) is past 2^32
  assert.equal(go(way({ a: MAX, b: MAX, c: MAX }, MAX), ['b'], 's2')[0].answer, 'stands');
  { const [a, p] = go(way({ a: MAX, b: MAX, c: 1 }, MAX), ['c'], 's3'); lacks(a, 'terms:' + p.id); }
  { const [a, p] = go(way({ a: 1, b: 1, c: 1 }, 3), ['a', 'b'], 's4'); lacks(a, 'terms:' + p.id); }
  assert.equal(go(way({ a: 1, b: 1, c: 1 }, 3), ['a', 'b', 'c'], 's5')[0].answer, 'stands');
  { const [a, p] = go(way({ a: MAX, b: MAX, [F('lab', { n: 9 })]: MAX }, MAX), ['lab'], 's6'); lacks(a, 'terms:' + p.id); }   // a fact alone is never a way, whatever its weight
});
t('cites: ids of moves or promises, ascending, without repeat, never empty', E => {
  const w = new B(), p = pot(w), r1 = reading(w), r2 = reading(w, { x: 1 }), [lo, hi] = [r1, r2].sort((a, b) => cmp(a.id, b.id));
  const ok = pay(w, p, [r1, r2]); assert.deepEqual(ok.mv.cites, [lo.id, hi.id]); assert.equal(V(w, E).move(ok.id).answer, 'stands');
  const withP = pay(w, p, [r1, { id: lo.id + '/0' }, { id: hi.id + '/12' }], ['farm'], { says: 'p' }); assert.equal(V(w, E).move(withP.id).answer, 'stands');
  for (const bad of [[hi.id, lo.id], [lo.id, lo.id], [], [lo.id + '/'], [lo.id + '/00'], [lo.id.toUpperCase()], [lo.id + '/-1'], [lo.id.slice(1)], [lo.id + '/2147483648'], 'x', { a: 1 }, [7], ['zz'], [[lo.id]], 5, true, ''])
    assert.deepEqual(V(w, E).move(pay(w, p, [r1], ['farm'], { says: 'bad' + JSON.stringify(bad), mod: m => { m.cites = bad; } }).id), BR(1), JSON.stringify(bad));
  assert.deepEqual(V(w, E).move(w.move({ make: [], yes: [], mod: m => { m.cites = []; } }).id), BR(1));                         // an empty cites is not written
  assert.deepEqual(V(w, E).move(w.move({ make: [], yes: [], mod: m => { m.zz = [lo.id]; } }).id), BR(1));                      // another key of a move
  assert.deepEqual(V(w, E).move(pay(w, p, [r1], ['farm'], { says: 'z', mod: m => { m.refs = { cites: [lo.id] }; } }).id), BR(1));   // refs is no key of a move any more
  assert.equal(V(w, E).move(w.move({ make: [], yes: [], cite: [r1] }).id).answer, 'stands');                                      // a reading may cite
  assert.equal(V(w, E).move(w.move({ make: [], yes: [], cite: [{ id: 'e'.repeat(64) + '/2147483647' }] }).id).answer, 'stands');   // the top place
  const sorted = w.move({ make: [], yes: [], mod: m => { m.cites = ['m'.repeat(1)]; } }); assert.deepEqual(V(w, E).move(sorted.id), BR(1));
  const a = 'a'.repeat(64), a10 = a + '/10', a2 = a + '/2';
  assert.equal(V(w, E).move(w.move({ make: [], yes: [], mod: m => { m.cites = [a, a10, a2]; } }).id).answer, 'stands');            // by bytes: `/10` before `/2`, and a shorter id before the longer one it begins
  assert.deepEqual(V(w, E).move(w.move({ make: [], yes: [], mod: m => { m.cites = [a, a2, a10]; } }).id), BR(1));
});
// ---- typed ways: keys, holder, facts, reach and to; what the page says breaks rule 1
const WK = { [K('a').pub]: 1 }, FID = 'a'.repeat(64);
const takeVia = (E, w, rawWay, yes = ['a'], h = undefined) => { const p = mkp(w, list(rawWay), '5', { issuer: own('bank'), holder: own('h') }); return V(w, E).move(w.move({ take: [{ ref: p, t: 0, h }], make: [], yes, says: 'v' + w.blocks.length }).id); };
t('ways: a way is exactly reach, to and keys, holder, facts each only when not empty, with keys or holder present; anything else breaks rule 1', E => {
  const w = new B(), ok = { keys: WK, reach: 1, to: 'any' };
  assert.equal(takeVia(E, w, ok).answer, 'stands');
  assert.equal(takeVia(E, w, { holder: 1, reach: 1, to: 'any' }, ['h'], 0).answer, 'stands');                                   // holder alone: a holder show h
  assert.equal(takeVia(E, w, { keys: WK, facts: { [FID]: { [K('lab').pub]: 1 } }, reach: 1, to: 'any' }).answer, 'stands');
  for (const [name, bad] of Object.entries({
    'neither keys nor holder': { reach: 1, to: 'any' }, 'only facts': { facts: { [FID]: { [K('lab').pub]: 1 } }, reach: 1, to: 'any' },
    'empty keys': { keys: {}, holder: 1, reach: 1, to: 'any' }, 'empty keys only': { keys: {}, reach: 1, to: 'any' }, 'empty facts': { keys: WK, facts: {}, reach: 1, to: 'any' }, 'empty fact': { keys: WK, facts: { [FID]: {} }, reach: 1, to: 'any' },
    'no reach': { keys: WK, to: 'any' }, 'no to': { keys: WK, reach: 1 }, 'an extra key': { keys: WK, reach: 1, to: 'any', zz: 1 }, 'old burn': { keys: WK, reach: 1, to: 'any', burn: true },
    'reach 0': { keys: WK, reach: 0, to: 'any' }, 'reach 2^31': { keys: WK, reach: 2147483648, to: 'any' }, 'reach text': { keys: WK, reach: '1', to: 'any' }, 'reach negative': { keys: WK, reach: -1, to: 'any' }, 'reach true': { keys: WK, reach: true, to: 'any' },
    'key weight 0': { keys: { [K('a').pub]: 0 }, reach: 1, to: 'any' }, 'key weight 2^31': { keys: { [K('a').pub]: 2147483648 }, reach: 1, to: 'any' }, 'key weight text': { keys: { [K('a').pub]: '1' }, reach: 1, to: 'any' }, 'key weight true': { keys: { [K('a').pub]: true }, reach: 1, to: 'any' },
    'empty key text': { keys: { '': 1 }, reach: 1, to: 'any' }, 'keys is an array': { keys: [K('a').pub], reach: 1, to: 'any' }, 'keys is text': { keys: K('a').pub, reach: 1, to: 'any' },
    'holder 0': { holder: 0, reach: 1, to: 'any' }, 'holder 2^31': { holder: 2147483648, reach: 1, to: 'any' }, 'holder text': { holder: '1', reach: 1, to: 'any' }, 'holder true': { holder: true, reach: 1, to: 'any' }, 'holder as keys': { keys: { holder: 1 }, holder: 0, reach: 1, to: 'any' },
    'fact id not hex': { keys: WK, facts: { zz: { [K('lab').pub]: 1 } }, reach: 1, to: 'any' }, 'fact id short': { keys: WK, facts: { ['a'.repeat(63)]: { [K('lab').pub]: 1 } }, reach: 1, to: 'any' }, 'fact id capitals': { keys: WK, facts: { ['A'.repeat(64)]: { [K('lab').pub]: 1 } }, reach: 1, to: 'any' },
    'fact id a promise id': { keys: WK, facts: { [FID + '/0']: { [K('lab').pub]: 1 } }, reach: 1, to: 'any' }, 'fact weight 0': { keys: WK, facts: { [FID]: { [K('lab').pub]: 0 } }, reach: 1, to: 'any' }, 'fact weight 2^31': { keys: WK, facts: { [FID]: { [K('lab').pub]: 2147483648 } }, reach: 1, to: 'any' },
    'fact key empty': { keys: WK, facts: { [FID]: { '': 1 } }, reach: 1, to: 'any' }, 'fact is a list': { keys: WK, facts: { [FID]: [K('lab').pub] }, reach: 1, to: 'any' }, 'facts is a list': { keys: WK, facts: [FID], reach: 1, to: 'any' }, 'fact weight text': { keys: WK, facts: { [FID]: { [K('lab').pub]: '1' } }, reach: 1, to: 'any' },
    'a way that is no object': 5, 'a way that is a list': [], 'a way that is text': 'x', 'an empty way': {},
  })) assert.deepEqual(takeVia(E, w, bad), BR(1), name);
  assert.equal(takeVia(E, w, { keys: { [K('a').pub]: 2147483647 }, reach: 2147483647, to: 'any' }).answer, 'stands');           // the top weight and reach are fine
  assert.equal(takeVia(E, w, { keys: WK, facts: { [FID]: { [K('lab').pub]: 2147483647 } }, reach: 2147483647, to: 'any' }).answer, 'lacks yeses');   // a fact of the top weight: fine, and not met
});
t('ways: `holder` is a weight in a way of the terms only: in a holder show or an issuer show it breaks rule 1, and facts are no part of an issuer way', E => {
  const w = new B(), HL = list({ holder: 1, reach: 1, to: 'any' }), r = mkp(w, ALONE, '5', { holder: HL });
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: r, h: 0 }], make: [], says: U(), yes: ['h'] }).id), BR(1));                          // a holder show whose way has holder
  assert.deepEqual(V(w, E).move(w.move({ make: [{ value: '1', issuer: HL, holder: own('h'), terms: ALONE }], yes: [] }).id), BR(1));   // an issuer show whose way has holder
  const IF = list(way({ a: 1, [Fk]: 1 }, 1)); assert.deepEqual(V(w, E).move(w.move({ make: [{ value: '1', issuer: IF, holder: own('h'), terms: ALONE }], yes: ['a'] }).id), BR(1));   // facts in an issuer show
  const HF = list(way({ h: 1, [Fk]: 1 }, 1)), s = mkp(w, ALONE, '5', { holder: HF });                                              // facts in a holder way: fine
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: s, h: 0 }], make: [], says: U(), yes: ['h'] }).id), { answer: 'stands' });
  const TH = list(way({ holder: 1, a: 1 }, 1)), q = mkp(w, TH, '5', { issuer: own('bank') });                                       // holder in a way of the terms, no holder show: unsaid, a alone reaches
  assert.equal(V(w, E).move(w.move({ take: [{ ref: q, t: 0 }], make: [], says: U(), yes: ['a'] }).id).answer, 'stands');
  lacks(V(w, E).move(w.move({ take: [{ ref: q, t: 0 }], make: [], says: U(), yes: ['h'] }).id), 'terms:' + q.id);
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: mkp(w, list(way({ a: 1 }, 1)), '5'), t: 0, h: 0 }], make: [], says: U(), yes: ['a'] }).id), BR(3));   // a holder show where the terms way has no holder
});
// ---- from, merges and the fence
t('from: one promise from two takes made by two moves, in full, through fences with a none to one holder, two outputs (story 5)', E => {
  const w = new B(), Leo = own('leo'), BL = list(way({ phone: 1 }, 1), way({ sam: 1, ola: 1, dee: 1, clock: 1 }, 4, [Leo, 'none'])), mk = v => w.move({ make: [{ value: v, issuer: own('bea'), holder: BL, terms: ALONE }], yes: ['bea'] }).ps[0];
  const a = mk('100'), b = mk('60'), take = [{ ref: a, h: 1 }, { ref: b, h: 1 }], y = ['sam', 'ola', 'dee', 'clock'];
  const one = w.move({ take, make: [{ value: '100', carry: a, from: a, holder: Leo }, { value: '60', carry: b, from: b, holder: Leo }], yes: y }); assert.equal(V(w, E).move(one.id).answer, 'stands');
  assert.deepEqual(V(w, E).promise(one.id + '/0', 9), { rung: 'no taker', conflicts: [] });
  assert.deepEqual(V(w, E).promise(one.id + '/0', 1), { rung: 'past the bound' });   // the move and the move of a
  assert.deepEqual(V(w, E).promise(one.id + '/0', 2), { rung: 'no taker', conflicts: [] });
  assert.equal(V(w, E).move(w.move({ take, make: [{ value: '160', draw: [[a, '100'], [b, '60']], holder: Leo }], yes: y }).id).answer, 'stands');   // merged: a none lets it
  assert.equal(V(w, E).move(w.move({ take, make: [{ value: '150', draw: [[a, '100'], [b, '50']], holder: Leo }], yes: y }).id).answer, 'stands');   // a none: the rest of b ends
  assert.deepEqual(V(w, E).move(w.move({ take, make: [{ value: '170', draw: [[a, '100'], [b, '70']], holder: Leo }], yes: y }).id), BR(5));   // more than b has
  assert.deepEqual(V(w, E).move(w.move({ take, make: [{ value: '160', draw: [[a, '100'], [b, '60']], holder: own('eve') }], yes: y }).id), BR(6));   // not to Leo
  assert.deepEqual(V(w, E).move(w.move({ take, make: [{ value: '161', draw: [[a, '100'], [b, '60']], holder: Leo }], yes: y }).id), BR(5));   // the amount is the sum
  const r = V(w, E).promise(a.id, 9); assert.equal(r.rung, 'taken twice'); assert.equal(r.takers.length, 3);   // every standing move that takes a
  const w2 = new B(), BL2 = list(way({ phone: 1 }, 1), way({ sam: 1, ola: 1, dee: 1, clock: 1 }, 4, [Leo])), mk2 = v => w2.move({ make: [{ value: v, issuer: own('bea'), holder: BL2, terms: ALONE }], yes: ['bea'] }).ps[0];
  const a2 = mk2('100'), b2 = mk2('60'), take2 = [{ ref: a2, h: 1 }, { ref: b2, h: 1 }];                                            // the same fence with no none
  assert.equal(V(w2, E).move(w2.move({ take: take2, make: [{ value: '100', carry: a2, from: a2, holder: Leo }, { value: '60', carry: b2, from: b2, holder: Leo }], yes: y }).id).answer, 'stands');
  assert.deepEqual(V(w2, E).move(w2.move({ take: take2, make: [{ value: '160', draw: [[a2, '100'], [b2, '60']], holder: Leo }], yes: y }).id), BR(6));   // no merge
  assert.deepEqual(V(w2, E).move(w2.move({ take: take2, make: [{ value: '150', draw: [[a2, '100'], [b2, '50']], holder: Leo }], yes: y }).id), BR(6));   // all of b must be drawn
});
t('from: each fence applies to every promise drawn from its take, and to none other', E => {
  for (const none of [false, true]) {
    const w = new B(), X = own('x'), Y = own('y'), nn = to => none ? [to, 'none'] : [to], T1 = list(way({ f: 1 }, 1, nn(X))), T2 = list(way({ f: 1 }, 1, nn(Y))), mk = (T, v = '10') => w.move({ make: [{ value: v, issuer: own('a'), holder: own('h'), terms: T }], yes: ['a'] }).ps[0];
    const a = mk(T1), b = mk(T2), take = [{ ref: a }, { ref: b }];
    assert.deepEqual(V(w, E).move(w.move({ take, make: [{ value: '10', draw: [[a, '5'], [b, '5']], holder: X }], yes: ['f'] }).id), BR(5), 'unlike terms: rule 5 before 6');
    const c = mk(T1, '11'), d = mk(T1, '12'), take2 = [{ ref: c }, { ref: d }];
    const two = (hc, hd, vc = '5', vd = '5') => V(w, E).move(w.move({ take: take2, make: [{ value: vc, draw: [[c, vc]], holder: hc }, { value: vd, draw: [[d, vd]], holder: hd }], yes: ['f'] }).id);
    if (none) {
      assert.equal(V(w, E).move(w.move({ take: take2, make: [{ value: '10', draw: [[c, '5'], [d, '5']], holder: X }], yes: ['f'] }).id).answer, 'stands');
      assert.deepEqual(V(w, E).move(w.move({ take: take2, make: [{ value: '10', draw: [[c, '5'], [d, '5']], holder: Y }], yes: ['f'] }).id), BR(6));
      assert.equal(two(X, X).answer, 'stands'); assert.deepEqual(two(X, Y), BR(6)); assert.deepEqual(two(Y, X), BR(6));
    } else {
      assert.deepEqual(V(w, E).move(w.move({ take: take2, make: [{ value: '10', draw: [[c, '5'], [d, '5']], holder: X }], yes: ['f'] }).id), BR(6));   // a merge, and no part of c or d is left
      assert.deepEqual(two(X, X), BR(6));                                                                                                   // 5 of 11 and 5 of 12: not all drawn
      assert.equal(two(X, X, '11', '12').answer, 'stands'); assert.deepEqual(two(X, Y, '11', '12'), BR(6)); assert.deepEqual(two(Y, X, '11', '12'), BR(6));
    }
  }
});
t('from: a promise drawn from takes with a fence with no none and one with, or one open, is rule 6 where any take has none of it; with a none in both, it stands', E => {
  const w = new B(), X = own('x'), mkT = to => list(way({ f: 1 }, 1, to)), mk = (T, v) => w.move({ make: [{ value: v, issuer: own('a'), holder: own('h'), terms: T }], yes: ['a'] }).ps[0];
  const draw = (p, q) => V(w, E).move(w.move({ take: [{ ref: p, t: 0 }, { ref: q, t: 0 }], make: [{ value: '10', draw: [[p, '5'], [q, '5']], holder: X }], yes: ['f'] }).id);
  const N = mkT([X, 'none']), N2 = mkT([X, 'none']), C = mkT([X]);
  assert.equal(draw(mk(N, '10'), mk(N, '11')).answer, 'stands');                                                                          // both have a none
  assert.deepEqual(draw(mk(C, '10'), mk(C, '11')), BR(6));                                                                                  // neither
  assert.equal(N.root, N2.root);
  const OP = mkT('any');
  assert.equal(draw(mk(OP, '10'), mk(OP, '11')).answer, 'stands');                                                                          // open: binds nothing
  // different terms are rule 5 before any fence: use one list for both takes, and fence the holder ways differently
  const HN = list(way({ g: 1 }, 1, [X, 'none'])), HC = list(way({ g: 1 }, 1, [X])), HO = list(way({ g: 1 }, 1)), hp = (H, v) => w.move({ make: [{ value: v, issuer: own('a'), holder: H, terms: ALONE }], yes: ['a'] }).ps[0];
  const dh = (p, q, yes = ['g']) => V(w, E).move(w.move({ take: [{ ref: p, t: 0, h: 0 }, { ref: q, t: 0, h: 0 }], make: [{ value: '10', draw: [[p, '5'], [q, '5']], holder: X }], yes }).id);
  assert.equal(dh(hp(HN, '10'), hp(HN, '11')).answer, 'stands'); assert.deepEqual(dh(hp(HC, '10'), hp(HC, '11')), BR(6)); assert.equal(dh(hp(HO, '10'), hp(HO, '11')).answer, 'stands');   // the holder way is a fence as well
  const mixed = V(w, E).move(w.move({ take: [{ ref: hp(HN, '10'), t: 0, h: 0 }, { ref: hp(HN, '12'), t: 0, h: 0 }], make: [{ value: '10', draw: [[hp(HN, '10'), '5']], holder: X }], yes: ['g'] }).id);   // a draw from a take that is not a take of the move: rule 5
  assert.deepEqual(mixed, BR(5));
});
t('from: a promise from takes of unlike unit or issuer is rule 5; the walk reaches every take it draws from, and a conflict behind either shows', E => {
  const w = new B(), mk = o => w.move({ make: [{ value: o.v ?? '10', issuer: o.issuer ?? own('a'), holder: own('h'), terms: ALONE, unit: o.unit }], yes: ['a', 'z'] }).ps[0], a = mk({}), b = mk({ v: '11' }), u = mk({ unit: 'EUR' }), z = mk({ issuer: own('z') });
  for (const o of [u, z]) assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: a, h: 0 }, { ref: o, h: 0 }], make: [{ value: '10', draw: [[a, '5'], [o, '5']], holder: own('c') }], yes: ['h'] }).id), BR(5));
  const m = w.move({ take: [{ ref: a, h: 0 }, { ref: b, h: 0 }], make: [{ value: '10', draw: [[a, '5'], [b, '5']], holder: own('c') }], yes: ['h'] }), p = m.id + '/0';
  assert.deepEqual(V(w, E).promise(p, 9), { rung: 'no taker', conflicts: [] });
  w.move({ take: [{ ref: b, h: 0 }], make: [], yes: ['h'] }); const twice = w.move({ take: [{ ref: b, h: 0 }], make: [{ value: '10', carry: b, holder: own('d') }], yes: ['h'] });
  const r = V(w, E).promise(p, 9); assert.equal(r.rung, 'no taker'); assert.deepEqual(r.conflicts.map(c => c.promise), [b.id]); assert.deepEqual(r.conflicts[0].keys, [K('h').pub]);
  assert.deepEqual(V(w, E).promise(p, 2), { rung: 'past the bound' });
  void twice;
});
t('from: a `from` of the move names takes of the move and a positive amount of each; a take drawn on by all its promises at most its amount', E => {
  const w = new B(), a = mkp(w, ALONE, '10'), b = mkp(w, ALONE, '4'), outside = mkp(w, ALONE, '3'), tk = [{ ref: a, h: 0 }, { ref: b, h: 0 }];
  const mv = (make, take = tk) => V(w, E).move(w.move({ take, make, yes: ['h'] }).id);
  assert.equal(mv([{ value: '10', carry: a, from: a, holder: own('c') }]).answer, 'stands');                                       // b is taken and not drawn: ALONE has `any`
  assert.equal(mv([{ value: '6', carry: a, from: a, holder: own('c') }, { value: '4', carry: a, from: a, holder: own('d') }]).answer, 'stands');
  assert.deepEqual(mv([{ value: '6', carry: a, from: a, holder: own('c') }, { value: '5', carry: a, from: a, holder: own('d') }]), BR(5));   // 11 drawn of 10
  assert.deepEqual(mv([{ value: '5', draw: [[outside, '5']], holder: own('c') }]), BR(5));                                         // not a take of this move
  assert.deepEqual(mv([{ value: '5', draw: [[a, '5']], holder: own('c') }], [{ ref: b, h: 0 }]), BR(5));
  assert.equal(mv([{ value: '9', draw: [[a, '5'], [b, '4']], holder: own('c') }], tk).answer, 'stands');                          // drawn from two takes of the move
  for (const bad of [{}, [], 'x', 5, { [a.id]: '0' }, { [a.id]: 5 }, { zz: '1' }, { [a.id + '0']: '1' }, { [a.id]: '1', [b.id]: '0' }]) assert.deepEqual(V(w, E).move(w.move({ take: tk, make: [{ value: '1', carry: a, holder: own('c') }], yes: ['h'], mod: m => { m.makes[0].from = bad; } }).id), BR(1), JSON.stringify(bad));
});
t('fence: `self` is the take\'s holder; each take of a move is judged on its own holder, and a list equal to the holder stands beside self', E => {
  const w = new B(), FTS = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, ['self', 'none'])), r = mkp(w, FTS, '20', { holder: own('h0') });
  const cut = w.move({ take: [{ ref: r, t: 0, h: 0 }], make: [{ value: '10', carry: r, holder: own('h1') }, { value: '10', carry: r, holder: own('h2') }], yes: ['h0'] }), [a, b] = cut.ps;
  const one = w.move({ take: [{ ref: a, t: 1 }, { ref: b, t: 1 }], make: [{ value: '20', draw: [[a, '10'], [b, '10']], holder: own('h1') }], yes: ['f'] });
  assert.deepEqual(V(w, E).move(one.id), BR(6));                                                                                          // none lets a merge be, but h1 is not b's holder: `self` is the holder of each take
  const cut2 = w.move({ take: [{ ref: r, t: 0, h: 0 }], make: [{ value: '10', carry: r, holder: own('h1') }, { value: '10', carry: r, holder: own('h1') }], yes: ['h0'], says: 'again' }), [c1, c2] = cut2.ps;
  assert.equal(V(w, E).move(w.move({ take: [{ ref: c1, t: 1 }, { ref: c2, t: 1 }], make: [{ value: '20', draw: [[c1, '10'], [c2, '10']], holder: own('h1') }], yes: ['f'] }).id).answer, 'stands');   // both takes held by h1
  const two = w.move({ take: [{ ref: a, t: 1 }, { ref: b, t: 1 }], make: [{ value: '10', carry: a, from: a, holder: own('h1') }, { value: '10', carry: b, from: b, holder: own('h2') }], yes: ['f'] });
  assert.equal(V(w, E).move(two.id).answer, 'stands');                                                                                   // each to its own holder
  const swap = w.move({ take: [{ ref: a, t: 1 }, { ref: b, t: 1 }], make: [{ value: '10', carry: a, from: a, holder: own('h2') }, { value: '10', carry: b, from: b, holder: own('h1') }], yes: ['f'] });
  assert.deepEqual(V(w, E).move(swap.id), BR(6));                                                                                        // a goes to b's holder: not self
  const far = w.move({ take: [{ ref: a, t: 1 }], make: [{ value: '10', carry: a, from: a, holder: own('h3') }], yes: ['f'] }); assert.deepEqual(V(w, E).move(far.id), BR(6));
  const lit = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, ['self', own('h0')])), r2 = mkp(w, lit, '20', { holder: own('h0') });
  assert.equal(V(w, E).move(whole(w, r2, 1, own('h0'), ['f']).id).answer, 'stands');
  assert.deepEqual(V(w, E).move(whole(w, r2, 1, own('h1'), ['f']).id), BR(6));
});
const whole = (w, p, t, holder, yes) => w.move({ take: [{ ref: p, t }], make: [{ value: p.p.amount.value, carry: p, from: p, holder }], yes });
// ---- terms are fixed for a promise's life
const T3 = list(way({ holder: 1 }, 1), way({ jo: 1 }, 1, ['self', 'none']), way({ q: 1 }, 1));
const j3 = (w, o = {}) => w.move({ make: [{ value: o.v ?? '100', issuer: own('a'), holder: own('h'), terms: o.terms ?? T3 }], yes: ['a'] }).ps[0];
// ---- a move of another core is refused and spoils nothing
t('refused: a move of another core takes and makes nothing for her', E => {
  const w = new B(), p = w.move({ make: [{ value: '10', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0];
  const un = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '10', carry: p, from: p, holder: own('x') }, { value: '3', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['b', 'a'], mod: m => { m.type = 'move2'; } });
  const mine = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '10', carry: p, from: p, holder: own('c') }], yes: ['b'] });
  assert.deepEqual(V(w, E).move(un.id), { answer: 'missing' });
  assert.deepEqual(V(w, E).promise(p.id, 9), { rung: 'taken', takers: [mine.id], conflicts: [] });                   // never taken twice by the refused move
  assert.deepEqual(V(w, E).promise(mine.id + '/0', 9), { rung: 'no taker', conflicts: [] });
  const user = w.move({ take: [{ ref: un.ps[0], h: 0 }], make: [], yes: ['x'] });
  assert.deepEqual(V(w, E).move(user.id).makers, [un.id]); assert.equal(V(w, E).move(user.id).answer, 'lacks makers');
  assert.deepEqual(V(w, E).promise(un.id + '/0', 9), { rung: 'incomplete', incomplete: [un.id] }); assert.deepEqual(V(w, E).promise(un.id + '/1', 9), { rung: 'incomplete', incomplete: [un.id] });
  assert.equal(V(w, E).move(mine.id).answer, 'stands'); assert.equal(V(w, E).refused, 1);
});
// ---- a promise made fresh has no past
t('fresh: a holder and the issuer together take a promise and make it fresh, and the walk past it is nothing', E => {
  const w = new B(), BYK = own('a'), p0 = w.move({ make: [{ value: '3', issuer: BYK, holder: own('h0'), terms: ALONE }], yes: ['a'] }).ps[0]; let cur = p0;
  for (let i = 1; i <= 6; i++) cur = w.move({ take: [{ ref: cur, h: 0 }], make: [{ value: '3', carry: cur, holder: own('h' + i) }], yes: ['h' + (i - 1)] }).ps[0];
  assert.equal(V(w, E).promise(cur.id, 3).rung, 'past the bound');
  const alone = w.move({ take: [{ ref: cur, h: 0 }], make: [{ value: '3', issuer: BYK, holder: own('h7'), terms: ALONE }], yes: ['h6'] }); assert.deepEqual(V(w, E).move(alone.id).ways, ['issuer:0']);
  const both = w.move({ take: [{ ref: cur, h: 0 }], make: [{ value: '3', issuer: BYK, holder: own('h7'), terms: ALONE }], yes: ['h6', 'a'] }); assert.equal(V(w, E).move(both.id).answer, 'stands');
  assert.deepEqual(V(w, E).promise(both.id + '/0', 1), { rung: 'no taker', conflicts: [] });
});
// ---- unclear points: what a reader could read two ways
t('answers: the id is of the move alone; a holder show not met is listed though the terms way is met; a reading answers keys', E => {
  const w = new B(), HW = list(way({ h: 1 }, 1)), T = list(way({ holder: 1, a: 1 }, 1)), p = w.move({ make: [{ value: '5', issuer: own('bank'), holder: HW, terms: T }], yes: ['bank'] }).ps[0];
  const m = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [], yes: ['a'] }), a = V(w, E).move(m.id);
  assert.deepEqual(a.ways, ['holder:' + p.id]);                                                                         // terms met by `a`, the holder show open but not met
  const withMore = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [], yes: ['a', 'h', 'eve'] }); assert.equal(withMore.id, m.id); assert.equal(V(w, E).move(m.id).answer, 'stands');   // more yeses, the same id
  const rd = w.move({ make: [], yes: ['a'] }), r = V(w, E).move(rd.id); assert.deepEqual(r, { answer: 'stands', keys: [K('a').pub] });
  assert.equal(E.view([canon(rd.mv), canon(rd.mv), canon(yesOf(rd.id, 'a'))]).ids().length, 1);   // a repeated block is read once
});
t('answers: rule 2 comes before lacks makers, and a block of 32 levels is read while 33 is refused', E => {
  const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0], bad = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: m => { m.extra = 1; } });
  const ghostMaker = { id: 'f'.repeat(64) + '/0', p: p.p, root: 'f' }, both = w.move({ take: [{ ref: ghostMaker }, { ref: bad.ps[0], h: 0 }, { ref: p, h: 0 }], make: [], yes: ['b'] }); assert.deepEqual(V(w, E).move(both.id), BR(2));
  const nest = n => '['.repeat(n) + ']'.repeat(n), blk = k => canon({ type: 'move', zz: JSON.parse(nest(k)) });
  assert.equal(E.view([blk(31)]).refused, 0);                                                                           // `{` move, then 31 arrays: 32
  assert.equal(E.view([blk(32)]).refused, 1);
  assert.deepEqual(E.view([blk(31)]).move(sha256hex(blk(31))), BR(1));                                                  // read, and of the wrong shape
});
// ---- tests added after the mutation audit found the gaps (each names the mutant it was written for)
t('audit: takes drawn into one promise must be alike in issuer, whichever is drawn first, and in terms (the lists, by ways and root)', E => {
  const w = new B(), mk = (v, issuer, terms = ALONE) => w.move({ make: [{ value: v, issuer, holder: own('h'), terms }], yes: ['a', 'z'] }).ps[0];
  const a = mk('10', own('a')), z = mk('11', own('z'));
  for (const [x, y] of [[a, z], [z, a]]) assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: x, h: 0 }, { ref: y, h: 0 }], make: [{ value: '10', draw: [[x, '5'], [y, '5']], holder: own('c') }], yes: ['h'] }).id), BR(5));
  const T = list(way({ holder: 1 }, 1), way({ jo: 1 }, 1)), T2 = list(way({ holder: 1 }, 1), way({ jo: 1 }, 1), way({ q: 1 }, 1));
  const p = mk('10', own('a'), T), q = mk('11', own('a'), T2), p2 = mk('12', own('a'), T);
  for (const [x, y] of [[p, q], [q, p]]) assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: x, t: 1 }, { ref: y, t: 1 }], make: [{ value: '10', draw: [[x, '5'], [y, '5']], holder: own('c') }], yes: ['jo'] }).id), BR(5));   // unlike terms
  assert.equal(V(w, E).move(w.move({ take: [{ ref: p, t: 1 }, { ref: p2, t: 1 }], make: [{ value: '10', draw: [[p, '5'], [p2, '5']], holder: own('c') }], yes: ['jo'] }).id).answer, 'stands');   // the same list, two promises
});
t('audit: a carry on whose terms are not its takes\' is rule 5, a `from` of over 40 digits or with a trailing zero is rule 1, and an extra key in a promise or a way is rule 1', E => {
  const w = new B(), p = w.move({ make: [{ value: '10', issuer: own('a'), holder: own('h'), terms: T3 }], yes: ['a'] }).ps[0];
  const mk = mod => w.move({ take: [{ ref: p, t: 1 }], make: [{ value: '10', carry: p, from: p, holder: own('h') }], yes: ['jo'], mod });
  assert.equal(V(w, E).move(mk().id).answer, 'stands');
  assert.deepEqual(V(w, E).move(mk(m => { m.makes[0].terms = { ways: 2, root: '1'.repeat(64) }; }).id), BR(5));
  assert.deepEqual(V(w, E).move(mk(m => { m.makes[0].terms = ALONE; }).id), BR(5));   // other terms: terms are fixed for a promise's life
  assert.deepEqual(V(w, E).move(mk(m => { m.makes[0].issuer = own('z'); }).id), BR(5));   // another issuer
  assert.deepEqual(V(w, E).move(mk(m => { m.makes[0].from = { [p.id]: '10.' + '0'.repeat(40) }; }).id), BR(1));
  assert.deepEqual(V(w, E).move(mk(m => { m.makes[0].from = { [p.id]: '10.0' }; }).id), BR(1));   // a trailing zero is no spelling, in `from` as in an amount
  const p2 = w.move({ make: [{ value: '1'.repeat(40), issuer: own('a'), holder: own('h'), terms: T3 }], yes: ['a'] }).ps[0];   // 40 digits is the limit, in `from` too
  const mk2 = from => w.move({ take: [{ ref: p2, t: 1 }], make: [{ value: '1'.repeat(40), carry: p2, from: p2, holder: own('h') }], yes: ['jo'], mod: m => { if (from) m.makes[0].from = { [p2.id]: from }; } });
  assert.equal(V(w, E).move(mk2().id).answer, 'stands'); assert.deepEqual(V(w, E).move(mk2('1'.repeat(41)).id), BR(1)); assert.deepEqual(V(w, E).move(mk2('0.' + '1'.repeat(41)).id), BR(1));
  assert.deepEqual(V(w, E).move(mk(m => { m.makes[0].cut = [{ index: 0, proof: [], way: way({ holder: 1 }, 1) }]; }).id), BR(1));   // `cut` is no key of a promise
  assert.deepEqual(V(w, E).move(mk(m => { m.makes[0].cut = []; }).id), BR(1));
  const fresh = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: ALONE }], yes: ['a'], mod: m => { m.makes[0].cut = []; } }); assert.deepEqual(V(w, E).move(fresh.id), BR(1));
  for (const bad of [false, true, 1, 'true']) assert.deepEqual(V(w, E).move(mk(m => { m.takes[p.id].terms.way.drop = bad; }).id), BR(1), 'drop ' + JSON.stringify(bad));   // `drop` is no key of a way
  const dropShow = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: ALONE }], yes: ['a'], mod: m => { m.makes[0].show.way.drop = false; } }); assert.deepEqual(V(w, E).move(dropShow.id), BR(1));   // `drop: false` is no more allowed than `drop: true`
  for (const key of ['holder', 'terms', 'amount']) assert.deepEqual(V(w, E).move(mk(m => { delete m.makes[0][key]; }).id), BR(1), 'without ' + key);
  assert.deepEqual(V(w, E).move(mk(m => { m.makes[0].amount.extra = 1; }).id), BR(1)); assert.deepEqual(V(w, E).move(mk(m => { m.makes[0].terms = { ...m.makes[0].terms, extra: 1 }; }).id), BR(1));
});
t('audit: a fact is the lab\'s verified yes to the id: a yes that does not verify, a key of another spelling and an id in capitals are no fact', E => {
  const w = new B(), p = pot(w), forged = w.move({ make: [], yes: [], says: { forged: 1 } }), Fg = F('lab', { forged: 1 });
  const q = w.move({ make: [{ value: '5', issuer: own('bank'), holder: own('farm'), terms: list(way({ farm: 1, [Fg]: 1 }, 2)) }], yes: ['bank'] }).ps[0];
  const withBad = (sigs, o = {}) => { const m = w.move({ take: [{ ref: q, t: 0 }], cite: [forged], make: [], yes: ['farm'], says: 'bad' + (o.n ?? 0) }); for (const s of sigs) w.blocks.push(canon({ ...yesOf(forged.id, 'lab'), signature: s })); return m; };
  assert.equal(V(w, E).move(withBad(['ab'.repeat(64)]).id).answer, 'lacks yeses');           // a yes that does not verify
  assert.equal(V(w, E).move(withBad([yesOf(forged.id, 'lab').signature], { n: 1 }).id).answer, 'stands');   // and the same move once the real one is there
  const other = w.move({ take: [{ ref: q, t: 0 }], make: [], yes: ['farm'], says: 'other key' }); w.blocks.push(canon({ ...yesOf(forged.id, 'eve') }));   // eve's yes to that id: not the lab's
  assert.equal(V(w, E).move(other.id).answer, 'stands');                                       // (the lab's yes is there already)
  const w2 = new B(), q2 = w2.move({ make: [{ value: '5', issuer: own('bank'), holder: own('farm'), terms: list(way({ farm: 1, [Fg]: 1 }, 2)) }], yes: ['bank'] }).ps[0], tk = w2.move({ take: [{ ref: q2, t: 0 }], make: [], yes: ['farm'] });
  w2.blocks.push(canon(yesOf(forged.id, 'eve'))); lacks(V(w2, E).move(tk.id), 'terms:' + q2.id);
  const lk = { ...yesOf(forged.id, 'lab'), key: K('lab').pub.toUpperCase() }; w2.blocks.push(canon(lk)); lacks(V(w2, E).move(tk.id), 'terms:' + q2.id);   // a key in another spelling
  const wrongId = { ...yesOf(forged.id, 'lab'), moves: { [forged.id.toUpperCase()]: { index: 0, proof: [] } } }; assert.equal(V({ blocks: [...w2.blocks, canon(wrongId)] }, E).refused, 1);
  w2.blocks.push(canon(yesOf(forged.id, 'lab'))); assert.equal(V(w2, E).move(tk.id).answer, 'stands');
  const HT = list(way({ holder: 1, [Fk]: 1 }, 1)), h = w.move({ make: [{ value: '5', issuer: own('bank'), holder: own('farm'), terms: HT }], yes: ['bank'] }).ps[0], good = reading(w, SAYS, ['lab']);
  assert.equal(V(w, E).move(w.move({ take: [{ ref: h, t: 0, h: 0 }], make: [], yes: ['eve'] }).id).answer, 'lacks yeses');   // holder not met, the fact alone: no
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: h, t: 0 }], make: [], yes: ['eve'] }).id).ways, ['terms:' + h.id]);   // no holder show: `holder` is unsaid, and a fact alone meets nothing
  assert.equal(V(w, E).move(w.move({ take: [{ ref: h, t: 0, h: 0 }], make: [], yes: ['farm'] }).id).answer, 'stands');
  void good;
});
t('audit: a fence is checked on every promise drawn from the take, the second as the first', E => {
  const w = new B(), X = own('x'), Y = own('y'), T = list(way({ f: 1 }, 1, [X])), p = w.move({ make: [{ value: '10', issuer: own('a'), holder: own('h'), terms: T }], yes: ['a'] }).ps[0];
  for (const [i, order] of [[X, Y], [Y, X]].entries()) { const m = w.move({ take: [{ ref: p }], make: [{ value: '6', draw: [[p, '6']], holder: order[0] }, { value: '4', draw: [[p, '4']], holder: order[1] }], yes: ['f'] }); assert.deepEqual(V(w, E).move(m.id), BR(6), 'order ' + i); }
  const T2 = list(way({ f: 1 }, 1, [X, 'none'])), p2 = w.move({ make: [{ value: '10', issuer: own('a'), holder: own('h'), terms: T2 }], yes: ['a'] }).ps[0];
  for (const [i, order] of [[X, Y], [Y, X]].entries()) { const m = w.move({ take: [{ ref: p2 }], make: [{ value: '5', draw: [[p2, '5']], holder: order[0] }, { value: '4', draw: [[p2, '4']], holder: order[1] }], yes: ['f'] }); assert.deepEqual(V(w, E).move(m.id), BR(6), 'none, order ' + i); }
  const ok = w.move({ take: [{ ref: p2 }], make: [{ value: '5', draw: [[p2, '5']], holder: X }, { value: '4', draw: [[p2, '4']], holder: X }], yes: ['f'] }); assert.equal(V(w, E).move(ok.id).answer, 'stands');
});
