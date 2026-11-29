// The reader's calls and answers of core.md: makeReader(blocks) -> { move, promise, refused }; the answer of a move (the first that holds) and the rungs of a promise;
// facts (a key's yes to an id) and blame (a key said yes to two takers). The twelve stories of the page run as written (notation.mjs). Every test takes an engine E.
let uid = 0; const uniq = () => ++uid;   // a distinct `says` each call, the same on every run
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { B as B0, ALONE, K, K_, canon, key, list, own, way, yesOf, cmp, F, FACT, batchBlock, yesMsg, leafOf, idOf } from '../lib/build.mjs';
import { sigOf } from '../lib/keysig.mjs';
import { storiesOf, buildStory, fmt, norm, keyName } from '../lib/notation.mjs';

// the builder hands a list (ALONE, own(..)) into a move by reference: a `mod` must never write into a list the other worlds share, so the lists are copied first
class B extends B0 { move(o = {}) { if (!o.mod) return super.move(o); const f = o.mod; return super.move({ ...o, mod: m => { for (const p of m.makes ?? []) if (p && typeof p === 'object') for (const k of ['issuer', 'holder', 'terms']) if (p[k] && typeof p[k] === 'object' && !Array.isArray(p[k])) p[k] = { ...p[k] }; f(m); } }); } }

export const READER_SURFACE = [];
const t = (name, fn) => READER_SURFACE.push([name, fn]);
const ref = (m, i = 0) => ({ id: m.id + '/' + i, p: m.mv.makes[i], root: m.id + '/' + i });
const fresh = (w, o = {}) => w.move({ make: [{ value: o.value ?? '20', issuer: o.issuer ?? own('a'), holder: o.holder ?? own('h0'), terms: o.terms ?? ALONE }], yes: ['a'], says: o.says });
const BR = rule => ({ answer: 'breaks', rule });
const R = (w, E) => ({ move: i => E.view(w.blocks).move(i), promise: (i, b) => E.view(w.blocks).promise(i, b), get refused() { return E.view(w.blocks).refused; }, ids: () => E.view(w.blocks).ids() });
const stands = a => assert.equal(a.answer, 'stands', JSON.stringify(a).slice(0, 300));
const lacks = (a, ...ways) => { assert.equal(a.answer, 'lacks yeses', JSON.stringify(a).slice(0, 300)); assert.deepEqual(a.ways, ways); };
const spend = (w, p, t, yes, says, h) => w.move({ take: [{ ref: p, t, h }], make: [], yes, says });   // a move that takes one promise through way t and makes nothing

t('the reader is makeReader(blocks) -> { move, promise, refused }; refused is a whole number', E => {
  const w = new B(), a = fresh(w), v = E.view([...w.blocks, '[1]', 'nope']);
  assert.equal(v.refused, 2); assert.equal(typeof v.move, 'function'); assert.equal(typeof v.promise, 'function');
  assert.deepEqual(v.move(a.id), { answer: 'stands' }); assert.deepEqual(v.promise(a.id + '/0', 5), { rung: 'no taker', conflicts: [] });
  assert.equal(E.view([]).refused, 0); assert.equal(E.view([w.blocks[0], w.blocks[0]]).refused, 0);   // a repeated block is not refused
  assert.equal(E.view(['x', 'x', 'x']).refused, 3);                                                          // each refused entry counts once
  assert.deepEqual(v.move('f'.repeat(64)), { answer: 'missing' });
});
t('a bad bound throws a RangeError from promise, before the id is read; any whole number of at least 1 is a bound; move takes no bound', E => {
  const w = new B(), a = fresh(w), v = E.view(w.blocks);
  for (const bad of [0, -1, 1.5, '3', null, undefined, NaN, Infinity, -Infinity, [3], {}, true]) {
    for (const f of [() => v.promise(a.id + '/0', bad), () => v.promise(7, bad), () => v.promise({}, bad), () => v.promise('x', bad)]) { let e; try { f(); } catch (x) { e = x; } assert.ok(e instanceof RangeError, String(bad)); }
  }
  for (const ok of [1, 2, 40, 2 ** 31, 2 ** 53, 1e21]) assert.equal(v.promise(a.id + '/0', ok).rung, 'no taker');
  assert.deepEqual(v.move(7), { answer: 'missing' }); assert.deepEqual(v.promise(7, 5), { rung: 'no such promise' });   // an id that is not text names nothing
  for (const id of [null, undefined, {}, [], 5, true]) { assert.deepEqual(v.move(id), { answer: 'missing' }); assert.deepEqual(v.promise(id, 3), { rung: 'no such promise' }); }
  assert.deepEqual(v.move(a.id.toUpperCase()), { answer: 'missing' }); assert.deepEqual(v.move(a.id + '/0'), { answer: 'missing' }); assert.deepEqual(v.move(a.id.slice(1)), { answer: 'missing' });   // not 64 lowercase hex
});
t('every list of an answer is in ascending order of the UTF-8 bytes of its texts: m/10 comes before m/2, issuer:10 before issuer:2', E => {
  const w = new B(), mk = Array.from({ length: 12 }, () => ({ value: '1', issuer: list(way({ a: 1, b: 1 }, 2)), holder: own('h0'), terms: ALONE })), m0 = w.move({ make: mk, yes: [] });
  assert.deepEqual(R(w, E).move(m0.id), { answer: 'lacks yeses', ways: Array.from({ length: 12 }, (_, i) => 'issuer:' + i).sort() });
  assert.deepEqual(R(w, E).move(m0.id).ways.slice(0, 4), ['issuer:0', 'issuer:1', 'issuer:10', 'issuer:11']);
  const w2 = new B(), m1 = w2.move({ make: Array.from({ length: 12 }, () => ({ value: '1', issuer: own('a'), holder: own('h0'), terms: ALONE })), yes: ['a'] });
  const takes = [2, 10].map(i => ({ ref: ref(m1, i), h: 0 })), good = w2.move({ take: takes, make: [], yes: ['h0'] });
  assert.deepEqual(Object.keys(good.mv.takes), [m1.id + '/10', m1.id + '/2']); stands(R(w2, E).move(good.id));
  const ghosts = [10, 2, 1].map(i => ({ id: 'f'.repeat(64) + '/' + i, p: m1.mv.makes[0], root: 'x' + i })), gm = w2.move({ take: ghosts.map(g => ({ ref: g, h: 0 })), make: [], yes: [] });
  assert.deepEqual(R(w2, E).move(gm.id), { answer: 'lacks makers', makers: ['f'.repeat(64)] });
  const takersW = new B(), p = fresh(takersW, {}).ps[0], ts = ['x', 'y', 'z'].map(n => takersW.move({ take: [{ ref: p, h: 0 }], make: [], yes: ['h0'], says: n }));
  assert.deepEqual(R(takersW, E).promise(p.id, 9).takers, ts.map(x => x.id).sort(cmp));
});
t('a maker that is missing or refused counts as a move behind its promise, once: the bound is never past on its account alone', E => {
  const w = new B(), m0 = fresh(w), m1 = w.move({ take: [{ ref: ref(m0), h: 0 }], make: [{ value: '20', carry: ref(m0), from: ref(m0), holder: own('h1') }], yes: ['h0'] });
  const v = E.view(w.blocks.slice(1));                                                   // m0 is not given
  assert.deepEqual(v.promise(m0.id + '/0', 1), { rung: 'incomplete', incomplete: [m0.id] }); assert.deepEqual(v.promise(m1.id + '/0', 1), { rung: 'incomplete', incomplete: [m1.id] });
  const u = new B(), u0 = u.move({ make: [{ value: '5', issuer: own('a'), holder: own('h0'), terms: ALONE }], yes: ['a'], mod: m => { m.type = 'move2'; } });
  assert.deepEqual(E.view(u.blocks).promise(u0.id + '/0', 1), { rung: 'incomplete', incomplete: [u0.id] });
  assert.deepEqual(E.view(w.blocks).promise(m1.id + '/0', 1), { rung: 'past the bound' });   // both given: m1 and m0 lie behind it, two moves
  assert.deepEqual(E.view(w.blocks).promise(m1.id + '/0', 2), { rung: 'no taker', conflicts: [] });
  assert.deepEqual(v.promise(m1.id + '/0', 2), { rung: 'incomplete', incomplete: [m1.id] });   // m1 lacks its maker, so it does not stand and the walk ends there: m0 is not counted
});
t('the twelve stories of the page, as written: the worlds are built from the notation and every answer is the page\'s', E => {
  const stories = storiesOf(readFileSync(new URL('../../core.md', import.meta.url), 'utf8')); assert.equal(stories.length, 12); let n = 0;
  stories.forEach((lines, si) => { for (const ev of buildStory(lines)) { if (ev.world) continue; const v = E.view(ev.blocks), a = ev.kind === 'move' ? v.move(ev.id) : v.promise(ev.id, ev.bound); n++;
    assert.equal(norm(fmt(a, ev.names, k => keyName.get(k) ?? k)), norm(ev.exp), `story ${si + 1} ${ev.label}`); } });
  assert.ok(n >= 60);
});
t('a block that is neither bytes nor text is refused, never an error, and is counted', E => {
  const w = new B(), a = fresh(w), junk = [{}, [], null, undefined, 7, true, { move: {}, yeses: [] }, new Map(), Symbol.iterator.toString().length, () => 1];
  const v = E.view([...junk, ...w.blocks]); assert.equal(v.refused, junk.length); assert.deepEqual(v.move(a.id), { answer: 'stands' }); assert.deepEqual(v.ids(), [a.id]);
});

