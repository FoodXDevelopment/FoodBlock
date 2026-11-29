// Tests of `from` and the fences (a promise draws from takes; where `to` has no "none" all of the take is drawn and nothing drawn from it draws from another take), of
// the yes (forged, batched under one signature, pruned, joined), of the signature cases (SLH-DSA), of the block types, and of the shape of a move and of its promises.
// Every test takes the engine E and reads answers in the shapes of core.md. `says` is the 64 hex hash of her words; the builder hashes any value it is given.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sign } from 'node:crypto';
import { signFresh } from '../lib/keysig.mjs';
import { B, ALONE, K, LISTS, badYes, batchYes, canon, cmp, idOf, joinYes, key, leafOf, list, merkleRoot, own, pruneYes, sha256hex, way, yesBytes, yesOf } from '../lib/build.mjs';

export const FROM_AND_FORGERIES = [];
const t = (name, fn) => FROM_AND_FORGERIES.push([name, fn]);
const V = (w, E, opts) => ({ move: i => E.view(w.blocks, opts).move(i), promise: (i, b) => E.view(w.blocks, opts).promise(i, b), ids: () => E.view(w.blocks, opts).ids(), get refused() { return E.view(w.blocks, opts).refused; } });
const stands = a => assert.equal(a.answer, 'stands', JSON.stringify(a).slice(0, 300));
const BREAKS = rule => ({ answer: 'breaks', rule });
const ref = (m, i = 0) => ({ id: m.id + '/' + i, p: m.mv.makes[i], root: m.mv.makes[i].from ? Object.keys(m.mv.makes[i].from)[0] : m.id + '/' + i });
const NOTAKER = { rung: 'no taker', conflicts: [] };
const fresh = (w, v = '5', o = {}) => w.move({ make: [{ value: v, issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], ...o });
const lacksOf = p => ({ answer: 'lacks yeses', ways: ['holder:' + p.id, 'terms:' + p.id] });   // a take of ALONE, shown with a holder of one key

// ---------- the phantom take: a move that makes a promise carrying on a take it does not have (rule 5), taken anyway. The estate is £100,000 under Bea's will, a fence to Leo with no "none".
function estate(w) {
  const Leo = own('leo'), will = way({ sam: 1, ola: 1, clock: 1 }, 3, [Leo]), BL = list(way({ phone: 1 }, 1), will);
  const e = w.move({ make: [{ value: '100000', issuer: own('bank'), holder: BL, terms: ALONE }], yes: ['bank'] }).ps[0];
  return { Leo, BL, e, yes: ['sam', 'ola', 'clock'] };
}
const phantom = (w, e, holder) => w.move({ make: [], yes: [], mod: m => { m.makes = [{ amount: { unit: 'GBP', value: '0.01' }, issuer: e.p.issuer, holder, from: { [e.id]: '0.01' }, terms: ALONE }]; } });   // breaks rule 5: no take has its root
t('world A: a phantom same root take cannot spoil what a fence with no "none" sends, and its own output is shown incomplete', E => {
  const w = new B(), { Leo, e, yes } = estate(w), fake = phantom(w, e, own('sam')), F = ref(fake);
  assert.deepEqual(V(w, E).move(fake.id), BREAKS(5));
  const spend = w.move({ take: [{ ref: e, h: 1 }, { ref: F, h: 0 }], make: [{ value: '100000', carry: e, from: e, holder: Leo }, { value: '0.01', carry: e, holder: Leo }], yes: [...yes, 'sam'] });
  stands(V(w, E).move(spend.id));
  assert.deepEqual(V(w, E).promise(spend.id + '/0', 9), NOTAKER);                                 // Leo's £100,000 follows only the estate
  assert.deepEqual(V(w, E).promise(spend.id + '/1', 9), { rung: 'incomplete', incomplete: [fake.id] });   // the phantom's own £0.01 is quarantined
  const mixed = w.move({ take: [{ ref: e, h: 1 }, { ref: F, h: 0 }], make: [{ value: '100000.01', draw: [[e, '100000'], [F, '0.01']], holder: Leo }], yes: [...yes, 'sam'] });   // one output for both is rule 6: the estate's way has no "none"
  assert.deepEqual(V(w, E).move(mixed.id), BREAKS(6));   // a take through a fence with no "none" may not be merged with another take, or a fake one destroys it
  const laundered = w.move({ take: [{ ref: e, h: 1 }, { ref: F, h: 0 }], make: [{ value: '100000.01', carry: e, from: e, holder: Leo }], yes: [...yes, 'sam'] });   // fake value labelled as the estate's
  assert.deepEqual(V(w, E).move(laundered.id), BREAKS(5));
});
t("phantom world A': a phantom made to Bea's own holder list, taken through the same fence, is its own bucket", E => {
  const w = new B(), { Leo, BL, e, yes } = estate(w), fake = phantom(w, e, BL), F = ref(fake);
  const mk = n => w.move({ take: [{ ref: e, h: 1 }, { ref: F, h: 1 }], make: n, yes });
  const spend = mk([{ value: '100000', carry: e, from: e, holder: Leo }, { value: '0.01', carry: e, from: F, holder: Leo }]);
  stands(V(w, E).move(spend.id));
  assert.deepEqual(V(w, E).promise(spend.id + '/0', 9), NOTAKER);
  assert.deepEqual(V(w, E).promise(spend.id + '/1', 9), { rung: 'incomplete', incomplete: [fake.id] });
  assert.deepEqual(V(w, E).move(mk([{ value: '100000.01', carry: e, from: e, holder: Leo }]).id), BREAKS(5));   // the estate's bucket is the estate's
  assert.deepEqual(V(w, E).move(mk([{ value: '100000', carry: e, from: e, holder: Leo }]).id), BREAKS(6));      // the fake's fence needs its own output: all of it is drawn
  assert.deepEqual(V(w, E).move(mk([{ value: '100000', carry: e, from: e, holder: Leo }, { value: '0.01', carry: e, from: F, holder: own('eve') }]).id), BREAKS(6));
});
t('world B: an unsigned same root move holds only its own output, never the estate', E => {
  const w = new B(), Leo = own('leo'), will = way({ sam: 1, ola: 1, clock: 1 }, 3, [Leo]), BL = list(way({ phone: 1 }, 1), will);
  const root = w.move({ make: [{ value: '100001', issuer: own('bank'), holder: own('x'), terms: ALONE }], yes: ['bank'] }).ps[0];
  const split = w.move({ take: [{ ref: root, h: 0 }], make: [{ value: '100000', carry: root, holder: BL }, { value: '1', carry: root, holder: own('sam') }], yes: ['x'] });
  const [estate0, psam] = split.ps, hold = w.move({ take: [{ ref: psam, h: 0 }], make: [{ value: '1', carry: psam, holder: own('sam') }], yes: [] });   // Sam never signs it
  const ransom = w.move({ take: [{ ref: estate0, h: 1 }, { ref: hold.ps[0], h: 0 }], make: [{ value: '100000', carry: root, from: estate0, holder: Leo }, { value: '1', carry: root, holder: Leo }], yes: ['sam', 'ola', 'clock'] });
  stands(V(w, E).move(ransom.id));
  assert.deepEqual(V(w, E).promise(ransom.id + '/0', 9), NOTAKER);
  assert.deepEqual(V(w, E).promise(ransom.id + '/1', 9), { rung: 'incomplete', incomplete: [hold.id] });
  w.yes(hold, 'sam'); assert.deepEqual(V(w, E).promise(ransom.id + '/1', 9), NOTAKER);          // the held £1 is released by its own signer, the £100,000 never waited
});
t("phantom world B': the unsigned move makes to Bea's list, both takes go through the same fence", E => {
  const w = new B(), Leo = own('leo'), will = way({ sam: 1, ola: 1, clock: 1 }, 3, [Leo]), BL = list(way({ phone: 1 }, 1), will);
  const root = w.move({ make: [{ value: '100001', issuer: own('bank'), holder: own('x'), terms: ALONE }], yes: ['bank'] }).ps[0];
  const split = w.move({ take: [{ ref: root, h: 0 }], make: [{ value: '100000', carry: root, holder: BL }, { value: '1', carry: root, holder: own('sam') }], yes: ['x'] });
  const [estate0, psam] = split.ps, hold = w.move({ take: [{ ref: psam, h: 0 }], make: [{ value: '1', carry: psam, holder: BL }], yes: [] });
  const mk = n => w.move({ take: [{ ref: estate0, h: 1 }, { ref: hold.ps[0], h: 1 }], make: n, yes: ['sam', 'ola', 'clock'] });
  const ransom = mk([{ value: '100000', carry: root, from: estate0, holder: Leo }, { value: '1', carry: root, from: hold.ps[0], holder: Leo }]);
  stands(V(w, E).move(ransom.id));
  assert.deepEqual(V(w, E).promise(ransom.id + '/0', 9), NOTAKER);
  assert.deepEqual(V(w, E).promise(ransom.id + '/1', 9), { rung: 'incomplete', incomplete: [hold.id] });
  assert.deepEqual(V(w, E).move(mk([{ value: '100001', carry: root, from: estate0, holder: Leo }]).id), BREAKS(5));   // more than the estate's own 100,000 drawn from it
  const one = mk([{ value: '100001', draw: [[estate0, '100000'], [hold.ps[0], '1']], holder: Leo }]); assert.deepEqual(V(w, E).move(one.id), BREAKS(6));   // one output for both is rule 6 (no "none"): the two stay two
});
t('world A2: a phantom wrapped in a move that stands (two hops) is still its own bucket', E => {
  const w = new B(), { Leo, BL, e, yes } = estate(w), fake = phantom(w, e, own('sam')), F = ref(fake);
  const hop = w.move({ take: [{ ref: F, h: 0 }], make: [{ value: '0.01', carry: e, holder: BL }], yes: ['sam'] }); stands(V(w, E).move(hop.id));
  const spend = w.move({ take: [{ ref: e, h: 1 }, { ref: ref(hop), h: 1 }], make: [{ value: '100000', carry: e, from: e, holder: Leo }, { value: '0.01', carry: e, from: ref(hop), holder: Leo }], yes });
  stands(V(w, E).move(spend.id));
  assert.deepEqual(V(w, E).promise(spend.id + '/0', 9), NOTAKER);
  assert.deepEqual(V(w, E).promise(spend.id + '/1', 9), { rung: 'incomplete', incomplete: [fake.id] });
});
t('cross root: a take of another root whose maker does not stand is no part of the estate', E => {
  const w = new B(), { Leo, e, yes } = estate(w), u = w.move({ make: [{ value: '5', issuer: own('zed'), holder: own('sam'), terms: ALONE }], yes: [] });   // lacks the yes of its issuer
  const spend = w.move({ take: [{ ref: e, h: 1 }, { ref: u.ps[0], h: 0 }], make: [{ value: '100000', carry: e, from: e, holder: Leo }, { value: '5', carry: u.ps[0], holder: Leo }], yes: [...yes, 'sam'] });
  stands(V(w, E).move(spend.id));
  assert.deepEqual(V(w, E).promise(spend.id + '/0', 9), NOTAKER);
  assert.deepEqual(V(w, E).promise(spend.id + '/1', 9), { rung: 'incomplete', incomplete: [u.id] });
});
t('two takes through a fence with no "none" become two outputs, never one, and an open key can merge the outputs afterwards', E => {
  const w = new B(), Hl = own('harry'), BL = list(way({ ai: 1, node: 1 }, 2, [Hl, 'self']), way({ phone: 1, node: 1 }, 2)), p = w.move({ make: [{ value: '150', issuer: own('bea'), holder: BL, terms: ALONE }], yes: ['bea'] }).ps[0];
  const split = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '100', carry: p, from: p, holder: BL }, { value: '50', carry: p, from: p, holder: BL }], yes: ['ai', 'node'] }), [c100, c50] = split.ps;
  stands(V(w, E).move(split.id));
  const mk = n => w.move({ take: [{ ref: c100, h: 0 }, { ref: c50, h: 0 }], make: n, yes: ['ai', 'node'] });
  assert.deepEqual(V(w, E).move(mk([{ value: '150', draw: [[c100, '100'], [c50, '50']], holder: Hl }]).id), BREAKS(6));   // one output for both takes: no "none"
  assert.deepEqual(V(w, E).move(mk([{ value: '150', carry: p, from: c100, holder: Hl }]).id), BREAKS(5));   // 150 from a take of 100
  assert.deepEqual(V(w, E).move(mk([{ value: '120', draw: [[c100, '100'], [c50, '20']], holder: Hl }]).id), BREAKS(6));   // all of c50 must come out
  const pay = mk([{ value: '100', carry: p, from: c100, holder: Hl }, { value: '50', carry: p, from: c50, holder: Hl }]); stands(V(w, E).move(pay.id));
  const merge = w.move({ take: [{ ref: pay.ps[0], h: 0 }, { ref: pay.ps[1], h: 0 }], make: [{ value: '150', carry: p, holder: own('harry2') }], yes: ['harry'] }); stands(V(w, E).move(merge.id));
});
t('batching: ten same root pieces under one will move to Leo in one move, each from its own piece', E => {
  const w = new B(), Leo = own('leo'), will = way({ sam: 1, ola: 1, clock: 1 }, 3, [Leo]), BL = list(way({ phone: 1 }, 1), will);
  const root = w.move({ make: [{ value: '100', issuer: own('bank'), holder: own('x'), terms: ALONE }], yes: ['bank'] }).ps[0];
  const cut = w.move({ take: [{ ref: root, h: 0 }], make: Array.from({ length: 10 }, () => ({ value: '10', carry: root, holder: BL })), yes: ['x'] });
  const all = w.move({ take: cut.ps.map(ref => ({ ref, h: 1 })), make: cut.ps.map(ref => ({ value: '10', carry: root, from: ref, holder: Leo })), yes: ['sam', 'ola', 'clock'] });
  stands(V(w, E).move(all.id)); for (let i = 0; i < 10; i++) assert.deepEqual(V(w, E).promise(all.id + '/' + i, 9), NOTAKER);
  assert.deepEqual(V(w, E).move(w.move({ take: cut.ps.map(ref => ({ ref, h: 1 })), make: [{ value: '100', draw: cut.ps.map(ref => [ref, '10']), holder: Leo }], yes: ['sam', 'ola', 'clock'] }).id), BREAKS(6));   // one output for ten takes through a fence with no "none"
});
t('takes under a "self" fence with different holders move in one move when each is named by a `from`, and fail closed without', E => {
  const w = new B(), sf = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, ['self'])), root = w.move({ make: [{ value: '30', issuer: own('a'), holder: own('h0'), terms: sf }], yes: ['a'] }).ps[0];
  const cut = w.move({ take: [{ ref: root, t: 0, h: 0 }], make: [0, 1, 2].map(i => ({ value: '10', carry: root, holder: own('h' + i) })), yes: ['h0'] }); stands(V(w, E).move(cut.id));   // the open way sends one piece to each holder
  const mk = (mkf, n = 3) => w.move({ take: cut.ps.slice(0, n).map(ref => ({ ref, t: 1 })), make: cut.ps.slice(0, n).map((ref, i) => mkf(ref, i)), yes: ['f'] });
  stands(V(w, E).move(mk((ref, i) => ({ value: '10', carry: root, from: ref, holder: own('h' + i) })).id));     // each piece stays with its own holder
  assert.deepEqual(V(w, E).move(mk((ref, i) => ({ value: '10', carry: root, holder: own('h' + i) })).id), BREAKS(5));   // takes through a fence with no "none" are their own buckets: an output with no `from` has no pool to come from (the builder draws all three from the first take: more than it has)
  assert.deepEqual(V(w, E).move(mk((ref, i) => ({ value: '10', carry: root, from: ref, holder: own('h' + ((i + 1) % 3)) })).id), BREAKS(6));   // a piece may not go to another's holder
});

