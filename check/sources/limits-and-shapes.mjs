// Limits and shapes of core.md: which block is read, which is refused, which move breaks rule 1, and the numbers at their edges.
// Type dispatch, `says`, the flat move, the promise (`show` or `from`), typed ways, shows, Merkle, bytes, amounts and the arithmetic of rules 5 and 6.
// Every test takes the engine E and reads answers in the shapes of core.md (no words here). A move is judged alone: move(id) takes no bound.
let uid = 0; const uniq = () => ++uid;   // a distinct `says` each call, the same on every run
import assert from 'node:assert/strict';
import { B as B0, K_, ALONE, F, K, canon, cmp, key, list, own, way, idOf, yesOf, sha256hex, batchBlock, yesMsg, leafOf } from '../lib/build.mjs';
import { signFresh } from '../lib/keysig.mjs';

// the builder hands a list (ALONE, own(..)) into a move by reference: a `mod` must never write into a list the other worlds share, so the lists are copied first
class B extends B0 { move(o = {}) { if (!o.mod) return super.move(o); const f = o.mod; return super.move({ ...o, mod: m => { for (const p of m.makes ?? []) if (p && typeof p === 'object') for (const k of ['issuer', 'holder', 'terms']) if (p[k] && typeof p[k] === 'object' && !Array.isArray(p[k])) p[k] = { ...p[k] }; f(m); } }); } }

export const LIMITS_AND_SHAPES = [];
const t = (name, fn) => LIMITS_AND_SHAPES.push([name, fn]);
const Z = n => '0'.repeat(n), H64 = Z(64), HX = 'ab'.repeat(32);
const V = (w, E) => ({ move: i => E.view(w.blocks).move(i), promise: (i, b) => E.view(w.blocks).promise(i, b), ids: () => E.view(w.blocks).ids(), get refused() { return E.view(w.blocks).refused; } });   // read when asked
const R = (blocks, E) => E.view(blocks);
const mkP = (w, v = '5', by = 'a', holder = 'b', terms = ALONE, y = [by], o = {}) => w.move({ make: [{ value: v, issuer: own(by), holder: own(holder), terms }], yes: y, ...o });
const nest = k => { let v = 1; for (let i = 0; i < k; i++) v = [v]; return v; };
const BREAKS = rule => ({ answer: 'breaks', rule });
const MISSING = { answer: 'missing' };
const stands = a => assert.equal(a.answer, 'stands', JSON.stringify(a).slice(0, 300));
const lacks = (a, ...ways) => { assert.equal(a.answer, 'lacks yeses', JSON.stringify(a).slice(0, 300)); assert.deepEqual(a.ways, ways); };
const fresh = (w, mod, o = {}) => w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod, ...o });   // a fresh promise whose issuer show is {a}
const sh = m => m.makes[0].show;                                                    // the issuer show of the first fresh promise
const tk = (m, id) => m.takes[id ?? Object.keys(m.takes)[0]];                       // a take entry of the move
const onlyRefused = (E, blocks, n) => { const v = R(blocks, E); assert.equal(v.refused, n); assert.deepEqual(v.ids(), []); };

// ---------- type dispatch
t('type dispatch: a block with no type, a type that is not text, or another text is refused; "move" is a move, "yes" a yes; a refused block spoils nothing', E => {
  const w = new B(), ok = mkP(w), base = w.blocks.length;
  const other = (type, extra = {}) => canon({ type, ...extra });
  const refused = [
    '{}', canon({ makes: [] }), canon({ says: HX }),                                       // no type
    other(5), other(true), other([]), other(['move']), other({ type: 'move' }), other(1.5 === 1 ? 1 : 7),   // a type that is not text
    other('Move'), other('MOVE'), other('moves'), other('move2'), other(''), other('Yes'), other('yes '), other('drop'), other('cut'), other('message'),   // another core
    canon({ key: key('a'), move: HX, signature: 'c' }), canon({ key: key('a'), root: HX, count: 1, moves: {}, signature: 'c' }),   // yes-shaped but no type
  ];
  const v = R([...w.blocks, ...refused], E); assert.equal(v.refused, refused.length); assert.deepEqual(v.ids(), [ok.id]); stands(v.move(ok.id));
  for (const b of refused) assert.deepEqual(R([b], E).ids(), [], b.slice(0, 60));
  assert.deepEqual(R([other('move2')], E).move(idOf({ type: 'move2' })), MISSING);   // a refused block has no id
  assert.deepEqual(R([...w.blocks.slice(0, base)], E).move(ok.id), { answer: 'stands' });
  const rd = R([canon({ type: 'move' })], E); assert.equal(rd.refused, 0); assert.deepEqual(rd.move(idOf({ type: 'move' })), { answer: 'stands', keys: [] });   // {type:"move"} alone is a reading
});
t('type dispatch: a yes of a wrong shape is refused, never a move; a move that wears the fields of a yes breaks rule 1', E => {
  const w = new B(), p = mkP(w), y = yesOf(p.id, 'a'), good = { ...y };
  assert.equal(R([canon(good)], E).refused, 0);
  const bad = [
    { ...good, extra: 1 }, { ...good, move: p.id }, { ...good, state: {} },                 // an extra key
    ...['key', 'root', 'count', 'moves', 'signature'].map(k => { const c = { ...good }; delete c[k]; return c; }),   // a missing field
    { ...good, key: 5 }, { ...good, key: ['a'] }, { ...good, signature: 5 }, { ...good, signature: ['x'] }, { ...good, root: 5 }, { ...good, root: 'a' }, { ...good, root: HX.toUpperCase() }, { ...good, root: 'g'.repeat(64) },
    { ...good, ways: 0 }, { ...good, ways: 2 ** 31 }, { ...good, ways: '1' }, { ...good, ways: 1.5 }, { ...good, ways: -1 }, { ...good, ways: true },
    { ...good, moves: [] }, { ...good, moves: 'x' }, { ...good, moves: 5 },
  ];
  for (const b of bad) assert.equal(R([canon(b)], E).refused, 1, canon(b).slice(0, 120));
  const asMove = { ...good, type: 'move' }, id = idOf(asMove);                                  // the same fields, typed "move": a move of the wrong shape
  const v = R([canon(asMove)], E); assert.equal(v.refused, 0); assert.deepEqual(v.ids(), [id]); assert.deepEqual(v.move(id), BREAKS(1));
  assert.equal(R([...w.blocks, ...bad.map(canon)], E).refused, bad.length); stands(R([...w.blocks, ...bad.map(canon)], E).move(p.id));
});
t('refused: the count is the blocks refused, each given block once, a repeat that is read is not refused, a repeat that is refused counts again', E => {
  const w = new B(), a = mkP(w), junk = ['x', '[1]', '{}', '', canon({ type: 'other' }), canon({ type: 5 })];
  assert.equal(R([...w.blocks, ...junk], E).refused, junk.length);
  assert.equal(R([...w.blocks, ...w.blocks, ...w.blocks], E).refused, 0);
  assert.equal(R([...w.blocks, canon({ type: 'x' }), canon({ type: 'x' })], E).refused, 2);
  assert.equal(R([], E).refused, 0); stands(R([...junk, ...w.blocks], E).move(a.id));
});

// ---------- says is the hash of her words
t('says: 64 lowercase hex, the hash of her words; anything else breaks rule 1; absent is fine', E => {
  const w = new B(), at = s => fresh(w, m => { m.says = s; });
  stands(V(w, E).move(at(HX).id)); stands(V(w, E).move(fresh(w).id));
  for (const s of [HX.slice(1), HX + 'a', HX.toUpperCase(), 'g' + HX.slice(1), 'A'.repeat(64), '', ' ' + HX.slice(1), 'hello', 5, 0, true, false, [], [HX], {}, { a: HX }]) assert.deepEqual(V(w, E).move(at(s).id), BREAKS(1), JSON.stringify(s));
  assert.deepEqual(V(w, E).move(fresh(w, m => { m.says = HX.slice(0, 63) + 'F'; }).id), BREAKS(1));
  const a = fresh(w, null, { says: { any: ['json', 1, true, null] } }), b = fresh(w, null, { says: 'words' }), c = fresh(w, null, { says: 'words' });
  assert.equal(a.mv.says, sha256hex(a.words)); assert.equal(b.id, c.id); assert.notEqual(a.id, b.id); stands(V(w, E).move(a.id));   // a null inside her words is hashed, never in the block
  assert.equal(fresh(w, null, { says: null }).mv.says, sha256hex('null')); stands(V(w, E).move(fresh(w, null, { says: null }).id));
  const rd = w.move({ make: [], yes: ['a'], says: 'x' }); assert.deepEqual(V(w, E).move(rd.id), { answer: 'stands', keys: K_(['a']) });
  assert.deepEqual(V(w, E).move(w.move({ make: [], yes: [], says: '' }).id), { answer: 'stands', keys: [] });   // the words may be empty: the hash of nothing is 64 hex
  assert.deepEqual(V(w, E).move(w.move({ make: [], yes: [], mod: m => { m.says = ''; } }).id), BREAKS(1));
});

// ---------- the flat move
t('the flat move: only type, takes, cites, makes and says; an empty one breaks rule 1; an extra key anywhere breaks rule 1', E => {
  const w = new B(), p = mkP(w).ps[0];
  const take = mod => w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '5', carry: p, from: p, holder: own('c') }], yes: ['b'], says: 't', mod });
  stands(V(w, E).move(take().id));
  const one = mod => V(w, E).move(take(mod).id);
  for (const [nm, mod] of [
    ['takes {}', m => { m.takes = {}; }], ['cites []', m => { m.cites = []; }], ['makes []', m => { m.makes = []; }], ['says ""', m => { m.says = ''; }],
    ['takes []', m => { m.takes = []; }], ['takes null-free text', m => { m.takes = 'x'; }], ['makes {}', m => { m.makes = {}; }], ['makes as an object', m => { m.makes = { 0: m.makes[0] }; }], ['cites as an object', m => { m.cites = {}; }],
    ['an extra key of the move', m => { m.x = 1; }], ['state', m => { m.state = {}; }], ['refs', m => { m.refs = {}; }], ['shows', m => { m.shows = {}; }], ['rule_set', m => { m.rule_set = HX; }], ['kind', m => { m.kind = 'owe'; }],
    ['an extra key of a promise', m => { m.makes[0].x = 1; }], ['a promise kind', m => { m.makes[0].kind = 'owe'; }], ['an extra key of an amount', m => { m.makes[0].amount.x = 1; }],
    ['an extra key of a list', m => { m.makes[0].holder.x = 1; }], ['an extra key of the issuer list', m => { m.makes[0].issuer.x = 1; }], ['an extra key of the terms list', m => { m.makes[0].terms.x = 1; }],
    ['an extra key of a take entry', m => { tk(m).x = 1; }], ['an extra key of a show', m => { tk(m).terms.x = 1; }], ['an extra key of a way', m => { tk(m).terms.way.x = 1; }], ['burn in a way', m => { tk(m).terms.way.burn = true; }],
    ['a take entry that is not an object', m => { m.takes[Object.keys(m.takes)[0]] = [tk(m)]; }], ['a take entry with no terms', m => { delete tk(m).terms; }], ['a take entry of only a holder', m => { const e = tk(m); delete e.terms; e.holder = { index: 0, proof: [], way: way({ b: 1 }, 1) }; }],
    ['a show with no way', m => { delete tk(m).terms.way; }], ['a show with no index', m => { delete tk(m).terms.index; }], ['a show with no proof', m => { delete tk(m).terms.proof; }],
    ['a show of a way that is no object', m => { tk(m).terms.way = 'ways'; }], ['a promise with no amount', m => { delete m.makes[0].amount; }], ['a promise with no holder', m => { delete m.makes[0].holder; }],
    ['a promise with no issuer', m => { delete m.makes[0].issuer; }], ['a promise with no terms', m => { delete m.makes[0].terms; }], ['an amount with no unit', m => { delete m.makes[0].amount.unit; }], ['an amount with no value', m => { delete m.makes[0].amount.value; }],
    ['a list with no root', m => { delete m.makes[0].holder.root; }], ['a list with no ways', m => { delete m.makes[0].holder.ways; }],
  ]) assert.deepEqual(one(mod), BREAKS(1), nm);
  assert.deepEqual(V(w, E).promise(p.id, 9), { rung: 'taken', takers: [take().id], conflicts: [] });   // the broken ones are no takers
  assert.deepEqual(V(w, E).move(take(m => { delete m.type; }).id), MISSING);                 // no type: no block
  assert.deepEqual(V(w, E).move(take(m => { delete m.takes; }).id), BREAKS(5));              // it carries on from a take it does not have
  stands(V(w, E).move(take(m => { delete m.makes; }).id));                                   // it only takes
});
t('the flat move: a take with a type that is not a move is refused; an empty move is a reading; a move that takes something and makes nothing is no reading', E => {
  const w = new B(), p = mkP(w).ps[0];
  const bare = w.move({ make: [], yes: [] }); assert.deepEqual(bare.mv, { type: 'move' }); assert.deepEqual(V(w, E).move(bare.id), { answer: 'stands', keys: [] });
  const spend = w.move({ take: [{ ref: p, h: 0 }], make: [], yes: ['b', 'zz'] }); assert.deepEqual(V(w, E).move(spend.id), { answer: 'stands' });   // no `keys`: a move that takes is no reading
  const spend2 = w.move({ take: [{ ref: p, h: 0 }], make: [], yes: ['b'], says: 'for the bread' }); assert.equal(V(w, E).move(spend2.id).keys, undefined);
  const mk = mkP(w, '3'); assert.equal(V(w, E).move(mk.id).keys, undefined);                   // a move that makes something names none
  const sy = w.move({ make: [], yes: ['a', 'b'], says: 'a reading' }); assert.deepEqual(V(w, E).move(sy.id), { answer: 'stands', keys: K_(['a', 'b']) });
});
t('cites: plain pointers; a move id or a promise id in ascending order of bytes without repeat; only the spelling is checked and no answer changes', E => {
  const w = new B(), many = w.move({ make: Array.from({ length: 12 }, () => ({ value: '1', issuer: own('a'), holder: own('b'), terms: ALONE })), yes: ['a'] }), plain = mkP(w, '9');
  const c = (cite, o = {}) => w.move({ take: [{ ref: plain.ps[0], h: 0 }], cite, make: [], yes: ['b'], says: JSON.stringify(cite.map(x => x.id)), ...o });
  const base = V(w, E).move(c([]).id); stands(base);
  stands(V(w, E).move(c([many]).id)); stands(V(w, E).move(c([{ id: 'f'.repeat(64) }, { id: 'e'.repeat(64) + '/0' }]).id)); stands(V(w, E).move(c([{ id: many.id + '/10' }, { id: many.id + '/2' }]).id));   // missing or a promise: no answer changes
  assert.deepEqual(c([{ id: many.id + '/10' }, { id: many.id + '/2' }]).mv.cites, [many.id + '/10', many.id + '/2']);          // bytes: m/10 before m/2
  const ids = [many.id + '/10', many.id + '/2'];
  const bad = (cites, nm) => assert.deepEqual(V(w, E).move(c([], { mod: m => { m.cites = cites; } }).id), BREAKS(1), nm);
  bad([...ids].reverse(), 'numeric order'); bad([ids[0], ids[0]], 'a repeat'); bad(['f'.repeat(64), 'e'.repeat(64)], 'descending'); bad(['f'.repeat(64), 'f'.repeat(64)], 'a repeat of a move id');
  for (const s of ['abc', '', 'F'.repeat(64), 'f'.repeat(63), 'f'.repeat(65), many.id + '/', many.id + '/01', many.id + '/-1', many.id + '//0', '/0', 5, true, [many.id], { a: 1 }, many.id + '/2147483648', many.id.toUpperCase() + '/0']) bad([s], JSON.stringify(s));
  stands(V(w, E).move(c([], { mod: m => { m.cites = [many.id + '/2147483647']; } }).id));      // the largest place is a promise id
  const sorted = ['d'.repeat(64), many.id, many.id + '/0', many.id + '/10', many.id + '/2'].sort(cmp); stands(V(w, E).move(c([], { mod: m => { m.cites = sorted; } }).id));
});

