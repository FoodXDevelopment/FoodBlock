// node check/tests/effects.mjs : effect(move, blocks, mine) of core.md ("The reader") on all four engines, on worlds built by hand, with answers written from the page's sentences. The cases of conformance/effects.json are run by check/run/effects.mjs.
// Each expected answer is written from the page's sentences, never from an engine; the four engines must also give the same answer to the byte.
// Case by case: a take has me (a key of mine among the keys of its shown terms way or holder way), what leaves, what arrives, what is owed, and each way shown with `others` and `alone`.
import assert from 'node:assert/strict';
import { B, F, ALONE, sha256hex, canon, cmp, key, list, own, way, yesOf } from '../lib/build.mjs';
import { EFF } from '../engines/effects-lib.mjs';
let bad = 0, n = 0;
const run = (name, fn) => { try { fn(); } catch (e) { bad++; console.log('FAIL', name, '\n  ', String(e.message).split('\n').slice(0, 14).join('\n   ')); } };

const me = key('me'), me2 = key('me2'), o1 = key('o1'), o2 = key('o2'), o3 = key('o3'), HL = l => ({ ways: l.ways, root: l.root }), full = (p, unit, value) => ({ promise: p.id, unit, value, issuer: HL(p.p.issuer), terms: HL(p.p.terms), holder: HL(p.p.holder) }), item = (p, unit = 'GBP') => full(p, unit, p.p.amount.value);
const mkP = (w, terms, holder, o = {}) => w.move({ make: [{ value: o.value ?? '5', unit: o.unit, issuer: o.issuer ?? own('o1'), holder, terms }], yes: [], says: o.says }).ps[0];   // a promise whose maker is given (it need not stand: effect judges nothing)
// the answer of every engine for the move `m` (an object of the builder) in the world `w`, as the blocks the reader would be given; all must be alike, and the first is returned
const ask = (w, m, keys = [me], holders = []) => {
  const mine = { keys, holders }, bytes = Buffer.from(canon(m.mv)), got = EFF.map(([name, f]) => [name, JSON.parse(JSON.stringify(f(bytes, [...w.blocks], mine)))]);
  for (const [name, a] of got.slice(1)) assert.deepEqual(a, got[0][1], name + ' differs from ' + got[0][0]);
  assert.equal(got[0][1].move, m.id); assert.deepEqual(Object.keys(got[0][1]).sort(), ['arrives', 'leaves', 'move', 'others', 'owes', ...('says' in m.mv ? ['says'] : []), 'ways'].sort()); assert.deepEqual([...got[0][1].arrives, ...got[0][1].others].map(x => x.promise).sort(cmp), (m.mv.makes ?? []).map((_, i) => m.id + '/' + i).sort(cmp));   // every made promise is in arrives or others, once
  return got[0][1];
};
const take = (p, t = 0, h) => ({ ref: p, t, h });
const mv = (w, o) => w.move({ yes: [], ...o });
const T = (...a) => list(...a);
const t = (name, fn) => { n++; run(name, fn); };