// ---------- the answer of a move is the first that holds
t('a move answers with the first that holds: missing, breaks 1 or 2, lacks makers, breaks 3 to 6 (the lowest, all takes before any yes), lacks yeses, stands', E => {
  const w = new B(), a = fresh(w, { says: 'a' }).ps[0], b = fresh(w, { says: 'b' }).ps[0], g = { id: 'e'.repeat(64) + '/0', p: a.p, root: 'g' };
  fresh(w, { says: 'bad' }); const brk = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], says: 'brk', mod: m => { m.x = 1; } });
  assert.deepEqual(R(w, E).move(brk.id), BR(1));
  const t1 = w.move({ take: [{ ref: brk.ps[0], h: 0 }, { ref: g, h: 0 }], make: [], yes: [], says: 't1' }); assert.deepEqual(R(w, E).move(t1.id), BR(2));      // rule 2 before lacks makers
  const t2 = w.move({ take: [{ ref: g, h: 0 }, { ref: a, h: 0 }], make: [], yes: [], says: 't2', mod: x => { x.extra = 1; } }); assert.deepEqual(R(w, E).move(t2.id), BR(1));   // rule 1 before 2
  const t3 = w.move({ take: [{ ref: g, h: 0 }, { ref: a, h: 0 }], make: [], yes: [], says: 't3', mod: x => { Object.values(x.takes)[0].terms.proof = [H(1)]; } }); assert.deepEqual(R(w, E).move(t3.id), { answer: 'lacks makers', makers: ['e'.repeat(64)] });   // lacks makers before 3
  const mod = (nm, f, take = [{ ref: a, h: 0 }], make = [], yes = []) => w.move({ take, make, yes, says: nm, mod: f });
  const proof = x => { Object.values(x.takes).forEach(e => { e.terms.proof = [H(1)]; }); };
  assert.deepEqual(R(w, E).move(mod('r3', proof).id), BR(3));
  assert.deepEqual(R(w, E).move(mod('r3b', proof, [{ ref: a, h: 0 }], [{ value: '25', draw: [[a, '20']], holder: own('c') }]).id), BR(3));   // the take is shown wrong (3) and the amount is no sum (5): the lowest
  assert.deepEqual(R(w, E).move(mod('r5', null, [{ ref: a, h: 0 }], [{ value: '25', draw: [[a, '20']], holder: own('c') }], ['h0']).id), BR(5));
});
const H = n => String(n).repeat(64).slice(0, 64);
t('breaks: the lowest of rules 3 to 6 is named, and every take is judged before any yes', E => {
  const T = list(way({ f: 1 }, 1, [own('x')])), w = new B(), p = w.move({ make: [{ value: '10', issuer: own('a'), holder: own('h'), terms: T }], yes: ['a'] }).ps[0], q = fresh(w, { says: 'q' }).ps[0];
  // rule 3: a take shown wrong; rule 4: a fresh show that fails; rule 5: a draw that is no sum; rule 6: a fence not met
  const m = (nm, yes, o = {}) => w.move({ take: [{ ref: p, t: 0 }], make: [{ value: '10', carry: p, from: p, holder: own('x') }], yes, says: nm, ...o });
  stands(R(w, E).move(m('ok', ['f']).id)); lacks(R(w, E).move(m('nok', []).id), 'terms:' + p.id);
  assert.deepEqual(R(w, E).move(m('r6', ['f'], { make: [{ value: '10', carry: p, from: p, holder: own('y') }] }).id), BR(6));
  assert.deepEqual(R(w, E).move(m('r6y', [], { make: [{ value: '10', carry: p, from: p, holder: own('y') }] }).id), BR(6));       // a break wins over the unmet yes
  assert.deepEqual(R(w, E).move(m('r5', ['f'], { make: [{ value: '11', draw: [[p, '10']], holder: own('x') }] }).id), BR(5));
  assert.deepEqual(R(w, E).move(m('r56', ['f'], { make: [{ value: '11', draw: [[p, '10']], holder: own('y') }] }).id), BR(5));    // 5 before 6
  const both = m('r4', ['f'], { make: [{ value: '10', carry: p, from: p, holder: own('x') }, { value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], mod: x => { sh(x, 1).index = 3; } }); assert.deepEqual(R(w, E).move(both.id), BR(4));
  const both3 = m('r34', ['f'], { mod: x => { Object.values(x.takes)[0].terms.index = 4; x.makes[0].holder = x.makes[0].holder; } }); assert.deepEqual(R(w, E).move(both3.id), BR(3));
  const r43 = w.move({ take: [{ ref: p, t: 0 }, { ref: q, h: 0 }], make: [{ value: '10', carry: p, from: p, holder: own('x') }, { value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['f'], says: 'r43', mod: x => { sh(x, 1).index = 3; x.takes[q.id].terms.index = 5; } });
  assert.deepEqual(R(w, E).move(r43.id), BR(3));                                              // rule 3 (a take) and rule 4 (a fresh show): the lowest
  const r46 = w.move({ take: [{ ref: p, t: 0 }], make: [{ value: '10', carry: p, from: p, holder: own('y') }, { value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['f'], says: 'r46', mod: x => { sh(x, 1).index = 3; } });
  assert.deepEqual(R(w, E).move(r46.id), BR(4));                                              // rule 4 and rule 6: the lowest
});
const sh = (m, i = 0) => m.makes[i].show;
t('a move that breaks or is missing has no ways, makers or keys; a move that lacks yeses lists each unmet way once, sorted; a reading names keys, a move that takes or makes names none', E => {
  const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: list(way({ h1: 1, h2: 1 }, 2)), terms: list(way({ holder: 1, k: 1 }, 2)) }], yes: ['a'] }).ps[0];
  const q = w.move({ make: [{ value: '5', issuer: own('a'), holder: list(way({ g: 1 }, 1)), terms: list(way({ holder: 1, j: 1 }, 2)) }], yes: ['a'], says: 'q' }).ps[0];
  const m = w.move({ take: [{ ref: p, t: 0, h: 0 }, { ref: q, t: 0, h: 0 }], make: [{ value: '5', issuer: list(way({ a: 1, b: 1 }, 2)), holder: own('z'), terms: ALONE }], yes: ['k', 'g'], says: 'm' });
  const a = R(w, E).move(m.id); assert.deepEqual(Object.keys(a).sort(), ['answer', 'ways']); assert.deepEqual(a.ways, ['holder:' + p.id, 'issuer:0', 'terms:' + p.id, 'terms:' + q.id].sort(cmp));   // q's holder way g is met; its terms way needs j or the holder weight
  const brk = R(w, E).move(w.move({ make: [], yes: [], mod: x => { x.x = 1; } }).id); assert.deepEqual(Object.keys(brk).sort(), ['answer', 'rule']);
  assert.deepEqual(Object.keys(R(w, E).move('f'.repeat(64))), ['answer']);
  const rd = w.move({ make: [], yes: ['b', 'a'], says: 'rd' }); assert.deepEqual(R(w, E).move(rd.id), { answer: 'stands', keys: K_(['a', 'b']) });
  assert.deepEqual(R(w, E).move(spend(w, fresh(w, { says: 'sp' }).ps[0], 0, ['h0'], 's', 0).id), { answer: 'stands' });
});

// ---------- facts: a key and an id, with a weight, in a way of the terms or holder
const reading = (w, name, says) => w.move({ make: [], yes: [name], says });
t('fact: a lab\'s yes to an id meets the fact; the reading may be given or not, before or after; it adds weight and never anchors a way', E => {
  const w = new B(), SAYS = { batch: 'b7', listeria: 'no' }, Fk = F('lab', SAYS), T = list(way({ farm: 1, [Fk]: 1 }, 2)), p = w.move({ make: [{ value: '5', issuer: own('bank'), holder: own('chee'), terms: T }], yes: ['bank'] }).ps[0];
  const sa = spend(w, p, 0, ['farm'], 'a'), sb = spend(w, p, 0, [], 'b');
  lacks(R(w, E).move(sa.id), 'terms:' + p.id);                                                    // the fact is not met: no yes of lab to the id
  const fy = canon(yesOf(F.id(SAYS), 'lab'));                                                     // the lab's yes to an id of a move that is not given
  stands(E.view([...w.blocks, fy]).move(sa.id));
  lacks(E.view([...w.blocks, fy]).move(sb.id), 'terms:' + p.id);                                 // a fact alone anchors nothing: a key of the way must have said yes
  const r = reading(w, 'lab', SAYS); assert.equal(r.id, F.id(SAYS)); stands(R(w, E).move(sa.id)); lacks(R(w, E).move(sb.id), 'terms:' + p.id);
  assert.deepEqual(R(w, E).move(r.id), { answer: 'stands', keys: K_(['lab']) });
});
t('fact: another key\'s yes to the id, the lab\'s yes to another id, a reading with no yes, and a mere cite meet nothing; a cite changes no answer', E => {
  const w = new B(), SAYS = 'listeria no', Fk = F('lab', SAYS), T = list(way({ farm: 1, [Fk]: 1 }, 2)), p = w.move({ make: [{ value: '5', issuer: own('bank'), holder: own('chee'), terms: T }], yes: ['bank'] }).ps[0];
  const rd = reading(w, 'eve', SAYS); assert.equal(rd.id, F.id(SAYS));                           // eve says the same words: the same id, the wrong key
  const other = reading(w, 'lab', 'another words'), cited = w.move({ take: [{ ref: p, t: 0 }], cite: [rd, other].sort((x, y) => cmp(x.id, y.id)), make: [], yes: ['farm'], says: 'c' });
  lacks(R(w, E).move(cited.id), 'terms:' + p.id); lacks(R(w, E).move(spend(w, p, 0, ['farm'], 'd').id), 'terms:' + p.id);
  const bare = new B(), p2 = bare.move({ make: [{ value: '5', issuer: own('bank'), holder: own('chee'), terms: T }], yes: ['bank'] }).ps[0], un = bare.move({ make: [], yes: [], says: SAYS });
  lacks(R(bare, E).move(spend(bare, p2, 0, ['farm'], 'e').id), 'terms:' + p2.id); assert.equal(un.id, F.id(SAYS));
  bare.yes(un, 'lab'); stands(R(bare, E).move(spend(bare, p2, 0, ['farm'], 'e').id));              // the lab's yes arrives later: the answer rises
  for (const cites of [[], [un.id], [un.id, 'f'.repeat(64)].sort(cmp)]) stands(R(bare, E).move(bare.move({ take: [{ ref: p2, t: 0 }], cite: cites.map(id => ({ id })), make: [], yes: ['farm'], says: 'cc' + cites.length }).id));   // cites change no answer
});
t('fact: the weights add: a key and facts reach together; a fact with its own weight; the same key in two facts counts twice; two keys of one fact count each', E => {
  const w = new B(), L = (k, s) => F(k, s), f1 = L('lab', 'one'), f2 = L('lab', 'two'), f3 = L('eve', 'one');
  const mkp = T => w.move({ make: [{ value: '5', issuer: own('bank'), holder: own('h'), terms: list(T) }], yes: ['bank'], says: JSON.stringify(T).slice(0, 40) + uniq() }).ps[0];
  const yesTo = (name, s) => canon(yesOf(F.id(s), name));
  const go = (p, yes, ...fy) => { const id = spend(w, p, 0, yes, 'g' + uniq()).id; return E.view([...w.blocks, ...fy]).move(id).answer; };
  const p1 = mkp(way({ a: 1, [f1]: 1, [f2]: 1 }, 3));
  assert.equal(go(p1, ['a']), 'lacks yeses'); assert.equal(go(p1, ['a'], yesTo('lab', 'one')), 'lacks yeses'); assert.equal(go(p1, ['a'], yesTo('lab', 'one'), yesTo('lab', 'two')), 'stands');   // the same key twice, in two facts
  assert.equal(go(p1, [], yesTo('lab', 'one'), yesTo('lab', 'two')), 'lacks yeses');                                                                                                          // but a key of the way is needed
  const p2 = mkp(way({ a: 1, [f1]: 5 }, 6)); assert.equal(go(p2, ['a'], yesTo('lab', 'one')), 'stands'); assert.equal(go(p2, ['a']), 'lacks yeses');
  const p3 = mkp(way({ a: 1, [f1]: 1, [f3]: 1 }, 3));                                                                                                                                      // two keys of one id: each counts
  assert.equal(go(p3, ['a'], yesTo('lab', 'one')), 'lacks yeses'); assert.equal(go(p3, ['a'], yesTo('lab', 'one'), yesTo('eve', 'one')), 'stands'); assert.equal(go(p3, ['a'], yesTo('eve', 'one')), 'lacks yeses');
  const big = 2 ** 31 - 1, p4 = mkp(way({ a: big, [f1]: big, [f2]: big }, big)); assert.equal(go(p4, [], yesTo('lab', 'one')), 'lacks yeses');   // a fact alone, however heavy
  const p5 = mkp(way({ holder: 1, [f1]: 1 }, 2)); assert.equal(go(p5, [], yesTo('lab', 'one')), 'lacks yeses');                                                                           // `holder` anchors only when its way is met
  const p6 = mkp(way({ a: 1, b: 1, [f1]: 1 }, 2)); assert.equal(go(p6, ['a'], yesTo('lab', 'one')), 'stands'); assert.equal(go(p6, ['b'], yesTo('lab', 'one')), 'stands'); assert.equal(go(p6, ['a', 'b']), 'stands'); assert.equal(go(p6, ['a']), 'lacks yeses');
});
t('fact: a fact in a way with holder, met by a holder way; a fact cannot be named, and a fact of one id may be shared by two ways', E => {
  const w = new B(), Fk = F('lab', 'w'), H = list(way({ h: 1 }, 1)), T = list(way({ holder: 1, [Fk]: 1 }, 2), way({ k: 1, [Fk]: 1 }, 2)), p = w.move({ make: [{ value: '5', issuer: own('bank'), holder: H, terms: T }], yes: ['bank'] }).ps[0];
  const fy = canon(yesOf(F.id('w'), 'lab'));
  const a = (t, h, yes, extra = []) => { const id = w.move({ take: [{ ref: p, t, h }], make: [], yes, says: 'x' + t + h + yes }).id; return E.view([...w.blocks, ...extra]).move(id); };
  stands(a(0, 0, ['h'], [fy])); lacks(a(0, 0, ['h']), 'terms:' + p.id); lacks(a(0, 0, [], [fy]), 'holder:' + p.id, 'terms:' + p.id);
  stands(a(1, undefined, ['k'], [fy])); lacks(a(1, undefined, [], [fy]), 'terms:' + p.id);
});

// ---------- blame: a key said yes to two takers
const takers = (w, p, plans) => plans.map(([t, yes, h], i) => w.move({ take: [{ ref: p, t, h }], make: [], yes, says: 'tk' + i + JSON.stringify(plans[i]) }));
const keysOf = (w, E, p) => E.view(w.blocks).promise(p.id, 50);
t('blame: a key needed in every way is named on every double take', E => {
  const w = new B(), T = list(way({ a: 1, b: 1 }, 2), way({ a: 1, c: 1 }, 2)), p = w.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T }], yes: ['x'] }).ps[0];
  const [m1, m2] = takers(w, p, [[0, ['a', 'b']], [1, ['a', 'c']]]); const r = keysOf(w, E, p);
  assert.deepEqual(r, { rung: 'taken twice', takers: [m1.id, m2.id].sort(cmp), keys: K_(['a']), conflicts: [] });
  const w2 = new B(), p2 = w2.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T }], yes: ['x'] }).ps[0], [n1, n2] = takers(w2, p2, [[0, ['a', 'b', 'c']], [1, ['a', 'c']]]);   // c signed both but sits only in one shown way
  assert.deepEqual(keysOf(w2, E, p2).keys, K_(['a', 'c']).filter(k => k === K('a').pub || false)); void n1; void n2;
  const w3 = new B(), p3 = w3.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T }], yes: ['x'] }).ps[0]; takers(w3, p3, [[0, ['a', 'b']], [0, ['a', 'b', 'zz']]]);
  assert.deepEqual(keysOf(w3, E, p3).keys, K_(['a', 'b']));                                       // the same way twice: both keys
});
t('blame: a key that said yes to both takers but sits in the shown way of one only is not named', E => {
  const w = new B(), T = list(way({ a: 1, b: 1 }, 1), way({ a: 1, c: 1 }, 1)), p = w.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T }], yes: ['x'] }).ps[0];
  takers(w, p, [[0, ['b', 'c']], [1, ['c', 'a']]]);            // c signed both; c is in way 1 only, shown by the second taker
  const r = keysOf(w, E, p); assert.equal(r.rung, 'taken twice'); assert.deepEqual(r.keys, []);
  const w2 = new B(), p2 = w2.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T }], yes: ['x'] }).ps[0]; takers(w2, p2, [[0, ['a']], [1, ['a']]]); assert.deepEqual(keysOf(w2, E, p2).keys, K_(['a']));
});
t('blame: the fact-weight trap names nobody: in {a(1)+b(1)+fact(1) reach 2} one taker uses a and the fact, the other b and the fact', E => {
  const w = new B(), Fk = F('lab', 'pass'), T = list(way({ a: 1, b: 1, [Fk]: 1 }, 2)), p = w.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T }], yes: ['x'] }).ps[0];
  w.blocks.push(canon(yesOf(F.id('pass'), 'lab')));
  const [m1, m2] = takers(w, p, [[0, ['a']], [0, ['b']]]); stands(R(w, E).move(m1.id)); stands(R(w, E).move(m2.id));
  assert.deepEqual(keysOf(w, E, p), { rung: 'taken twice', takers: [m1.id, m2.id].sort(cmp), keys: [], conflicts: [] });
  const w2 = new B(), p2 = w2.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T }], yes: ['x'] }).ps[0]; w2.blocks.push(canon(yesOf(F.id('pass'), 'lab')));
  const ms = takers(w2, p2, [[0, ['a']], [0, ['a', 'b']]]); assert.deepEqual(keysOf(w2, E, p2).keys, K_(['a'])); void ms;      // a used by both: named
});
t('blame: the signer of a fact is never named for the fact; a key that is in `keys` and in a fact is named by its keys', E => {
  const w = new B(), Fk = F('lab', 'w'), T = list(way({ a: 1, [Fk]: 2 }, 2)), p = w.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T }], yes: ['x'] }).ps[0];
  w.blocks.push(canon(yesOf(F.id('w'), 'lab')));
  const [m1, m2] = takers(w, p, [[0, ['a', 'lab']], [0, ['a', 'lab']]]);                          // lab signs both moves, and its fact is met, but lab is in no `keys`
  assert.equal(R(w, E).move(m1.id).answer, 'stands'); assert.deepEqual(keysOf(w, E, p).keys, K_(['a'])); void m2;
  const w2 = new B(), T2 = list(way({ lab: 1, [Fk]: 1 }, 2)), q = w2.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T2 }], yes: ['x'] }).ps[0]; w2.blocks.push(canon(yesOf(F.id('w'), 'lab')));
  takers(w2, q, [[0, ['lab']], [0, ['lab']]]); assert.deepEqual(keysOf(w2, E, q).keys, K_(['lab']));   // lab is a key of the way too: named
});
t('blame: three witnesses, two of three: any two takers share a witness, and always name one', E => {
  const T = list(way({ sam: 1, ola: 1, dee: 1 }, 2)), pairs = [['sam', 'ola'], ['sam', 'dee'], ['ola', 'dee']];
  for (const [i, x] of pairs.entries()) for (const [j, y] of pairs.entries()) { if (j < i) continue;
    const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('bea'), holder: own('eve'), terms: T }], yes: ['bea'] }).ps[0], ms = takers(w, p, [[0, x], [0, y]]);
    const r = keysOf(w, E, p), shared = x.filter(k => y.includes(k)); assert.equal(r.rung, 'taken twice'); assert.deepEqual(r.keys, K_(shared)); assert.ok(shared.length >= 1); if (i !== j) assert.equal(shared.length, 1); void ms; }
  const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('bea'), holder: own('eve'), terms: T }], yes: ['bea'] }).ps[0]; takers(w, p, [[0, ['sam', 'ola']], [0, ['ola', 'dee']], [0, ['sam', 'dee']]]);
  assert.deepEqual(keysOf(w, E, p).keys, K_(['sam', 'ola', 'dee']));                                  // three takers: each key sits in two of them
});
t('blame: three takers name the keys in at least two of them, and only those', E => {
  const T = list(way({ a: 1, b: 1, c: 1, d: 1 }, 2)), w = new B(), p = w.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T }], yes: ['x'] }).ps[0], ms = takers(w, p, [[0, ['a', 'b']], [0, ['b', 'c']], [0, ['c', 'd']]]);
  assert.deepEqual(keysOf(w, E, p), { rung: 'taken twice', takers: ms.map(m => m.id).sort(cmp), keys: K_(['b', 'c']), conflicts: [] });
});
t('blame: the keys of the terms way and of the holder way are pooled for a taker; a key in the terms way of one and the holder way of another is named; a key twice in one taker counts once', E => {
  const T = list(way({ holder: 1, k: 1 }, 1)), H = list(way({ k: 1, z: 1 }, 1), way({ y: 1 }, 1)), w = new B(), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: H, terms: T }], yes: ['a'] }).ps[0];
  takers(w, p, [[0, ['k'], 0], [0, ['y'], 1]]); assert.deepEqual(keysOf(w, E, p).keys, []);        // k in one taker only (twice), y in the other
  const w2 = new B(), p2 = w2.move({ make: [{ value: '5', issuer: own('a'), holder: H, terms: T }], yes: ['a'] }).ps[0]; takers(w2, p2, [[0, ['k', 'z'], 0], [0, ['k'], undefined]]); assert.deepEqual(keysOf(w2, E, p2).keys, K_(['k']));   // k in the holder way of one, in the terms way of the other
  const w3 = new B(), p3 = w3.move({ make: [{ value: '5', issuer: own('a'), holder: H, terms: T }], yes: ['a'] }).ps[0]; takers(w3, p3, [[0, ['k', 'y'], 1], [0, ['y'], 1]]); assert.deepEqual(keysOf(w3, E, p3).keys, K_(['y']));   // y sits in the holder way both show; k in one taker only
  const w5 = new B(), p5 = w5.move({ make: [{ value: '5', issuer: own('a'), holder: H, terms: T }], yes: ['a'] }).ps[0]; takers(w5, p5, [[0, ['k', 'y'], 0], [0, ['y'], 1]]); assert.deepEqual(keysOf(w5, E, p5).keys, []);   // y signed both but the first taker did not show y's way
  const hold = new B(), HH = list(way({ h1: 1, h2: 1 }, 2)), p4 = hold.move({ make: [{ value: '5', issuer: own('a'), holder: HH, terms: list(way({ holder: 1 }, 1)) }], yes: ['a'] }).ps[0];
  const [x1, x2] = takers(hold, p4, [[0, ['h1', 'h2'], 0], [0, ['h1', 'h2'], 0]]); assert.deepEqual(keysOf(hold, E, p4).keys, K_(['h1', 'h2'])); void x1; void x2;
});
t('blame: a taker that does not stand is no taker and names no key; a yes that does not verify names nobody', E => {
  const T = list(way({ a: 1, b: 1 }, 2)), w = new B(), p = w.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T }], yes: ['x'] }).ps[0];
  const [m1, m2] = takers(w, p, [[0, ['a', 'b']], [0, ['a']]]); lacks(R(w, E).move(m2.id), 'terms:' + p.id);
  assert.deepEqual(keysOf(w, E, p), { rung: 'taken', takers: [m1.id], conflicts: [] });
  w.blocks.push(canon({ ...yesOf(m2.id, 'b'), signature: '0'.repeat(15712) })); assert.equal(keysOf(w, E, p).rung, 'taken');
  w.yes(m2, 'b'); assert.deepEqual(keysOf(w, E, p).keys, K_(['a', 'b']));
});