// ---------- the promise: `show` on a fresh one, `from` on one that carries on
t('a promise has one of from or show: both, neither, an empty from, a from key that is no promise id, or a from value that is no decimal break rule 1', E => {
  const w = new B(), p = mkP(w).ps[0], q = mkP(w, '7', 'a', 'b').ps[0];
  const carry = mod => w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '5', carry: p, from: p, holder: own('c') }], yes: ['b'], mod });
  const fr = mod => fresh(w, mod);
  stands(V(w, E).move(carry().id)); stands(V(w, E).move(fr().id));
  const both = m => { m.makes[0].show = { index: 0, proof: [], way: way({ a: 1 }, 1) }; };
  assert.deepEqual(V(w, E).move(carry(both).id), BREAKS(1)); assert.deepEqual(V(w, E).move(fr(m => { m.makes[0].from = { [p.id]: '5' }; }).id), BREAKS(1));
  assert.deepEqual(V(w, E).move(carry(m => { delete m.makes[0].from; }).id), BREAKS(1)); assert.deepEqual(V(w, E).move(fr(m => { delete m.makes[0].show; }).id), BREAKS(1));
  for (const f of [{}, [], [p.id], p.id, 5, true]) { assert.deepEqual(V(w, E).move(carry(m => { m.makes[0].from = f; }).id), BREAKS(1), 'from ' + JSON.stringify(f)); }
  for (const k of [p.id.split('/')[0], 'x/0', '/0', p.id + '0', p.id.replace('/0', '/00'), p.id.replace('/0', '/-0'), p.id.replace('/0', '/2147483648'), p.id.toUpperCase().replace('/', '/'), p.id.replace('/0', '/+0'), p.id.replace('/0', '/0.0')])
    assert.deepEqual(V(w, E).move(carry(m => { m.makes[0].from = { [k]: '5' }; }).id), BREAKS(1), 'from key ' + k.slice(60));
  for (const v of ['0', '0.0', '1.0', '5.0', '05', '5.', '.5', '-5', '+5', '5e0', 5, true, [], {}, ' 5', '5 '])
    assert.deepEqual(V(w, E).move(carry(m => { m.makes[0].from[p.id] = v; }).id), BREAKS(1), 'from value ' + JSON.stringify(v));
  for (const s of [{}, [], 'show', 5, true, { index: 0, proof: [] }, { index: 0, way: way({ a: 1 }, 1) }, { proof: [], way: way({ a: 1 }, 1) }, { index: 0, proof: [], way: way({ a: 1 }, 1), x: 1 }])
    assert.deepEqual(V(w, E).move(fr(m => { m.makes[0].show = s; }).id), BREAKS(1), 'show ' + JSON.stringify(s).slice(0, 60));
  assert.deepEqual(V(w, E).promise(p.id, 9), { rung: 'taken', takers: [carry().id], conflicts: [] }); void q;   // only the good carry takes it
});
t('a promise names exactly amount, holder, issuer and terms (and one of show or from); a list is exactly ways and root; an id and a place', E => {
  const w = new B(), mkm = mod => fresh(w, mod), bad = (nm, mod) => assert.deepEqual(V(w, E).move(mkm(mod).id), BREAKS(1), nm);
  for (const [nm, v] of [['ways 0', { ways: 0 }], ['ways 2^31', { ways: 2 ** 31 }], ['ways text', { ways: '1' }], ['ways -1', { ways: -1 }], ['ways true', { ways: true }], ['ways an array', { ways: [1] }], ['root capitals', { root: HX.toUpperCase() }], ['root short', { root: HX.slice(1) }], ['root long', { root: HX + 'a' }],
    ['root not hex', { root: 'g'.repeat(64) }], ['root a number', { root: 5 }], ['root a list', { root: [HX] }], ['root text of 64 spaces', { root: ' '.repeat(64) }]]) for (const site of ['holder', 'issuer', 'terms']) bad(site + ' ' + nm, m => { Object.assign(m.makes[0][site], v); });
  for (const site of ['holder', 'issuer', 'terms']) { bad(site + ' an array', m => { m.makes[0][site] = []; }); bad(site + ' text', m => { m.makes[0][site] = 'x'; }); bad(site + ' a way, not a list', m => { m.makes[0][site] = way({ a: 1 }, 1); }); }
  bad('amount an array', m => { m.makes[0].amount = ['GBP', '5']; }); bad('amount text', m => { m.makes[0].amount = '5'; }); bad('unit empty', m => { m.makes[0].amount.unit = ''; }); bad('unit a number', m => { m.makes[0].amount.unit = 5; }); bad('unit an array', m => { m.makes[0].amount.unit = ['GBP']; });
  bad('value a number', m => { m.makes[0].amount.value = 5; }); bad('value an array', m => { m.makes[0].amount.value = ['5']; }); bad('a promise that is no object', m => { m.makes[0] = 'p'; }); bad('makes holds an array', m => { m.makes = [[m.makes[0]]]; });
  assert.equal(V(w, E).refused, 0);
  stands(V(w, E).move(mkm(m => { m.makes[0].holder.ways = 2 ** 31 - 1; }).id)); stands(V(w, E).move(mkm(m => { m.makes[0].terms.ways = 1; }).id));
});
t('arrays in place of text break rule 1 at every site, and a taker of such a maker breaks rule 2', E => {
  const w = new B(), inv = mkP(w, '390', 'cafe', 'harry', ALONE).ps[0];
  const sites = [
    ['a proof entry', m => { sh(m).proof = [[Z(64)]]; }],
    ['a proof entry, bare', m => { sh(m).proof = [Z(64), [Z(64)]]; }],
    ['a proof entry of a number', m => { sh(m).proof = [5]; }],
    ['a proof that is text', m => { sh(m).proof = Z(64); }],
    ['a list root', m => { m.makes[0].holder.root = [m.makes[0].holder.root]; }],
    ['a way key weight', m => { sh(m).way.keys = { [key('bank')]: [1] }; }],
    ['unit', m => { m.makes[0].amount.unit = ['GBP']; }],
    ['value', m => { m.makes[0].amount.value = ['5']; }],
    ['the index', m => { sh(m).index = [0]; }],
    ['the reach', m => { sh(m).way.reach = [1]; }],
    ['to', m => { sh(m).way.to = [['any']]; }],
  ];
  for (const [site, mod] of sites) {
    const fake = w.move({ make: [{ value: '5000', issuer: own('bank'), holder: own('cafe'), terms: ALONE }], yes: [], mod });
    assert.deepEqual(V(w, E).move(fake.id), BREAKS(1), site);
    const pay = w.move({ take: [{ ref: inv, h: 0 }, { ref: fake.ps[0] }], make: [], yes: ['cafe', 'harry'] });
    assert.deepEqual(V(w, E).move(pay.id), BREAKS(2), site);
  }
  assert.equal(V(w, E).promise(inv.id, 9).rung, 'no taker');
  const takesArr = w.move({ take: [{ ref: inv, h: 0 }], make: [], yes: ['cafe'], mod: m => { m.takes = [Object.keys(m.takes)[0]]; } }); assert.deepEqual(V(w, E).move(takesArr.id), BREAKS(1));
  const carry = w.move({ take: [{ ref: inv, h: 0 }], make: [{ value: '5', carry: inv, holder: own('x') }], yes: ['cafe', 'harry'], mod: m => { m.makes[0].from = Object.keys(m.makes[0].from); } });   // `from` as an array of ids, in place of an object
  assert.deepEqual(V(w, E).move(carry.id), BREAKS(1));
  const idx = w.move({ take: [{ ref: inv, h: 0 }], make: [], yes: ['cafe'], mod: m => { tk(m).terms.index = [0]; } }); assert.deepEqual(V(w, E).move(idx.id), BREAKS(1));
  const sy = w.move({ make: [], yes: [], mod: m => { m.says = 1; } }); assert.deepEqual(V(w, E).move(sy.id), BREAKS(1));
  const ty = w.move({ make: [], yes: [], mod: m => { m.type = ['move']; } }); assert.deepEqual(V(w, E).move(ty.id), MISSING); assert.equal(V(w, E).refused, 1);   // a type that is no text is no block
});
t('a take names a promise by its id: a key of `takes` that is no promise id, in any spelling, breaks rule 1', E => {
  const w = new B(), p = mkP(w).ps[0], good = () => w.move({ take: [{ ref: p, h: 0 }], make: [], yes: ['b'], says: 'g' }), e = tk(good().mv, p.id);
  const re = (k, nm) => assert.deepEqual(V(w, E).move(w.move({ make: [], yes: [], says: nm, mod: m => { m.takes = { [k]: e }; } }).id), BREAKS(1), nm);
  stands(V(w, E).move(good().id));
  const [mid] = p.id.split('/'); re(mid, 'a move id'); re(mid + '/', 'no place'); re(mid + '/00', 'leading zero'); re(mid + '/01', 'leading zero 1'); re(mid + '/-1', 'sign'); re(mid + '/+1', 'plus'); re(mid + '/1.0', 'point'); re(mid + '/1e1', 'exponent');
  re(mid + '/2147483648', '2^31'); re(mid + '/99999999999', 'ten digits'); re(mid.toUpperCase() + '/0', 'capitals'); re(mid.slice(1) + '/0', 'short'); re('/0', 'no move'); re('x', 'text'); re('', 'empty'); re(mid + '/0/0', 'two places');
  const big = w.move({ take: [{ ref: { id: 'e'.repeat(64) + '/2147483647', p: p.p, root: 'x' }, h: 0 }], make: [], yes: ['b'] });
  assert.equal(V(w, E).move(big.id).answer, 'lacks makers');                                      // the largest place spells a promise id
  assert.deepEqual(V(w, E).promise(p.id, 9), { rung: 'taken', takers: [good().id], conflicts: [] });
});

