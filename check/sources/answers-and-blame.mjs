// Answers and blame of core.md: the bound and the rungs, fences and draws, what is refused, the block types, the flat move, the says, readings and the blame.
// Every test takes an engine E and reads answers in the shapes of core.md.
let uid = 0; const uniq = () => ++uid;   // a distinct `says` each call, the same on every run
import assert from 'node:assert/strict';
import { B, ALONE, F, K, canon, idOf, key, list, own, show, way, yesOf, cmp, sha256hex, batchYes } from '../lib/build.mjs';

export const ANSWERS_AND_BLAME = [];
const t = (name, fn) => ANSWERS_AND_BLAME.push([name, fn]);
const V = (w, E, opts) => ({ move: (i, b) => E.view(w.blocks, opts).move(i, b), promise: (i, b) => E.view(w.blocks, opts).promise(i, b), ids: () => E.view(w.blocks, opts).ids(), get refused() { return E.view(w.blocks, opts).refused; } });
const raw = (E, blocks, opts) => ({ move: (i, b) => E.view(blocks, opts).move(i, b), promise: (i, b) => E.view(blocks, opts).promise(i, b), ids: () => E.view(blocks, opts).ids(), refused: E.view(blocks, opts).refused });
const BR = rule => ({ answer: 'breaks', rule });
const ref = (m, i = 0) => m.ps[i];
const fresh = (w, o = {}) => w.move({ make: [{ value: o.value ?? '20', issuer: o.issuer ?? own('a'), holder: o.holder ?? own('h0'), terms: o.terms ?? ALONE }], yes: ['a'] });
const FT = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, ['self']));            // a fence that lets a piece go only to its own holder, and all of the take must go
// a move that makes a promise carrying on a take it does not hold: its maker passes rule 1 and breaks rule 5, and the promise is real
const phantom = (w, e, o = {}) => w.move({ make: [], yes: [], mod: m => { m.makes = [{ amount: { unit: o.unit ?? 'GBP', value: '0.01' }, issuer: e.p.issuer, holder: own('x'), from: { [e.id]: '0.01' }, terms: o.terms ?? e.p.terms }]; } });
const phRef = (ph, e) => ({ id: ph.id + '/0', p: ph.mv.makes[0], root: e.root });
const K_ = ns => ns.map(n => K(n).pub).sort(cmp);