t('leaves: a take has me when a key of mine is among the keys of its shown terms way', () => {
  const w = new B(), P = mkP(w, T(way({ me: 1 }, 1)), own('o2')), Q = mkP(w, T(way({ o1: 1 }, 1)), own('o2'), { says: 'q' });
  const a = ask(w, mv(w, { take: [take(P)] })); assert.deepEqual(a.leaves, [item(P)]); assert.deepEqual(a.arrives, []); assert.deepEqual(a.owes, []);
  assert.deepEqual(ask(w, mv(w, { take: [take(Q)] })).leaves, []);   // not mine: nothing leaves
  assert.deepEqual(ask(w, mv(w, { take: [take(P), take(Q)] })).leaves, [item(P)]);
  assert.deepEqual(ask(w, mv(w, { take: [take(P)] }), []).leaves, []);   // no key of mine
  assert.deepEqual(ask(w, mv(w, { take: [take(P)] }), [o1, me2]).leaves, []); assert.deepEqual(ask(w, mv(w, { take: [take(Q)] }), [o1, me2]).leaves, [item(Q)]);
  assert.deepEqual(ask(w, mv(w, { take: [take(P)] }), [me2, me]).leaves, [item(P)]);
});
t('leaves: one key of mine among others is enough (not all of its keys must be mine)', () => {
  const w = new B(), P = mkP(w, T(way({ me: 1, o1: 1, o2: 1 }, 2)), own('o3')), Q = mkP(w, T(way({ o1: 1, o2: 1 }, 1), way({ me: 1, o3: 1 }, 2)), own('o3'), { says: 'q' });
  assert.deepEqual(ask(w, mv(w, { take: [take(P)] })).leaves, [item(P)]);
  assert.deepEqual(ask(w, mv(w, { take: [take(Q, 0)] })).leaves, []); assert.deepEqual(ask(w, mv(w, { take: [take(Q, 1)] })).leaves, [item(Q)]);   // the way it shows is the way that counts
});
t('leaves: a key of mine only in the holder way makes the take mine, and so does the way of the holder that is shown, not the others', () => {
  const w = new B(), H = T(way({ me: 1 }, 1), way({ o1: 1 }, 1)), P = mkP(w, T(way({ holder: 1 }, 1)), H), p5 = mkP(w, T(way({ holder: 1 }, 1)), H, { value: '7.5', says: 'q' });
  const m0 = ask(w, mv(w, { take: [take(P, 0, 0)] })), m1 = ask(w, mv(w, { take: [take(P, 0, 1)] }));
  assert.deepEqual(m0.leaves, [item(P)]); assert.deepEqual(m1.leaves, []);
  assert.deepEqual(ask(w, mv(w, { take: [take(p5, 0, 0)] })).leaves, [full(p5, 'GBP', '7.5')]);
  assert.deepEqual(m0.ways, [{ use: 'holder:' + P.id, to: 'any', others: [], alone: false }, { use: 'terms:' + P.id, to: 'any', others: [], alone: true }]);   // holder: sorts before terms:; the terms way needs only holder, which fills it
  assert.deepEqual(m1.ways, [{ use: 'holder:' + P.id, to: 'any', others: [o1], alone: true }, { use: 'terms:' + P.id, to: 'any', others: [], alone: true }]);
});
t('leaves: a take whose maker is not among the blocks is {promise, missing: true}; the others carry unit and value as their maker made them', () => {
  const w = new B(), P = mkP(w, T(way({ me: 1 }, 1)), own('o2'), { unit: 'EUR', value: '0.25' }), ghost = { id: 'e'.repeat(64) + '/3', p: P.p, root: 'x' }, Q = mkP(w, T(way({ o1: 1 }, 1)), own('o2'), { says: 'q' });
  const a = ask(w, mv(w, { take: [take(P), take(ghost)] })); assert.deepEqual(a.leaves, [full(P, 'EUR', '0.25'), { promise: ghost.id, missing: true }].sort((x, y) => cmp(x.promise, y.promise)));
  const g = ask(w, mv(w, { take: [take(ghost)] })); assert.deepEqual(g.leaves, [{ promise: ghost.id, missing: true }]);
  assert.deepEqual(ask(w, mv(w, { take: [take(ghost)] }), [o1]).leaves, []);   // the shown way names me, not o1
  const other = { id: 'e'.repeat(64) + '/3', p: Q.p, root: 'y' }; assert.deepEqual(ask(w, mv(w, { take: [take(other)] })).leaves, []);   // a missing maker that is not mine leaves nothing
  const blocks = ask(new B(), mv(new B(), { take: [take(ghost)] })); assert.deepEqual(blocks.leaves, [{ promise: ghost.id, missing: true }]);   // no blocks at all
  assert.deepEqual(a.arrives, []);                                                                    // and the holder of a missing promise is not known: nothing arrives for it
});
t('arrives: what is made to the holder list of a take that has me, and to the one-way list of one of my keys, and to nothing else', () => {
  const w = new B(), H = T(way({ o1: 1 }, 1), way({ o2: 1 }, 1)), H2 = T(way({ o1: 1 }, 1), way({ o3: 1 }, 1)), P = mkP(w, T(way({ me: 1 }, 1)), H), Q = mkP(w, T(way({ o1: 1 }, 1)), H2, { says: 'q' });
  const outs = [['5', H], ['5', H2], ['5', own('me')], ['5', own('o1')], ['5', own('me2')], ['5', T(way({ me: 2 }, 2))], ['5', T(way({ me: 1 }, 1, [own('c')]))], ['5', T(way({ me: 1 }, 1), way({ o1: 1 }, 1))], ['5', T(way({ me: 1 }, 1), way({ me: 1 }, 1))]];
  const m = mv(w, { take: [take(P), take(Q)], make: outs.map(([v, holder], i) => ({ value: v, carry: i % 2 ? Q : P, from: i % 2 ? Q : P, holder })).map((x, i) => ({ ...x, value: String(i + 1), draw: undefined, from: undefined, carry: undefined, issuer: own('o1'), terms: ALONE })), says: 'all' });
  const a = ask(w, m);
  assert.deepEqual(a.arrives.map(x => x.promise), [m.id + '/2']);   // only my own one-way list: the holder list of a take is never hers because it has her
  assert.deepEqual(a.arrives.map(x => x.value), ['3']); assert.deepEqual(a.owes, []); assert.equal(a.others.length, 8);
  const b = ask(w, m, [me, me2]); assert.deepEqual(b.arrives.map(x => x.promise), [2, 4].map(i => m.id + '/' + i).sort(cmp));   // two keys of mine: two own lists
  const c = ask(w, m, [o1]); assert.deepEqual(c.arrives.map(x => x.promise), [m.id + '/3']);   // o1's own list
  const d = ask(w, m, [me], [HL(H), HL(H2)]); assert.deepEqual(d.arrives.map(x => x.promise), [0, 1, 2].map(i => m.id + '/' + i).sort(cmp));   // the lists she names are hers
});
t('arrives: my own one-way list arrives with no take at all, and a way of the same key with another weight, reach or fence is another list', () => {
  const w = new B(), outs = [own('me'), T(way({ me: 1 }, 1, [])), T(way({ me: 1 }, 1, 'any')), T(way({ me: 2 }, 1)), T(way({ me: 1 }, 2)), T(way({ me: 1 }, 1, [own('c')])), T(way({ me: 1, o1: 1 }, 1))];
  const m = mv(w, { make: outs.map((h, i) => ({ value: String(i + 1), issuer: own('o1'), holder: h, terms: ALONE })) });
  const a = ask(w, m); assert.deepEqual(a.arrives.map(x => x.promise), [0, 2].map(i => m.id + '/' + i).sort(cmp));   // the list {keys:{me:1}, reach:1, to:'any'}, however it was written
  assert.deepEqual(a.leaves, []); assert.deepEqual(a.owes, []);
  assert.deepEqual(a.arrives.map(x => [x.unit, x.value]), [['GBP', '1'], ['GBP', '3']]);
});
t('owes: each fresh promise whose shown issuer way has a key of mine; never a promise that is only held by me, nor one that carries on', () => {
  const w = new B(), mine = mkP(w, ALONE, own('o2'), { issuer: own('me') }), fromMe = mkP(w, T(way({ o1: 1 }, 1)), own('o2'), { issuer: own('me'), says: 'q' });
  const iss = T(way({ o2: 1 }, 1), way({ me: 1, o1: 1 }, 2));
  const m = mv(w, { take: [take(fromMe)], make: [
    { value: '1', issuer: own('me'), holder: own('o2'), terms: ALONE },                       // 0 owed
    { value: '2', issuer: own('o1'), holder: own('o2'), terms: ALONE },                       // 1 not
    { value: '3', issuer: own('o1'), holder: own('me'), terms: ALONE },                       // 2 held by me, issued by another: arrives, not owed
    { value: '4', issuer: iss, issuerWay: 1, holder: own('o2'), terms: ALONE },               // 3 the shown way has me: owed
    { value: '5', issuer: iss, issuerWay: 0, holder: own('o2'), terms: ALONE },               // 4 the shown way is another's: not owed, though the list has me
    { value: '5', carry: fromMe, from: fromMe, holder: own('o2') },                            // 5 carries on a promise issued by me: no owing is made here
  ] });
  const a = ask(w, m); assert.deepEqual(a.owes.map(x => x.promise), [0, 3].map(i => m.id + '/' + i).sort(cmp)); assert.deepEqual(a.owes.map(x => x.value), ['1', '4']);
  assert.deepEqual(a.arrives.map(x => x.promise), [m.id + '/2']); assert.deepEqual(a.leaves, []);
  assert.deepEqual(ask(w, m, [o1]).owes.map(x => x.promise), [1, 2, 3].map(i => m.id + '/' + i));   // for o1: the two fresh promises it issues, and the second way of the list, which has it with me
  assert.deepEqual(ask(w, mv(w, { take: [take(mine)] })).owes, []);
});
t('ways: `others` are the keys of a way that are not mine, `to` is its own to, and `alone` is true when the others, holder and facts reach with someone other than me', () => {
  const lab = F('lab', { b: 1 }), C = own('c'), w = new B(), HL = T(way({ o2: 1 }, 1));
  const cases = [   // [ks, reach, to, holder show wanted, others, alone]
    [{ o1: 1 }, 1, 'any', false, [o1], true],                       // someone else fills it
    [{ o1: 1 }, 2, 'any', false, [o1], false],                      // weight 1 of reach 2 (no key of mine either)
    [{ me: 1, o1: 1 }, 2, 'any', false, [o1], false],               // it needs me
    [{ me: 1, o1: 1 }, 1, 'any', false, [o1], true],                // o1 alone reaches
    [{ o1: 2 }, 2, 'any', false, [o1], true],                       // exactly the reach is enough
    [{ o1: 3, me: 1 }, 3, 'any', false, [o1], true],
    [{ me: 1 }, 1, 'any', false, [], false],                        // only me: nobody else
    [{ me: 1, [lab]: 1 }, 1, 'any', false, [], false],              // a fact alone fills the weight, but a fact is never someone: at least one of others or holder
    [{ me: 1, holder: 1 }, 1, 'any', true, [], true],               // the holder alone fills it
    [{ me: 1, holder: 1 }, 2, 'any', true, [], false],              // holder 1 of reach 2
    [{ o1: 1, [lab]: 1 }, 2, 'any', false, [o1], true],             // facts add their weight to the others
    [{ o1: 1, holder: 1 }, 2, 'any', true, [o1], true],             // and so does the holder weight
    [{ me: 1, o1: 1, o2: 1, o3: 1 }, 3, [C, 'self', 'none'], false, [o1, o2, o3].sort(cmp), true],   // others sorted by the bytes of the keys; 3 others of weight 1 reach 3: alone
    [{ me: 2, o1: 1, o2: 1 }, 2, [C], false, [o1, o2].sort(cmp), true],
  ];
  const ps = cases.map(([ks, reach, to], i) => mkP(w, T(way(ks, reach, to)), HL, { says: 'p' + i }));
  const m = mv(w, { take: ps.map((p, i) => take(p, 0, cases[i][3] ? 0 : undefined)) }), a = ask(w, m);
  const want = [];
  cases.forEach(([ks, reach, to, wantsHolder, others, alone], i) => { want.push({ use: 'terms:' + ps[i].id, to, others, alone }); if (wantsHolder) want.push({ use: 'holder:' + ps[i].id, to: 'any', others: [o2], alone: true }); });
  assert.deepEqual(a.ways, want.sort((x, y) => cmp(x.use, y.use)));
  assert.equal(a.ways.length, want.length);
  assert.deepEqual(a.leaves.map(x => x.promise), cases.flatMap(([ks], i) => 'me' in ks ? [ps[i].id] : []).sort(cmp));
  assert.deepEqual(ask(w, m, []).ways.filter(x => x.use.startsWith('terms:')).map(x => x.others.length), a.ways.filter(x => x.use.startsWith('terms:')).map(x => Object.keys(cases[ps.findIndex(p => 'terms:' + p.id === x.use)][0]).filter(k => k !== 'holder' && !String(k).startsWith('\u0001')).length));   // with no key of mine, every key is another's
});
t('ways: the issuer ways of fresh promises are listed too, and facts add weight there only to the others', () => {
  const w = new B(), m = mv(w, { make: [{ value: '1', issuer: T(way({ me: 1, o1: 1 }, 2)), holder: own('o2'), terms: ALONE }, { value: '2', issuer: T(way({ o1: 1 }, 1)), holder: own('o2'), terms: ALONE }] }), a = ask(w, m);
  assert.deepEqual(a.ways, [{ use: 'issuer:0', to: 'any', others: [o1], alone: false }, { use: 'issuer:1', to: 'any', others: [o1], alone: true }]);
  assert.deepEqual(a.owes.map(x => x.promise), [m.id + '/0']);
});
t('order: every list is in ascending order of the UTF-8 bytes of its texts (m/10 before m/2, issuer:10 before issuer:2, keys by their bytes)', () => {
  const w = new B(), mk12 = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), issuer: own('me'), holder: own('me'), terms: T(way({ me: 1, o3: 1, o1: 1, o2: 1 }, 1)) })), src = w.move({ make: mk12, yes: [] });
  const takes = [2, 10, 0, 11, 1].map(i => take(src.ps[i], 0)), m = mv(w, { take: takes, make: mk12.map(x => ({ ...x, terms: ALONE })) }), a = ask(w, m);
  const ids = i => src.id + '/' + i, ord = xs => xs.map(String).sort(cmp);
  assert.deepEqual(a.leaves.map(x => x.promise), ord([0, 1, 10, 11, 2].map(ids))); assert.deepEqual(a.leaves.map(x => x.promise), a.leaves.map(x => x.promise).sort(cmp));
  assert.deepEqual(a.arrives.map(x => x.promise), ord(Array.from({ length: 12 }, (_, i) => m.id + '/' + i)));
  assert.deepEqual(a.arrives.map(x => x.promise).slice(0, 4), [m.id + '/0', m.id + '/1', m.id + '/10', m.id + '/11']);
  assert.deepEqual(a.owes.map(x => x.promise), a.arrives.map(x => x.promise));
  assert.deepEqual(a.ways.map(x => x.use), ord([...takes.map(x => 'terms:' + x.ref.id), ...Array.from({ length: 12 }, (_, i) => 'issuer:' + i)]));
  assert.deepEqual(a.ways.find(x => x.use.startsWith('terms:')).others, [o1, o2, o3].sort(cmp));
  const iss = mv(w, { make: mk12.map(x => ({ ...x, issuer: T(way({ me: 1, o1: 1 }, 1)), terms: ALONE })) }); assert.deepEqual(ask(w, iss).ways.map(x => x.use).slice(0, 5), ['issuer:0', 'issuer:1', 'issuer:10', 'issuer:11', 'issuer:2']);
});
t('not a move: bytes that are no move of the shape give no answer (the call fails), and a move is not judged', () => {
  const w = new B(), P = mkP(w, T(way({ me: 1 }, 1)), own('o2')), good = mv(w, { take: [take(P)] }), blocks = [...w.blocks];
  const bytes = [Buffer.from(canon(yesOf(good.id, 'o1'))), Buffer.from('{}'), Buffer.from('[]'), Buffer.from('not json'), Buffer.from(''), Buffer.from(canon({ type: 'move', zz: 1 })), Buffer.from(canon({ ...good.mv, extra: 1 })),
    Buffer.from(canon({ type: 'move', makes: [{ amount: { unit: 'GBP', value: '0' }, holder: own('a'), issuer: own('a'), terms: ALONE, show: {} }] })), Buffer.from(canon({ type: 'other' })), Buffer.from(canon({ type: 'move', says: 'x' }))];
  for (const [name, f] of EFF) for (const b of bytes) { let threw = false; try { f(b, blocks, [me]); } catch { threw = true; } assert.ok(threw, name + ' answered for ' + b.toString().slice(0, 50)); }
  // not judged: a move that breaks rule 3 (its show is not of the list) and one that lacks every yes still has an effect
  const wrong = mv(w, { take: [take(P)], mod: m => { m.takes[P.id].terms.index = 5; } }); assert.deepEqual(ask(w, wrong).leaves, [item(P)]);
  const asLeaf = mv(w, { make: [{ value: '1', issuer: own('o1'), holder: own('me'), terms: ALONE }], mod: m => { m.makes[0].show.index = 9; } }); assert.equal(ask(w, asLeaf).arrives.length, 1);
});
t('the four engines agree on a reading, an empty move and an empty `mine`', () => {
  const w = new B(), r = ask(w, mv(w, { says: 'x' })); assert.deepEqual({ ...r, move: 0 }, { move: 0, says: r.says, leaves: [], arrives: [], owes: [], others: [], ways: [] }); assert.equal(r.says, sha256hex(canon('x')));
  const P = mkP(w, T(way({ me: 1 }, 1)), own('me')), e = ask(w, mv(w, { take: [take(P)] }), []); assert.deepEqual(e.leaves, []); assert.deepEqual(e.arrives, []);
  assert.deepEqual(ask(w, mv(w, { take: [take(P)], make: [{ value: '5', carry: P, from: P, holder: own('me') }] }), [me]).arrives.length, 1);   // the holder of my take is my own list
});
console.log(EFF.map(e => e[0]).join(', ') + ': ' + (bad ? bad + ' of ' + n + ' effect tests failed' : n + ' effect tests, every engine gives the page\'s answer and they agree'));
process.exit(bad ? 1 : 0);