// ---------- typed ways: keys, holder and facts, a weight to reach and a fence
const wayAt = (E, w, site, mod) => {                                                            // a way shown at `site`, mutated: the answer of the move
  const p = site === 'terms' ? mkP(w, '5', 'a', 'b', list(way({ holder: 1, k: 1 }, 1))).ps[0] : site === 'holder' ? mkP(w, '5', 'a', 'b', ALONE).ps[0] : null;
  if (site === 'issuer') return V(w, E).move(fresh(w, m => mod(sh(m).way)).id);
  const m = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [], yes: ['b', 'k'], says: JSON.stringify([site, String(mod)]), mod: x => mod(tk(x)[site === 'terms' ? 'terms' : 'holder'].way) });
  return V(w, E).move(m.id);
};
t('typed ways: exactly reach, to and one or more of keys, holder, facts, with keys or holder present; anything else breaks rule 1 at every shown place', E => {
  const w = new B();
  for (const site of ['issuer', 'terms', 'holder']) {
    const bad = (nm, mod) => assert.deepEqual(wayAt(E, w, site, mod), BREAKS(1), site + ' ' + nm);
    bad('no keys and no holder', way => { delete way.keys; delete way.holder; });
    bad('only facts', way => { delete way.keys; delete way.holder; way.facts = { [HX]: { [key('lab')]: 1 } }; });
    bad('keys {} and no holder', way => { way.keys = {}; delete way.holder; });
    bad('keys empty beside facts', way => { way.keys = {}; delete way.holder; way.facts = { [HX]: { [key('lab')]: 1 } }; });
    bad('reach missing', way => { delete way.reach; }); bad('to missing', way => { delete way.to; }); bad('reach 0', way => { way.reach = 0; }); bad('reach -1', way => { way.reach = -1; }); bad('reach 2^31', way => { way.reach = 2 ** 31; });
    bad('reach text', way => { way.reach = '1'; }); bad('reach true', way => { way.reach = true; });
    bad('an extra key', way => { way.extra = 1; }); bad('burn', way => { way.burn = true; }); bad('burn false', way => { way.burn = false; }); bad('a way that is an array', way => { way.keys = [key('a')]; });
    bad('a weight 0', way => { way.keys = { [key('a')]: 0 }; }); bad('a weight -1', way => { way.keys = { [key('a')]: -1 }; }); bad('a weight 2^31', way => { way.keys = { [key('a')]: 2 ** 31 }; }); 
    bad('a weight text', way => { way.keys = { [key('a')]: '1' }; }); bad('a weight true', way => { way.keys = { [key('a')]: true }; }); bad('a weight {}', way => { way.keys = { [key('a')]: {} }; }); bad('an empty key text', way => { way.keys = { '': 1 }; });
    bad('keys an array', way => { way.keys = [[key('a'), 1]]; }); bad('keys text', way => { way.keys = 'a'; }); bad('holder weight 0', way => { way.holder = 0; }); bad('holder weight 2^31', way => { way.holder = 2 ** 31; }); bad('holder weight text', way => { way.holder = '1'; }); bad('holder weight true', way => { way.holder = true; });
    bad('facts {}', way => { way.facts = {}; }); bad('facts an array', way => { way.facts = [HX]; }); bad('facts id not hex', way => { way.facts = { x: { [key('lab')]: 1 } }; }); bad('facts id of 63 hex', way => { way.facts = { [HX.slice(1)]: { [key('lab')]: 1 } }; });
    bad('facts id in capitals', way => { way.facts = { [HX.toUpperCase()]: { [key('lab')]: 1 } }; }); bad('facts id a promise id', way => { way.facts = { [HX + '/0']: { [key('lab')]: 1 } }; }); bad('facts keys {}', way => { way.facts = { [HX]: {} }; });
    bad('facts keys an array', way => { way.facts = { [HX]: [key('lab')] }; }); bad('facts weight 0', way => { way.facts = { [HX]: { [key('lab')]: 0 } }; }); bad('facts weight 2^31', way => { way.facts = { [HX]: { [key('lab')]: 2 ** 31 } }; });
    bad('facts weight text', way => { way.facts = { [HX]: { [key('lab')]: '1' } }; }); bad('facts empty key', way => { way.facts = { [HX]: { '': 1 } }; }); bad('facts entry a number', way => { way.facts = { [HX]: 1 }; });
    bad('to a text that is no entry', way => { way.to = 'none'; }); bad('to self as a text', way => { way.to = 'self'; }); bad('to a number', way => { way.to = 1; }); bad('to an entry of text', way => { way.to = ['any']; }); bad('to an entry of a number', way => { way.to = [1]; });
    bad('to an entry of an empty list', way => { way.to = [[]]; }); bad('to an entry of {}', way => { way.to = [{}]; }); bad('to an entry that is a way', way => { way.to = [{ keys: {}, reach: 1 }]; }); bad('to none twice', way => { way.to = ['none', 'none']; }); bad('to self twice', way => { way.to = ['self', 'self']; });
    bad('to a list twice', way => { const l = own('x'); way.to = [l, { ...l }]; }); bad('to a list with ways 0', way => { way.to = [{ ways: 0, root: HX }]; }); bad('to a list with root capitals', way => { way.to = [{ ways: 1, root: HX.toUpperCase() }]; }); bad('to a list with an extra key', way => { way.to = [{ ways: 1, root: HX, x: 1 }]; });
  }
  for (const site of ['holder', 'issuer']) {
    const bad = (nm, mod) => assert.deepEqual(wayAt(E, w, site, mod), BREAKS(1), site + ' ' + nm);
    bad('a holder weight', way => { way.holder = 1; });
  }
  assert.deepEqual(wayAt(E, w, 'issuer', way => { way.facts = { [HX]: { [key('lab')]: 1 } }; }), BREAKS(1));   // facts in an issuer way
  assert.equal(V(w, E).refused, 0);
});
t('typed ways: a holder weight and facts are good in a way of the terms; a holder weight is no good in a holder or an issuer way, and facts are no good in an issuer way', E => {
  const w = new B(), H = list(way({ h: 1 }, 1)), T = way({ holder: 1, k: 1 }, 1);
  const p = (terms, holder = H) => w.move({ make: [{ value: '5', issuer: own('a'), holder, terms }], yes: ['a'] }).ps[0];
  const spend = (ref, o = {}) => V(w, E).move(w.move({ take: [{ ref, t: 0, h: 0 }], make: [], yes: ['h'], says: JSON.stringify(Object.keys(o)), ...o }).id);
  stands(spend(p(list(way({ holder: 1 }, 1)))));                                                // holder in the terms
  stands(spend(p(list(T))));                                                                    // holder beside a key
  const F1 = F('lab', 'x'), withF = spend(p(list(way({ holder: 1, [F1]: 1 }, 1)))); stands(withF);   // a fact beside holder
  assert.deepEqual(spend(p(ALONE, list(way({ holder: 1, h: 1 }, 1)))), BREAKS(1));             // a holder weight in a holder way breaks rule 1
});
t('typed ways: a key literally named "holder" or "fact:x:y" is an ordinary inert key: no weight of holder, no fact, no break', E => {
  const w = new B(), H = list(way({ h: 1 }, 1));
  for (const name of ['holder', 'fact:x:y', 'fact:lab:' + HX, 'fact::' + HX, 'fact:a:b:' + HX, 'fact:zz:' + HX.toUpperCase(), 'p256:abc', 'Holder', 'holder ', 'fact', ':']) {
    const T = list(way({ ['=' + name]: 1, a: 1 }, 2)), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: H, terms: T }], yes: ['a'] }).ps[0];
    const m = w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['a', 'h'], says: name });
    lacks(V(w, E).move(m.id), 'terms:' + p.id);                                                // never met: nothing can sign as that key, and the text is no holder and no fact
    const own1 = list(way({ ['=' + name]: 1, a: 1 }, 1)), f = w.move({ make: [{ value: '5', issuer: own1, holder: own('b'), terms: ALONE }], yes: ['a'], says: 'i' + name }); stands(V(w, E).move(f.id));   // in an issuer show: no break
    lacks(V(w, E).move(w.move({ make: [{ value: '5', issuer: list(way({ ['=' + name]: 1 }, 1)), holder: own('b'), terms: ALONE }], yes: ['a'], says: 'j' + name }).id), 'issuer:0');
  }
  const hk = list(way({ holder: 1, '=holder': 1 }, 2)), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: H, terms: hk }], yes: ['a'] }).ps[0];   // both the weight and a key of that name
  assert.equal(V(w, E).move(w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [], yes: ['h'] }).id).answer, 'lacks yeses');
  assert.equal(V(w, E).refused, 0);
});
t('typed ways: weights, reach and ways at 2^31-1 pass, at 2^31 break rule 1; a sum past 32 bits is exact', E => {
  const w = new B(), mk = (ks, reach, ways) => w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: m => {
    if (ways) m.makes[0].holder.ways = ways; if (ks !== undefined) { const s = sh(m).way; s.keys[key('a')] = ks; if (reach) s.reach = reach; } } });
  assert.equal(V(w, E).move(mk(2 ** 31 - 1, 2 ** 31 - 1).id).rule, 4);                          // shape fine, the proof no longer opens
  assert.deepEqual(V(w, E).move(mk(2 ** 31).id), BREAKS(1)); assert.deepEqual(V(w, E).move(mk(1, 2 ** 31).id), BREAKS(1)); assert.deepEqual(V(w, E).move(mk(0).id), BREAKS(1));
  assert.deepEqual(V(w, E).move(mk(undefined, 0, 2 ** 31).id), BREAKS(1)); stands(V(w, E).move(mk(undefined, 0, 2 ** 31 - 1).id)); assert.deepEqual(V(w, E).move(mk(undefined, 0, 0).id).answer, 'stands');
  for (const [nm, to] of [['self twice', ['self', 'self']], ['list twice', [own('x'), own('x')]], ['none twice', ['none', 'none']]]) assert.deepEqual(V(w, E).move(fresh(w, m => { sh(m).way.to = to; }).id), BREAKS(1), nm);
  // the weights of a way are summed exactly past 32 bits: three weights of 2^31-1 reach 3 * (2^31-1) and not 3 * (2^31-1) + 1
  const big = 2 ** 31 - 1, T = list(way({ a: big, b: big, c: big }, big)), p = w.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: T }], yes: ['x'] }).ps[0];
  stands(V(w, E).move(w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['a', 'b'], says: 'two' }).id));   // 2 * (2^31-1) is past 32 bits and is not wrapped
  stands(V(w, E).move(w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['a'], says: 'one' }).id));
  lacks(V(w, E).move(w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['zz'], says: 'none' }).id), 'terms:' + p.id);
  const T3 = list(way({ a: big, b: big, c: big }, big)), q = w.move({ make: [{ value: '5', issuer: own('x'), holder: own('h'), terms: list(way({ a: big, b: big, c: big, d: 1 }, big)) }], yes: ['x'] }).ps[0]; void T3;
  stands(V(w, E).move(w.move({ take: [{ ref: q, t: 0 }], make: [], yes: ['b', 'c', 'd'], says: 'three' }).id));
});

t('numbers are whole: a number with a point or an exponent anywhere in a block refuses the block', E => {
  const w = new B(), at = (nm, mod) => { const m = fresh(w, mod, { says: nm }); assert.deepEqual(V(w, E).move(m.id), MISSING, nm); };
  at('index', m => { sh(m).index = 1.5; }); at('reach', m => { sh(m).way.reach = 1.5; }); at('weight', m => { sh(m).way.keys[key('a')] = 0.5; }); at('ways', m => { m.makes[0].holder.ways = 1.5; }); at('value', m => { m.makes[0].amount.value = 1.5; });
  at('huge', m => { sh(m).way.reach = 1e21; }); at('too big', m => { sh(m).way.reach = 2 ** 53; }); at('nan', m => { sh(m).way.reach = NaN; }); at('tiny', m => { sh(m).way.reach = 1e-7; });
  assert.equal(V(w, E).refused, 9);
});