// ---------- the rungs of a promise
t('promise rungs: incomplete (a move behind it is missing or does not stand), no taker, taken, taken twice; each lists as the table says', E => {
  const w = new B(), a = w.move({ make: [{ value: '10', issuer: own('a'), holder: own('h'), terms: ALONE }], yes: [] }), pa = a.ps[0];     // a lacks yeses: it does not stand
  assert.deepEqual(R(w, E).promise(pa.id, 5), { rung: 'incomplete', incomplete: [a.id] });
  w.yes(a, 'a'); assert.deepEqual(R(w, E).promise(pa.id, 5), { rung: 'no taker', conflicts: [] });
  const m1 = w.move({ take: [{ ref: pa, h: 0 }], make: [{ value: '10', carry: pa, from: pa, holder: own('x') }], yes: ['h'], says: 'm1' });
  assert.deepEqual(R(w, E).promise(pa.id, 5), { rung: 'taken', takers: [m1.id], conflicts: [] });
  const m2 = w.move({ take: [{ ref: pa, h: 0 }], make: [{ value: '10', carry: pa, from: pa, holder: own('y') }], yes: ['h'], says: 'm2' });
  assert.deepEqual(R(w, E).promise(pa.id, 5), { rung: 'taken twice', takers: [m1.id, m2.id].sort(cmp), keys: K_(['h']), conflicts: [] }); stands(R(w, E).move(m1.id)); stands(R(w, E).move(m2.id));   // a conflict never undoes a move
  const lacking = w.move({ take: [{ ref: pa, h: 0 }], make: [], yes: [], says: 'm3' }); assert.deepEqual(R(w, E).promise(pa.id, 5).takers.length, 2); void lacking;   // a mover that lacks yeses is no taker
  assert.deepEqual(R(w, E).promise(m1.id + '/0', 5), { rung: 'no taker', conflicts: [{ promise: pa.id, takers: [m1.id, m2.id].sort(cmp), keys: K_(['h']) }] });
  assert.deepEqual(R(w, E).promise(m1.id + '/0', 1), { rung: 'past the bound' }); assert.deepEqual(R(w, E).promise(m1.id + '/0', 2), { rung: 'no taker', conflicts: [{ promise: pa.id, takers: [m1.id, m2.id].sort(cmp), keys: K_(['h']) }] });
});
t('promise rungs: the moves behind a promise are counted once each, its maker among them; a maker that does not stand ends the walk there', E => {
  const w = new B(), m0 = fresh(w, { says: 'm0', value: '8' }), p0 = ref(m0);
  const m1 = w.move({ take: [{ ref: p0, h: 0 }], make: [{ value: '4', draw: [[p0, '4']], holder: own('h1') }, { value: '4', draw: [[p0, '4']], holder: own('h1') }], yes: ['h0'], says: 'm1' }), c1 = ref(m1, 0), c2 = ref(m1, 1);
  const m2 = w.move({ take: [{ ref: c1, h: 0 }, { ref: c2, h: 0 }], make: [{ value: '8', draw: [[c1, '4'], [c2, '4']], holder: own('h2') }], yes: ['h1'], says: 'm2' }), d = ref(m2);
  assert.deepEqual(R(w, E).promise(d.id, 3), { rung: 'no taker', conflicts: [] });               // m2, m1 (once, for both c1 and c2) and m0
  assert.deepEqual(R(w, E).promise(d.id, 2), { rung: 'past the bound' });
  // a maker that does not stand ends the walk: m0' lacks yeses, so what lies behind it is not read
  const x0 = w.move({ make: [{ value: '8', issuer: own('a'), holder: own('h0'), terms: ALONE }], yes: [], says: 'x0' }), x1 = w.move({ take: [{ ref: ref(x0), h: 0 }], make: [{ value: '8', carry: ref(x0), from: ref(x0), holder: own('h1') }], yes: ['h0'], says: 'x1' });
  const x2 = w.move({ take: [{ ref: ref(x1), h: 0 }], make: [{ value: '8', carry: ref(x1), from: ref(x1), holder: own('h2') }], yes: ['h1'], says: 'x2' });
  assert.deepEqual(R(w, E).promise(ref(x1).id, 5), { rung: 'incomplete', incomplete: [x0.id] }); stands(R(w, E).move(x1.id));
  assert.deepEqual(R(w, E).promise(ref(x2).id, 5), { rung: 'incomplete', incomplete: [x0.id] });    // x1 stands, so the walk goes on to x0, which does not
  // the walk ends at a maker that does not stand: y0 stands, z0 takes y0 but lacks yeses, z1 takes z0's promise: behind z1's promise are z1 and z0, and y0 is not counted
  const y0 = fresh(w, { says: 'y0' }), z0 = w.move({ take: [{ ref: ref(y0), h: 0 }], make: [{ value: '20', carry: ref(y0), from: ref(y0), holder: own('h1') }], yes: [], says: 'z0' });
  const z1 = w.move({ take: [{ ref: ref(z0), h: 0 }], make: [{ value: '20', carry: ref(z0), from: ref(z0), holder: own('h2') }], yes: ['h1'], says: 'z1' });
  assert.deepEqual(R(w, E).promise(ref(z1).id, 2), { rung: 'incomplete', incomplete: [z0.id] }); assert.deepEqual(R(w, E).promise(ref(z1).id, 1), { rung: 'past the bound' });
  w.yes(z0, 'h0'); assert.deepEqual(R(w, E).promise(ref(z1).id, 2), { rung: 'past the bound' }); assert.deepEqual(R(w, E).promise(ref(z1).id, 3), { rung: 'no taker', conflicts: [] });   // now z0 stands and y0 lies behind
});
t('promise rungs: a taker counts when it stands by section 4, whatever lies behind it; rung 1 names no conflict; rungs 2 to 4 list the conflicts of the promises it came from at any depth', E => {
  const w = new B(), g0 = fresh(w, { says: 'g0' }), q = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h0'), terms: ALONE }], yes: [], says: 'q' }).ps[0], p = ref(g0);   // q's maker lacks yeses
  const t0 = w.move({ take: [{ ref: p, h: 0 }, { ref: q, h: 0 }], make: [{ value: '20', draw: [[p, '20']], holder: own('h1') }, { value: '5', draw: [[q, '5']], holder: own('h1') }], yes: ['h0'], says: 't0' });
  stands(R(w, E).move(t0.id)); assert.deepEqual(R(w, E).promise(p.id, 9), { rung: 'taken', takers: [t0.id], conflicts: [] });   // the maker of q, behind another take, is not behind p
  assert.equal(R(w, E).promise(q.id, 9).rung, 'incomplete');
  const t1 = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '20', carry: p, from: p, holder: own('h9') }], yes: ['h0'], says: 't1' });   // p is taken twice
  const down = w.move({ take: [{ ref: ref(t0, 0), h: 0 }], make: [{ value: '20', carry: ref(t0, 0), from: ref(t0, 0), holder: own('h3') }], yes: ['h1'], says: 'down' }), d1 = ref(down);
  const a = R(w, E).promise(d1.id, 9); assert.equal(a.rung, 'no taker'); assert.deepEqual(a.conflicts, [{ promise: p.id, takers: [t0.id, t1.id].sort(cmp), keys: K_(['h0']) }]);
  const deeper = w.move({ take: [{ ref: d1, h: 0 }], make: [{ value: '20', carry: d1, from: d1, holder: own('h4') }], yes: ['h3'], says: 'deeper' }); const b = R(w, E).promise(ref(deeper).id, 9); assert.deepEqual(b.conflicts.map(c => c.promise), [p.id]);   // at any depth
  assert.deepEqual(R(w, E).promise(d1.id, 9).conflicts, a.conflicts);
  const lone = R(w, E).promise(q.id, 9); assert.equal('conflicts' in lone, false);
  const lost = w.move({ take: [{ ref: d1, h: 0 }], make: [], yes: [], says: 'lost' }); assert.equal(R(w, E).promise(d1.id, 9).rung, 'taken');   // `lost` lacks yeses, so it is no taker
  const third = w.move({ take: [{ ref: d1, h: 0 }], make: [], yes: ['h3'], says: 'third' }); assert.equal(R(w, E).promise(d1.id, 9).rung, 'taken twice'); void lost; void third;
});
t('promise rungs: no such promise when the maker is given and breaks rule 1 or has no such place; past the bound says no more', E => {
  const w = new B(), a = fresh(w, { says: 'a' }), b = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h0'), terms: ALONE }], yes: ['a'], says: 'b', mod: m => { m.x = 1; } });
  assert.deepEqual(R(w, E).promise(a.id + '/1', 9), { rung: 'no such promise' }); assert.deepEqual(R(w, E).promise(b.id + '/0', 9), { rung: 'no such promise' });
  const t1 = w.move({ take: [{ ref: ref(a), h: 0 }], make: [{ value: '20', carry: ref(a), from: ref(a), holder: own('h1') }], yes: ['h0'], says: 't1' }); const p1 = ref(t1);
  assert.deepEqual(R(w, E).promise(p1.id, 1), { rung: 'past the bound' }); assert.deepEqual(Object.keys(R(w, E).promise(p1.id, 1)), ['rung']);
  for (const id of [a.id, a.id + '/', a.id + '/-1', a.id + '/01', a.id + '/1.0', a.id.toUpperCase() + '/0', a.id + '/2147483648', '/0', '', 'x', a.id + '/0/0', a.id + ' /0']) assert.deepEqual(R(w, E).promise(id, 9), { rung: 'no such promise' }, id.slice(60));
  assert.deepEqual(R(w, E).promise(a.id + '/2147483647', 9), { rung: 'no such promise' });
});
t('promise rungs: the bound is judged before the id and past the bound is checked before the rung', E => {
  const w = new B(), a = fresh(w, { says: 'a' });
  for (const bad of [0, -3, 0.5, '2', null]) assert.throws(() => R(w, E).promise('not an id', bad), RangeError);
  assert.deepEqual(R(w, E).promise('not an id', 1), { rung: 'no such promise' });
  assert.deepEqual(R(w, E).promise(a.id + '/0', 1), { rung: 'no taker', conflicts: [] });        // one move behind it, and the bound is 1: not past
  assert.deepEqual(R(w, E).promise('1'.repeat(64) + '/0', 1), { rung: 'incomplete', incomplete: ['1'.repeat(64)] });
});