t('one promise drawn from takes under different holders, each with a self fence, goes to neither; separate promises may', E => {
  const w = new B(), r = fresh(w, { terms: FT, value: '20' }).ps[0], cut = w.move({ take: [{ ref: r, h: 0 }], make: [{ value: '10', carry: r, holder: own('h1') }, { value: '10', carry: r, holder: own('h2') }], yes: ['h0'] });
  const [a, b] = cut.ps, tk = [{ ref: a, t: 1 }, { ref: b, t: 1 }];
  const one = w.move({ take: tk, make: [{ value: '20', draw: [[a, '10'], [b, '10']], holder: own('h1') }], yes: ['f'] });
  const apart = w.move({ take: tk, make: [{ value: '10', carry: a, from: a, holder: own('h1') }, { value: '10', carry: b, from: b, holder: own('h2') }], yes: ['f'] });
  assert.deepEqual(V(w, E).move(one.id), BR(6));                                  // a merge under a fence with no none, and h1 is not the holder of b
  assert.deepEqual(V(w, E).move(apart.id), { answer: 'stands' });                // each fence applies to what draws from its own take
  const cross = w.move({ take: tk, make: [{ value: '10', carry: a, from: a, holder: own('h2') }, { value: '10', carry: b, from: b, holder: own('h1') }], yes: ['f'] });
  assert.deepEqual(V(w, E).move(cross.id), BR(6));                                // self is each take's own holder
});
t('a maker that does not stand is listed, and the moves behind it are not walked', E => {
  const w = new B(), m0 = fresh(w), m1 = w.move({ take: [{ ref: ref(m0), h: 0 }], make: [{ value: '20', carry: ref(m0), holder: own('h1') }], yes: [] });
  const blocks = w.blocks.slice(1);                               // m0 is not given
  assert.deepEqual(raw(E, blocks).promise(m1.id + '/0', 9), { rung: 'incomplete', incomplete: [m1.id] });
  assert.deepEqual(raw(E, w.blocks).promise(m1.id + '/0', 9), { rung: 'incomplete', incomplete: [m1.id] });   // m1 lacks yeses: it is listed, m0 stands behind it
  assert.equal(raw(E, w.blocks).promise(m0.id + '/0', 9).rung, 'no taker');
  assert.equal(raw(E, w.blocks).move(m1.id).answer, 'lacks yeses'); assert.deepEqual(raw(E, blocks).move(m1.id), { answer: 'lacks makers', makers: [m0.id] });
});
t('unlike takes matter only where one promise draws from both: taken with nothing made they stand', E => {
  const w = new B(), e = fresh(w).ps[0], ph = phantom(w, e, { unit: 'EUR' }), pr = phRef(ph, e), take = w.move({ take: [{ ref: e, h: 0 }, { ref: pr, h: 0 }], make: [], yes: ['h0', 'x'] });
  assert.deepEqual(V(w, E).move(ph.id), BR(5));                                    // the phantom itself carries on a take it does not hold
  assert.deepEqual(V(w, E).move(take.id), { answer: 'stands' });
  const both = w.move({ take: [{ ref: e, h: 0 }, { ref: pr, h: 0 }], make: [{ value: '0.02', draw: [[e, '0.01'], [pr, '0.01']], holder: own('h1') }], yes: ['h0', 'x'] });
  assert.deepEqual(V(w, E).move(both.id), BR(5));
});
t('a structural break on any take comes before a lack of yeses on another', E => {
  const w = new B(), a = fresh(w).ps[0], b = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h9'), terms: ALONE }], yes: ['a'] }).ps[0];
  const m = w.move({ take: [{ ref: a, h: 0 }, { ref: b, h: 0 }], make: [], yes: [], mod: x => { x.takes[b.id].terms.index = 1; } });
  assert.deepEqual(V(w, E).move(m.id), BR(3));
  const n = w.move({ take: [{ ref: a, h: 0 }, { ref: b, h: 0 }], make: [{ value: '25', draw: [[a, '20'], [b, '5']], holder: own('c') }], yes: [] });
  assert.deepEqual(V(w, E).move(n.id), { answer: 'lacks yeses', ways: ['holder:' + a.id, 'holder:' + b.id, 'terms:' + a.id, 'terms:' + b.id].sort(cmp) });   // alike takes, a free holder: only the yeses are missing
});
t('a take through a fence with no none is drawn in full: less breaks rule 6, all of it stands', E => {
  const w = new B(), Leo = own('leo'), T = list(way({ holder: 1 }, 1, [Leo])), e = fresh(w, { terms: T }).ps[0];
  const bad = w.move({ take: [{ ref: e, t: 0, h: 0 }], make: [{ value: '19', carry: e, from: e, holder: Leo }], yes: ['h0'] }), ok = w.move({ take: [{ ref: e, t: 0, h: 0 }], make: [{ value: '20', carry: e, from: e, holder: Leo }], yes: ['h0'] });
  assert.deepEqual(V(w, E).move(bad.id), BR(6)); assert.equal(V(w, E).move(ok.id).answer, 'stands');
  const TN = list(way({ holder: 1 }, 1, [Leo, 'none'])), e2 = fresh(w, { terms: TN, value: '21' }).ps[0];
  assert.equal(V(w, E).move(w.move({ take: [{ ref: e2, t: 0, h: 0 }], make: [{ value: '19', carry: e2, from: e2, holder: Leo }], yes: ['h0'] }).id).answer, 'stands');   // with none, less may come out
});
t('a from that is not an object of promise ids breaks rule 1; one that names no take of the move breaks rule 5', E => {
  const w = new B(), e = fresh(w).ps[0], other = fresh(w, { issuer: own('b'), holder: own('h5') }).ps[0];
  const mk = from => w.move({ take: [{ ref: e, h: 0 }], make: [{ value: '20', carry: e, holder: own('h1') }], yes: ['h0'], mod: m => { m.makes[0].from = from; } });
  for (const bad of ['zz', 7, {}, [], { zz: '20' }, { [e.id.slice(0, 64)]: '20' }, { [e.id + '0']: '20' }, { [e.id]: 20 }]) assert.deepEqual(V(w, E).move(mk(bad).id), BR(1), JSON.stringify(bad));
  assert.deepEqual(V(w, E).move(mk({ [other.id]: '20' }).id), BR(5)); assert.deepEqual(V(w, E).move(mk({ [e.id.slice(0, 64) + '/3']: '20' }).id), BR(5));
  assert.equal(V(w, E).move(mk({ [e.id]: '20' }).id).answer, 'stands');
});
t('a bad bound is no question; a badly spelt id names nothing', E => {
  const w = new B(), e = fresh(w).ps[0], v = E.view(w.blocks);
  for (const bad of [0, -1, 1.5, '3', null, NaN, [3], undefined, Infinity, -Infinity, {}, true]) assert.throws(() => v.promise(e.id, bad), RangeError, String(bad));
  for (const big of [2 ** 53, 1e21, Number.MAX_VALUE]) assert.equal(v.promise(e.id, big).rung, 'no taker');   // a bound is a whole number of any size
  assert.deepEqual(v.move(e.id.slice(0, 64), 'anything'), { answer: 'stands' });                                          // move takes no bound: a second argument means nothing
  for (const id of ['zz', '', e.id + '0', e.id.slice(0, 64) + '/01', e.id.slice(0, 64) + '/-1', e.id.toUpperCase(), e.id.slice(0, 64)]) assert.deepEqual(v.promise(id, 3), { rung: 'no such promise' });
  assert.deepEqual(v.move('zz'), { answer: 'missing' }); assert.deepEqual(v.move(e.id.slice(0, 64).toUpperCase()), { answer: 'missing' });
  for (const id of [5, null, undefined, {}, [], true]) { assert.deepEqual(v.move(id), { answer: 'missing' }); assert.deepEqual(v.promise(id, 3), { rung: 'no such promise' }); }   // an id that is no text names nothing
});
t('the bound counts the finished set of moves behind a promise, its maker among them', E => {
  const w = new B(), m0 = fresh(w), m1 = w.move({ take: [{ ref: ref(m0), h: 0 }], make: [{ value: '20', carry: ref(m0), holder: own('h1') }], yes: ['h0'] });
  assert.equal(V(w, E).promise(m1.id + '/0', 2).rung, 'no taker'); assert.equal(V(w, E).promise(m1.id + '/0', 1).rung, 'past the bound'); assert.equal(V(w, E).promise(m0.id + '/0', 1).rung, 'taken');
  const lone = new B(), l0 = fresh(lone, {}); lone.blocks.length = 0; const l1 = lone.move({ take: [{ ref: ref(l0), h: 0 }], make: [], yes: [] });
  assert.deepEqual(V(lone, E).promise(l1.id + '/0', 1), { rung: 'no such promise' });
});
t('a yes block covers an id spelt as a move id: an id not in lower case hex is no yes, and the block is refused', E => {
  const w = new B(), a = fresh(w), unsigned = w.move({ take: [{ ref: ref(a), h: 0 }], make: [], yes: [] }), y = yesOf(unsigned.id, 'h0');
  const up = { ...y, moves: { [unsigned.id.toUpperCase()]: y.moves[unsigned.id] } };
  assert.equal(raw(E, [...w.blocks, canon(up)]).move(unsigned.id).answer, 'lacks yeses'); assert.equal(raw(E, [...w.blocks, canon(up)]).refused, 1);
  assert.equal(raw(E, [...w.blocks, canon(y)]).move(unsigned.id).answer, 'stands'); assert.equal(raw(E, [...w.blocks, canon(y)]).refused, 0);
  assert.equal(raw(E, [canon({ ...y, moves: { zz: y.moves[unsigned.id] } }), ...w.blocks]).refused, 1);
});
t('what is refused: BOM, bad UTF-8, surrogates, not an object, no type, null, a deep block, a big yes block', E => {
  const w = new B(), a = fresh(w), good = w.blocks[0];
  const refusedOf = blocks => raw(E, blocks).refused;
  assert.equal(refusedOf(['﻿' + good]), 1); assert.equal(refusedOf([Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(good)])]), 1);
  assert.equal(refusedOf([Buffer.concat([Buffer.from(good.slice(0, -2)), Buffer.from([0xff]), Buffer.from('}')])]), 1);
  assert.equal(refusedOf(['{"type":"move","says":"\\ud800"}']), 1);
  assert.equal(refusedOf(['{"key":"k","move":"m","signature":"s"}']), 1); assert.equal(refusedOf(['{}']), 1); assert.equal(refusedOf(['{"zz":1}']), 1);   // no type: refused, never a move
  assert.equal(refusedOf(['{"type":"move","zz":1}']), 0); assert.equal(refusedOf(['{"type":"move"}']), 0); assert.equal(refusedOf(['{"move":{},"move":{}}']), 1);
  for (const nonObject of ['[]', '[' + good + ']', '7', '"s"', 'true', 'null', '', ' ', '{', '{"type":"move"} ', ' {"type":"move"}', '{"type":"move"}\n']) assert.equal(refusedOf([nonObject]), 1, JSON.stringify(nonObject));
  const deep = n => '['.repeat(n) + ']'.repeat(n);
  assert.equal(refusedOf(['{"a":' + deep(31) + ',"type":"move"}']), 0); assert.equal(refusedOf(['{"a":' + deep(32) + ',"type":"move"}']), 1);   // the block is level 1: 32 levels pass, 33 are refused
  assert.equal(refusedOf(['{"a":"' + '['.repeat(40) + '","type":"move"}']), 0);                                                                  // a bracket inside a string is no bracket
  const yesOfBig = n => canon({ ...yesOf(a.id, 'a'), signature: 's'.repeat(n) });
  assert.equal(refusedOf([yesOfBig(65536)]), 1); assert.equal(refusedOf([yesOfBig(60000)]), 0);
  const many = Array.from({ length: 4000 }, (_, i) => canon({ type: 'yes', key: 'k' + i, root: yesOf(a.id, 'a').root, count: 1, moves: { [a.id]: { index: 0, proof: [] } }, signature: 'x'.repeat(40) }));
  assert.equal(refusedOf([...w.blocks, ...many]), 0); assert.deepEqual(raw(E, [...w.blocks, ...many]).move(a.id), { answer: 'stands' });   // yes blocks are many and small; none of them spoils the move
});
t('a text with an unpaired surrogate is refused, never repaired, as a string and as bytes', E => {
  const refusedOf = blocks => raw(E, blocks).refused, mv = s => '{"type":"move","zz":"' + s + '"}';
  assert.equal(refusedOf([mv('\ud800')]), 1); assert.equal(refusedOf([mv('\udc00')]), 1); assert.equal(refusedOf([mv('x\ud800')]), 1);   // a lone half, as a string
  assert.equal(refusedOf([mv('😀')]), 0);                                                                                       // a pair is one character
  assert.equal(refusedOf([mv('\\ud800')]), 1); assert.equal(refusedOf([mv('\\ud83d\\ude00')]), 1);                                         // no surrogate in any spelling: an escape is no canonical spelling
  assert.equal(refusedOf([Buffer.concat([Buffer.from('{"type":"move","zz":"'), Buffer.from([0xed, 0xa0, 0x80]), Buffer.from('"}')])]), 1);   // a surrogate in bytes
  assert.equal(refusedOf([Buffer.concat([Buffer.from('{"type":"move","zz":"'), Buffer.from([0xf0, 0x9f, 0x98, 0x80]), Buffer.from('"}')])]), 0);   // a pair as UTF-8
});
t('type dispatch: a block is a move or a yes by its type; no type, a type that is no text, or any other text is refused; a move of a wrong shape breaks rule 1', E => {
  const refusedOf = o => raw(E, [typeof o === 'string' ? o : canon(o)]).refused;
  assert.equal(refusedOf({ type: 'move' }), 0);
  for (const type of ['move2', 'Move', 'MOVE', 'yes2', '', ' move', 'move ', 'move\n', 'a', 'slh', 'rule_set', 'foodblock/1']) { const m = { type, zz: 1 }; assert.equal(refusedOf(m), 1, JSON.stringify(type)); assert.deepEqual(raw(E, [canon(m)]).move(idOf(m)), { answer: 'missing' }); }
  for (const type of [5, true, false, ['move'], {}, [], 0, -7]) { const m = { type, zz: 1 }; assert.equal(refusedOf(m), 1, JSON.stringify(type)); assert.deepEqual(raw(E, [canon(m)]).move(idOf(m)), { answer: 'missing' }); }   // a type that is no text
  assert.equal(refusedOf({ zz: 1 }), 1); assert.equal(refusedOf({}), 1); assert.equal(refusedOf({ Type: 'move' }), 1);
  assert.equal(refusedOf('{"type":null}'), 1); assert.equal(refusedOf('{"type":"move","zz":null}'), 1); assert.equal(refusedOf('{"type":"move","says":null}'), 1);   // null is never canonical
  assert.equal(refusedOf('{"type":"move","makes":[null]}'), 1); assert.equal(refusedOf('{"type":"yes","moves":{},"key":null,"root":"x","count":1,"signature":"s"}'), 1);
  const old = { state: { rule_set: 'cd'.repeat(32) }, type: 'move', refs: {} }; assert.deepEqual(raw(E, [canon(old)]).move(idOf(old)), BR(1));   // the old shape: extra keys
  const bad = { state: 5, type: 'move', refs: {} }; assert.deepEqual(raw(E, [canon(bad)]).move(idOf(bad)), BR(1));
  for (const odd of [{ type: 'move', takes: 5 }, { type: 'move', makes: 5 }, { type: 'move', cites: 5 }, { type: 'move', says: 5 }, { type: 'move', zz: [] }]) assert.deepEqual(raw(E, [canon(odd)]).move(idOf(odd)), BR(1), JSON.stringify(odd));
  assert.deepEqual(raw(E, [canon({ type: 'move' })]).move(idOf({ type: 'move' })), { answer: 'stands', keys: [] });
  const wrongYes = { type: 'yes', key: 'k', move: 'm', signature: 's' }; assert.equal(refusedOf(wrongYes), 1);                  // the old yes: not the shape of a yes
  const w = new B(), a = fresh(w), y = yesOf(a.id, 'a'); const { type, ...noType } = y; assert.equal(refusedOf(y), 0); assert.equal(refusedOf(noType), 1);
  assert.equal(raw(E, [...w.blocks, canon({ type: 'yes', zz: 1 }), canon({ type: 'move2' }), canon(y), canon(y), '{"type"', 'x']).refused, 4);   // refused counts the blocks refused, and a repeat that is read is not refused
  assert.equal(raw(E, [...w.blocks, canon(y), canon(y), canon(y)]).refused, 0);
});
t('holder is a weight in a way of the terms only: a way of a holder show or an issuer show that has it breaks rule 1', E => {
  const w = new B(), HL = list(way({ holder: 1 }, 1)), r = fresh(w, { holder: HL }).ps[0];
  const hs = w.move({ take: [{ ref: r, h: 0 }], make: [], yes: ['h0'] });
  assert.deepEqual(V(w, E).move(hs.id), BR(1));          // a holder show whose way has the weight holder
  const by = w.move({ make: [{ value: '1', issuer: HL, holder: own('h0'), terms: ALONE }], yes: [] });
  assert.deepEqual(V(w, E).move(by.id), BR(1));          // an issuer show whose way has the weight holder
  const ok = fresh(w, { issuer: own('a'), holder: own('h0') }).ps[0], tk = w.move({ take: [{ ref: ok, h: 0 }], make: [], yes: ['h0'] });
  assert.equal(V(w, E).move(tk.id).answer, 'stands');
});
t('the flat move: an empty takes, cites, makes or says, and another key, break rule 1; a show of the wrong shape breaks rule 1', E => {
  const w = new B(), p = fresh(w).ps[0], mk = mod => w.move({ make: [], yes: [], says: 's' + uniq(), mod });
  for (const [name, mod] of Object.entries({
    'empty takes': m => { m.takes = {}; }, 'empty cites': m => { m.cites = []; }, 'empty makes': m => { m.makes = []; }, 'empty says': m => { m.says = ''; }, 'empty move with nothing': m => { m.takes = {}; m.makes = []; m.cites = []; },
    'takes is a list': m => { m.takes = []; }, 'takes is text': m => { m.takes = 'x'; }, 'makes is an object': m => { m.makes = {}; }, 'cites is text': m => { m.cites = 'x'; },
    'an extra key': m => { m.zzz = 1; }, 'the old refs': m => { m.refs = {}; }, 'the old state': m => { m.state = {}; }, 'burn': m => { m.burn = true; }, 'drop': m => { m.drop = []; },
    'takes of no promise': m => { m.takes = { zz: { terms: show(ALONE, 0) } }; }, 'takes of a move id': m => { m.takes = { ['a'.repeat(64)]: { terms: show(ALONE, 0) } }; },
    'takes entry empty': m => { m.takes = { [p.id]: {} }; }, 'takes entry no terms': m => { m.takes = { [p.id]: { holder: show(ALONE, 0) } }; }, 'takes entry extra': m => { m.takes = { [p.id]: { terms: show(ALONE, 0), zz: 1 } }; },
    'takes entry text': m => { m.takes = { [p.id]: 'x' }; }, 'takes entry list': m => { m.takes = { [p.id]: [] }; }, 'show not an object': m => { m.takes = { [p.id]: { terms: 5 } }; },
    'show without way': m => { m.takes = { [p.id]: { terms: { index: 0, proof: [] } } }; }, 'show without proof': m => { m.takes = { [p.id]: { terms: { index: 0, way: way({ holder: 1 }, 1) } } }; }, 'show without index': m => { m.takes = { [p.id]: { terms: { proof: [], way: way({ holder: 1 }, 1) } } }; },
    'show extra key': m => { m.takes = { [p.id]: { terms: { ...show(ALONE, 0), zz: 1 } } }; }, 'show index text': m => { m.takes = { [p.id]: { terms: { ...show(ALONE, 0), index: '0' } } }; }, 'show index negative': m => { m.takes = { [p.id]: { terms: { ...show(ALONE, 0), index: -1 } } }; },
    'show index 2^31': m => { m.takes = { [p.id]: { terms: { ...show(ALONE, 0), index: 2147483648 } } }; }, 'show proof not hex': m => { m.takes = { [p.id]: { terms: { ...show(ALONE, 0), proof: ['zz'] } } }; }, 'show proof capitals': m => { m.takes = { [p.id]: { terms: { ...show(ALONE, 0), proof: ['A'.repeat(64)] } } }; },
    'show proof not a list': m => { m.takes = { [p.id]: { terms: { ...show(ALONE, 0), proof: 'x' } } }; },
  })) assert.deepEqual(V(w, E).move(mk(mod).id), BR(1), name);
  assert.equal(V(w, E).move(mk(() => {}).id).answer, 'stands');
  assert.deepEqual(V(w, E).move(mk(m => { m.takes = { [p.id]: { terms: show(ALONE, 0), holder: show(ALONE, 0) } }; }).id), BR(1));   // a holder show whose way has the weight holder
});
t('a reading takes and makes nothing and names keys; a move that takes or makes something names none, and one that takes and makes nothing is no reading', E => {
  const w = new B(), r = fresh(w), reading = w.move({ make: [], yes: ['a', 'b'], says: 'r' }), spend = w.move({ take: [{ ref: ref(r), h: 0 }], make: [], yes: ['h0', 'a'] });
  assert.deepEqual(V(w, E).move(reading.id), { answer: 'stands', keys: K_(['a', 'b']) });
  assert.deepEqual(V(w, E).move(spend.id), { answer: 'stands' });                       // it takes: no keys named
  assert.deepEqual(V(w, E).move(r.id), { answer: 'stands' });                          // it makes: no keys named, though a said yes
  assert.deepEqual(V(w, E).promise(ref(r).id, 9), { rung: 'taken', takers: [spend.id], conflicts: [] });
  const cites = w.move({ make: [], yes: ['a'], cite: [r, reading], says: 'c' }); assert.deepEqual(V(w, E).move(cites.id), { answer: 'stands', keys: K_(['a']) });   // citing keeps it a reading
  const sayer = w.move({ make: [{ value: '1', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], says: 'x' }); assert.deepEqual(V(w, E).move(sayer.id), { answer: 'stands' });
});
t('amounts count every digit, a leading 0 too', E => {
  const w = new B(), mk = v => w.move({ make: [{ value: v, issuer: own('a'), holder: own('h0'), terms: ALONE }], yes: ['a'] }).id;
  const ok = ['1' + '0'.repeat(39), '0.' + '1'.repeat(39), '1.' + '1'.repeat(39)], no = ['1' + '0'.repeat(40), '0.' + '1'.repeat(40), '1.' + '1'.repeat(40)];
  for (const v of ok) assert.equal(V(w, E).move(mk(v)).answer, 'stands', v); for (const v of no) assert.deepEqual(V(w, E).move(mk(v)), BR(1), v);
});
t('a fence with to any binds nothing; self and its literal list may both stand; a fence with no none draws all of the take', E => {
  const H = own('h1'), T = list(way({ holder: 1 }, 1), way({ f: 1 }, 1, 'any'), way({ g: 1 }, 1, ['self', H])), w = new B(), r = fresh(w, { terms: T, holder: H }).ps[0];
  const part = w.move({ take: [{ ref: r, t: 1 }], make: [{ value: '5', carry: r, from: r, holder: own('zz') }], yes: ['f'] }), all = w.move({ take: [{ ref: r, t: 1 }], make: [{ value: '20', carry: r, from: r, holder: own('zz') }], yes: ['f'] });
  assert.equal(V(w, E).move(part.id).answer, 'stands'); assert.equal(V(w, E).move(all.id).answer, 'stands');            // any: nothing is bound, part or all, to anyone
  const dbl = w.move({ take: [{ ref: r, t: 2 }], make: [{ value: '10', carry: r, holder: H }, { value: '10', carry: r, holder: H }], yes: ['g'] });
  assert.equal(V(w, E).move(dbl.id).answer, 'stands');
  const short = w.move({ take: [{ ref: r, t: 2 }], make: [{ value: '10', carry: r, holder: H }], yes: ['g'] }); assert.deepEqual(V(w, E).move(short.id), BR(6));   // 10 of 20, no none
  const away = w.move({ take: [{ ref: r, t: 2 }], make: [{ value: '10', carry: r, holder: H }, { value: '10', carry: r, holder: own('zz') }], yes: ['g'] }); assert.deepEqual(V(w, E).move(away.id), BR(6));
});
t('a rung 1 answer lists no conflict, though a double sale lies behind a move that does not stand', E => {
  const w = new B(), r = fresh(w, { terms: ALONE }).ps[0], s1 = w.move({ take: [{ ref: r, h: 0 }], make: [{ value: '20', carry: r, holder: own('h1') }], yes: ['h0'] }), s2 = w.move({ take: [{ ref: r, h: 0 }], make: [{ value: '20', carry: r, holder: own('h2') }], yes: ['h0'] });
  const n = w.move({ take: [{ ref: ref(s1), h: 0 }], make: [{ value: '20', carry: ref(s1), holder: own('h3') }], yes: [] });
  assert.deepEqual(V(w, E).promise(n.id + '/0', 9), { rung: 'incomplete', incomplete: [n.id] });
  const ok = w.move({ take: [{ ref: ref(s1), h: 0 }], make: [{ value: '20', carry: ref(s1), holder: own('h4') }], yes: ['h1'] });
  const a = V(w, E).promise(ok.id + '/0', 9); assert.equal(a.rung, 'no taker'); assert.equal(a.conflicts[0].promise, r.id);
  assert.deepEqual(a.conflicts, [{ promise: r.id, takers: [s1.id, s2.id].sort(cmp), keys: K_(['h0']) }]);
  void s2;
});
t('the keys named are keys of a shown way, never the text holder', E => {
  const w = new B(), HL = list(way({ hk: 1 }, 1)), T = list(way({ holder: 1 }, 1)), r = fresh(w, { terms: T, holder: HL }).ps[0];
  const t1 = w.move({ take: [{ ref: r, t: 0, h: 0 }], make: [{ value: '20', carry: r, holder: HL }], yes: ['hk'], says: '1' }), t2 = w.move({ take: [{ ref: r, t: 0, h: 0 }], make: [{ value: '20', carry: r, holder: own('q') }], yes: ['hk'], says: '2' });
  assert.deepEqual(V(w, E).promise(r.id, 9), { rung: 'taken twice', takers: [t1.id, t2.id].sort(cmp), keys: K_(['hk']), conflicts: [] });
});
t('a list of one way has an empty proof; a proof of the wrong length fails', E => {
  const w = new B(), r = fresh(w).ps[0];
  const ok = w.move({ take: [{ ref: r, h: 0 }], make: [], yes: ['h0'] }), long = w.move({ take: [{ ref: r, h: 0 }], make: [], yes: ['h0'], mod: m => { m.takes[r.id].terms.proof = ['00'.repeat(32)]; } });
  assert.equal(V(w, E).move(ok.id).answer, 'stands'); assert.deepEqual(V(w, E).move(long.id), BR(3));
  const lie = w.move({ make: [{ value: '1', issuer: { ways: 4, root: list(way({ a: 1 }, 1)).root }, holder: own('h0'), terms: ALONE }], yes: ['a'], mod: m => { m.makes[0].show.index = 2; } });
  assert.deepEqual(V(w, E).move(lie.id), BR(4));
});
t('a maker that breaks rule 1 is rule 2 for its taker, always the same', E => {
  const w = new B(); B.view = E.view;
  for (const bad of [m => { m.makes[0].amount.value = '0'; }, m => { m.makes[0].zzz = 1; }, m => { m.extra = 1; }, m => { delete m.makes[0].show; }, m => { m.makes[0].from = { ['a'.repeat(64) + '/0']: '5' }; }]) {
    const mk = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: bad }); assert.equal(w.w.move(mk.id).rule, 1);
    const tk = w.move({ take: [{ ref: mk.ps[0], h: 0 }], make: [], yes: ['b'] }); const r = w.w.move(tk.id); assert.deepEqual([r.answer, r.rule], ['breaks', 2]); assert.deepEqual(r, w.w.move(tk.id));
  }
});
t('multi-byte UTF-8 at every key, unit and id position is text and nothing else: the page answers, no reader crashes', E => {
  B.view = E.view; const w = new B(), many = '=' + 'é'.repeat(40);
  const H = list(way({ ['=fact:aé' + 'a'.repeat(63)]: 1, ['=fact:' + 'é'.repeat(33) + ':' + 'a'.repeat(64)]: 1, '=é': 1, [many]: 1, '=€': 1 }, 1, 'any'));
  const m1 = w.move({ make: [{ value: '5', unit: 'é€😀', issuer: own('é'), holder: H, terms: ALONE }], yes: ['a'] });
  const m2 = w.move({ take: [{ ref: m1.ps[0], h: 0 }], make: [{ value: '5', unit: 'é€😀', carry: m1.ps[0], holder: own('é') }], yes: [] });
  w.blocks.push(canon({ ...yesOf(m1.id, 'a'), key: 'é'.repeat(20) }), canon({ ...yesOf(m2.id, 'a'), key: '=fact:aé' }));
  const BY = list(way({ ['=fact:' + 'é'.repeat(32) + 'a:' + 'b'.repeat(63)]: 1 }, 1)), BY2 = list(way({ [many]: 1, '=é': 1 }, 1));
  for (const by of [BY, BY2]) { const mb = w.move({ make: [{ value: '5', issuer: by, holder: own('é'), terms: ALONE }], yes: [] }); assert.equal(typeof w.w.move(mb.id).answer, 'string'); assert.ok(w.w.promise(mb.id + '/0', 9).rung); }
  const odd = ['é'.repeat(40), 'a'.repeat(63) + 'é', 'é'.repeat(32) + 'a'.repeat(64), m1.id.slice(0, 62) + 'é', m1.id + 'é', 'é', ''];
  for (const id of [m1.id, m2.id, ...odd]) assert.equal(typeof w.w.move(id).answer, 'string');
  for (const id of [m1.id + '/0', m2.id + '/0', ...odd.map(x => x + '/0'), ...odd]) for (const b of [1, 9]) assert.ok(w.w.promise(id, b).rung);
  assert.equal(w.w.move(m2.id).answer, 'lacks yeses');
});