// ---------- shows
t('a show is exactly index, proof and way; a holder show is only read where the terms way has holder; one that fails is permanent and breaks rule 3', E => {
  const w = new B(), T = list(way({ holder: 1 }, 1), way({ k: 1 }, 1)), H = list(way({ h: 1 }, 1), way({ g: 1 }, 1)), p = w.move({ make: [{ value: '9', issuer: own('a'), holder: H, terms: T }], yes: ['a'] }).ps[0];
  const hs = (mod, yes = ['h'], t = 0, h = 0) => V(w, E).move(w.move({ take: [{ ref: p, t, h }], make: [], yes, says: String(mod), mod: mod && (m => mod(tk(m))) }).id);
  stands(hs());
  assert.deepEqual(hs(e => { e.holder.index = 1; }), BREAKS(3)); assert.deepEqual(hs(e => { e.holder.proof = [H64]; }), BREAKS(3)); assert.deepEqual(hs(e => { e.holder.way = way({ h: 1, z: 1 }, 1); }), BREAKS(3)); assert.deepEqual(hs(e => { e.holder.way = way({ z: 1 }, 1); }), BREAKS(3));
  assert.deepEqual(hs(e => { e.terms.index = 1; }), BREAKS(3));                                  // the second way of the terms is another way
  assert.deepEqual(hs(e => { e.terms.way = way({ holder: 2 }, 1); }), BREAKS(3));
  assert.deepEqual(hs(null, ['k'], 1, 0), BREAKS(3));                                            // a holder show where the terms way has no holder weight
  assert.deepEqual(hs(e => { delete e.holder; }, ['h']), { answer: 'lacks yeses', ways: ['terms:' + p.id] });   // a holder show absent while the terms way has holder: the way is judged on its other entries
  for (const f of [false, 0, '', true, 1, [], {}, 'show']) assert.deepEqual(hs(e => { e.holder = f; }), BREAKS(1), 'holder show ' + JSON.stringify(f));
  assert.deepEqual(hs(e => { e.terms = false; }), BREAKS(1)); assert.deepEqual(hs(e => { e.terms = []; }), BREAKS(1));
  assert.deepEqual(hs(e => { e.holder.extra = 1; }), BREAKS(1)); assert.deepEqual(hs(e => { e.holder.index = -1; }), BREAKS(1)); assert.deepEqual(hs(e => { e.holder.index = '0'; }), BREAKS(1));
  assert.deepEqual(hs(e => { e.holder.proof = [HX.toUpperCase()]; }), BREAKS(1)); assert.deepEqual(hs(e => { e.holder.proof = {}; }), BREAKS(1)); assert.deepEqual(hs(e => { e.holder.proof = [HX.slice(1)]; }), BREAKS(1));
  assert.equal(V(w, E).promise(p.id, 9).rung, 'taken');
});
t('yeses: a holder show that is present and not met is lacks even when the terms are met by other keys; every shown way is checked', E => {
  const w = new B(), T = list(way({ holder: 1, k: 1 }, 1)), H = list(way({ h1: 1, h2: 1 }, 2)), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: H, terms: T }], yes: ['a'] }).ps[0];
  const a = V(w, E).move(w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [], yes: ['k', 'h1'] }).id);
  assert.equal(a.answer, 'lacks yeses'); assert.deepEqual(a.ways, ['holder:' + p.id]);
  const none = V(w, E).move(w.move({ take: [{ ref: p, t: 0 }], make: [], yes: [] }).id); assert.deepEqual(none.ways, ['terms:' + p.id]);
  stands(V(w, E).move(w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['k'] }).id));        // no holder show: the holder weight is only absent
  stands(V(w, E).move(w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [], yes: ['h1', 'h2'] }).id));   // the holder way is met, so `holder` counts in the terms way
  const need2 = w.move({ make: [{ value: '5', issuer: list(way({ a: 1, b: 1 }, 2)), holder: own('x'), terms: ALONE }, { value: '6', issuer: list(way({ a: 1, b: 1 }, 2)), holder: own('x'), terms: ALONE }], yes: ['a'] });
  assert.deepEqual(V(w, E).move(need2.id).ways, ['issuer:0', 'issuer:1']);
  const two = w.move({ take: [{ ref: p, t: 0, h: 0 }, { ref: need2.ps[1], t: 0, h: 0 }], make: [], yes: ['h1'] });   // two takes: the unmet ways of both, once each, in byte order
  const q1 = need2.ps[1].id; assert.deepEqual(V(w, E).move(two.id).ways, ['holder:' + p.id, 'terms:' + p.id, 'holder:' + q1, 'terms:' + q1].sort(cmp));
});

// ---------- one limit for every block: 32 levels (the block itself is level 1) and 65,536 bytes
t('the depth limit is 32 levels for every block: a move at 32 is read and at 33 is refused; an object counts as an array; a junk yes block spoils nothing', E => {
  const w = new B(), at = (k, o = {}) => { const x = new B(); x.move({ make: [], yes: [], mod: m => { m.x = nest(k); }, ...o }); return x.blocks; };
  assert.equal(R(at(31), E).ids().length, 1); assert.equal(R(at(31), E).refused, 0);         // `{` the move, then 31 arrays: 32 levels. (A move with an extra key is read; it breaks rule 1)
  assert.equal(R(at(32), E).ids().length, 0); assert.equal(R(at(32), E).refused, 1);         // 33
  const id30 = R(at(31), E).ids()[0]; assert.deepEqual(R(at(31), E).move(id30), BREAKS(1));
  const obj = k => { let v = 1; for (let i = 0; i < k; i++) v = { a: v }; return v; };
  for (const [k, n] of [[31, 0], [32, 1]]) { const x = new B(); x.move({ make: [], yes: [], mod: m => { m.x = obj(k); } }); assert.equal(R(x.blocks, E).refused, n, 'objects ' + k); }
  const x = new B(); x.move({ make: [], yes: [], mod: m => { m.x = [{ a: [{ b: nest(27) }] }]; } }); assert.equal(R(x.blocks, E).refused, 0);   // a mix of both: 1 + 4 + 27 = 32
  const x2 = new B(); x2.move({ make: [], yes: [], mod: m => { m.x = [{ a: [{ b: nest(28) }] }]; } }); assert.equal(R(x2.blocks, E).refused, 1);
  const yes = k => canon({ ...yesOf(HX, 'a'), x: nest(k) });   // an ill-shaped yes is refused whatever its depth
  assert.equal(R([yes(31)], E).refused, 1); assert.equal(R([yes(40)], E).refused, 1);
  const base = mkP(w), blk = w.blocks[0], deep = at(32)[0];
  assert.equal(R([blk, deep], E).refused, 1); assert.equal(R([blk, deep], E).ids().length, 1);   // a deep block beside the move spoils nothing
  assert.equal(base.id, R([blk], E).ids()[0]); stands(R([...w.blocks, deep, at(31)[0]], E).move(base.id));
});
t('a bracket inside text is no level: a unit of 40 `{` and 40 `[` characters stands, and the text is compared byte for byte', E => {
  const w = new B(), U = '{'.repeat(40) + '['.repeat(40), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE, unit: U }], yes: ['a'] });
  stands(V(w, E).move(p.id)); assert.equal(V(w, E).refused, 0);
  const m = w.move({ take: [{ ref: p.ps[0], t: 0, h: 0 }], make: [{ value: '5', carry: p.ps[0], from: p.ps[0], holder: own('c'), unit: U }], yes: ['b'], says: 't' }); stands(V(w, E).move(m.id));
  const m2 = w.move({ take: [{ ref: p.ps[0], t: 0, h: 0 }], make: [{ value: '5', carry: p.ps[0], from: p.ps[0], holder: own('c'), unit: U + ' ' }], yes: ['b'], says: 't2' }); assert.deepEqual(V(w, E).move(m2.id), BREAKS(5));
  const m3 = w.move({ take: [{ ref: p.ps[0], t: 0, h: 0 }], make: [{ value: '5', carry: p.ps[0], from: p.ps[0], holder: own('c'), unit: 'gbp' }], yes: ['b'], says: 't3' }); assert.deepEqual(V(w, E).move(m3.id), BREAKS(5));
});
t('a junk yes block spoils nothing: the move is read, and the junk yeses are nothing', E => {
  const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], junk: [{ key: key('a'), signature: '00'.repeat(7856) }, { key: 'x', signature: 'y' }, { key: key('b'), signature: '' }] });
  stands(V(w, E).move(p.id)); assert.equal(V(w, E).refused, 0);                              // a yes that does not verify is nothing and spoils nothing; it is no refused block either
  const lackIt = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: [], says: 'j', junk: [{ key: key('a'), signature: '00'.repeat(7856) }] });
  lacks(V(w, E).move(lackIt.id), 'issuer:0');                                                // a junk yes is no yes
  const rd = w.move({ make: [], yes: [], says: 'j2', junk: [{ key: key('a'), signature: '00'.repeat(7856) }] }); assert.deepEqual(V(w, E).move(rd.id), { answer: 'stands', keys: [] });
});
t('a yes block of more than 65,536 bytes is refused, one of exactly 65,536 is read, and the move it names is read either way', E => {
  const w = new B(), p = mkP(w), sig = yesOf(p.id, 'a').signature;
  const yes = n => canon({ ...yesOf(p.id, 'a'), key: key('a') + 'z'.repeat(n) });
  const over0 = Buffer.byteLength(yes(0)), at = yes(65536 - over0), over = yes(65537 - over0);
  assert.equal(Buffer.byteLength(at), 65536); assert.equal(Buffer.byteLength(over), 65537);
  assert.equal(R([w.blocks[0], at], E).refused, 0); assert.equal(R([w.blocks[0], over], E).refused, 1);
  stands(R([...w.blocks, over], E).move(p.id)); void sig;
});
t('bytes: a move block of exactly 65,536 bytes is read, one of 65,537 is refused', E => {
  const blocks = n => { const x = new B(); x.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE, unit: 'u'.repeat(n) }], yes: ['a'] }); return x.blocks; };
  const L0 = Buffer.byteLength(blocks(1)[0]) - 1;
  const ok = blocks(65536 - L0), over = blocks(65537 - L0);
  assert.equal(Buffer.byteLength(ok[0]), 65536); assert.equal(Buffer.byteLength(over[0]), 65537);
  assert.equal(R(ok, E).refused, 0); assert.equal(R(ok, E).move(R(ok, E).ids()[0]).answer, 'stands');
  assert.equal(R(over, E).refused, 1); assert.deepEqual(R(over, E).ids(), []);
  const wide = '"é"'; void wide;                                                                // the limit is bytes, not characters
  const mb = n => { const x = new B(); x.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE, unit: 'é'.repeat(n) }], yes: ['a'] }); return x.blocks; };
  const per = Buffer.byteLength(mb(2)[0]) - Buffer.byteLength(mb(1)[0]); assert.equal(per, 2);
  const e0 = Buffer.byteLength(mb(1)[0]) - 2, n = Math.floor((65536 - e0) / 2); assert.equal(Buffer.byteLength(mb(n)[0]), 65536); assert.equal(R(mb(n), E).refused, 0); assert.equal(R(mb(n + 1), E).refused, 1);
});

// ---------- null is never canonical
t('null: a block with a null anywhere is refused as non canonical, a move or a yes, and refuses nothing else', E => {
  const w = new B(), p = fresh(w), good = mkP(w, '7').ps[0], base = w.blocks.length;
  const q = w.move({ take: [{ ref: good, h: 0 }], make: [{ value: '7', carry: good, from: good, holder: own('c') }], yes: ['b'], says: 'q' });
  const mods = [
    m => { m.says = null; }, m => { m.makes = null; }, m => { m.makes = [null]; }, m => { m.takes = null; }, m => { m.cites = null; }, m => { m.type = null; }, m => { m.x = null; },
    m => { m.makes[0].amount.value = null; }, m => { m.makes[0].amount.unit = null; }, m => { m.makes[0].amount = null; }, m => { m.makes[0].holder = null; }, m => { m.makes[0].holder.root = null; }, m => { m.makes[0].holder.ways = null; },
    m => { m.makes[0].issuer = null; }, m => { m.makes[0].terms = null; }, m => { m.makes[0].show = null; }, m => { sh(m).index = null; }, m => { sh(m).proof = [null]; }, m => { sh(m).way = null; }, m => { sh(m).way.reach = null; }, m => { sh(m).way.to = null; },
    m => { sh(m).way.to = [null]; }, m => { sh(m).way.keys = null; }, m => { sh(m).way.keys[key('a')] = null; }, m => { sh(m).way.holder = null; }, m => { sh(m).way.facts = null; }, m => { sh(m).way.facts = { [HX]: null }; }, m => { sh(m).way.facts = { [HX]: { [key('a')]: null } }; },
  ];
  mods.forEach((mod, i) => { const m = fresh(w, mod, { says: 'n' + i }); assert.deepEqual(V(w, E).move(m.id), MISSING, 'fresh site ' + i); });
  const tmods = [m => { m.takes[Object.keys(m.takes)[0]] = null; }, m => { tk(m).terms = null; }, m => { tk(m).holder = null; }, m => { tk(m).terms.way = null; }, m => { tk(m).terms.proof = [null]; }, m => { m.cites = [null]; }, m => { m.makes[0].from = null; }, m => { m.makes[0].from[good.id] = null; }];
  tmods.forEach((mod, i) => { const m = w.move({ take: [{ ref: good, h: 0 }], make: [{ value: '7', carry: good, from: good, holder: own('c') }], yes: ['b'], says: 't' + i, mod }); assert.deepEqual(V(w, E).move(m.id), MISSING, 'take site ' + i); });
  assert.equal(V(w, E).refused, mods.length + tmods.length); stands(V(w, E).move(p.id)); stands(V(w, E).move(q.id));
  // a yes with a null is refused too, and the real yes beside it still counts
  const y = yesOf(p.id, 'a'); for (const f of ['key', 'root', 'count', 'moves', 'signature']) assert.equal(R([canon({ ...y, [f]: null })], E).refused, 1, 'yes ' + f);
  assert.equal(R([canon({ ...y, moves: { [p.id]: { index: null, proof: [] } } })], E).refused, 1); assert.equal(R([canon({ ...y, moves: { [p.id]: { index: 0, proof: [null] } } })], E).refused, 1);
  assert.equal(R([...w.blocks.slice(0, base), canon({ ...y, count: null })], E).refused, 1); stands(R([...w.blocks.slice(0, base), canon({ ...y, count: null })], E).move(p.id));
  assert.equal(R(['null', '[null]', '{"type":null}'], E).refused, 3);
  assert.equal(R([JSON.stringify(p.mv).replace('"says"', '"says"')], E).refused, 1);        // JSON.stringify writes keys out of order: not canonical
});