// ---------- the fence `to`: "any", a list of holder lists, "self" and "none"
t('fence: with no "none" all of the take is drawn; a take through such a way with nothing, or only some, drawn from it breaks rule 6', E => {
  const w = new B(), Y = own('y'), F = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, [Y])), p = w.move({ make: [{ value: '10', issuer: own('a'), holder: own('b'), terms: F }], yes: ['a'] }).ps[0];
  const mk = (make, yes = ['f']) => V(w, E).move(w.move({ take: [{ ref: p, t: 1 }], make, yes }).id);
  assert.deepEqual(mk([{ value: '10', carry: p, from: p, holder: Y }]), { answer: 'stands' });
  assert.deepEqual(mk([]), BREAKS(6));                                                          // nothing drawn from the take
  assert.deepEqual(mk([{ value: '6', carry: p, from: p, holder: Y }]), BREAKS(6));              // only some of it
  assert.deepEqual(mk([{ value: '6', carry: p, from: p, holder: Y }, { value: '4', carry: p, from: p, holder: Y }]), { answer: 'stands' });   // all of it, by two promises
  assert.deepEqual(mk([{ value: '10', carry: p, from: p, holder: own('eve') }]), BREAKS(6));    // to a holder not on the list
  assert.deepEqual(mk([{ value: '6', carry: p, from: p, holder: Y }, { value: '4', carry: p, from: p, holder: own('eve') }]), BREAKS(6));   // one of two goes astray
  assert.deepEqual(mk([], []), BREAKS(6), 'a rule 6 break comes before any yes is asked');
  const open = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [], yes: ['b'] }); assert.deepEqual(V(w, E).move(open.id), { answer: 'stands' });   // the open way of the same terms may end it
});
t('fence: "none" lets a take end or be drawn in part, and the holders still must be on the list; ["none"] is met only when nothing is drawn', E => {
  const w = new B(), Y = own('y'), T = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, [Y, 'none']), way({ g: 1 }, 1, ['none']), way({ h: 1 }, 1, []));
  const p = w.move({ make: [{ value: '10', issuer: own('a'), holder: own('b'), terms: T }], yes: ['a'] }).ps[0];
  const mk = (t, make, yes) => V(w, E).move(w.move({ take: [{ ref: p, t }], make, yes }).id);
  assert.deepEqual(mk(1, [], ['f']), { answer: 'stands' });                                      // ends
  assert.deepEqual(mk(1, [{ value: '3', carry: p, from: p, holder: Y }], ['f']), { answer: 'stands' });   // partly spent
  assert.deepEqual(mk(1, [{ value: '3', carry: p, from: p, holder: own('eve') }], ['f']), BREAKS(6));       // "none" opens no other door
  assert.deepEqual(mk(2, [], ['g']), { answer: 'stands' });
  assert.deepEqual(mk(2, [{ value: '1', carry: p, from: p, holder: Y }], ['g']), BREAKS(6));    // ["none"] means it may only end
  assert.deepEqual(mk(2, [{ value: '10', carry: p, from: p, holder: Y }], ['g']), BREAKS(6));
  assert.deepEqual(mk(3, [], ['h']), BREAKS(6));                                                 // `to: []` has no "none": all of the take must be drawn, and nowhere to draw it
  assert.deepEqual(mk(3, [{ value: '10', carry: p, from: p, holder: Y }], ['h']), BREAKS(6));
  assert.deepEqual(mk(3, [{ value: '10', carry: p, from: p, holder: own('b') }], ['h']), BREAKS(6));
});
t('fence: with "none" a promise may draw from two takes (a merge), with no "none" it may not; the holder is still checked against each take', E => {
  const w = new B(), Leo = own('leo'), T = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, [Leo, 'none']), way({ g: 1 }, 1, [Leo])), mkp = v => w.move({ make: [{ value: v, issuer: own('bea'), holder: own('x'), terms: T }], yes: ['bea'] }).ps[0];
  const a = mkp('6'), b = mkp('4'), c = mkp('7'), d = mkp('3');   // one terms: way 1 has "none", way 2 has none
  const merge = (x, tx, y, ty, holder) => V(w, E).move(w.move({ take: [{ ref: x, t: tx }, { ref: y, t: ty }], make: [{ value: String(+x.p.amount.value + +y.p.amount.value), draw: [[x, x.p.amount.value], [y, y.p.amount.value]], holder }], yes: ['f', 'g'] }).id);
  assert.deepEqual(merge(a, 1, b, 1, Leo), { answer: 'stands' });
  assert.deepEqual(merge(a, 1, b, 1, own('eve')), BREAKS(6));
  assert.deepEqual(merge(c, 2, d, 2, Leo), BREAKS(6));                                           // no "none": a promise drawn from a take names another take
  assert.deepEqual(merge(a, 1, d, 2, Leo), BREAKS(6));                                           // one take of the two is enough to break it
  assert.deepEqual(merge(c, 2, b, 1, Leo), BREAKS(6));
  const alone = w.move({ take: [{ ref: c, t: 2 }, { ref: d, t: 2 }], make: [{ value: '7', carry: c, from: c, holder: Leo }, { value: '3', carry: d, from: d, holder: Leo }], yes: ['g'] }); assert.deepEqual(V(w, E).move(alone.id), { answer: 'stands' });
});
t('fence: "self" is the take\'s holder, the list on both may stand in one `to`, and a list is met only by an equal one (by its ways and root)', E => {
  const w = new B(), H = own('h'), same = list(way({ h: 1 }, 1)), other = list(way({ h: 1 }, 1), way({ z: 1 }, 1)), T = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, ['self', same]), way({ g: 1 }, 1, [other, 'none']));
  const p = w.move({ make: [{ value: '10', issuer: own('a'), holder: H, terms: T }], yes: ['a'] }).ps[0], mk = (t, h, v = '10') => V(w, E).move(w.move({ take: [{ ref: p, t }], make: [{ value: v, carry: p, from: p, holder: h }], yes: [t === 1 ? 'f' : 'g'] }).id);
  assert.deepEqual(mk(1, H), { answer: 'stands' });
  assert.deepEqual(mk(1, same), { answer: 'stands' });                                           // the same list is on the list twice over, once as "self" and once by its hash
  assert.deepEqual(mk(1, other), BREAKS(6));
  assert.deepEqual(mk(2, other, '4'), { answer: 'stands' });
  assert.deepEqual(mk(2, H, '4'), BREAKS(6)); assert.deepEqual(mk(2, same, '4'), BREAKS(6));      // "self" is not on that list
  const rep = n => { const q = w.move({ make: [{ value: '1', issuer: own('a'), holder: H, terms: list(way({ holder: 1 }, 1), way({ f: 1 }, 1, n)) }], yes: ['a'] }).ps[0]; return w.move({ take: [{ ref: q, t: 1 }], make: [], yes: ['f'] }); };
  for (const dup of [['self', 'self'], ['none', 'none'], [same, same], ['self', same, 'self']]) assert.deepEqual(V(w, E).move(rep(dup).id), BREAKS(1), JSON.stringify(dup));   // shown, so judged   // a repeated entry breaks rule 1
});
t('fence: a fresh promise draws from nothing, so no fence reaches it; a fence checks only the move\'s own sums', E => {
  const w = new B(), Y = own('y'), T = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, [Y])), p = w.move({ make: [{ value: '10', issuer: own('a'), holder: own('b'), terms: T }], yes: ['a'] }).ps[0];
  const m = w.move({ take: [{ ref: p, t: 1 }], make: [{ value: '10', carry: p, from: p, holder: Y }, { value: '99', issuer: own('f'), holder: own('eve'), terms: ALONE }], yes: ['f'] });
  assert.deepEqual(V(w, E).move(m.id), { answer: 'stands' });
  const bad = w.move({ make: [{ value: '1', issuer: list(way({ a: 1 }, 1, [Y])), holder: own('b'), terms: ALONE }], yes: ['a'] }); assert.deepEqual(V(w, E).move(bad.id), BREAKS(4));   // a fenced issuer way is never shown
  const bad2 = w.move({ make: [{ value: '1', issuer: list(way({ a: 1 }, 1, ['none'])), holder: own('b'), terms: ALONE }], yes: ['a'] }); assert.deepEqual(V(w, E).move(bad2.id), BREAKS(4));
  const bad3 = w.move({ make: [{ value: '1', issuer: list(way({ a: 1 }, 1, [])), holder: own('b'), terms: ALONE }], yes: ['a'] }); assert.deepEqual(V(w, E).move(bad3.id), BREAKS(4));
});
// ---------- the shape of `from`
t('from: a `cut` key in a promise is rule 1; `from` is an object from promise ids to decimals, and it names takes of the move', E => {
  const w = new B(), a = fresh(w, '10', { holder: 0 }).ps[0], o = fresh(w, '11').ps[0];
  const cutOnly = w.move({ make: [{ value: '1', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: m => { m.makes[0].cut = []; } });
  assert.deepEqual(V(w, E).move(cutOnly.id), BREAKS(1));
  for (const bad of [5, true, ['x'], 'zz', {}, [], a.id, { [a.id.split('/')[0]]: '10' }, { [a.id]: 10 }, { [a.id]: '0' }, { [a.id]: '1.' }, { [a.id]: ['10'] }, { [a.id.toUpperCase()]: '10' }, { [a.id + '/']: '10' }, { [a.id]: '1.0' }, { [a.id]: '010' }, { [a.id]: '1'.repeat(41) }, { [a.id]: true }]) {
    const m = w.move({ take: [{ ref: a, h: 0 }], make: [{ value: '10', carry: a, holder: own('c') }], yes: ['b'], mod: x => { x.makes[0].from = bad; } });
    assert.deepEqual(V(w, E).move(m.id), BREAKS(1), JSON.stringify(bad));
  }
  const mk = (from, value = '10', take = [{ ref: a, h: 0 }]) => w.move({ take, make: [{ value, carry: a, from, holder: own('c') }], yes: ['b'] });
  stands(V(w, E).move(mk(a).id));
  assert.deepEqual(V(w, E).move(mk(o).id), BREAKS(5));                                        // names a promise that is not taken
  assert.deepEqual(V(w, E).move(mk({ id: a.id + '0' }).id), BREAKS(1));
  const b0 = w.move({ make: [{ value: '12', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0];
  const two = (v, d) => w.move({ take: [{ ref: a, h: 0 }, { ref: b0, h: 0 }], make: [{ value: v, draw: d, holder: own('c') }], yes: ['b'] });
  stands(V(w, E).move(two('15', [[a, '5'], [b0, '10']]).id));                                   // one promise from two takes of alike promises
  assert.deepEqual(V(w, E).move(two('14', [[a, '5'], [b0, '10']]).id), BREAKS(5));           // the amount is the sum of what is drawn
  assert.deepEqual(V(w, E).move(two('21', [[a, '11'], [b0, '10']]).id), BREAKS(5));          // 11 from a take of 10
  const split = w.move({ take: [{ ref: a, h: 0 }], make: [{ value: '6', carry: a, holder: own('c') }, { value: '6', carry: a, draw: [[a, '6']], holder: own('d') }], yes: ['b'] });
  assert.deepEqual(V(w, E).move(split.id), BREAKS(5));                                        // 6 and 6 from a take of 10: the sum drawn is above it
});
t('from: each take is drawn from by amount and never lends to another; an open take need not be drawn in full', E => {
  const w = new B(), root = w.move({ make: [{ value: '8', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0];
  const sp = w.move({ take: [{ ref: root, h: 0 }], make: [{ value: '3', carry: root, holder: own('b') }, { value: '5', carry: root, holder: own('b') }], yes: ['b'] }), [A, Bq] = sp.ps;
  const mv = n => w.move({ take: [{ ref: A, h: 0 }, { ref: Bq, h: 0 }], make: n, yes: ['b'] });
  stands(V(w, E).move(mv([{ value: '3', carry: root, from: A, holder: own('c') }, { value: '5', carry: root, from: Bq, holder: own('c') }]).id));
  assert.deepEqual(V(w, E).move(mv([{ value: '4', carry: root, from: A, holder: own('c') }, { value: '4', carry: root, from: Bq, holder: own('c') }]).id), BREAKS(5));   // A has £3
  assert.deepEqual(V(w, E).move(mv([{ value: '3', carry: root, from: A, holder: own('c') }, { value: '6', carry: root, from: Bq, holder: own('c') }]).id), BREAKS(5));   // B has £5
  stands(V(w, E).move(mv([{ value: '1', carry: root, from: A, holder: own('c') }, { value: '4', carry: root, from: Bq, holder: own('c') }]).id));                      // an open take may be drawn in part
  stands(V(w, E).move(mv([{ value: '8', draw: [[A, '3'], [Bq, '5']], holder: own('c') }]).id));                                                                    // one output of both
  assert.deepEqual(V(w, E).move(mv([{ value: '3', carry: root, from: A, holder: own('c') }, { value: '5', draw: [[A, '1'], [Bq, '4']], holder: own('c') }]).id), BREAKS(5));   // A is drawn from for 4
  assert.deepEqual(V(w, E).move(mv([{ value: '5', carry: root, from: Bq, holder: own('c') }]).id), { answer: 'stands' }, 'a take drawn from by nothing is simply not used');
});
t('from: a promise that carries on has the unit, issuer and terms of every take it draws from', E => {
  const w = new B(), mk = (o = {}) => w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE, ...o }], yes: ['a'] }).ps[0];
  const a = mk(), u = mk({ unit: 'EUR' }), i = mk({ issuer: own('z') }), tt = mk({ terms: list(way({ holder: 1 }, 1), way({ k: 1 }, 1)) }), a2 = mk({ value: '6' });
  const one = (x, y) => V(w, E).move(w.move({ take: [{ ref: x, h: 0 }, { ref: y, h: 0 }], make: [{ value: String(+x.p.amount.value + +y.p.amount.value), draw: [[x, x.p.amount.value], [y, y.p.amount.value]], holder: own('c') }], yes: ['b'], mod: m => { m.makes[0].amount.unit = x.p.amount.unit; } }).id);
  assert.deepEqual(one(a, a2), { answer: 'stands' });                                            // alike takes merge
  assert.deepEqual(one(a, u), BREAKS(5)); assert.deepEqual(one(u, a), BREAKS(5));               // another unit
  assert.deepEqual(one(a, i), BREAKS(5)); assert.deepEqual(one(i, a), BREAKS(5));               // another issuer
  assert.deepEqual(one(a, tt), BREAKS(5)); assert.deepEqual(one(tt, a), BREAKS(5));             // other terms
  const wrongUnit = w.move({ take: [{ ref: a, h: 0 }], make: [{ value: '5', unit: 'EUR', carry: a, holder: own('c') }], yes: ['b'] }); assert.deepEqual(V(w, E).move(wrongUnit.id), BREAKS(5));
  const wrongIssuer = w.move({ take: [{ ref: a, h: 0 }], make: [{ value: '5', carry: a, holder: own('c') }], yes: ['b'], mod: m => { m.makes[0].issuer = i.p.issuer; } }); assert.deepEqual(V(w, E).move(wrongIssuer.id), BREAKS(5));
  const wrongTerms = w.move({ take: [{ ref: a, h: 0 }], make: [{ value: '5', carry: a, holder: own('c') }], yes: ['b'], mod: m => { m.makes[0].terms = tt.p.terms; } }); assert.deepEqual(V(w, E).move(wrongTerms.id), BREAKS(5));
  const anyHolder = w.move({ take: [{ ref: a, h: 0 }], make: [{ value: '5', carry: a, holder: list(way({ q: 1 }, 1)) }], yes: ['b'] }); assert.deepEqual(V(w, E).move(anyHolder.id), { answer: 'stands' });   // the holder is free
});
t('from: a promise walks back through the takes it draws from, and only those', E => {
  const w = new B(), root = w.move({ make: [{ value: '8', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0];
  const sp = w.move({ take: [{ ref: root, h: 0 }], make: [{ value: '3', carry: root, holder: own('b') }, { value: '5', carry: root, holder: own('b') }], yes: ['b'] }), [A, Bq] = sp.ps;
  const ghost = w.move({ make: [], yes: [], mod: m => { m.makes = [{ amount: { unit: 'GBP', value: '1' }, issuer: root.p.issuer, holder: own('b'), from: { [root.id]: '1' }, terms: ALONE }]; } });
  const mv = w.move({ take: [{ ref: A, h: 0 }, { ref: Bq, h: 0 }, { ref: ref(ghost), h: 0 }], make: [{ value: '3', carry: root, from: A, holder: own('c') }, { value: '5.5', draw: [[Bq, '5'], [ref(ghost), '0.5']], holder: own('c') }], yes: ['b'] });
  stands(V(w, E).move(mv.id));
  assert.deepEqual(V(w, E).promise(mv.id + '/0', 99), NOTAKER);                                  // from A: the ghost and B are not behind it
  assert.deepEqual(V(w, E).promise(mv.id + '/1', 99), { rung: 'incomplete', incomplete: [ghost.id] });   // from B and the ghost
  assert.equal(V(w, E).promise(mv.id + '/0', 3).rung, 'no taker'); assert.equal(V(w, E).promise(mv.id + '/0', 2).rung, 'past the bound');   // the moves behind it: mv, sp, the root's maker
});
t('promise: exactly one of `from` and `show`; a fresh promise with `from`, or a carried on one with `show`, or neither, breaks rule 1', E => {
  const w = new B(), p = fresh(w, '10').ps[0], at = mod => w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '10', carry: p, from: p, holder: own('c') }], yes: ['b'], mod });
  stands(V(w, E).move(at().id));
  assert.deepEqual(V(w, E).move(at(m => { delete m.makes[0].from; }).id), BREAKS(1));              // neither
  const freshShow = fresh(w, '1').mv.makes[0].show;
  assert.deepEqual(V(w, E).move(at(m => { m.makes[0].show = freshShow; }).id), BREAKS(1));         // both
  const f = (mod) => w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod });
  stands(V(w, E).move(f().id));
  assert.deepEqual(V(w, E).move(f(m => { delete m.makes[0].show; }).id), BREAKS(1));               // a fresh promise with no show
  assert.deepEqual(V(w, E).move(f(m => { m.makes[0].from = { [p.id]: '5' }; }).id), BREAKS(1));    // both
  assert.deepEqual(V(w, E).move(f(m => { m.makes[0].show = { index: 0, proof: [], way: m.makes[0].show.way, extra: 1 }; }).id), BREAKS(1));
  assert.deepEqual(V(w, E).move(f(m => { delete m.makes[0].show.way; }).id), BREAKS(1));
  assert.deepEqual(V(w, E).move(f(m => { delete m.makes[0].show.proof; }).id), BREAKS(1));
  assert.deepEqual(V(w, E).move(f(m => { m.makes[0].show.proof = ['A'.repeat(64)]; }).id), BREAKS(1));
  assert.deepEqual(V(w, E).move(f(m => { m.makes[0].show.index = -1; }).id), BREAKS(1));
  assert.deepEqual(V(w, E).move(f(m => { m.makes[0].show.index = 2 ** 31; }).id), BREAKS(1));
  for (const k of ['amount', 'holder', 'issuer', 'terms']) assert.deepEqual(V(w, E).move(f(m => { delete m.makes[0][k]; }).id), BREAKS(1), k);   // a promise is exactly these four and one of from or show
  assert.deepEqual(V(w, E).move(f(m => { m.makes[0].state = 1; }).id), BREAKS(1));
  assert.deepEqual(V(w, E).move(f(m => { m.makes[0].amount.extra = 1; }).id), BREAKS(1));
  assert.deepEqual(V(w, E).move(f(m => { m.makes[0].issuer.extra = 1; }).id), BREAKS(1));
  assert.deepEqual(V(w, E).move(f(m => { m.makes[0].holder.ways = '1'; }).id), BREAKS(1));
});
// ---------- forged signatures: a yes that does not verify is nothing, whichever way it is wrong
const forgeries = (id, n) => {
  const real = signFresh(n, yesBytes(id)), other = signFresh(n, yesBytes('0'.repeat(64))), wrongKey = signFresh('mallory', yesBytes(id)), noCtx = sign(null, yesBytes(id), K(n).priv).toString('hex'), ctxA = signFresh(n, yesBytes(id), Buffer.from('a'));
  return [['a signature of another move', other], ['a signature by another key', wrongKey], ['signed with no context', noCtx], ['signed with the context a', ctxA], ['one bit flipped', (real[0] === 'a' ? 'b' : 'a') + real.slice(1)], ['all zero', '0'.repeat(15712)], ['uppercase hex', real.toUpperCase()], ['text that is not hex', 'x'.repeat(15712)], ['one byte short', real.slice(2)], ['one byte long', real + '00'], ['empty', '']];
};
t('forged yeses: a take, a fresh promise and a reading are not met by a signature that does not verify, as the only yes', E => {
  const w = new B(), p = fresh(w).ps[0];
  // a move's id does not depend on its yeses, so the move is built once with none to learn its id, then again with the forged yes beside it
  const takeB = ys => w.move({ take: [{ ref: p, h: 0 }], make: [], yes: [], junk: ys.map(s => ({ key: key('b'), signature: s })) });
  for (const [what, sig] of forgeries(takeB([]).id, 'b')) { const a = V(w, E).move(takeB([sig]).id); assert.equal(a.answer, 'lacks yeses', what); assert.deepEqual(a.ways, ['holder:' + p.id, 'terms:' + p.id], what); }
  const freshA = ys => w.move({ make: [{ value: '1', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: [], junk: ys.map(s => ({ key: key('a'), signature: s })) });
  for (const [what, sig] of forgeries(freshA([]).id, 'a')) { const a = V(w, E).move(freshA([sig]).id); assert.equal(a.answer, 'lacks yeses', what); assert.deepEqual(a.ways, ['issuer:0'], what); }
  const rd = ys => w.move({ make: [], yes: [], says: 'reading', junk: ys.map(s => ({ key: key('a'), signature: s })) });
  for (const [what, sig] of forgeries(rd([]).id, 'a')) assert.deepEqual(V(w, E).move(rd([sig]).id), { answer: 'stands', keys: [] }, what);
  const good = rd([signFresh('a', yesBytes(rd([]).id))]); assert.deepEqual(V(w, E).move(good.id).keys, [key('a')]);
});
t('forged yeses as yes blocks of their own are nothing too, and a forgery beside the real yes spoils nothing', E => {
  const w = new B(), p = fresh(w).ps[0], m = w.move({ take: [{ ref: p, h: 0 }], make: [], yes: [] });
  for (const [what, sig] of forgeries(m.id, 'b')) w.blocks.push(canon(badYes(m.id, key('b'), sig)));
  assert.equal(V(w, E).refused, 0); assert.equal(V(w, E).move(m.id).answer, 'lacks yeses');
  w.yes(m, 'b'); stands(V(w, E).move(m.id)); assert.equal(V(w, E).refused, 0);
});
t('a yes block of the old shape (no type, a `move` key) is refused, and a key that is not SLH-DSA says no yes without being refused', E => {
  const w = new B(), p = fresh(w).ps[0], m = w.move({ take: [{ ref: p, h: 0 }], make: [], yes: [] }), real = yesOf(m.id, 'b');
  w.blocks.push(canon({ key: key('b'), move: m.id, signature: real.signature })); assert.equal(V(w, E).refused, 1); assert.deepEqual(V(w, E).move(m.id), lacksOf(p));
  for (const k of ['ed25519:' + key('b').slice(18), 'p256:x', 'dilithium3:abc', key('b').toUpperCase(), key('b').slice(0, -2), key('b').slice(18), key('b') + '0', 'slh-dsa-sha2-128s:' + key('b').slice(18).toUpperCase()]) w.blocks.push(canon({ ...real, key: k }));
  assert.equal(V(w, E).refused, 1, 'another key is no yes and does not break rule 1; none of them is refused'); assert.deepEqual(V(w, E).move(m.id), lacksOf(p));
  w.blocks.push(canon(real)); stands(V(w, E).move(m.id));
});
// ---------- batched yeses: one signature over many ids, a Merkle root. Only the signature binds; `moves` may be cut down or joined.
const rig = (n = 3) => { const w = new B(), ps = Array.from({ length: n }, (_, i) => fresh(w, String(i + 1)).ps[0]), ms = ps.map(p => w.move({ take: [{ ref: p, h: 0 }], make: [], yes: [] })); return { w, ps, ms }; };
const state = (w, E, ms) => ms.map(m => V(w, E).move(m.id).answer);
t('batched yes: one signature over three moves is a yes to each, and a block cut down to one covers only that one', E => {
  const { w, ps, ms } = rig(), y = batchYes('b', ms);
  assert.deepEqual(state(w, E, ms), ['lacks yeses', 'lacks yeses', 'lacks yeses']);
  w.blocks.push(canon(y)); assert.deepEqual(state(w, E, ms), ['stands', 'stands', 'stands']); assert.equal(V(w, E).refused, 0);
  for (let i = 0; i < 3; i++) { const w2 = new B(); w2.blocks = w.blocks.filter(b => !b.includes('"type":"yes"')); w2.blocks.push(canon(pruneYes(y, [ms[i]])));
    assert.deepEqual(state(w2, E, ms), ms.map((_, j) => j === i ? 'stands' : 'lacks yeses'), 'pruned to ' + i); assert.equal(V(w2, E).refused, 0); }
  const none = pruneYes(y, []); assert.deepEqual(none.moves, {}); const w3 = new B(); w3.blocks = [...w.blocks.filter(b => !b.includes('"type":"yes"')), canon(none)];
  assert.deepEqual(state(w3, E, ms), ['lacks yeses', 'lacks yeses', 'lacks yeses']); assert.equal(V(w3, E).refused, 0);   // `moves` may be empty
  void ps;
});
t('batched yes: two pruned blocks of one signature, or one joined block, give the same yeses; the order of the blocks changes nothing', E => {
  const { w, ms } = rig(4), y = batchYes('b', ms), a = pruneYes(y, [ms[0], ms[2]]), c = pruneYes(y, [ms[2], ms[3]]), base = w.blocks.slice();
  const world = bs => { const x = new B(); x.blocks = [...base, ...bs.map(canon)]; return state(x, E, ms); };
  assert.deepEqual(world([a]), ['stands', 'lacks yeses', 'stands', 'lacks yeses']);
  assert.deepEqual(world([a, c]), ['stands', 'lacks yeses', 'stands', 'stands']);
  assert.deepEqual(world([c, a]), world([a, c]));
  assert.deepEqual(world([joinYes(a, c)]), world([a, c]));
  assert.deepEqual(world([joinYes(pruneYes(y, [ms[1]]), pruneYes(y, [ms[3]]))]), ['lacks yeses', 'stands', 'lacks yeses', 'stands']);
  const x = new B(); x.blocks = [...[...base].reverse(), canon(y)]; assert.deepEqual(state(x, E, ms), ['stands', 'stands', 'stands', 'stands']);   // yeses before moves, moves in any order
});
t('batched yes: a bad proof, a proof of another leaf, a wrong index or an index out of range covers only that entry, and nothing is spoiled', E => {
  const { w, ms } = rig(5), y = batchYes('b', ms), base = w.blocks.slice(), world = mod => { const c = JSON.parse(canon(y)); mod(c); const x = new B(); x.blocks = [...base, canon(c)]; return [state(x, E, ms), V(x, E).refused]; };
  const id = i => ms[i].id, flip = h => (h[0] === 'a' ? 'b' : 'a') + h.slice(1);
  const only = (i, ref = 'lacks yeses') => ms.map((_, j) => j === i ? ref : 'stands');
  assert.deepEqual(world(c => { c.moves[id(0)].proof[0] = flip(c.moves[id(0)].proof[0]); }), [only(0), 0]);                         // a sibling that is not the sibling
  assert.deepEqual(world(c => { c.moves[id(1)].proof.pop(); }), [only(1), 0]);                                                      // a proof used up too early: it is not used up exactly
  assert.deepEqual(world(c => { c.moves[id(1)].proof.push('0'.repeat(64)); }), [only(1), 0]);                                       // or left over
  assert.deepEqual(world(c => { c.moves[id(2)].proof = []; }), [only(2), 0]);
  assert.deepEqual(world(c => { c.moves[id(3)].index = 2; }), [only(3), 0]);                                                         // another leaf's place
  assert.deepEqual(world(c => { c.moves[id(3)].index = 5; }), [only(3), 0]);                                                         // the place after the last: not below `ways`
  assert.deepEqual(world(c => { c.moves[id(3)].index = 2 ** 31 - 1; }), [only(3), 0]);                                               // a whole number, far out of range
  assert.deepEqual(world(c => { const [a, b] = [c.moves[id(0)], c.moves[id(1)]]; c.moves[id(0)] = b; c.moves[id(1)] = a; }), [['lacks yeses', 'lacks yeses', 'stands', 'stands', 'stands'], 0]);   // each id with the other's index and proof
  assert.deepEqual(world(c => { c.moves[id(4)].index = 0; }), [only(4), 0]);
  assert.deepEqual(world(c => { for (const i of [0, 1, 2, 3, 4]) c.moves[id(i)].index = 7; }), [Array(5).fill('lacks yeses'), 0]);
  for (const bad of [-1, 1.5, '0', null, 2 ** 31, true]) { const [s, r] = world(c => { c.moves[id(0)].index = bad; }); assert.equal(r, 1, JSON.stringify(bad)); assert.deepEqual(s, Array(5).fill('lacks yeses'), 'a yes of a wrong shape is refused whole: ' + JSON.stringify(bad)); }
});
t('batched yes: the signature binds the root and the number of moves; another root, another `count` or another key covers nothing, and a signature on its own root covers its ids', E => {
  const { w, ms } = rig(3), y = batchYes('b', ms), y2 = batchYes('b', [ms[0], ms[1]]), base = w.blocks.slice(), world = (...bs) => { const x = new B(); x.blocks = [...base, ...bs.map(canon)]; return [state(x, E, ms), V(x, E).refused]; };
  const none = [['lacks yeses', 'lacks yeses', 'lacks yeses'], 0];
  assert.deepEqual(world({ ...y, signature: y2.signature }), none);                               // a signature over another root
  assert.deepEqual(world({ ...y2, signature: y.signature }), none);
  assert.deepEqual(world({ ...y, count: 4 }), none);                                                // the signature was over a count of 3
  assert.deepEqual(world({ ...y, count: 2 }), none);
  assert.deepEqual(world({ ...y, root: y2.root }), none);
  assert.deepEqual(world({ ...y, key: key('a') }), none);                                          // another key's name on b's signature
  assert.deepEqual(world({ ...y, signature: forgeries(ms[0].id, 'b')[0][1] }), none);
  assert.deepEqual(world(y, { ...y, count: 4 }), [['stands', 'stands', 'stands'], 0]);              // a block that verifies is not spoiled by one that does not
  assert.deepEqual(world(y2), [['stands', 'stands', 'lacks yeses'], 0]);                           // the smaller batch is its own root
  const root1 = { ...yesOf(ms[0].id, 'b') }; assert.deepEqual(world(root1), [['stands', 'lacks yeses', 'lacks yeses'], 0]);   // a single move's yes is count 1, index 0, a proof of nothing
  assert.deepEqual(world({ ...root1, moves: { [ms[0].id]: { index: 0, proof: [] }, [ms[1].id]: { index: 0, proof: [] } } }), [['stands', 'lacks yeses', 'lacks yeses'], 0]);   // another id under a root it is not the leaf of
  for (const bad of [0, 2 ** 31, -1, 1.5, '3', null, [3]]) assert.equal(world({ ...y, count: bad })[1], 1, 'count ' + JSON.stringify(bad));   // a wrong shape is refused
  for (const bad of ['', 'A'.repeat(64), 'a'.repeat(63), 'a'.repeat(65), 5, null]) assert.equal(world({ ...y, root: bad })[1], 1, 'root ' + JSON.stringify(bad));
});
t('batched yes: a `moves` key that is not a move id, an entry of a wrong shape or a block with a missing or extra field is refused, and spoils nothing', E => {
  const { w, ms } = rig(3), y = batchYes('b', ms), base = w.blocks.slice(), M = ms[0].id, world = c => { const x = new B(); x.blocks = [...base, canon(y), canon(c)]; return [state(x, E, ms), V(x, E).refused]; };
  const ok = [['stands', 'stands', 'stands'], 1], entry = { index: 0, proof: [] };
  for (const bad of ['zz', M.toUpperCase(), M.slice(1), M + 'a', M + '/0', '', ' ' + M.slice(1)]) assert.deepEqual(world({ ...y, moves: { ...y.moves, [bad]: entry } }), ok, 'a moves key ' + JSON.stringify(bad));
  for (const bad of [null, 5, [], { index: 0 }, { proof: [] }, { index: 0, proof: [], extra: 1 }, { index: 0, proof: 'x' }, { index: 0, proof: ['A'.repeat(64)] }, { index: 0, proof: ['a'.repeat(63)] }, { index: 0, proof: [5] }, { index: '0', proof: [] }]) assert.deepEqual(world({ ...y, moves: { [M]: bad } }), ok, 'an entry ' + JSON.stringify(bad));
  for (const f of ['key', 'root', 'count', 'moves', 'signature', 'type']) { const c = { ...y }; delete c[f]; assert.deepEqual(world(c), ok, 'without ' + f); }
  assert.deepEqual(world({ ...y, extra: 1 }), ok); assert.deepEqual(world({ ...y, key: 5 }), ok); assert.deepEqual(world({ ...y, signature: 5 }), ok); assert.deepEqual(world({ ...y, moves: [] }), ok); assert.deepEqual(world({ ...y, moves: null }), ok);
  assert.deepEqual(world({ ...y, type: 'move' }), [['stands', 'stands', 'stands'], 0], 'a yes block called a move is a move of a wrong shape, not a yes');
});
t('batched yes: a yes for ids not given is kept for when they arrive; the same signature in two blocks, or two valid signatures of one key, count once', E => {
  const { w, ms } = rig(3), later = ms[2], without = w.blocks.filter(b => b !== canon(later.mv)), y = batchYes('b', ms);
  const x = new B(); x.blocks = [...without, canon(y)]; assert.deepEqual(V(x, E).move(later.id), { answer: 'missing' }); assert.deepEqual(state(x, E, ms.slice(0, 2)), ['stands', 'stands']);
  x.blocks.push(canon(later.mv)); assert.deepEqual(state(x, E, ms), ['stands', 'stands', 'stands']);                         // its move arrives after its yes
  // the same key twice is one yes: a reach of two needs two keys
  const q = w.move({ make: [{ value: '9', issuer: own('a'), holder: list(way({ b: 1, c: 1 }, 2)), terms: ALONE }], yes: ['a'] }).ps[0], m = w.move({ take: [{ ref: q, h: 0 }], make: [], yes: [] });
  const s2 = { ...yesOf(m.id, 'b'), signature: signFresh('b', yesBytes(m.id)) }, s1 = yesOf(m.id, 'b'); assert.notEqual(s1.signature, s2.signature);
  const lacks = ['holder:' + q.id, 'terms:' + q.id], at = (...bs) => { const z = new B(); z.blocks = [...w.blocks, ...bs.map(canon)]; return V(z, E).move(m.id); };
  assert.deepEqual(at(s1, s1, s1), { answer: 'lacks yeses', ways: lacks });                                                // the same block three times
  assert.deepEqual(at(s1, s2), { answer: 'lacks yeses', ways: lacks });                                                    // two randomized signatures: each its own block, the key counts once
  assert.deepEqual(at(s1, batchYes('b', [m]), batchYes('b', [m, ms[0]])), { answer: 'lacks yeses', ways: lacks });         // and in a batch
  assert.equal(at(s1, s2, yesOf(m.id, 'c')).answer, 'stands');
  assert.equal(V(x, E).refused, 0);
});
t('batched yes: junk signatures that never verify, however many, cover nothing and spoil neither a real yes nor another block', E => {
  const { w, ms } = rig(2), junk = ms.flatMap(m => Array.from({ length: 40 }, (_, i) => badYes(m.id, key('b'), (i % 2 ? 'ab' : 'cd').repeat(7856))));
  for (const j of junk) w.blocks.push(canon(j)); assert.deepEqual(state(w, E, ms), ['lacks yeses', 'lacks yeses']); assert.equal(V(w, E).refused, 0);
  w.yes(ms[0], 'b'); assert.deepEqual(state(w, E, ms), ['stands', 'lacks yeses']);
  const b = batchYes('b', ms); w.blocks.push(canon({ ...b, signature: b.signature.slice(0, -1) + (b.signature.at(-1) === '0' ? '1' : '0') })); assert.deepEqual(state(w, E, ms), ['stands', 'lacks yeses']);
  w.blocks.push(canon(b)); assert.deepEqual(state(w, E, ms), ['stands', 'stands']);
});
// ---------- the yes: SLH-DSA-SHA2-128s, the cases of conformance/signatures.json
const VEC = JSON.parse(readFileSync(new URL('../../conformance/signatures.json', import.meta.url), 'utf8'));
t(`SLH-DSA: all ${VEC.cases.length} signature cases (good, a flipped bit, a wrong key, a context, wrong lengths, not hex, a key of the wrong size, an unknown tag) verify as expected`, E => {
  for (const c of VEC.cases) assert.equal(E.verify(c.key, c.signature, Buffer.from(c.message, 'hex')), c.expect, 'case ' + c.n);
});
// ---------- block types, and the wire gaps of lone surrogates
const one = (E, m) => { const v = V({ blocks: [canon(m)] }, E); return [v.refused, v.move(idOf(m))]; };
t('type dispatch: a block whose type is not text, or is neither "move" nor "yes", or is absent, is refused; a move of a wrong shape breaks rule 1; a yes of a wrong shape is refused', E => {
  for (const m of [{ evil: 1, state: {}, type: 'not_a_move' }, { state: {}, type: 'move2' }, { type: 'Move' }, { type: 'YES' }, { type: '' }, { type: ' move' }, { type: 'move ' }, { type: 'yes2' }, { type: 'message' }, { type: 'drop' }]) assert.deepEqual(one(E, m), [1, { answer: 'missing' }], JSON.stringify(m));   // another core
  for (const m of [{}, { state: {} }, { says: 'a'.repeat(64) }, { state: {}, type: 5 }, { state: {}, type: ['move2'] }, { state: {}, type: true }, { type: { move: 1 } }, { type: ['move'] }, { type: ['yes'] }, { type: 1 }, { type: false }]) assert.deepEqual(one(E, m), [1, { answer: 'missing' }], 'no text type: ' + JSON.stringify(m));
  for (const m of [5, 'move2', 'move', [], true, [{ type: 'move' }], [{ type: 'yes' }]]) assert.deepEqual(one(E, m), [1, { answer: 'missing' }], 'not an object: ' + JSON.stringify(m));   // a block that is no object is refused
  for (const m of [{ state: {}, type: 'move' }, { type: 'move', extra: 1 }, { type: 'move', state: { rule_set: 'ab'.repeat(32) } }, { type: 'move', takes: {} }, { type: 'move', cites: [] }, { type: 'move', makes: [] }, { type: 'move', says: '' }, { type: 'move', says: 5 }, { type: 'move', makes: {} }, { type: 'move', takes: [] }, { type: 'move', cites: {} }, { type: 'move', says: {} }]) assert.deepEqual(one(E, m), [0, BREAKS(1)], JSON.stringify(m));
  const bare = { type: 'move' }; assert.deepEqual(one(E, bare), [0, { answer: 'stands', keys: [] }]);                 // a reading with no words and no yes
  for (const y of [{ type: 'yes' }, { type: 'yes', key: 'k' }, { type: 'yes', key: 'k', root: 'a'.repeat(64), count: 1, moves: {}, signature: 's', extra: 1 }, { type: 'yes', key: 5, root: 'a'.repeat(64), count: 1, moves: {}, signature: 's' }, { type: 'yes', key: 'k', root: 'a'.repeat(64), count: 1, moves: {} }, { type: 'yes', key: 'k', root: 'a'.repeat(64), count: 0, moves: {}, signature: 's' }, { type: 'yes', key: 'k', root: 'a'.repeat(64), count: 1, moves: [], signature: 's' }]) { const v = V({ blocks: [canon(y)] }, E); assert.equal(v.refused, 1, JSON.stringify(y)); assert.equal(v.ids().length, 0); }
  const good = { type: 'yes', key: 'k', root: 'a'.repeat(64), count: 1, moves: {}, signature: 's' }; assert.equal(V({ blocks: [canon(good)] }, E).refused, 0); assert.equal(V({ blocks: [canon(good)] }, E).ids().length, 0);
  const w = new B(), p = fresh(w).ps[0], m = w.move({ take: [{ ref: p, h: 0 }], make: [], yes: ['b'] });
  w.blocks.push(canon({ type: 'move2', takes: {}, makes: [1], says: 'x' }), canon({ type: 'other' }), canon({ ...JSON.parse(canon(m.mv)), type: 'ye' }), canon({ type: 'yes', key: 'x' }), canon(5), canon({}));
  assert.equal(V(w, E).refused, 6); stands(V(w, E).move(m.id));                                                                        // six refused, and a refused block spoils nothing else
  for (const dup of [0, 1, 2]) w.blocks.push(canon(m.mv)); assert.equal(V(w, E).refused, 6); stands(V(w, E).move(m.id));            // a repeated block that is read is not refused
});
t('type dispatch: a block with null anywhere in it is refused as not canonical, and so is every spelling that is not the canonical bytes', E => {
  const w = new B(), p = fresh(w).ps[0], m = w.move({ take: [{ ref: p, h: 0 }], make: [], yes: ['b'] }), base = JSON.parse(canon(m.mv));
  const nulls = [{ ...base, says: null }, { ...base, cites: null }, { ...base, makes: null }, { type: 'move', says: [null] }, { ...base, takes: { [p.id]: { terms: null } } }, { type: null }, { ...base, extra: null }];
  for (const x of nulls) { const v = V({ blocks: [canon(x)] }, E); assert.equal(v.refused, 1, canon(x).slice(0, 100)); }
  const sp = JSON.stringify(base, null, 1), rev = '{' + Object.entries(base).reverse().map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',') + '}', num = canon(base).replace('"type":"move"', '"type":"move","says":"' + 'a'.repeat(64) + '"');
  assert.equal(V({ blocks: [sp] }, E).refused, 1); assert.equal(V({ blocks: [rev] }, E).refused, 1); assert.equal(V({ blocks: [canon(base) + '\n'] }, E).refused, 1); assert.equal(V({ blocks: [canon(base)] }, E).refused, 0);
  assert.equal(V({ blocks: [num] }, E).refused, 1, 'keys out of order');
});
t('says shape: exactly 64 lowercase hex, the hash of her words; text of another spelling, a number, a list or an object breaks rule 1; absent is a reading with no words', E => {
  const w = new B(), at = says => V(w, E).move(w.move({ make: [], yes: ['a'], saysHash: says }).id), h = sha256hex('her words');
  assert.deepEqual(w.move({ make: [], yes: ['a'], says: 'her words' }).mv.says, sha256hex('"her words"'));   // the builder hashes the canonical bytes of any value
  assert.deepEqual(at(h), { answer: 'stands', keys: [key('a')] });
  assert.deepEqual(at('0'.repeat(64)), { answer: 'stands', keys: [key('a')] });
  for (const bad of [h.toUpperCase(), h.slice(1), h + '0', h.slice(0, 63) + 'g', 'g'.repeat(64), '', ' ' + h.slice(1), 'sha256:' + h, 5, 0, true, false, [h], { says: h }, [], {}, 2 ** 31]) assert.deepEqual(at(bad), BREAKS(1), JSON.stringify(bad));
  const none = w.move({ make: [], yes: ['a'] }); assert.equal(none.mv.says, undefined); assert.deepEqual(V(w, E).move(none.id), { answer: 'stands', keys: [key('a')] });   // absent: no words
  const takes = fresh(w).ps[0], mv = w.move({ take: [{ ref: takes, h: 0 }], make: [], yes: ['b'], says: { why: 'because' } }); stands(V(w, E).move(mv.id));   // a move that takes may carry words too
  assert.deepEqual(V(w, E).move(mv.id), { answer: 'stands' }, 'only a reading names keys');
  assert.notEqual(w.move({ make: [], yes: ['a'], says: 'x' }).id, w.move({ make: [], yes: ['a'], says: 'y' }).id);
});
t('flat move shape: exactly `type` and, when not empty, `takes`, `cites`, `makes` and `says`; an empty one, an extra key or a value of another type breaks rule 1', E => {
  const w = new B(), p = fresh(w, '10').ps[0], q = fresh(w, '11').ps[0], mk = mod => w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '10', carry: p, from: p, holder: own('c') }], yes: ['b'], mod });
  stands(V(w, E).move(mk().id));
  const bads = [
    ['takes empty', m => { m.takes = {}; }], ['cites empty', m => { m.cites = []; }], ['makes empty', m => { m.makes = []; }], ['says empty', m => { m.says = ''; }],
    ['an extra key', m => { m.extra = 1; }], ['an old key `state`', m => { m.state = {}; }], ['an old key `refs`', m => { m.refs = { takes: [] }; }], ['an extra key in a take', m => { m.takes[p.id].extra = 1; }],
    ['a take with no terms', m => { delete m.takes[p.id].terms; }], ['a take that is a list', m => { m.takes = [p.id]; }], ['a take value that is text', m => { m.takes[p.id] = 'x'; }], ['takes as text', m => { m.takes = 'x'; }],
    ['a takes key that is not a promise id', m => { m.takes[p.id.split('/')[0]] = m.takes[p.id]; delete m.takes[p.id]; }], ['a takes key of a move id and a leading zero', m => { m.takes[p.id.split('/')[0] + '/00'] = m.takes[p.id]; delete m.takes[p.id]; }],
    ['a takes key in capitals', m => { m.takes[p.id.toUpperCase()] = m.takes[p.id]; delete m.takes[p.id]; }], ['a takes key with a sign', m => { m.takes[p.id.split('/')[0] + '/+0'] = m.takes[p.id]; delete m.takes[p.id]; }],
    ['a takes key past 2^31', m => { m.takes[p.id.split('/')[0] + '/2147483648'] = m.takes[p.id]; delete m.takes[p.id]; }],
    ['makes as an object', m => { m.makes = {}; }], ['a make that is not an object', m => { m.makes[0] = 5; }], ['a make that is a list', m => { m.makes = [[]]; }], ['makes as text', m => { m.makes = 'x'; }],
    ['cites as text', m => { m.cites = 'x'; }], ['cites as an object', m => { m.cites = {}; }], ['a cite that is not an id', m => { m.cites = ['x']; }], ['a cite of a number', m => { m.cites = [5]; }],
    ['a cite in capitals', m => { m.cites = ['A'.repeat(64)]; }], ['a cite with a promise place of 00', m => { m.cites = ['a'.repeat(64) + '/00']; }], ['a repeated cite', m => { m.cites = ['a'.repeat(64), 'a'.repeat(64)]; }],
    ['cites not in order', m => { m.cites = ['b'.repeat(64), 'a'.repeat(64)]; }], ['a promise id before its move id', m => { m.cites = [q.id, q.id.split('/')[0]]; }], ['a short cite', m => { m.cites = ['a'.repeat(63)]; }],
    ['type of another case', m => { m.type = 'Move'; }]];
  for (const [nm, mod] of bads) { const id = idOf((() => { const c = JSON.parse(canon(mk().mv)); mod(c); return c; })()); const m = mk(mod); const a = V(w, E).move(m.id); if (nm === 'type of another case') { assert.deepEqual([V(w, E).refused >= 1, a], [true, { answer: 'missing' }], nm); continue; } assert.deepEqual(a, BREAKS(1), nm); void id; }
  // cites: plain pointers: a move id, a promise id, and an id nobody gave are all fine, in order
  const c1 = q.id.split('/')[0], ok = mk(m => { m.cites = [c1, q.id, 'f'.repeat(64), 'f'.repeat(64) + '/9'].sort(cmp); }); stands(V(w, E).move(ok.id));
  const cc = w.move({ make: [], yes: ['a'], cite: [{ id: 'f'.repeat(64) }, { id: q.id }, { id: c1 }] }); assert.deepEqual(V(w, E).move(cc.id), { answer: 'stands', keys: [key('a')] }); assert.deepEqual(cc.mv.cites, [c1, q.id, 'f'.repeat(64)].sort(cmp));
});
t('flat move shape: the way a take shows its terms is exactly {index, proof, way}, its `holder` show only when a way of the holder list is used, and a promise carries no old field', E => {
  const w = new B(), p = fresh(w, '10').ps[0], at = mod => w.move({ take: [{ ref: p, h: 0 }], make: [], yes: ['b'], mod });
  assert.deepEqual(V(w, E).move(at().id), { answer: 'stands' });
  for (const [nm, mod] of [['no holder show: the terms way has holder, so it is left unsaid and the way is judged on its other entries', m => { delete m.takes[p.id].holder; }]]) { const a = V(w, E).move(at(mod).id); assert.equal(a.answer, 'lacks yeses', nm); assert.deepEqual(a.ways, ['terms:' + p.id]); }
  for (const [nm, mod] of [['an extra key in the terms show', m => { m.takes[p.id].terms.extra = 1; }], ['an extra key in the holder show', m => { m.takes[p.id].holder.extra = 1; }], ['the terms show a list', m => { m.takes[p.id].terms = []; }], ['no index', m => { delete m.takes[p.id].terms.index; }], ['no proof', m => { delete m.takes[p.id].terms.proof; }], ['no way', m => { delete m.takes[p.id].holder.way; }], ['index as text', m => { m.takes[p.id].terms.index = '0'; }], ['proof as an object', m => { m.takes[p.id].terms.proof = {}; }], ['a proof entry in capitals', m => { m.takes[p.id].terms.proof = ['A'.repeat(64)]; }], ['a way with an extra key', m => { m.takes[p.id].terms.way.spend = true; }], ['a way with reach 0', m => { m.takes[p.id].terms.way.reach = 0; }], ['a holder show of a way with holder in it', m => { m.takes[p.id].holder.way = { reach: 1, to: 'any', holder: 1 }; }]]) assert.deepEqual(V(w, E).move(at(mod).id), BREAKS(1), nm);
});
t('a yes block is refused above 65,536 bytes, as a move block is; one at the limit is read', E => {
  const yes = n => ({ type: 'yes', key: 'k'.repeat(n), root: 'a'.repeat(64), count: 1, moves: {}, signature: 's' }), head = Buffer.byteLength(canon(yes(0)));
  const fit = canon(yes(65536 - head)), tooBig = canon(yes(65537 - head));
  assert.equal(Buffer.byteLength(fit), 65536); assert.equal(Buffer.byteLength(tooBig), 65537);
  assert.equal(E.view([fit]).refused, 0); assert.equal(E.view([tooBig]).refused, 1); assert.equal(E.view([canon(yes(100000))]).refused, 1);
  const bigSays = canon({ type: 'move', makes: [], says: 'a'.repeat(65536) }); assert.equal(E.view([bigSays]).refused, 1);
});
t('text with a lone surrogate is refused, whether it comes as a string or as bytes, and never turned into U+FFFD', E => {
  const y = k => `{"count":1,"key":${k},"moves":{},"root":"${'a'.repeat(64)}","signature":"s","type":"yes"}`, s = y('"\ud800"'), good = y('"�"');
  assert.equal(E.view([s]).refused, 1); assert.equal(E.view([s]).ids().length, 0);
  assert.equal(E.view([Buffer.from([...Buffer.from(y('"').slice(0, -1) + ''.slice(0, 0)).subarray(0, 0), ...Buffer.from('{"count":1,"key":"'), 0xed, 0xa0, 0x80, ...Buffer.from(`","moves":{},"root":"${'a'.repeat(64)}","signature":"s","type":"yes"}`)])]).refused, 1);
  assert.equal(E.view([good]).refused, 0);
  assert.equal(E.view([y('"\udc00"')]).refused, 1);
  const mv = `{"says":"\ud800","type":"move"}`; assert.equal(E.view([mv]).refused, 1); assert.equal(E.view([mv]).ids().length, 0);   // refused as bytes, before the shape: never "breaks rule 1"
});
t('takes cannot repeat or be out of order: an object with a repeated key, or keys not in ascending order, is not the canonical bytes and is refused', E => {
  const w = new B(), p = fresh(w).ps[0], q = fresh(w, '6').ps[0], m = w.move({ take: [{ ref: p, h: 0 }, { ref: q, h: 0 }], make: [], yes: ['b'] }), ents = Object.entries(m.mv.takes);
  assert.deepEqual(ents.map(e => e[0]), ents.map(e => e[0]).sort(cmp));
  const text = es => '{"takes":{' + es.map(([k2, v2]) => JSON.stringify(k2) + ':' + canon(v2)).join(',') + '},"type":"move"}';
  assert.equal(text(ents), canon(m.mv));
  const dup = text([ents[0], ents[0], ents[1]]), unsorted = text([ents[1], ents[0]]), single = text([ents[0]]);
  const refused = t => V({ blocks: [t] }, E).refused;
  assert.equal(refused(canon(m.mv)), 0); assert.equal(refused(unsorted), 1); assert.equal(refused(dup), 1);
  assert.equal(refused(text([ents[0], ents[0]])), 1); assert.equal(V(w, E).move(m.id).answer, 'stands');
  void single;
});
// ---------- worlds for the gaps a mutation audit found
t('audit gap: holder in a holder show and in an issuer show, a key that is non-ASCII, `issuer:` is the place in makes, answer order of the rules', E => {
  const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: ALONE, terms: ALONE }], yes: ['a'] }).ps[0];   // its holder list is a way with the weight `holder`
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: p, h: 0 }], make: [], yes: ['b'] }).id), BREAKS(1));                 // a holder show whose way holds `holder`
  const hb = w.move({ make: [{ value: '6', issuer: list(way({ holder: 1 }, 1)), holder: own('b'), terms: ALONE }], yes: ['a'] }); assert.deepEqual(V(w, E).move(hb.id), BREAKS(1));   // an issuer way with `holder`
  // keys are text of any spelling: a way with non-ASCII keys is hashed with its keys in UTF-8 byte order (U+FF5E before U+1F600), so its proof opens only if a reader sorts so
  const odd = list({ keys: { [key('a')]: 1, '～': 1, '\u{1f600}': 1 }, reach: 1, to: 'any' }), q = w.move({ make: [{ value: '7', issuer: own('a'), holder: own('b'), terms: odd }], yes: ['a'] }).ps[0];
  stands(V(w, E).move(w.move({ take: [{ ref: q, h: undefined }], make: [], yes: ['a'] }).id));
  // `issuer:<place>` is the place in makes: a carry on first, a fresh promise second
  const base = fresh(w, '9').ps[0];
  const two = w.move({ take: [{ ref: base, h: 0 }], make: [{ value: '9', carry: base, holder: own('c') }, { value: '1', issuer: own('z'), holder: own('c'), terms: ALONE }], yes: ['b'] });
  assert.deepEqual(V(w, E).move(two.id).ways, ['issuer:1']);
  // the rules answer in order: a maker that breaks rule 1 is rule 2 before a missing maker is "lacks makers"; 3 before 4; 5 before 6
  const bad = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: m => { m.extra = 1; } });
  const ghost = { id: 'f'.repeat(64) + '/0', p: p.p, root: 'f'.repeat(64) + '/0' };
  const both = w.move({ take: [{ ref: ghost }, { ref: bad.ps[0], h: 0 }], make: [], yes: ['b'] }); assert.deepEqual(V(w, E).move(both.id), BREAKS(2));
  const lone = w.move({ take: [{ ref: ghost }], make: [], yes: ['b'] }); assert.deepEqual(V(w, E).move(lone.id), { answer: 'lacks makers', makers: ['f'.repeat(64)] });
  const r34 = w.move({ take: [{ ref: base, h: 0 }], make: [{ value: '1', issuer: own('z'), holder: own('c'), terms: ALONE }], yes: ['b'], mod: m => { Object.values(m.takes)[0].terms.index = 1; m.makes[0].show.index = 1; } });
  assert.deepEqual(V(w, E).move(r34.id), BREAKS(3));
  const fp = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: list(way({ f: 1 }, 1, [own('c')])) }], yes: ['a'] }).ps[0];
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: fp }], make: [{ value: '6', carry: fp, from: fp, holder: own('x') }], yes: ['f'] }).id), BREAKS(5));   // more out than in and the holder is off the list: 5 and 6 both fail, the lower answers
  const lo = w.move({ take: [{ ref: fp }], make: [{ value: '5', carry: fp, from: fp, holder: own('x') }], yes: [] }); assert.deepEqual(V(w, E).move(lo.id), BREAKS(6), 'a rule 6 break comes before the yes is asked');
});
t('audit gap: shapes that are refused, one by one (empty takes, empty unit, empty keys, an empty key, a list of 0 ways, a way of no weight)', E => {
  const w = new B(), mk = mod => w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod });
  for (const [nm, mod] of [['takes empty', m => { m.takes = {}; }], ['unit empty', m => { m.makes[0].amount.unit = ''; }], ['keys empty', m => { m.makes[0].show.way.keys = {}; }], ['an empty key', m => { m.makes[0].show.way.keys[''] = 1; }], ['a list of 0 ways', m => { m.makes[0].holder.ways = 0; }],
    ['reach 0', m => { m.makes[0].show.way.reach = 0; }], ['weight 0', m => { m.makes[0].show.way.keys[key('a')] = 0; }], ['a way with no keys and no holder', m => { delete m.makes[0].show.way.keys; }], ['amount.value 0', m => { m.makes[0].amount.value = '0'; }]])
    assert.deepEqual(V(w, E).move(mk(mod).id), BREAKS(1), nm);
});
// the walk alone: the moves are judged first (asked once, so what is counted is the walk's), so the operations counted are the walk's
// An engine with no work counter is held to the clock instead: the walk alone, best of 9, in microseconds. 4 times the promises must take under 8 times as long (linear is 4, quadratic 16).
const walkOps = (E, blocks, moveIds, pid) => { const v = E.view(blocks); for (const m of moveIds) v.move(m); if (!E.ops) { let best = 1e9, a; for (let k = 0; k < 9; k++) { const t0 = performance.now(); a = E.view(blocks).promise(pid, 99999); best = Math.min(best, performance.now() - t0); } return [best * 1000, a]; } const o = E.ops(); const a = v.promise(pid, 99999); return [E.ops() - o, a]; };
const walkOk = (E, r, per, lim, fac, why) => assert.ok(E.ops ? r[2] / per < lim && r[1] / r[0] < fac && r[2] / r[1] < fac : r[2] / r[0] < 8, why);
t('walk: a fan in and a fan out reads each promise once and each move\'s pool once (the walk alone is linear in the promises)', E => {
  const fan = n => { const w = new B(), H = own('hx'), root = w.move({ make: [{ value: String(n * 10), issuer: own('a'), holder: H, terms: ALONE }], yes: ['a'] }).ps[0];
    const c = w.move({ take: [{ ref: root, h: 0 }], make: Array.from({ length: n }, () => ({ value: '10', carry: root, holder: H })), yes: ['hx'] });
    const a = w.move({ take: c.ps.map(ref => ({ ref, h: 0 })), make: Array.from({ length: n }, () => ({ value: '10', carry: root, holder: H })), yes: ['hx'] });
    const b = w.move({ take: a.ps.map(ref => ({ ref, h: 0 })), make: [{ value: String(n * 10), carry: root, holder: H }], yes: ['hx'] });
    assert.equal(E.view(w.blocks).refused, 0); /* no move is too long */ const [ops, ans] = walkOps(E, w.blocks, [c.id, a.id, b.id], b.id + '/0'); assert.equal(ans.rung, 'no taker'); return ops; };
  const r = [16, 32, 64].map(fan); walkOk(E, r, 64, 12, 2.4, 'walk ops ' + r.join(', '));
});
t('walk: a chain of double sales (every promise taken twice, then joined) is read once for each promise, never once for each path', E => {
  const layers = n => { const w = new B(), H = own('c'), mk = (ref, v, h) => w.move({ take: [{ ref, h: 0 }], make: [{ value: v, carry: ref, holder: h }], yes: ['c'] }); let q = w.move({ make: [{ value: '8', issuer: own('a'), holder: H, terms: ALONE }], yes: ['a'] }).ps[0], v = 8; const ms = [];
    for (let i = 0; i < n; i++) { const m1 = mk(q, String(v), H), m2 = mk(q, String(v), own('c2')); const m3 = w.move({ take: [{ ref: m1.ps[0], h: 0 }, { ref: m2.ps[0], h: 0 }], make: [{ value: String(2 * v), carry: q, holder: H }], yes: ['c', 'c2'] }); ms.push(m1.id, m2.id, m3.id); q = m3.ps[0]; v *= 2; }
    const [ops, ans] = walkOps(E, w.blocks, ms, q.id); assert.equal(ans.rung, 'no taker'); return ops; };
  const r = [5, 10, 20].map(layers); walkOk(E, r, 20, 60, 2.6, 'walk ops ' + r.join(', '));
});
t('walk: many routes to one promise (a long chain by `from`, many moves taking its end, one move joining them all) read it once, not once for each route', E => {
  const routes = n => { const w = new B(), H = own('c'); let q = w.move({ make: [{ value: '10', issuer: own('a'), holder: H, terms: ALONE }], yes: ['a'] }).ps[0]; const ms = [];
    for (let k = 0; k < n; k++) { const m = w.move({ take: [{ ref: q, h: 0 }], make: [{ value: '10', carry: q, from: q, holder: H }], yes: ['c'] }); ms.push(m.id); q = m.ps[0]; }
    const outs = Array.from({ length: n }, (_, i) => { const m = w.move({ take: [{ ref: q, h: 0 }], make: [{ value: '10', carry: q, from: q, holder: own('s' + i) }], yes: ['c'] }); ms.push(m.id); return m.ps[0]; });
    const j = w.move({ take: outs.map(ref => ({ ref, h: 0 })), make: [{ value: String(10 * n), carry: q, holder: H }], yes: outs.map((_, i) => 's' + i) }); ms.push(j.id);
    assert.equal(E.view(w.blocks).refused, 0); /* no move is too long */ const [ops, ans] = walkOps(E, w.blocks, ms, j.id + '/0'); assert.equal(ans.rung, 'no taker'); return ops; };
  const r = [16, 32, 64].map(routes); walkOk(E, r, 64, 14, 2.4, 'walk ops ' + r.join(', '));
});
t('reversed: a phantom that a `from` names is apart, so the output of the pool stays clean', E => {
  const w = new B(), { Leo, e } = estate(w), fake = phantom(w, e, own('sam')), F = ref(fake);
  const mv = w.move({ take: [{ ref: e, h: 0 }, { ref: F, h: 0 }], make: [{ value: '100000', carry: e, holder: Leo }, { value: '0.01', carry: e, from: F, holder: Leo }], yes: ['phone', 'sam'] });
  stands(V(w, E).move(mv.id));
  assert.deepEqual(V(w, E).promise(mv.id + '/0', 9), NOTAKER);
  assert.deepEqual(V(w, E).promise(mv.id + '/1', 9), { rung: 'incomplete', incomplete: [fake.id] });
});
t('a lone surrogate written as the six characters \\ud800 is not canonical either', E => {
  const y = k => `{"count":1,"key":"${k}","moves":{},"root":"${'a'.repeat(64)}","signature":"s","type":"yes"}`;
  assert.equal(E.view([y('\\ud800')]).refused, 1); assert.equal(E.view([y('\\ud83d\\ude00')]).refused, 1); assert.equal(E.view([y('\\u00e9')]).refused, 1); assert.equal(E.view([y('é')]).refused, 0);
});