// ---- says: the hash of her words
t('says: 64 lowercase hex, the SHA-256 of her words, which are not in the block; anything else breaks rule 1; the same words make the same id', E => {
  const w = new B(), r = w.move({ yes: ['a'], says: { batch: 'b7', ok: true } });
  assert.equal(r.mv.says, sha256hex(canon({ batch: 'b7', ok: true }))); assert.deepEqual(V(w, E).move(r.id), { answer: 'stands', keys: K_(['a']) });
  assert.equal(w.move({ yes: [], says: { ok: true, batch: 'b7' } }).id, w.move({ yes: [], says: { batch: 'b7', ok: true } }).id);   // key order is no part of the words
  assert.notEqual(w.move({ yes: [], says: 'a' }).id, w.move({ yes: [], says: 'b' }).id);
  for (const s of ['a'.repeat(64), '0'.repeat(64), 'f'.repeat(64)]) assert.deepEqual(V(w, E).move(w.move({ yes: [], saysHash: s }).id), { answer: 'stands', keys: [] }, s);
  for (const [name, bad] of Object.entries({ 'uppercase': 'A'.repeat(64), 'mixed case': 'a'.repeat(63) + 'F', 'short': 'a'.repeat(63), 'long': 'a'.repeat(65), 'not hex': 'g'.repeat(64), 'empty': '', 'a number': 5, 'zero': 0, 'true': true, 'false': false,
    'a list': ['a'.repeat(64)], 'an empty list': [], 'an object': { says: 'a'.repeat(64) }, 'an empty object': {}, 'the words themselves': 'listeria no', 'a move id with a place': 'a'.repeat(64) + '/0', 'with a prefix': 'sha256:' + 'a'.repeat(64) }))
    assert.deepEqual(V(w, E).move(w.move({ yes: [], saysHash: bad }).id), BR(1), name);
  assert.deepEqual(V(w, E).move(w.move({ yes: [], says: 'x', mod: m => { delete m.says; } }).id), { answer: 'stands', keys: [] });   // no says is fine
  const a = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], says: 'what I owe' }); assert.equal(V(w, E).move(a.id).answer, 'stands');   // a promise may say
  assert.deepEqual(V(w, E).move(w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], saysHash: 'Z'.repeat(64) }).id), BR(1));
});
// ---- promise shape
t('promise: exactly amount, holder, issuer, terms and one of from or show, never both and never neither; a list is exactly {ways, root}', E => {
  const w = new B(), p = fresh(w).ps[0], mk = mod => w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod });
  assert.equal(V(w, E).move(mk(() => {}).id).answer, 'stands');
  for (const [name, mod] of Object.entries({
    'both from and show': m => { m.makes[0].from = { [p.id]: '5' }; }, 'neither': m => { delete m.makes[0].show; }, 'from alone, a fresh promise with no show and no take': m => { delete m.makes[0].show; m.makes[0].from = {}; },
    'show not an object': m => { m.makes[0].show = 5; }, 'show without way': m => { delete m.makes[0].show.way; }, 'show extra': m => { m.makes[0].show.zz = 1; },
    'no amount': m => { delete m.makes[0].amount; }, 'no issuer': m => { delete m.makes[0].issuer; }, 'no holder': m => { delete m.makes[0].holder; }, 'no terms': m => { delete m.makes[0].terms; },
    'an extra key': m => { m.makes[0].zz = 1; }, 'the old state': m => { m.makes[0].state = 'x'; },
    'amount without unit': m => { delete m.makes[0].amount.unit; }, 'amount without value': m => { delete m.makes[0].amount.value; }, 'amount extra': m => { m.makes[0].amount.zz = 1; }, 'amount is text': m => { m.makes[0].amount = '5'; },
    'holder is text': m => { m.makes[0].holder = 'x'; }, 'holder without root': m => { m.makes[0].holder = { ways: 1 }; }, 'holder without ways': m => { m.makes[0].holder = { root: '0'.repeat(64) }; },
    'holder ways 0': m => { m.makes[0].holder = { ways: 0, root: '0'.repeat(64) }; }, 'holder ways 2^31': m => { m.makes[0].holder = { ways: 2147483648, root: '0'.repeat(64) }; }, 'holder ways text': m => { m.makes[0].holder = { ways: '1', root: '0'.repeat(64) }; },
    'holder root capitals': m => { m.makes[0].holder = { ways: 1, root: 'A'.repeat(64) }; }, 'holder root short': m => { m.makes[0].holder = { ways: 1, root: '0'.repeat(63) }; }, 'holder extra': m => { m.makes[0].holder = { ways: 1, root: '0'.repeat(64), zz: 1 }; },
    'terms ways 0': m => { m.makes[0].terms = { ways: 0, root: '0'.repeat(64) }; }, 'issuer extra': m => { m.makes[0].issuer = { ...m.makes[0].issuer, zz: 1 }; },
    'makes holds text': m => { m.makes = ['x']; }, 'makes holds a list': m => { m.makes = [[]]; }, 'makes holds an empty promise': m => { m.makes = [{}]; },
  })) assert.deepEqual(V(w, E).move(mk(mod).id), BR(1), name);
  const top = { ways: 2147483647, root: '0'.repeat(64) }; assert.equal(V(w, E).move(mk(m => { m.makes[0].holder = top; }).id).answer, 'stands');   // a list may hold up to 2^31-1 ways
  const carry = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '20', carry: p, from: p, holder: own('b') }], yes: ['h0'] }); assert.equal(V(w, E).move(carry.id).answer, 'stands');
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '20', carry: p, from: p, holder: own('b') }], yes: ['h0'], mod: m => { m.makes[0].show = show(ALONE, 0); } }).id), BR(1));   // a carry on with a show
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '20', carry: p, from: p, holder: own('b') }], yes: ['h0'], mod: m => { delete m.makes[0].from; } }).id), BR(1));   // neither
});
// ---- blame
const bworld = (T, v = '10') => { const w = new B(), p = w.move({ make: [{ value: v, issuer: own('bank'), holder: own('h'), terms: T }], yes: ['bank'] }).ps[0]; return { w, p }; };
const go = (w, p, t, yes, to, o = {}) => w.move({ take: [{ ref: p, t, ...(o.h !== undefined ? { h: o.h } : {}) }], make: [{ value: p.p.amount.value, carry: p, from: p, holder: own(to) }], yes });
t('blame: a key in a way shown that said yes to two takers is named; one that said yes to a single taker, or to a taker that did not show it, is not', E => {
  const T = list(way({ a: 1, b: 1 }, 2), way({ a: 1, c: 1 }, 2), way({ d: 1 }, 1)), { w, p } = bworld(T);
  const t1 = go(w, p, 0, ['a', 'b'], 'c1'), t2 = go(w, p, 0, ['a', 'b'], 'c2');
  assert.deepEqual(V(w, E).promise(p.id, 9), { rung: 'taken twice', takers: [t1.id, t2.id].sort(cmp), keys: K_(['a', 'b']), conflicts: [] });
  const w2 = bworld(T), u1 = go(w2.w, w2.p, 0, ['a', 'b'], 'c1'), u2 = go(w2.w, w2.p, 1, ['a', 'c'], 'c2');
  assert.deepEqual(V(w2.w, E).promise(w2.p.id, 9), { rung: 'taken twice', takers: [u1.id, u2.id].sort(cmp), keys: K_(['a']), conflicts: [] });   // a is in every way, and needed
  const w3 = bworld(T), v1 = go(w3.w, w3.p, 0, ['a', 'b', 'c'], 'c1'), v2 = go(w3.w, w3.p, 1, ['a', 'c'], 'c2');                          // c said yes to both, but v1 showed a way without c
  assert.deepEqual(V(w3.w, E).promise(w3.p.id, 9).keys, K_(['a']));   // b and c each sit in one shown way only
  const w4 = bworld(T), x1 = go(w4.w, w4.p, 0, ['a', 'b'], 'c1'), x2 = go(w4.w, w4.p, 2, ['d', 'a', 'b'], 'c2');                           // the taker of way 2 shows {d}: a and b said yes to it, and are not in its way
  assert.deepEqual(V(w4.w, E).promise(w4.p.id, 9).keys, []); void x1; void x2;
  const w5 = bworld(list(way({ a: 1 }, 1), way({ b: 1 }, 1))), y1 = go(w5.w, w5.p, 0, ['a'], 'c1'), y2 = go(w5.w, w5.p, 1, ['b'], 'c2');
  assert.deepEqual(V(w5.w, E).promise(w5.p.id, 9), { rung: 'taken twice', takers: [y1.id, y2.id].sort(cmp), keys: [], conflicts: [] });   // it may name none
  void u1; void u2; void v1; void v2;
});
t('blame: three witnesses, two of three: any two takers share a key, and it is named', E => {
  const T = list(way({ w1: 1, w2: 1, w3: 1 }, 2));
  for (const [A, Bk, named] of [[['w1', 'w2'], ['w2', 'w3'], ['w2']], [['w1', 'w2'], ['w1', 'w3'], ['w1']], [['w1', 'w3'], ['w2', 'w3'], ['w3']], [['w1', 'w2'], ['w1', 'w2'], ['w1', 'w2']], [['w1', 'w2', 'w3'], ['w2', 'w3'], ['w2', 'w3']]]) {
    const { w, p } = bworld(T), t1 = go(w, p, 0, A, 'c1'), t2 = go(w, p, 0, Bk, 'c2');
    assert.deepEqual(V(w, E).promise(p.id, 9), { rung: 'taken twice', takers: [t1.id, t2.id].sort(cmp), keys: K_(named), conflicts: [] }, A + ' ' + Bk);
  }
  const { w, p } = bworld(T), ts = [go(w, p, 0, ['w1', 'w2'], 'c1'), go(w, p, 0, ['w2', 'w3'], 'c2'), go(w, p, 0, ['w1', 'w3'], 'c3')];          // three takers: every key is in two of them
  assert.deepEqual(V(w, E).promise(p.id, 9), { rung: 'taken twice', takers: ts.map(x => x.id).sort(cmp), keys: K_(['w1', 'w2', 'w3']), conflicts: [] });
  const w3 = bworld(T), r1 = go(w3.w, w3.p, 0, ['w1', 'w2'], 'c1'), r2 = go(w3.w, w3.p, 0, ['w1', 'w3'], 'c2'), r3 = go(w3.w, w3.p, 0, ['w1'], 'c3');       // r3 lacks yeses and is no taker
  assert.deepEqual(V(w3.w, E).move(r3.id).ways, ['terms:' + w3.p.id]); assert.deepEqual(V(w3.w, E).promise(w3.p.id, 9), { rung: 'taken twice', takers: [r1.id, r2.id].sort(cmp), keys: K_(['w1']), conflicts: [] });
});
t('blame: a fact and `holder` weigh in a way but are never named; the fact-weight trap names nobody; keys of a holder way are pooled with those of the terms way', E => {
  const S = { batch: 'b7' }, Fl = F('lab', S);
  // {a + b + fact, reach 2}: one taker uses a and the fact, the other b and the fact: no key is named, and the lab, who said yes to the fact, is not either
  const T = list(way({ a: 1, b: 1, [Fl]: 1 }, 2)), { w, p } = bworld(T); w.reading('lab', S);
  const t1 = go(w, p, 0, ['a', 'lab'], 'c1'), t2 = go(w, p, 0, ['b', 'lab'], 'c2');
  assert.equal(V(w, E).move(t1.id).answer, 'stands'); assert.equal(V(w, E).move(t2.id).answer, 'stands');
  assert.deepEqual(V(w, E).promise(p.id, 9), { rung: 'taken twice', takers: [t1.id, t2.id].sort(cmp), keys: [], conflicts: [] });
  // reach 3: all three weights are needed, so a and b are named, and the fact never
  const T3 = list(way({ a: 1, b: 1, [Fl]: 1 }, 3)), q = bworld(T3); q.w.reading('lab', S);
  const u1 = go(q.w, q.p, 0, ['a', 'b', 'lab'], 'c1'), u2 = go(q.w, q.p, 0, ['a', 'b', 'lab'], 'c2');
  assert.deepEqual(V(q.w, E).promise(q.p.id, 9), { rung: 'taken twice', takers: [u1.id, u2.id].sort(cmp), keys: K_(['a', 'b']), conflicts: [] });
  // the same key listed in `keys` and as the signer of a fact is named by `keys`
  const T4 = list(way({ lab: 1, a: 1, [Fl]: 1 }, 3)), r = bworld(T4); r.w.reading('lab', S);
  const x1 = go(r.w, r.p, 0, ['lab', 'a'], 'c1'), x2 = go(r.w, r.p, 0, ['lab', 'a'], 'c2');
  assert.deepEqual(V(r.w, E).promise(r.p.id, 9).keys, K_(['a', 'lab']));
  // the weight holder: a + b + holder reach 2, the holder way {h}: the holder's key is named when it said yes to both takers
  const HL = list(way({ h: 1 }, 1)), TH = list(way({ a: 1, b: 1, holder: 1 }, 2)), hw = new B(), hp = hw.move({ make: [{ value: '10', issuer: own('bank'), holder: HL, terms: TH }], yes: ['bank'] }).ps[0];
  const h1 = go(hw, hp, 0, ['a', 'h'], 'c1', { h: 0 }), h2 = go(hw, hp, 0, ['b', 'h'], 'c2', { h: 0 });
  assert.deepEqual(V(hw, E).promise(hp.id, 9), { rung: 'taken twice', takers: [h1.id, h2.id].sort(cmp), keys: K_(['h']), conflicts: [] });   // not the weight, the key of the holder way
  // the pooled keys: k is in the holder way of one taker and in the terms way of the other
  const T5 = list(way({ holder: 1 }, 1), way({ k: 1 }, 1)), HK = list(way({ k: 1 }, 1)), pw = new B(), pp = pw.move({ make: [{ value: '10', issuer: own('bank'), holder: HK, terms: T5 }], yes: ['bank'] }).ps[0];
  const k1 = go(pw, pp, 0, ['k'], 'c1', { h: 0 }), k2 = go(pw, pp, 1, ['k'], 'c2');
  assert.deepEqual(V(pw, E).promise(pp.id, 9), { rung: 'taken twice', takers: [k1.id, k2.id].sort(cmp), keys: K_(['k']), conflicts: [] });
  void x1; void x2;
});
t('blame: only takers that stand count, a key counts once for a taker wherever it sits, and a conflict names its keys the same way', E => {
  const T = list(way({ a: 1 }, 1), way({ b: 1 }, 1)), { w, p } = bworld(T);
  const t1 = go(w, p, 0, ['a'], 'c1'); assert.deepEqual(V(w, E).promise(p.id, 9), { rung: 'taken', takers: [t1.id], conflicts: [] });
  const t2 = go(w, p, 0, [], 'c2'); assert.equal(V(w, E).move(t2.id).answer, 'lacks yeses'); assert.deepEqual(V(w, E).promise(p.id, 9).rung, 'taken');      // a taker that lacks yeses is no taker
  const t3 = go(w, p, 0, ['a'], 'c3'); assert.deepEqual(V(w, E).promise(p.id, 9), { rung: 'taken twice', takers: [t1.id, t3.id].sort(cmp), keys: K_(['a']), conflicts: [] });
  // a taker that breaks never counts: a second take with a failing show
  const w2 = bworld(T), s1 = go(w2.w, w2.p, 0, ['a'], 'c1'), s2 = w2.w.move({ take: [{ ref: w2.p, t: 0 }], make: [{ value: '10', carry: w2.p, from: w2.p, holder: own('c2') }], yes: ['a'], mod: m => { m.takes[w2.p.id].terms.index = 1; } });
  assert.deepEqual(V(w2.w, E).move(s2.id), BR(3)); assert.deepEqual(V(w2.w, E).promise(w2.p.id, 9), { rung: 'taken', takers: [s1.id], conflicts: [] }); void s1;
  // the conflict of a promise it came from: the keys are named in the same way, from the takers of that promise
  const w3 = bworld(list(way({ a: 1, b: 1 }, 2))), m1 = go(w3.w, w3.p, 0, ['a', 'b'], 'c1'), m2 = go(w3.w, w3.p, 0, ['a', 'b'], 'c2'); void m2;
  const onward = w3.w.move({ take: [{ ref: m1.ps[0], t: 0 }], make: [], yes: ['a', 'b'] });
  assert.equal(V(w3.w, E).move(onward.id).answer, 'stands');
  const a = V(w3.w, E).promise(m1.id + '/0', 9); assert.equal(a.rung, 'taken');
  assert.deepEqual(a.conflicts, [{ promise: w3.p.id, takers: [m1.id, m2.id].sort(cmp), keys: K_(['a', 'b']) }]);
  // a key that said yes to the same taker twice (two signatures, or a batch and a single yes) counts once
  const w4 = bworld(list(way({ a: 1, b: 1 }, 2))), n1 = go(w4.w, w4.p, 0, ['a', 'b'], 'c1'), n2 = w4.w.move({ take: [{ ref: w4.p, t: 0 }], make: [{ value: '10', carry: w4.p, from: w4.p, holder: own('c2') }], yes: ['a'] });
  w4.w.blocks.push(canon(yesOf(n2.id, 'a'))); w4.w.blocks.push(canon(batchYes('a', [n2])));
  assert.equal(V(w4.w, E).move(n2.id).answer, 'lacks yeses'); assert.deepEqual(V(w4.w, E).promise(w4.p.id, 9), { rung: 'taken', takers: [n1.id], conflicts: [] });
});