// ---------- the signature is made with the context "foodblock"
t('a signature made with another context, or with none, is no yes', E => {
  const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: [] }), msg = yesMsg(leafOf(p.id), 1);
  for (const [nm, ctx] of [['empty', Buffer.alloc(0)], ['a', Buffer.from('a')], ['Foodblock', Buffer.from('Foodblock')], ['foodblock plus a byte', Buffer.from('foodblock\0')], ['a byte short', Buffer.from('foodbloc')]]) {
    w.blocks.push(canon(batchBlock(K('a').pub, [p.id], signFresh('a', msg, ctx)))); lacks(V(w, E).move(p.id), 'issuer:0');
  }
  w.blocks.push(canon(batchBlock(K('a').pub, [p.id], signFresh('a', msg)))); stands(V(w, E).move(p.id));   // the same message with the context "foodblock"
});

// ---------- the walk and the bound
t('incomplete lists the move that does not stand; one more yes can turn the answer into past the bound, and rung 1 names no conflict', E => {
  const w = new B(), M0 = mkP(w, '10', 'h', 'x0', ALONE, ['h']).ps[0];
  const m1 = w.move({ take: [{ ref: M0, h: 0 }], make: [{ value: '10', carry: M0, from: M0, holder: own('x1') }], yes: [] });
  // `broken` carries on from M0 but takes nothing: rule 5 (a key of `from` is no take of the move), so it never stands
  const broken = w.move({ make: [], yes: [], mod: m => { m.makes = [{ amount: { unit: 'GBP', value: '10' }, from: { [M0.id]: '10' }, holder: own('x1'), issuer: M0.p.issuer, terms: ALONE }]; } });
  assert.deepEqual(V(w, E).move(broken.id), BREAKS(5));
  const m3 = w.move({ take: [{ ref: m1.ps[0], h: 0 }, { ref: { id: broken.id + '/0', p: broken.mv.makes[0], root: M0.id }, h: 0 }], make: [{ value: '20', draw: [[m1.ps[0], '10'], [{ id: broken.id + '/0', root: M0.id, p: broken.mv.makes[0] }, '10']], holder: own('x2') }], yes: ['x1'] });
  stands(V(w, E).move(m3.id));
  const before = V(w, E).promise(m3.id + '/0', 3); assert.equal(before.rung, 'incomplete'); assert.deepEqual(before.incomplete, [m1.id, broken.id].sort(cmp));
  assert.equal('conflicts' in before, false);
  w.yes(m1, 'x0'); const after = V(w, E).promise(m3.id + '/0', 3);
  assert.deepEqual(after, { rung: 'past the bound' });                                       // m3, m1, broken and M0's move: four behind it
  assert.deepEqual(V(w, E).promise(m3.id + '/0', 4), { rung: 'incomplete', incomplete: [broken.id] });
  assert.equal(V(w, E).promise(m3.id + '/0', 1).rung, 'past the bound');
});

// ---------- an index is a whole number up to 2,147,483,647; beyond it is rule 1, within it and past the ways is rule 3 or 4
t('index 2^31 breaks rule 1; index past ways but below 2^31 breaks rule 4 (or 3); neither stands', E => {
  const w = new B(), inv = mkP(w, '390', 'cafe', 'harry').ps[0];
  const fr = i => w.move({ make: [{ value: '5000', issuer: own('bank'), holder: own('cafe'), terms: ALONE }], yes: ['bank'], mod: m => { sh(m).index = i; } });
  const big = fr(2 ** 31), past = fr(2 ** 31 - 1), one = fr(1);
  assert.deepEqual(V(w, E).move(big.id), BREAKS(1)); assert.deepEqual(V(w, E).move(past.id), BREAKS(4)); assert.deepEqual(V(w, E).move(one.id), BREAKS(4));
  const swap = w.move({ take: [{ ref: inv, h: 0 }, { ref: past.ps[0], h: 0 }], make: [], yes: ['cafe', 'harry'] });
  stands(V(w, E).move(swap.id));                                                              // `past` is of the right shape (it breaks rule 4 only), so its maker passes rule 1: this stands
  const swap2 = w.move({ take: [{ ref: inv, h: 0 }, { ref: big.ps[0], h: 0 }], make: [], yes: ['cafe', 'harry'] });
  assert.deepEqual(V(w, E).move(swap2.id), BREAKS(2));
  const tk1 = w.move({ take: [{ ref: inv, h: 0 }], make: [], yes: ['cafe'], mod: m => { tk(m).terms.index = 2 ** 31; } }); assert.deepEqual(V(w, E).move(tk1.id), BREAKS(1));
  const tk2 = w.move({ take: [{ ref: inv, h: 0 }], make: [], yes: ['cafe'], mod: m => { tk(m).terms.index = 1; } }); assert.deepEqual(V(w, E).move(tk2.id), BREAKS(3));
  const tk3 = w.move({ take: [{ ref: inv, h: 0 }], make: [], yes: ['cafe'], mod: m => { tk(m).terms.index = 2 ** 31 - 1; } }); assert.deepEqual(V(w, E).move(tk3.id), BREAKS(3));
});

// ---------- bytes: the limits at their edges, and the one spelling
const spell = (E, field, ok, bad) => {                                                        // a move whose block holds `raw` in place of the text `GBP`
  const base = new B(); base.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] });
  const blk = base.blocks[0], withRaw = raw => blk.replace('"unit":"GBP"', '"unit":' + raw);
  for (const raw of ok) { const s = withRaw(raw); assert.equal(R([s], E).refused, 0, raw); assert.equal(R([s], E).ids().length, 1, raw); }
  for (const raw of bad) assert.equal(R([withRaw(raw)], E).refused, 1, raw);
};
t('bytes: only the one spelling is read; every other spelling of a text or a number is refused and has no id', E => {
  spell(E, 'unit', ['"\\u001f"', '"\u007f"', '"é"', '"~"', '"\\b\\t\\n\\f\\r"', '"\\"\\\\"', '"/"', '"😀"', '"\\u0000"'],
    ['"\\u0041"', '"\\u00e9"', '"\\u001F"', '"\\/"', '"\\ud800"', '"\\ud83d\\ude00"', '"\\x41"', '"a\nb"', '"\t"', "'GBP'", 'GBP', '"\\u000a"', '"\\u0008"', '"\\u007f"', '"\\u0022"', '"\\u005c"', '"\\U0041"', '"\u0001"', '"\u001f"']);
  const base = new B(); base.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] });
  const blk = base.blocks[0], withIndex = raw => blk.replace('"index":0', '"index":' + raw);
  for (const raw of ['9007199254740991', '2147483647']) { const s = withIndex(raw); assert.equal(R([s], E).refused, 0, raw); assert.equal(R([s], E).ids().length, 1, raw); }   // canonical numbers: a move that breaks a rule is still a block
  for (const raw of ['-0', '0.0', '1.0', '1e2', '1E2', '9007199254740992', '-9007199254740992', '01', '00', '+1', '.5', '1.', 'NaN', 'Infinity', '0x1', '1_0', '-', '1e-2', '1.5e1', '0e0', '[0]x', '"0"x', 'true ', ' 0'])
    assert.equal(R([withIndex(raw)], E).refused, 1, raw);
  assert.deepEqual(R([withIndex('9007199254740991')], E).move(idOf(JSON.parse(withIndex('9007199254740991')))), BREAKS(1));
  assert.deepEqual(R([withIndex('-1')], E).move(idOf(JSON.parse(withIndex('-1')))), BREAKS(1));   // a negative whole number is canonical, and breaks rule 1 here
  for (const s of [' ' + blk, blk + ' ', blk + '\n', '\n' + blk, '﻿' + blk, blk.replace('{"makes"', '{ "makes"'), blk.replace('"amount":{', '"amount": {'), blk.replace('"amount":{', '"amount":{ '), blk.replace(',"type"', ', "type"'), blk.replace(',"type"', ',\n"type"'), '', ' ', '[]', 'null', '7', '"text"', 'true', 'false', '[' + blk + ']', '"' + blk + '"',
    '{"type":"move","makes":[]}', '{"type":"move","says":"' + HX + '","makes":[]}', '{"b":1,"a":2}', '{"a":1,"a":2}', '{"type":"move","type":"move"}', blk + blk, blk.slice(0, -1), blk + '}', blk.replace('{', '{{')]) assert.equal(R([s], E).refused, 1, JSON.stringify(s).slice(0, 80));   // an array, a number, text, a bool or null is no object; an object out of key order is not canonical
  for (const s of [Buffer.from([0x7b, 0xff, 0x7d]), Buffer.concat([Buffer.from(blk.slice(0, 20)), Buffer.from([0xc0, 0xaf]), Buffer.from(blk.slice(20))]), Buffer.concat([Buffer.from('{"type":"'), Buffer.from([0xed, 0xa0, 0x80]), Buffer.from('"}')]),
    Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(blk)]), Buffer.concat([Buffer.from(blk.slice(0, 30)), Buffer.from([0xf4, 0x90, 0x80, 0x80]), Buffer.from(blk.slice(30))]), Buffer.concat([Buffer.from(blk.slice(0, 30)), Buffer.from([0xc3]), Buffer.from(blk.slice(30))])]) assert.equal(R([s], E).refused, 1);
  assert.equal(R([Buffer.from(blk)], E).refused, 0); assert.equal(R([Buffer.from(blk)], E).ids().length, 1);   // bytes of the same text are the same block
});
t('bytes: keys sort by UTF-8 bytes, not by UTF-16 units; ids and keys in answers sort by bytes', E => {
  const ok = new B(); ok.move({ make: [], yes: ['a'], mod: m => { m['～'] = 1; m['😀'] = 2; } });
  const bad = ok.blocks[0].replace('"～":1,"😀":2', '"😀":2,"～":1');
  assert.ok(ok.blocks[0].indexOf('～') < ok.blocks[0].indexOf('😀')); assert.equal(R(ok.blocks, E).refused, 0); assert.equal(R([bad], E).refused, 1);   // a move with two extra keys is read (and breaks rule 1)
  assert.deepEqual(R(ok.blocks, E).move(R(ok.blocks, E).ids()[0]), BREAKS(1));
  const w = new B(), many = w.move({ make: Array.from({ length: 12 }, () => ({ value: '1', issuer: own('a'), holder: own('b'), terms: ALONE })), yes: ['a'] });
  const ordered = [many.ps[10], many.ps[2]];
  const good = w.move({ take: ordered.map(ref => ({ ref, h: 0 })), make: [], yes: ['b'] }); stands(V(w, E).move(good.id));
  assert.deepEqual(Object.keys(good.mv.takes), [many.id + '/10', many.id + '/2']);             // m/10 before m/2
  const swapped = good.mv.takes, back = canon({ type: 'move', takes: { [many.id + '/2']: swapped[many.id + '/2'], [many.id + '/10']: swapped[many.id + '/10'] } });   // keys written in numeric order
  const plain = canon(good.mv); assert.equal(back, plain);   // canon sorts: the same bytes
  const hand = plain.replace(many.id + '/10', '@@').replace(many.id + '/2', many.id + '/10').replace('@@', many.id + '/2');
  assert.notEqual(hand, plain); assert.equal(R([hand], E).refused, 1);                         // a block whose takes are not in the byte order is no canonical block: refused, never "breaks 1"
  const ghosts = ['f'.repeat(64), 'e'.repeat(64), 'd'.repeat(64)].map(g => ({ id: g + '/0', p: many.ps[0].p, root: many.ps[0].root }));
  const lm = w.move({ take: ghosts.map(ref => ({ ref, h: 0 })), make: [], yes: [] }); assert.deepEqual(V(w, E).move(lm.id), { answer: 'lacks makers', makers: ['d'.repeat(64), 'e'.repeat(64), 'f'.repeat(64)] });
});