// ---------- mutation audit: the bound. A BigInt of 1 or more is a bound of any size, one of 0 or less is no bound; a walk stops at the bound; a promise reached twice is walked once (the work counter of the engines that have one)
t('bound: a BigInt of 1 or more is a bound of any size, one of 0 or less is no bound; the walk stops at the bound; a promise reached by two routes is walked once', E => {
  const w = new B(), a = fresh(w, { says: 'a' }), v = R(w, E);
  for (const bad of [0n, -1n, -(2n ** 70n), 1.5, 0.5, 2.000001]) { for (const f of [() => v.promise(a.id + '/0', bad), () => v.promise('x', bad), () => v.promise(5, bad)]) { let e; try { f(); } catch (x) { e = x; } assert.ok(e instanceof RangeError, String(bad)); } }
  for (const good of [1n, 2n, 2n ** 70n]) assert.deepEqual(v.promise(a.id + '/0', good), v.promise(a.id + '/0', good > 1000n ? 1000 : Number(good)), String(good));   // a BigInt bound is the same bound as the number
  // a long chain: with a bound of 3 the walk stops after a few moves, with a bound of 1000 it reads them all, and the answers are past the bound and no taker
  const chain = n => { const c = new B(); let q = fresh(c, { says: 'c0' }).ps[0]; const ms = []; for (let k = 0; k < n; k++) { const m = c.move({ take: [{ ref: q, h: 0 }], make: [{ value: '20', carry: q, from: q, holder: own('h0') }], yes: ['h0'], says: 'c' + (k + 1) }); ms.push(m.id); q = m.ps[0]; } return { c, ms, q }; };
  const { c, ms, q } = chain(60), r = E.view(c.blocks); for (const m of ms) r.move(m);   // the moves are judged first, so what is counted is the walk
  const walk = b => { const o = E.ops?.(); const ans = r.promise(q.id, b); return [E.ops ? E.ops() - o : 0, ans]; };
  const [lo, alo] = walk(3), [hi, ahi] = walk(1000);
  assert.deepEqual(alo, { rung: 'past the bound' }); assert.deepEqual(ahi, { rung: 'no taker', conflicts: [] }); assert.deepEqual(r.promise(q.id, 61), ahi); assert.deepEqual(r.promise(q.id, 60), { rung: 'past the bound' });
  const counts = !!E.ops && hi > 10;   // an engine whose work counter does not count the walk (engine 2 counts only the signatures it checks) has no count to read, as the engines of Rust and WebAssembly have none
  if (counts) assert.ok(lo < 20 && hi > 100 && hi > 5 * lo, 'ops at bound 3: ' + lo + ', at bound 1000: ' + hi);
  // layers of promises sold twice and joined: each promise is walked once, so twice the layers is twice the work, never the square or the power of it
  const layers = n => { const d = new B(), H = own('c'), mk = (ref, v, h) => d.move({ take: [{ ref, h: 0 }], make: [{ value: v, carry: ref, holder: h }], yes: ['c'] }); let p = d.move({ make: [{ value: '8', issuer: own('a'), holder: H, terms: ALONE }], yes: ['a'] }).ps[0], val = 8; const all = [];
    for (let i = 0; i < n; i++) { const m1 = mk(p, String(val), H), m2 = mk(p, String(val), own('c2')), m3 = d.move({ take: [{ ref: m1.ps[0], h: 0 }, { ref: m2.ps[0], h: 0 }], make: [{ value: String(2 * val), carry: p, holder: H }], yes: ['c', 'c2'] }); all.push(m1.id, m2.id, m3.id); p = m3.ps[0]; val *= 2; }
    const rd = E.view(d.blocks); for (const m of all) rd.move(m); const o = E.ops?.(); const ans = rd.promise(p.id, 99999); assert.deepEqual(ans, { rung: 'no taker', conflicts: ans.conflicts }); return E.ops ? E.ops() - o : 0; };
  if (counts) { const [x, y] = [6, 12].map(layers); assert.ok(y / x < 2.6, 'ops for 6 and 12 layers: ' + x + ', ' + y); }
  assert.throws(() => r.promise(q.id, 0), RangeError);   // a call that throws: this test is run on every engine by props.mjs, not recorded as a world
});