// ---------- mutation audit: the lowest rule first (4 before 5), and the lists of an answer in order of their bytes
t('order: a move that breaks rule 4 and rule 5 breaks 4, whichever make comes first (the lowest rule first, all of the move before any yes)', E => {
  const w = new B(), two = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h0'), terms: ALONE }, { value: '2', issuer: own('a'), holder: own('h0'), terms: ALONE }], yes: ['a'] }), [P, Q] = two.ps;
  const fenced = list(way({ a: 1 }, 1, [own('b')])), fresh4 = { value: '1', issuer: fenced, holder: own('h0'), terms: ALONE };   // rule 4: the shown way of the issuer is fenced
  const draw5 = { value: '3', draw: [[P, '3'], [Q, '2']], holder: own('c') };                                                    // rule 5: Q is not a take of this move
  for (const make of [[fresh4, draw5], [draw5, fresh4]]) assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: P, h: 0 }], make, yes: ['h0', 'a'] }).id), BR(4), make.map(m => m.draw ? 'draw' : 'fresh').join());
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: P, h: 0 }], make: [draw5], yes: ['h0'] }).id), BR(5));
  assert.deepEqual(V(w, E).move(w.move({ take: [{ ref: P, h: 0 }], make: [fresh4], yes: ['h0', 'a'] }).id), BR(4));
  const deep = w.move({ take: [{ ref: P, h: 0 }], make: [fresh4, draw5], yes: [] }); assert.deepEqual(V(w, E).move(deep.id), BR(4));   // no yes cures it, and none is read first
});
t('order: lacks makers lists each missing maker once, in order of the bytes of its id', E => {
  const w = new B(), ids = ['f', '2', 'a', '9', 'ab', 'f0'].map(c => (c + 'e').repeat(32).slice(0, 64)), ref = (m, i) => ({ id: m + '/' + i, p: { amount: { unit: 'GBP', value: '1' }, holder: own('h'), issuer: own('a'), terms: ALONE, show: {} }, root: m + i });
  const refs = ids.flatMap(m => [10, 2, 0].map(i => ref(m, i))), mv = w.move({ take: refs.map(r => ({ ref: r, h: 0 })), make: [], yes: [] });
  assert.deepEqual(V(w, E).move(mv.id), { answer: 'lacks makers', makers: [...ids].sort(cmp) });
  assert.deepEqual(Object.keys(mv.mv.takes).map(k => k.slice(0, 64)).filter((m, i, a) => a.indexOf(m) === i), [...ids].sort(cmp));   // a move names its takes in the order of the bytes, so the makers come in that order too
});
// the walk reads the makers of what a promise came from level by level, in the order of the promises it names: the order of the answer must be that of the bytes, not of the walk
t('order: an incomplete promise lists the moves behind it that are missing or do not stand in order of their bytes, not in the order of the walk', E => {
  const world = (sz1, sz2, sa, sf, yes) => {
    const w = new B(), z = (n, s) => w.move({ make: [{ value: '4', issuer: own('a'), holder: own('h0'), terms: ALONE }], yes: [], says: 'z' + n + ' ' + s }), step = (p, n, s) => w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '4', carry: p, from: p, holder: own('h1') }], yes: yes ? ['h0'] : [], says: 'm' + n + ' ' + s });
    const Z1 = z(1, sz1), Z2 = z(2, sz2), A = step(Z1.ps[0], 1, sa), Fm = step(Z2.ps[0], 2, sf);
    const Y = w.move({ take: [{ ref: A.ps[0], h: 0 }, { ref: Fm.ps[0], h: 0 }], make: [{ value: '8', draw: [[A.ps[0], '4'], [Fm.ps[0], '4']], holder: own('h2') }], yes: yes ? ['h1'] : [], says: 'y' });
    return { w, Z1, Z2, A, Fm, Y };
  };
  // the promise it came from with the smaller maker is read first: choose salts so that the first read has the larger missing maker behind it
  let found = null;
  for (let a = 0; a < 400 && !found; a++) { const x = world('', '', a, 0, false); const first = cmp(x.A.id, x.Fm.id) < 0 ? [x.Z1, x.Z2] : [x.Z2, x.Z1]; if (cmp(first[0].id, first[1].id) > 0) found = a; }
  assert.ok(found !== null, 'a world with the walk out of order');
  const x = world('', '', found, 0, true), later = cmp(x.A.id, x.Fm.id) < 0 ? [x.Z1, x.Z2] : [x.Z2, x.Z1];
  assert.ok(cmp(later[0].id, later[1].id) > 0);
  const v = x.w; stands(V(v, E).move(x.Y.id)); stands(V(v, E).move(x.A.id)); stands(V(v, E).move(x.Fm.id));
  assert.deepEqual(V(v, E).promise(x.Y.ps[0].id, 50), { rung: 'incomplete', incomplete: [x.Z1.id, x.Z2.id].sort(cmp) });
  assert.deepEqual(V(v, E).promise(x.Y.ps[0].id, 5), { rung: 'incomplete', incomplete: [x.Z1.id, x.Z2.id].sort(cmp) });
  assert.deepEqual(V(v, E).promise(x.Y.ps[0].id, 4), { rung: 'past the bound' });
});
const stands = a => assert.equal(a.answer, 'stands', JSON.stringify(a).slice(0, 300));