// ---------- Merkle completeness: every leaf of lists of 1, 2, 3, 5 and 7 ways opens, and each forgery fails where the page says
t('Merkle: every index of lists of 1, 2, 3, 5, 7 and 8 ways opens; forged proofs break 3 (terms, holder) and 4 (issuer)', E => {
  for (const n of [1, 2, 3, 5, 7, 8, 9, 16, 17]) {
    const w = new B(), ways = Array.from({ length: n }, (_, i) => way({ ['k' + i]: 1 }, 1)), L = list(...ways);
    const p = w.move({ make: [{ value: '9', issuer: own('a'), holder: own('h'), terms: L }], yes: ['a'] }).ps[0];
    for (let i = 0; i < n; i++) { const m = w.move({ take: [{ ref: p, t: i }], make: [], yes: ['k' + i], says: 'i' + i }); stands(V(w, E).move(m.id)); }
    const trail = w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['k0'], mod: m => { tk(m).terms.proof.push(H64); } }); assert.deepEqual(V(w, E).move(trail.id), BREAKS(3), 'n=' + n + ' trailing');
    const short = n > 1 && w.move({ take: [{ ref: p, t: 1 }], make: [], yes: ['k1'], mod: m => { tk(m).terms.proof.pop(); } }); if (short) assert.deepEqual(V(w, E).move(short.id), BREAKS(3), 'n=' + n + ' short');
    const far = w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['k0'], mod: m => { tk(m).terms.index = n; } }); assert.deepEqual(V(w, E).move(far.id), BREAKS(3), 'n=' + n + ' index');
    const flip = n > 1 && w.move({ take: [{ ref: p, t: n - 1 }], make: [], yes: ['k' + (n - 1)], mod: m => { const pr = tk(m).terms.proof; pr[0] = (pr[0][0] === '0' ? '1' : '0') + pr[0].slice(1); } }); if (flip) assert.deepEqual(V(w, E).move(flip.id), BREAKS(3), 'n=' + n + ' flipped');
    const swap = n > 1 && w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['k1'], mod: m => { tk(m).terms.way = JSON.parse(JSON.stringify(ways[1])); } }); if (swap) assert.deepEqual(V(w, E).move(swap.id), BREAKS(3), 'n=' + n + ' way of another place');
  }
  const w = new B(), T = list(way({ holder: 1 }, 1)), H = list(way({ h0: 1 }, 1), way({ h1: 1 }, 1), way({ h2: 1 }, 1)), p = w.move({ make: [{ value: '9', issuer: own('a'), holder: H, terms: T }], yes: ['a'] }).ps[0];
  for (let i = 0; i < 3; i++) stands(V(w, E).move(w.move({ take: [{ ref: p, t: 0, h: i }], make: [], yes: ['h' + i], says: 'h' + i }).id));
  const forgedH = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [], yes: ['h0'], mod: m => { tk(m).holder.way = way({ h0: 1, evil: 1 }, 1); } }); assert.deepEqual(V(w, E).move(forgedH.id), BREAKS(3));
  const forgedBy = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['evil'], mod: m => { sh(m).way = way({ evil: 1 }, 1); } }); assert.deepEqual(V(w, E).move(forgedBy.id), BREAKS(4));
  const noWay = fresh(w, m => { sh(m).index = 1; }); assert.deepEqual(V(w, E).move(noWay.id), BREAKS(4));
  const leaf = fresh(w, m => { sh(m).way = way({ a: 1 }, 2); }); assert.deepEqual(V(w, E).move(leaf.id), BREAKS(4));   // the same keys with another reach is another way
  const fenced = w.move({ make: [{ value: '5', issuer: list(way({ a: 1 }, 1, [own('x')])), holder: own('b'), terms: ALONE }], yes: ['a'] }); assert.deepEqual(V(w, E).move(fenced.id), BREAKS(4));   // a fresh promise's show must be an open way
  const fencedNone = w.move({ make: [{ value: '5', issuer: list(way({ a: 1 }, 1, ['none'])), holder: own('b'), terms: ALONE }], yes: ['a'] }); assert.deepEqual(V(w, E).move(fencedNone.id), BREAKS(4));
  const fencedEmpty = w.move({ make: [{ value: '5', issuer: list(way({ a: 1 }, 1, [])), holder: own('b'), terms: ALONE }], yes: ['a'] }); assert.deepEqual(V(w, E).move(fencedEmpty.id), BREAKS(4));
  const open2 = w.move({ make: [{ value: '5', issuer: list(way({ a: 1 }, 1, [own('x')]), way({ a: 1 }, 1)), issuerWay: 1, holder: own('b'), terms: ALONE }], yes: ['a'] }); stands(V(w, E).move(open2.id));   // another way of the list is open
});
t('Merkle: the tree of a list is exact: an odd last hash is carried up, a proof is used up exactly, leaf and node are told apart by their first byte', E => {
  const w = new B(), ways = [0, 1, 2].map(i => way({ ['k' + i]: 1 }, 1)), L = list(...ways), p = w.move({ make: [{ value: '9', issuer: own('a'), holder: own('h'), terms: L }], yes: ['a'] }).ps[0];
  const sig = i => w.move({ take: [{ ref: p, t: i }], make: [], yes: ['k' + i], says: 'sig' + i });
  for (let i = 0; i < 3; i++) stands(V(w, E).move(sig(i).id));
  assert.equal(tk(sig(2).mv).terms.proof.length, 1);                                         // the third of three has one sibling: the hash of the first pair
  assert.equal(tk(sig(0).mv).terms.proof.length, 2);
  const dup = w.move({ take: [{ ref: p, t: 2 }], make: [], yes: ['k2'], mod: m => { const e = tk(m).terms; e.proof = [e.proof[0], e.proof[0]]; } }); assert.deepEqual(V(w, E).move(dup.id), BREAKS(3));   // an odd last hash is carried up, never doubled
  const cw = ways.map(x => canon(x)); void cw;
  const inner = w.move({ take: [{ ref: p, t: 0 }], make: [], yes: ['k0'], mod: m => { const e = tk(m).terms; e.index = 1; e.way = JSON.parse(JSON.stringify(ways[1])); } }); assert.deepEqual(V(w, E).move(inner.id), BREAKS(3));
});

// ---------- rule 5 and 6: exact amounts, merges, fences
t('rule 5: amounts add exactly (0.1 + 0.2 = 0.3, 40 digits), and a root is alike in unit, issuer and terms', E => {
  const w = new B(), p = mkP(w, '0.3').ps[0];
  const ok = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '0.1', carry: p, holder: own('c') }, { value: '0.2', carry: p, holder: own('c') }], yes: ['b'] }); stands(V(w, E).move(ok.id));
  const more = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '0.1', carry: p, holder: own('c') }, { value: '0.2000000001', carry: p, holder: own('c') }], yes: ['b'] }); assert.deepEqual(V(w, E).move(more.id), BREAKS(5));
  const same20 = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '0.30', carry: p, holder: own('c') }], yes: ['b'] }); assert.deepEqual(V(w, E).move(same20.id), BREAKS(1));   // a trailing zero is not a spelling, so 0.30 is never a second spelling of 0.3
  const big = '0.' + '1'.repeat(39), q = mkP(w, big, 'a', 'b', ALONE).ps[0], half = '0.' + '0'.repeat(38) + '1';
  const fine = w.move({ take: [{ ref: q, h: 0 }], make: [{ value: big, carry: q, holder: own('c') }], yes: ['b'] }); stands(V(w, E).move(fine.id));
  const tiny = w.move({ take: [{ ref: q, h: 0 }], make: [{ value: big, carry: q, holder: own('c') }, { value: half, carry: q, holder: own('c') }], yes: ['b'] }); assert.deepEqual(V(w, E).move(tiny.id), BREAKS(5));
  const len41 = mkP(w, '1.' + '1'.repeat(40)); assert.deepEqual(V(w, E).move(len41.id), BREAKS(1));
  const len40 = mkP(w, '1.' + '1'.repeat(39)); stands(V(w, E).move(len40.id));
  const two = w.move({ make: [{ value: '3', issuer: own('a'), holder: own('b'), terms: ALONE }, { value: '3', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] });
  for (const [nm, mod] of [['unit', c => { c.amount.unit = 'EUR'; }], ['issuer', c => { c.issuer = own('z'); }], ['terms', c => { c.terms = own('z'); }]]) {
    const m = w.move({ take: [{ ref: two.ps[0], h: 0 }], make: [{ value: '3', carry: two.ps[0], holder: own('c') }], yes: ['b'], mod: x => mod(x.makes[0]) }); assert.deepEqual(V(w, E).move(m.id), BREAKS(5), 'made ' + nm);
    // a promise that draws from two takes unlike in one thing: rule 5
    const alt = { unit: 'GBP', issuer: own('a'), terms: ALONE, ...({ unit: { unit: 'EUR' }, issuer: { issuer: own('z') }, terms: { terms: own('z') } })[nm] };
    const other = w.move({ make: [{ value: '3', issuer: alt.issuer, holder: own('b'), terms: alt.terms, unit: alt.unit }], yes: ['a', 'z'] }).ps[0];
    const tt = w.move({ take: [{ ref: two.ps[0], h: 0 }, { ref: other, h: nm === 'terms' ? undefined : 0 }], make: [{ value: '6', draw: [[two.ps[0], '3'], [other, '3']], holder: own('c') }], yes: ['b', 'a', 'z'] });
    assert.deepEqual(V(w, E).move(tt.id), BREAKS(5), 'taken ' + nm);
  }
});
t('rule 5: a `from` key that is no take of the move, an amount that is not the sum, and a take with more drawn than it holds break rule 5', E => {
  const w = new B(), p = mkP(w, '10').ps[0], q = mkP(w, '4').ps[0];
  const run = (take, make, nm, mod) => V(w, E).move(w.move({ take, make, yes: ['b'], says: nm, mod }).id);
  assert.deepEqual(run([{ ref: p, h: 0 }], [{ value: '4', draw: [[q, '4']], holder: own('c') }], 'not a take'), BREAKS(5));   // `from` names a promise the move does not take
  assert.deepEqual(run([{ ref: p, h: 0 }], [{ value: '11', draw: [[p, '11']], holder: own('c') }], 'more than it holds'), BREAKS(5));
  assert.deepEqual(run([{ ref: p, h: 0 }], [{ value: '6', draw: [[p, '5']], holder: own('c') }], 'not the sum'), BREAKS(5));
  assert.deepEqual(run([{ ref: p, h: 0 }, { ref: q, h: 0 }], [{ value: '8', draw: [[p, '5'], [q, '3']], holder: own('c') }, { value: '2', draw: [[q, '2']], holder: own('c') }], 'two together too much'), BREAKS(5));   // 3 + 2 > ... q holds 4 -> 5 drawn
  stands(run([{ ref: p, h: 0 }, { ref: q, h: 0 }], [{ value: '8', draw: [[p, '5'], [q, '3']], holder: own('c') }, { value: '1', draw: [[q, '1']], holder: own('c') }, { value: '5', draw: [[p, '5']], holder: own('c') }], 'in parts'));
  assert.deepEqual(run([{ ref: p, h: 0 }], [{ value: '5', draw: [[p, '5']], holder: own('c') }], 'a zero draw', m => { m.makes[0].from[p.id] = '0'; }), BREAKS(1));   // a positive amount drawn from each
  stands(run([{ ref: p, h: 0 }], [], 'draws nothing at all'));                                  // a move needs no draw: rule 5 is of what it makes
  stands(run([{ ref: p, h: 0 }], [{ value: '0.5', draw: [[p, '0.5']], holder: own('c') }], 'less than all'));   // holder is free, and less may be drawn through an open way
  const fresh2 = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }, { value: '2', issuer: own('z'), holder: own('b'), terms: ALONE }], yes: ['a', 'z'], says: 'two' }); stands(V(w, E).move(fresh2.id));
});
t('rule 6: a way with no "none" in `to` takes all of the take, and nothing drawn from it draws from another take; "any" binds nothing; ["none"] means it may only end', E => {
  const w = new B(), X = own('x'), sp = (to, id = 'f') => { const T = list(way({ [id]: 1 }, 1, to)); return w.move({ make: [{ value: '10', issuer: own('a'), holder: own('b'), terms: T }], yes: ['a'], says: JSON.stringify(to) + id }).ps[0]; };
  const go = (p, make, nm = 'x') => V(w, E).move(w.move({ take: [{ ref: p }], make, yes: ['f'], says: nm + uniq() }).id);
  const one = (p, v, holder, extra = {}) => ({ value: v, carry: p, from: p, holder, ...extra });
  const full = sp([X]);
  stands(go(full, [one(full, '10', X)])); assert.deepEqual(go(full, [one(full, '9.99', X)]), BREAKS(6)); assert.deepEqual(go(full, []), BREAKS(6)); assert.deepEqual(go(full, [one(full, '10', own('y'))]), BREAKS(6));   // all of it, to X
  stands(go(full, [{ value: '4', draw: [[full, '4']], holder: X }, { value: '6', draw: [[full, '6']], holder: X }]));    // all drawn in two promises, both to X
  assert.deepEqual(go(full, [{ value: '4', draw: [[full, '4']], holder: X }, { value: '5', draw: [[full, '5']], holder: X }]), BREAKS(6));
  assert.deepEqual(go(full, [{ value: '4', draw: [[full, '4']], holder: X }, { value: '6', draw: [[full, '6']], holder: own('y') }]), BREAKS(6));   // one of them goes elsewhere
  const withNone = sp([X, 'none'], 'g'); const gg = (make, nm) => V(w, E).move(w.move({ take: [{ ref: withNone }], make, yes: ['g'], says: nm }).id);
  stands(gg([one(withNone, '10', X)], 'a')); stands(gg([one(withNone, '4', X)], 'b')); stands(gg([], 'c')); assert.deepEqual(gg([one(withNone, '4', own('y'))], 'd'), BREAKS(6));
  const any = sp('any', 'h'); const hh = (make, nm) => V(w, E).move(w.move({ take: [{ ref: any }], make, yes: ['h'], says: nm }).id);
  stands(hh([one(any, '4', own('y'))], 'a')); stands(hh([], 'b')); stands(hh([one(any, '10', own('y'))], 'c'));
  const empty = sp([], 'e'); const ee = (make, nm) => V(w, E).move(w.move({ take: [{ ref: empty }], make, yes: ['e'], says: nm }).id);
  assert.deepEqual(ee([], 'a'), BREAKS(6)); assert.deepEqual(ee([one(empty, '10', X)], 'b'), BREAKS(6)); assert.deepEqual(ee([one(empty, '4', X)], 'c'), BREAKS(6));   // `to: []`: no holder is met and nothing may end
  const only = sp(['none'], 'n'); const nn = (make, nm) => V(w, E).move(w.move({ take: [{ ref: only }], make, yes: ['n'], says: nm }).id);
  stands(nn([], 'a')); assert.deepEqual(nn([one(only, '10', X)], 'b'), BREAKS(6)); assert.deepEqual(nn([one(only, '1', own('b'))], 'c'), BREAKS(6));
  const sf = sp(['self'], 's'); const ss = (make, nm) => V(w, E).move(w.move({ take: [{ ref: sf }], make, yes: ['s'], says: nm }).id);   // self is the take's holder, own('b')
  stands(ss([one(sf, '10', own('b'))], 'a')); assert.deepEqual(ss([one(sf, '10', X)], 'b'), BREAKS(6)); assert.deepEqual(ss([one(sf, '9', own('b'))], 'c'), BREAKS(6)); assert.deepEqual(ss([], 'd'), BREAKS(6));
  const both = sp(['self', X, 'none'], 'k'); const kk = (make, nm) => V(w, E).move(w.move({ take: [{ ref: both }], make, yes: ['k'], says: nm }).id);
  stands(kk([{ value: '3', draw: [[both, '3']], holder: own('b') }, { value: '2', draw: [[both, '2']], holder: X }], 'a')); assert.deepEqual(kk([{ value: '3', draw: [[both, '3']], holder: own('y') }], 'b'), BREAKS(6));
});
t('rule 6: no promise that draws from a take through a way with no "none" may draw from another take; a merge of takes whose ways have "none" is free', E => {
  const w = new B(), X = own('x'), T1 = list(way({ f: 1 }, 1, [X])), T2 = list(way({ f: 1 }, 1, [X, 'none'])), T3 = list(way({ f: 1 }, 1));
  const mk = (T, v, nm) => w.move({ make: [{ value: v, issuer: own('a'), holder: own('b'), terms: T }], yes: ['a'], says: nm }).ps[0];
  const a = mk(T1, '6', 'a'), a2 = mk(T1, '4', 'a2'), n1 = mk(T2, '6', 'n1'), n2 = mk(T2, '4', 'n2'), o1 = mk(T3, '6', 'o1'), o2 = mk(T3, '4', 'o2');
  const run = (refs, make, nm) => V(w, E).move(w.move({ take: refs.map(ref => ({ ref })), make, yes: ['f'], says: nm }).id);
  assert.deepEqual(run([a, a2], [{ value: '10', draw: [[a, '6'], [a2, '4']], holder: X }], 'm1'), BREAKS(6));       // drawn from two takes: breaks 6
  stands(run([a, a2], [{ value: '6', draw: [[a, '6']], holder: X }, { value: '4', draw: [[a2, '4']], holder: X }], 'm2'));   // one promise for each take
  assert.deepEqual(run([a, a2], [{ value: '6', draw: [[a, '6']], holder: X }], 'm3'), BREAKS(6));                   // the other take is not drawn at all
  stands(run([n1, n2], [{ value: '10', draw: [[n1, '6'], [n2, '4']], holder: X }], 'm4'));                         // the ways have none: they may be merged
  stands(run([o1, o2], [{ value: '10', draw: [[o1, '6'], [o2, '4']], holder: own('q') }], 'm5'));                   // any: free
  assert.deepEqual(run([a, n1], [{ value: '12', draw: [[a, '6'], [n1, '6']], holder: X }], 'm6'), BREAKS(5));   // unlike terms: rule 5 first
  const MIX = list(way({ f: 1 }, 1, [X]), way({ f: 1 }, 1, [X, 'none'])), c1 = mk(MIX, '6', 'c1'), c2 = mk(MIX, '4', 'c2');
  const via = (refs, make, nm) => V(w, E).move(w.move({ take: refs.map(([ref, t]) => ({ ref, t })), make, yes: ['f'], says: nm }).id);
  assert.deepEqual(via([[c1, 0], [c2, 1]], [{ value: '10', draw: [[c1, '6'], [c2, '4']], holder: X }], 'm6a'), BREAKS(6));   // the way with no "none" is used on c1: nothing drawn from it may draw from c2
  stands(via([[c1, 1], [c2, 1]], [{ value: '10', draw: [[c1, '6'], [c2, '4']], holder: X }], 'm6b'));
  stands(via([[c1, 0], [c2, 1]], [{ value: '6', draw: [[c1, '6']], holder: X }, { value: '4', draw: [[c2, '4']], holder: X }], 'm6c'));
});
t('rule 6: a fence of a holder way is checked on the take it is used on, against every promise that draws from that take, and nothing else the move makes', E => {
  const w = new B(), X = own('x'), T2 = list(way({ holder: 1 }, 1)), hf = way({ g: 1 }, 1, [X]), HL = list(hf, way({ h: 1 }, 1)), r = w.move({ make: [{ value: '10', issuer: own('a'), holder: HL, terms: T2 }], yes: ['a'] }).ps[0];
  const go = (h, yes, make, nm) => V(w, E).move(w.move({ take: [{ ref: r, t: 0, h }], make, yes, says: nm }).id);
  assert.deepEqual(go(0, ['g'], [{ value: '10', carry: r, holder: own('y') }], 'a'), BREAKS(6)); stands(go(0, ['g'], [{ value: '10', carry: r, holder: X }], 'b'));
  assert.deepEqual(go(0, ['g'], [{ value: '4', carry: r, holder: X }], 'c'), BREAKS(6));       // no "none": all of the take must be drawn
  stands(go(1, ['h'], [{ value: '10', carry: r, holder: own('y') }], 'd')); stands(go(1, ['h'], [{ value: '4', carry: r, holder: own('y') }], 'e'));
  const other = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], says: 'o' }).ps[0];
  const two = w.move({ take: [{ ref: r, t: 0, h: 0 }, { ref: other, t: 0, h: 0 }], make: [{ value: '10', draw: [[r, '10']], holder: X }, { value: '5', draw: [[other, '5']], holder: own('z') }], yes: ['g', 'b'], says: 'two' });
  stands(V(w, E).move(two.id));                                                              // the fence reaches only the promises drawn from its own take
  const three = w.move({ take: [{ ref: r, t: 0, h: 0 }, { ref: other, t: 0, h: 0 }], make: [{ value: '15', draw: [[r, '10'], [other, '5']], holder: X }], yes: ['g', 'b'], says: 'three' });
  assert.deepEqual(V(w, E).move(three.id), BREAKS(6));
});
t('a fence checks the move\'s own sums, never what stands behind a take; a fresh promise draws from nothing, so no fence reaches it', E => {
  const w = new B(), X = own('x'), T = list(way({ f: 1 }, 1, [X])), p = w.move({ make: [{ value: '10', issuer: own('a'), holder: own('b'), terms: T }], yes: [] }).ps[0];   // its maker lacks yeses: that is behind the take
  const m = w.move({ take: [{ ref: p }], make: [{ value: '10', carry: p, from: p, holder: X }, { value: '3', issuer: own('f'), holder: own('y'), terms: ALONE }], yes: ['f'] });
  assert.deepEqual(V(w, E).move(m.id), { answer: 'stands' }); assert.equal(V(w, E).promise(p.id, 9).rung, 'incomplete');
  lacks(V(w, E).move(w.move({ make: [{ value: '3', issuer: own('f'), holder: own('y'), terms: T }], yes: [], says: 'z' }).id), 'issuer:0');   // a promise whose terms are fenced is made freely
});
t('yeses and holders: a way of the terms that names `holder` is met by a holder way that is met; a key counts in a way at its weight; the sum of what said yes reaches', E => {
  const w = new B(), H = list(way({ h1: 1, h2: 1 }, 2), way({ g: 1 }, 1)), T = list(way({ holder: 2, k: 1 }, 3), way({ k: 1, j: 1 }, 2));
  const p = w.move({ make: [{ value: '5', issuer: own('a'), holder: H, terms: T }], yes: ['a'] }).ps[0];
  const go = (t, h, yes, nm) => V(w, E).move(w.move({ take: [{ ref: p, t, h }], make: [], yes, says: nm }).id);
  stands(go(0, 0, ['k', 'h1', 'h2'], 'a')); lacks(go(0, 0, ['k', 'h1'], 'b'), 'holder:' + p.id, 'terms:' + p.id); lacks(go(0, 0, ['h1', 'h2'], 'c'), 'terms:' + p.id);
  stands(go(0, 1, ['k', 'g'], 'd')); lacks(go(0, undefined, ['k'], 'e'), 'terms:' + p.id); stands(go(1, undefined, ['k', 'j'], 'f')); lacks(go(1, undefined, ['k'], 'g'), 'terms:' + p.id);
});