// ---------- mutation audit: shows past the end of their list, the memo of verified yeses, a draw from a promise not taken, lists that differ only in their count of ways
t('show: an index not below the ways of its list fails, even when the proof opens to the root (the odd carry), in the terms and in the holder', E => {
  const w = new B(), T = list(way({ x: 1 }, 1), way({ y: 1 }, 1)), H = list(way({ h: 1 }, 1), way({ g: 1 }, 1));
  const P = w.move({ make: [{ value: '5', issuer: own('a'), holder: H, terms: list(way({ holder: 1, x: 1 }, 1), way({ y: 1 }, 1)) }], yes: ['a'] }).ps[0];
  const take = (t, h, mod) => w.move({ take: [{ ref: P, t, h }], make: [], yes: ['x', 'y', 'h', 'g'], mod });
  const ok1 = take(1, undefined), ok0 = take(0, 1);
  stands(V(w, E).move(ok1.id)); stands(V(w, E).move(ok0.id));
  const pid = P.id, set = (k, i) => m => { m.takes[pid][k].index = i; };
  for (const i of [3, 5, 7, 2 ** 31 - 1]) assert.deepEqual(V(w, E).move(take(1, undefined, set('terms', i)).id), BREAKS(3), 'terms index ' + i);   // way 1 of 2, opened as index 3: odd, one sibling, then the width is 1
  for (const i of [2, 4, 2 ** 31 - 1]) assert.deepEqual(V(w, E).move(take(0, 1, set('terms', i)).id), BREAKS(3), 'terms index ' + i);
  for (const i of [3, 5, 2 ** 31 - 1]) assert.deepEqual(V(w, E).move(take(0, 1, set('holder', i)).id), BREAKS(3), 'holder index ' + i);
  // a list of 2 ways whose root is the leaf of its first way alone: index 2 opens (even, no neighbour, carried up) with an empty proof, though it is not below 2 (and index 0 needs a neighbour)
  const wy = way({ x: 1 }, 1), forged = { ways: 2, root: merkleRoot([canon(wy)]) }; LISTS.set(forged.root, [wy]);
  const F1 = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: forged }], yes: ['a'] }).ps[0];
  const tk = (i, ref = F1) => w.move({ take: [{ ref, t: 0 }], make: [], yes: ['x'], mod: i === undefined ? undefined : m => { m.takes[ref.id].terms.index = i; } });
  for (const i of [0, 1, 2, 3, 4, 5, 2 ** 31 - 1]) assert.deepEqual(V(w, E).move(tk(i).id), BREAKS(3), 'forged list, index ' + i);
  const one = { ways: 1, root: merkleRoot([canon(wy)]) }, F2 = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: one }], yes: ['a'] }).ps[0];
  for (const i of [1, 2, 3]) assert.deepEqual(V(w, E).move(tk(i, F2).id), BREAKS(3), 'a list of one way, index ' + i);
  const fresh1 = (i, ways) => w.move({ make: [{ value: '5', issuer: { ways, root: forged.root }, holder: own('h'), terms: ALONE }], yes: ['x'], mod: m => { m.makes[0].show = { index: i, proof: [], way: wy }; } });
  for (const i of [0, 1, 2, 5]) assert.deepEqual(V(w, E).move(fresh1(i, 2).id), BREAKS(4), 'an issuer show, index ' + i);
});
t('yes memo: a yes that differs from a verified one in its count, its root or its key (with the same signature) is not verified', E => {
  const w = new B(), Y = 'd'.repeat(64);
  const mkp = (n, who) => w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: list(way({ [who]: 1 }, 1)) }], yes: ['a'], says: n }).ps[0];
  const Px = mkp('px', 'b'), Pb = mkp('pb', 'b'), Pc = mkp('pc', 'c');
  const take = (p, n) => w.move({ take: [{ ref: p, t: 0 }], make: [], yes: [], says: n });
  const X = take(Px, 'x'), Mb = take(Pb, 'mb'), Mc = take(Pc, 'mc');   // X is asked first, so that its yes is verified in the reader before the others are met
  const lacks = p => ({ answer: 'lacks yeses', ways: ['terms:' + p.id] });
  const asks = (blocks, ...qs) => { const v = E.view(blocks); return qs.map(([id]) => v.move(id)); };
  const world = (...ys) => [...w.blocks, ...ys.map(canon)], orders = (a, b) => [[a, b], [b, a]];
  const check = (a, b, M, P, why) => { for (const [u, v] of orders(a, b)) assert.deepEqual(asks(world(u, v), [X.id], [M.id])[1], lacks(P), why); };
  // ways: one signature over (root, count 3); the same root and signature said with count 4 opens the same proofs for index 1, and is no yes
  const big = w.constructor.batchYes('b', [X.id, Mb.id, Y]), y1 = pruneYes(big, [X.id]), y2 = { ...pruneYes(big, [Mb.id]), count: 4 };
  assert.equal(big.count, 3); assert.deepEqual(y2.moves[Mb.id].proof, big.moves[Mb.id].proof);
  check(y1, y2, Mb, Pb, 'count');
  stands(asks(world(big), [X.id], [Mb.id])[1]); stands(asks(world(y1, pruneYes(big, [Mb.id])), [X.id], [Mb.id])[1]);          // the ways that were signed: a yes
  // root: the signature over the leaf of X, said again as the root of M (the leaf of M itself), one way
  const s1 = yesOf(X.id, 'b'), s2 = { ...s1, root: leafOf(Mb.id), moves: { [Mb.id]: { index: 0, proof: [] } } };
  check(s1, s2, Mb, Pb, 'root');
  // key: the signature of b given out as the yes of c, over the same root and count
  const bc = w.constructor.batchYes('b', [X.id, Mc.id]), k1 = pruneYes(bc, [X.id]), k2 = { ...pruneYes(bc, [Mc.id]), key: K('c').pub };
  check(k1, k2, Mc, Pc, 'key');
  stands(asks(world(k1, yesOf(Mc.id, 'c')), [X.id], [Mc.id])[1]);
});
t('rule 5: a promise may draw only from takes of its move, though its amounts add up', E => {
  const w = new B(), two = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: ALONE }, { value: '2', issuer: own('a'), holder: own('h'), terms: ALONE }], yes: ['a'] }), [P, Q] = two.ps;
  const draw = (take, ...from) => w.move({ take: take.map(ref => ({ ref, h: 0 })), make: [{ value: from.reduce((s, [, v]) => s + +v, 0).toString(), draw: from, holder: own('c') }], yes: ['h'] }), drawN = (take, value, ...from) => w.move({ take: take.map(ref => ({ ref, h: 0 })), make: [{ value, draw: from, holder: own('c') }], yes: ['h'] });
  assert.deepEqual(V(w, E).move(draw([P], [P, '3'], [Q, '2']).id), BREAKS(5));        // Q is not taken, and 3 + 2 is 5
  assert.deepEqual(V(w, E).move(drawN([P], '3', [P, '3'], [Q, '2']).id), BREAKS(5));   // the amount is the sum of what is drawn from the takes alone, and Q is no take
  assert.deepEqual(V(w, E).move(drawN([P], '5', [P, '5'], [Q, '1']).id), BREAKS(5));
  assert.deepEqual(V(w, E).move(draw([Q], [P, '3'], [Q, '2']).id), BREAKS(5));
  stands(V(w, E).move(draw([P, Q], [P, '3'], [Q, '2']).id));
  const ghost = { id: 'f'.repeat(64) + '/0', p: P.p, root: 'x' }, lost = w.move({ take: [{ ref: P, h: 0 }], make: [{ value: '5', draw: [[P, '3'], [ghost, '2']], holder: own('c') }], yes: ['h'] });
  assert.deepEqual(V(w, E).move(lost.id), BREAKS(5));                                  // a promise that no move of these blocks made, and is not taken
});
t('rule 5: terms are the same only when their ways and their root are; a list of another count of ways is another list', E => {
  const w = new B(), T = list(way({ holder: 1 }, 1)), P = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: T }], yes: ['a'] }).ps[0];
  const carry = (mod, o = {}) => w.move({ take: [{ ref: P, h: 0 }], make: [{ value: '5', carry: P, from: P, holder: own('c'), ...o }], yes: ['h'], mod });
  stands(V(w, E).move(carry().id));
  for (const d of [1, 2, 7]) assert.deepEqual(V(w, E).move(carry(m => { m.makes[0].terms = { ways: T.ways + d, root: T.root }; }).id), BREAKS(5), 'terms ways + ' + d);
  assert.deepEqual(V(w, E).move(carry(m => { m.makes[0].issuer = { ways: P.p.issuer.ways + 1, root: P.p.issuer.root }; }).id), BREAKS(5));
  const two = w.move({ take: [{ ref: P, h: 0 }, { ref: w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: T }], yes: ['a'], says: 'other' }).ps[0], h: 0 }], make: [], yes: ['h'] }); stands(V(w, E).move(two.id));
});
t('rule 6: a fence meets a holder only when the list has the same ways and the same root; "self" is the holder list of the take, ways and root', E => {
  const C = own('c'), T = list(way({ holder: 1 }, 1, [C])), w = new B();
  const p = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: T }], yes: ['a'] }).ps[0];
  const go = holder => w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '5', carry: p, from: p, holder }], yes: ['h'] });
  stands(V(w, E).move(go(C).id)); assert.deepEqual(V(w, E).move(go(own('d')).id), BREAKS(6));
  for (const d of [1, 2]) assert.deepEqual(V(w, E).move(go({ ways: C.ways + d, root: C.root }).id), BREAKS(6), 'a fence list with ways + ' + d);
  const S = list(way({ holder: 1 }, 1, ['self'])), q = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: S }], yes: ['a'], says: 'self' }).ps[0];
  const gs = holder => w.move({ take: [{ ref: q, h: 0 }], make: [{ value: '5', carry: q, from: q, holder }], yes: ['h'] });
  stands(V(w, E).move(gs(own('h')).id)); assert.deepEqual(V(w, E).move(gs({ ways: own('h').ways + 1, root: own('h').root }).id), BREAKS(6)); assert.deepEqual(V(w, E).move(gs(own('c')).id), BREAKS(6));
});