// ---------- readings and answers
t('readings: a reading stands with the keys of its verifying yeses, sorted; with none it still stands', E => {
  const w = new B(), r0 = w.move({ says: 'hello', make: [], yes: [] }); assert.deepEqual(V(w, E).move(r0.id), { answer: 'stands', keys: [] });
  const r1 = w.move({ says: 'hello2', make: [], yes: ['c', 'a', 'b'], junk: [{ key: key('d'), signature: '00'.repeat(64) }, { key: 'x', signature: 'y' }] });
  assert.deepEqual(V(w, E).move(r1.id), { answer: 'stands', keys: K_(['a', 'b', 'c']) });
  const sep = w.move({ says: 'hello3', make: [], yes: [] }); w.yes(sep, 'b'); w.yes(sep, 'a'); assert.deepEqual(V(w, E).move(sep.id).keys, K_(['a', 'b']));   // each yes a block of its own
  assert.deepEqual(V(w, E).move('f'.repeat(64)), MISSING);
});
t('promise answers: taken names its taker, no taker names none, taken twice names the keys; bound monotone', E => {
  const w = new B(), p = mkP(w, '5', 'a', 'h').ps[0];
  assert.deepEqual(V(w, E).promise(p.id, 5), { rung: 'no taker', conflicts: [] });
  const m1 = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '5', carry: p, holder: own('x') }], yes: ['h'] });
  assert.deepEqual(V(w, E).promise(p.id, 5), { rung: 'taken', takers: [m1.id], conflicts: [] });
  const m2 = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '5', carry: p, holder: own('y') }], yes: ['h'] });
  assert.deepEqual(V(w, E).promise(p.id, 5), { rung: 'taken twice', takers: [m1.id, m2.id].sort(cmp), keys: K_(['h']), conflicts: [] });
  const c = V(w, E).promise(m1.id + '/0', 5); assert.equal(c.rung, 'no taker'); assert.deepEqual(c.conflicts.map(x => x.promise), [p.id]);
  assert.deepEqual(V(w, E).promise(p.id + 'x', 5), { rung: 'no such promise' }); assert.deepEqual(V(w, E).promise(p.id.slice(0, 64) + '/7', 5), { rung: 'no such promise' });
  assert.deepEqual(V(w, E).promise(p.id.slice(0, 64) + '/00', 5), { rung: 'no such promise' });
  for (const bad of [0, -1, 1.5, '3', null, undefined, NaN, [3]]) assert.throws(() => V(w, E).promise(p.id, bad), RangeError);
});
t('another core: a block whose move has a text type other than "move" is refused, never an error; a taker of a promise made in it lacks makers; a type that is no text is refused too', E => {
  const w = new B(), un = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: m => { m.type = 'move2'; } }), plain = mkP(w);
  assert.equal(V(w, E).refused, 1); assert.deepEqual(V(w, E).ids(), [plain.id]); assert.deepEqual(V(w, E).move(un.id), MISSING); stands(V(w, E).move(plain.id));
  for (const odd of ['Move', '', 'moves', 'yes ']) { const m = w.move({ make: [], yes: [], mod: x => { x.type = odd; } }); assert.deepEqual(V(w, E).move(m.id), MISSING, JSON.stringify(odd)); }
  for (const bad of [5, true, ['move2'], { type: 'move2' }]) { const m = w.move({ make: [], yes: [], mod: x => { x.type = bad; } }); assert.deepEqual(V(w, E).move(m.id), MISSING, JSON.stringify(bad)); }
  const tkn = w.move({ take: [{ ref: un.ps[0], h: 0 }], make: [], yes: ['b'] });
  assert.deepEqual(V(w, E).move(tkn.id), { answer: 'lacks makers', makers: [un.id] }); assert.equal(V(w, E).promise(un.ps[0].id, 9).rung, 'incomplete');
  assert.equal(V(w, E).refused, 1 + 4 + 4);
});
t('no such promise: the maker is read and breaks rule 1, or has no such place; a refused or missing maker is incomplete', E => {
  const w = new B(), bad = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: m => { m.extra = 1; } });
  assert.deepEqual(V(w, E).promise(bad.id + '/0', 9), { rung: 'no such promise' }); assert.deepEqual(V(w, E).promise(bad.id + '/99', 9), { rung: 'no such promise' });
  assert.deepEqual(V(w, E).promise('9'.repeat(64) + '/0', 9), { rung: 'incomplete', incomplete: ['9'.repeat(64)] });
  const un = w.move({ make: [], yes: [], mod: m => { m.type = 'move2'; } }); assert.deepEqual(V(w, E).promise(un.id + '/0', 9), { rung: 'incomplete', incomplete: [un.id] });
  const ok = mkP(w); assert.deepEqual(V(w, E).promise(ok.id + '/1', 9), { rung: 'no such promise' });
  const nullm = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: m => { m.says = null; } }); assert.deepEqual(V(w, E).promise(nullm.id + '/0', 9), { rung: 'incomplete', incomplete: [nullm.id] });   // a block with null is refused: not given
  const cut = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: m => { m.makes[0].show = { index: 0, proof: [], way: way({ a: 1 }, 0) }; } });   // rule 1 broken inside the promise
  assert.deepEqual(V(w, E).promise(cut.id + '/0', 9), { rung: 'no such promise' });
});
t('a move that lacks makers lists the missing makers once each, and only after rules 1 and 2; rules 3 to 6 wait until every maker is given', E => {
  const w = new B(), a = mkP(w).ps[0], ghost = { id: 'f'.repeat(64) + '/0', p: a.p, root: 'f'.repeat(64) + '/0' }, ghost2 = { id: 'f'.repeat(64) + '/1', p: a.p, root: 'f'.repeat(64) + '/1' };
  const m = w.move({ take: [{ ref: ghost, h: 0 }, { ref: ghost2, h: 0 }, { ref: a, h: 0 }], make: [], yes: [] });
  assert.deepEqual(V(w, E).move(m.id), { answer: 'lacks makers', makers: ['f'.repeat(64)] });         // one maker, listed once
  const forged = w.move({ take: [{ ref: ghost, h: 0 }, { ref: a, h: 0 }], make: [], yes: [], mod: x => { tk(x, a.id).terms.proof = [H64]; } });
  assert.deepEqual(V(w, E).move(forged.id), { answer: 'lacks makers', makers: ['f'.repeat(64)] });   // rule 3 of the given take is not judged yet
  const noshape = w.move({ take: [{ ref: ghost, h: 0 }, { ref: a, h: 0 }], make: [], yes: [], mod: x => { x.extra = 1; } }); assert.deepEqual(V(w, E).move(noshape.id), BREAKS(1));
  const bad = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: x => { x.x = 1; } });
  const r2 = w.move({ take: [{ ref: ghost, h: 0 }, { ref: bad.ps[0], h: 0 }], make: [], yes: [] }); assert.deepEqual(V(w, E).move(r2.id), BREAKS(2));   // a maker that is given and fails rule 1: rule 2 before lacks makers
  const wrongPlace = w.move({ take: [{ ref: { id: a.id.split('/')[0] + '/5', p: a.p, root: 'x' }, h: 0 }], make: [], yes: [] }); assert.deepEqual(V(w, E).move(wrongPlace.id), BREAKS(2));   // a maker that makes no such promise
  const done = w.move({ take: [{ ref: a, h: 0 }], make: [], yes: ['b'] }); stands(V(w, E).move(done.id));
});

// ---------- mutation audit: worlds that kill the survivors (depth, -0, missing keys, null, a text that begins with U+FEFF, a second make that is malformed)
const BLK = inner => '{"a":' + inner + ',"type":"move"}';   // a move-typed block with one extra key: read (it breaks rule 1), never refused for its spelling
const arrN = (k, inside) => '['.repeat(k) + inside + ']'.repeat(k), objN = n => n <= 1 ? '{}' : '{"a":' + objN(n - 1) + '}';
t('depth: a bracket after an escaped quote or backslash inside a string is no bracket, at 31 and 32 levels', E => {
  for (const s of ['"\\"["', '"\\"[[[["', '"\\"\\"[["', '"\\\\["', '"\\\\\\"["', '"[\\"["']) {
    for (const k of [31, 30]) { const b = BLK(arrN(k, s)), r = R([b], E); assert.equal(r.refused, 0, s); assert.deepEqual(r.move(idOf(JSON.parse(b))), BREAKS(1)); }   // the block is level 1 and the arrays 31 more: 32 levels; read (an extra key breaks rule 1), so the world is kept
  }
  assert.equal(R([BLK(arrN(32, '"\\"["'))], E).refused, 1);                // 33 levels are refused, escaped quote or not
  assert.equal(R([BLK(arrN(31, '1'))], E).refused, 0); assert.equal(R([BLK(arrN(32, '1'))], E).refused, 1);
  assert.equal(R([BLK(arrN(31, '"[[[["'))], E).refused, 0);               // a plain bracket inside a string
});
t('depth: exactly 32 nested objects are read and 33 are refused (objects, as arrays)', E => {
  assert.equal(R([BLK(objN(31))], E).refused, 0); assert.equal(R([BLK(objN(32))], E).refused, 1); assert.equal(R([BLK(objN(30))], E).refused, 0);
  assert.equal(R([BLK(objN(100))], E).refused, 1);
  assert.equal(R([BLK('[' + objN(30) + ']')], E).refused, 0); assert.equal(R([BLK('[' + objN(31) + ']')], E).refused, 1);   // arrays and objects count together
  assert.equal(R([BLK('{"a":' + arrN(15, objN(15)) + '}')], E).refused, 0); assert.equal(R([BLK('{"a":' + arrN(16, objN(16)) + '}')], E).refused, 1);
  assert.deepEqual(R([BLK(objN(31))], E).move(idOf(JSON.parse(BLK(objN(31))))), BREAKS(1));   // read, and an extra key breaks rule 1
});
t('numbers: the bytes -0 are not canonical, anywhere', E => {
  for (const b of [BLK('-0'), BLK('[-0]'), BLK('{"b":-0}'), BLK('[1,-0,2]'), '{"says":-0,"type":"move"}', '{"takes":{"a":-0},"type":"move"}']) assert.equal(R([b], E).refused, 1, b);
  for (const b of [BLK('0'), BLK('[0]'), BLK('-1'), BLK('[-1,0]')]) assert.equal(R([b], E).refused, 0, b);
  const yes = { type: 'yes', key: key('a'), root: H64, count: 1, moves: {}, signature: 's' };
  assert.equal(R([canon(yes)], E).refused, 0); assert.equal(R([canon(yes).replace('"count":1', '"count":-0')], E).refused, 1); assert.equal(R([canon(yes).replace('"count":1', '"count":0')], E).refused, 1);
});
t('shape: a required key missing anywhere in a move breaks rule 1 (reach, to, terms, ways, root, unit, value, amount, holder, issuer, show, index, proof, way)', E => {
  const w = new B(), T = list(way({ holder: 1 }, 1, [own('c'), 'none'])), P = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: T }], yes: ['a'] }).ps[0], pid = P.id;
  const mk = o => w.move({ take: [{ ref: P, t: 0, h: 0 }], make: [{ value: '1', issuer: own('a'), holder: own('b'), terms: ALONE }, { value: '5', carry: P, from: P, holder: own('c') }], yes: [], ...o });
  const good = mk({}); assert.equal(R(w.blocks, E).refused, 0); lacks(V(w, E).move(good.id), 'holder:' + pid, 'issuer:0', 'terms:' + pid);   // the move is whole: its shows are read
  const at = (m, path) => path.reduce((v, k) => v[k], m);
  const sh = ['takes', pid, 'terms'], hs = ['takes', pid, 'holder'], mk0 = ['makes', 0], mk1 = ['makes', 1];
  const table = [
    [['takes', pid], ['terms']], [sh, ['index', 'proof', 'way']], [hs, ['index', 'proof', 'way']], [[...sh, 'way'], ['reach', 'to', 'holder']], [[...hs, 'way'], ['reach', 'to', 'keys']], [[...sh, 'way', 'to', 0], ['ways', 'root']],
    [mk0, ['amount', 'holder', 'issuer', 'terms', 'show']], [[...mk0, 'amount'], ['unit', 'value']], [[...mk0, 'holder'], ['ways', 'root']], [[...mk0, 'issuer'], ['ways', 'root']], [[...mk0, 'terms'], ['ways', 'root']],
    [[...mk0, 'show'], ['index', 'proof', 'way']], [[...mk0, 'show', 'way'], ['reach', 'to', 'keys']],
    [mk1, ['amount', 'holder', 'issuer', 'terms', 'from']], [[...mk1, 'amount'], ['unit', 'value']], [[...mk1, 'holder'], ['ways', 'root']], [[...mk1, 'issuer'], ['ways', 'root']], [[...mk1, 'terms'], ['ways', 'root']],
  ];
  let n = 0;
  for (const [path, keys] of table) for (const k of keys) { const m = mk({ mod: x => { const o = at(x, path); assert.ok(k in o, path.join('.') + ' has ' + k); delete o[k]; } }); n++; assert.deepEqual(V(w, E).move(m.id), BREAKS(1), path.join('.') + ' - ' + k); }
  assert.ok(n > 40);
  const keep = mk({ mod: x => { x.makes[0].holder = { ...x.makes[0].holder }; } }); lacks(V(w, E).move(keep.id), 'holder:' + pid, 'issuer:0', 'terms:' + pid);   // a copy of a list is the same list
});
t('shape: a null member in a move, a yes or a way is no canonical spelling: the block is refused', E => {
  const w = new B(), a = mkP(w), y = yesOf(a.id, 'a');
  assert.equal(R([canon({ type: 'move', says: null })], E).refused, 1); assert.equal(R([canon({ type: 'move', makes: [null] })], E).refused, 1); assert.equal(R([canon({ type: 'move', takes: null })], E).refused, 1);
  for (const f of ['key', 'root', 'count', 'moves', 'signature']) assert.equal(R([canon({ ...y, [f]: null })], E).refused, 1, f);
  assert.equal(R([canon({ ...y, moves: { [a.id]: null } })], E).refused, 1); assert.equal(R([canon({ ...y, moves: { [a.id]: { index: 0, proof: [null] } } })], E).refused, 1);
  for (const f of ['to', 'reach', 'keys']) { const m = fresh(w, x => { sh(x).way[f] = null; }); const v = R(w.blocks, E); assert.deepEqual(v.move(m.id), MISSING, f); assert.ok(v.refused >= 1); }
  const m = fresh(w, x => { sh(x).way.keys = { [key('a')]: null }; }); assert.deepEqual(V(w, E).move(m.id), MISSING);
  const only = new B(); fresh(only, x => { sh(x).way.to = null; }); assert.equal(R(only.blocks, E).refused, 1);   // its own yes still stands as a block: only the move is refused
  for (const b of [BLK(''), '{"a":,"type":"move"}', BLK('[,]'), BLK('[1,]'), BLK('[,1]'), BLK('{"b":}'), BLK('[1,,2]'), BLK('null'), BLK('[null]'), BLK('{"b":null}'), BLK('nul'), BLK('undefined'), BLK('NaN'), BLK('x')]) assert.equal(R([b], E).refused, 1, b);   // no value at all, or no null
  assert.equal(R([...w.blocks.slice(0, 2)], E).refused, 0);
});
t('text: a text that begins with U+FEFF is a text like any other: not a hash, not trimmed, not merged with the text without it', E => {
  const w = new B(), BOM = '﻿';
  for (const s of [BOM + HX, BOM + BOM + HX, BOM + HX.slice(1), HX + BOM]) assert.deepEqual(V(w, E).move(fresh(w, m => { m.says = s; }).id), BREAKS(1), JSON.stringify(s));
  const u = unit => w.move({ make: [{ value: '5', unit, issuer: own('a'), holder: own('h'), terms: ALONE }], yes: ['a'] }), b = u(BOM + 'GBP'), g = u('GBP');
  assert.equal(R(w.blocks, E).refused, 0); stands(V(w, E).move(b.id)); assert.ok(Buffer.from(b.mv.makes[0].amount.unit).length === 6); assert.notEqual(b.id, g.id);
  const draw = (p, unit) => w.move({ take: [{ ref: p.ps[0], h: 0 }], make: [{ value: '5', unit, carry: p.ps[0], from: p.ps[0], holder: own('c') }], yes: ['h'] });
  stands(V(w, E).move(draw(b, BOM + 'GBP').id)); assert.deepEqual(V(w, E).move(draw(b, 'GBP').id), BREAKS(5)); assert.deepEqual(V(w, E).move(draw(g, BOM + 'GBP').id), BREAKS(5)); stands(V(w, E).move(draw(g, 'GBP').id));
  const k = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: ALONE }], yes: ['a'], mod: m => { m.makes[0].show.way.keys = { [BOM + 'k']: 1 }; } }); assert.deepEqual(V(w, E).move(k.id), BREAKS(4));   // a key with a BOM is its own key, and not a way of the issuer list
});
t('shape: a move with two makes of which only the second is malformed breaks rule 1, as when only the first is', E => {
  const w = new B(), one = { value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }, two = () => [{ ...one }, { ...one, value: '6' }];
  const at = (f, i) => w.move({ make: two(), yes: ['a'], mod: m => f(m.makes[i]) });
  for (const f of [p => { p.extra = 1; }, p => { delete p.holder; }, p => { delete p.terms; }, p => { p.amount = { unit: 'GBP', value: '0.50' }; }, p => { p.amount = { unit: '', value: '1' }; }, p => { p.amount = { unit: 'GBP', value: '0' }; }, p => { p.show = { index: 0 }; }, p => { p.from = { x: '1' }; }, p => { delete p.show; }, p => { p.issuer = { ways: 0, root: HX }; }])
    for (const i of [0, 1]) assert.deepEqual(V(w, E).move(at(f, i).id), BREAKS(1), String(f) + ' at ' + i);
  const three = w.move({ make: [one, one, one].map((p, i) => ({ ...p, value: String(i + 1) })), yes: ['a'], mod: m => { m.makes[2].extra = 1; } }); assert.deepEqual(V(w, E).move(three.id), BREAKS(1));
  stands(V(w, E).move(w.move({ make: two(), yes: ['a'] }).id));
});
