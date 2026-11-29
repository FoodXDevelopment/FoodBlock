// node record-effects.mjs : writes conformance/effects.json, the data of `effect(move, blocks, mine)` (core.md, the reader section).
// A case is { name, why, blocks: [places in pool], move: place, mine: {keys, holders}, expect } (or `fails: true` when the bytes are no move and there is no answer).
// Each expected answer is first written by engine1 and then checked here against sentences of the page, written by hand for the cases that matter (the asserts below);
// the gate runs every engine against the file. No signing: effect reads no yes.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { B, F, ALONE, canon, cmp, key, list, own, way, sha256hex } from '../lib/build.mjs';
import { effect as effect1 } from '../engines/engine1.mjs';
import { EFFECTS_FILE } from '../engines/effects-lib.mjs';

const pool = [], at = new Map(), place = b => { const e = typeof b === 'string' ? b : { hex: Buffer.from(b).toString('hex') }, k = JSON.stringify(e); if (!at.has(k)) { at.set(k, pool.length); pool.push(e); } return at.get(k); };
const cases = [];
const T = (...a) => list(...a), take = (p, t = 0, h) => ({ ref: p, t, h });
const mkP = (w, terms, holder, o = {}) => w.move({ make: [{ value: o.value ?? '5', unit: o.unit, issuer: o.issuer ?? own('o1'), holder, terms }], yes: [], says: o.says }).ps[0];
// the unsigned move: built like any move, then taken out of the blocks the reader would be given
const draft = (w, o) => { const m = w.move({ yes: [], ...o }); w.blocks.pop(); return m; };
const H = l => ({ ways: l.ways, root: l.root });
const add = (name, why, w, m, mine, check, extra = {}) => {
  const bytes = Buffer.from(canon(m.mv)), got = JSON.parse(JSON.stringify(effect1(bytes, [...w.blocks], mine)));
  if (check) check(got, m);
  cases.push({ name, why, blocks: w.blocks.map(place), move: place(extra.moveBlock ?? canon(m.mv)), mine, expect: got });
};
const NONE = { keys: [], holders: [] }, kA = key('alice');
const ids = xs => xs.map(x => x.promise);

// ---- bait worlds: a counterparty names her, or hides a branch
{ // 1a: a bait take whose terms name Alice; the destination is Eve's list
  const w = new B(), p100 = mkP(w, ALONE, own('alice'), { value: '100', issuer: own('bank') }), bait = mkP(w, T(way({ alice: 1 }, 1)), own('eve'), { value: '1', unit: 'dust', issuer: own('eve'), says: 'bait' });
  const m = draft(w, { take: [take(p100, 0, 0), take(bait, 0)], make: [{ value: '100', carry: p100, from: p100, holder: own('eve') }] });
  add('bait 1a: a bait take that names her does not make what goes to Eve hers', 'the stolen 100 goes to the list @eve. It is in others, never in arrives, with its issuer, terms and holder shown.', w, m, { keys: [kA], holders: [] }, (a, m) => {
    assert.deepEqual(a.arrives, []); assert.deepEqual(ids(a.others), [m.id + '/0']); assert.deepEqual(a.others[0].holder, H(own('eve'))); assert.deepEqual(a.others[0].issuer, H(own('bank')));
    assert.deepEqual(ids(a.leaves), [p100.id, bait.id].sort(cmp));
  });
}
{ // 1b: the hidden branch: the holder list of the bait is {alice | eve}
  const w = new B(), TRAP = T(way({ alice: 1 }, 1), way({ eve: 1 }, 1)), p100 = mkP(w, ALONE, own('alice'), { value: '100', issuer: own('bank') }), bait = mkP(w, ALONE, TRAP, { value: '1', unit: 'dust', issuer: own('eve'), says: 'bait' });
  const m = draft(w, { take: [take(p100, 0, 0), take(bait, 0, 0)], make: [{ value: '100', carry: p100, from: p100, holder: TRAP }] });
  add('bait 1b: a holder bait with a hidden branch does not make the trap list hers', 'the stolen 100 goes to {alice | eve}. Alice never said that list is hers, so it is in others.', w, m, { keys: [kA], holders: [] }, (a, m) => {
    assert.deepEqual(a.arrives, []); assert.deepEqual(ids(a.others), [m.id + '/0']); assert.deepEqual(a.others[0].holder, H(TRAP));
  });
  add('bait 1b, trusted: when she names the list as hers it arrives', 'The same move; her mine.holders has the trap list, so she has said it is hers (her word, not an inference).', w, m, { keys: [kA], holders: [H(TRAP)] }, (a, m) => { assert.deepEqual(ids(a.arrives), [m.id + '/0']); assert.deepEqual(a.others, []); });
}
{ // 2: a counterfeit promise made to her: its issuer and terms are shown
  const w = new B(), EVIL = T(way({ eve: 1 }, 1)), p100 = mkP(w, ALONE, own('alice'), { value: '100', issuer: own('bank') });
  const m = draft(w, { take: [take(p100, 0, 0)], make: [{ value: '100', carry: p100, from: p100, holder: own('eve') }, { value: '100', issuer: own('eve'), holder: own('alice'), terms: EVIL }] });
  add('bait 2: what arrives shows who issued it and under what terms', 'the 100 that arrives is issued by Eve with terms {eve}, not the bank\'s; the stolen 100 is in others.', w, m, { keys: [kA], holders: [] }, (a, m) => {
    assert.deepEqual(ids(a.arrives), [m.id + '/1']); assert.deepEqual(a.arrives[0].issuer, H(own('eve'))); assert.deepEqual(a.arrives[0].terms, H(EVIL)); assert.deepEqual(a.arrives[0].holder, H(own('alice')));
    assert.deepEqual(ids(a.others), [m.id + '/0']); assert.deepEqual(a.leaves[0].issuer, H(own('bank'))); assert.deepEqual(ids(a.owes), []);
  });
}
{ // 3: says
  const w = new B(), p10 = mkP(w, ALONE, own('alice'), { value: '10', issuer: own('bank') });
  const m = draft(w, { take: [take(p10, 0, 0)], make: [{ value: '10', carry: p10, from: p10, holder: own('alice') }], says: 'Alice owes Eve 10000 GBP on demand' });
  add('bait 3: the move\'s says hash is returned', 'a move that carries a hash of words shows it, so the signer asks for the words.', w, m, { keys: [kA], holders: [] }, a => { assert.equal(a.says, sha256hex(canon('Alice owes Eve 10000 GBP on demand'))); });
  const r = draft(w, { says: 'x' }), r0 = draft(w, {});
  add('says: a reading carries its says', 'A move with only says.', w, r, NONE, (a, m) => { assert.equal(a.says, m.mv.says); assert.equal(a.move, m.id); });
  add('says: absent when the move has none', 'No says, no field.', w, r0, NONE, a => { assert.ok(!('says' in a)); });
}
// ---- maker given but unreadable, move id, alone
{
  const w = new B(), good = mkP(w, T(way({ alice: 1 }, 1)), own('o2')), ghost = { id: 'e'.repeat(64) + '/3', p: good.p, root: 'x' };
  const bad1 = canon({ extra: 1, type: 'move' }), bad2 = canon({ type: 'move' }), id1 = sha256hex(bad1), id2 = sha256hex(bad2);
  w.blocks.push(bad1, bad2);
  const t1 = { id: id1 + '/0', p: good.p, root: 'a' }, t2 = { id: id2 + '/0', p: good.p, root: 'b' }, t3 = { id: id2 + '/1', p: good.p, root: 'c' };
  const m = draft(w, { take: [take(t1), take(t2), take(t3), take(ghost), take(good)] });
  add('bait 5: a take whose maker is given but breaks rule 1, or has no such place, is missing', 'Maker `{"extra":1,"type":"move"}` breaks rule 1; maker `{"type":"move"}` has no place 0 or 1; another is absent. Only the good one carries its values.', w, m, { keys: [kA], holders: [] }, (a, m) => {
    assert.deepEqual(a.leaves.filter(x => x.missing).map(x => x.promise).sort(cmp), [t1.id, t2.id, t3.id, ghost.id].sort(cmp)); assert.equal(a.leaves.length, 5); assert.equal(a.leaves.find(x => x.promise === good.id).value, '5'); assert.equal(a.move, m.id);
  });
}
{
  const w = new B(), HL = T(way({ alice: 1 }, 1)), lab = F('lab', { b: 1 }), C = own('c');
  const pA = mkP(w, T(way({ alice: 1, holder: 1 }, 1)), HL, { says: 'A' }), pB = mkP(w, T(way({ alice: 1, '=p256:abcd': 1 }, 1)), HL, { says: 'B' }), pB2 = mkP(w, T(way({ alice: 1, ['=slh-dsa-sha2-128s:' + 'A'.repeat(64)]: 1 }, 1)), HL, { says: 'B2' }), pB3 = mkP(w, T(way({ alice: 1, o1: 1 }, 1)), HL, { says: 'B3' }), pC = mkP(w, ALONE, HL, { says: 'C' });
  const pD = mkP(w, T(way({ alice: 1, [lab]: 5 }, 1)), HL, { says: 'D' }), pE = mkP(w, T(way({ alice: 1, o1: 1, '=p256:q': 5 }, 3)), HL, { says: 'E' }), pF = mkP(w, T(way({ o1: 1, o2: 1, [lab]: 1 }, 3, [C, 'self', 'none'])), HL, { says: 'F' });
  const m = draft(w, { take: [take(pA), take(pB), take(pB2), take(pB3), take(pC, 0, 0), take(pD), take(pE), take(pF)] });
  add('alone: only keys that can say yes count; holder and facts count as they could', 'Worlds A, B, C and more. A: holder alone fills it with no holder show (true). B: p256 can never say yes (false); an uppercase-hex slh key neither (false); a usable key of another fills it (true). C: the holder way of Alice is hers (false), the terms way fills with holder (true). D: a fact never fills it alone (false). E: 1 usable plus a key that cannot say yes does not reach 3 (false). F: two usable keys and a fact of weight 1 reach 3 (true).', w, m, { keys: [kA], holders: [] }, (a, m) => {
    const by = id => a.ways.find(x => x.use === 'terms:' + id.id);
    assert.equal(by(pA).alone, true); assert.equal(by(pB).alone, false); assert.deepEqual(by(pB).others, ['p256:abcd']); assert.equal(by(pB2).alone, false); assert.equal(by(pB3).alone, true); assert.equal(by(pC).alone, true);
    assert.equal(a.ways.find(x => x.use === 'holder:' + pC.id).alone, false); assert.equal(by(pD).alone, false); assert.equal(by(pE).alone, false); assert.equal(by(pF).alone, true);
    assert.deepEqual(a.ways.map(x => x.use), a.ways.map(x => x.use).sort(cmp));
  });
}
// ---- the rest of the shape
{
  const w = new B(), H1 = T(way({ o1: 1 }, 1), way({ o2: 1 }, 1)), P = mkP(w, T(way({ alice: 1 }, 1)), H1), Q = mkP(w, T(way({ o1: 1 }, 1)), H1, { says: 'q' });
  const outs = [H1, own('alice'), own('bob'), T(way({ alice: 2 }, 2)), T(way({ alice: 1 }, 1, [own('c')])), T(way({ alice: 1 }, 1), way({ o1: 1 }, 1)), T(way({ alice: 1 }, 1, []))];
  const m = draft(w, { take: [take(P), take(Q)], make: outs.map((h, i) => ({ value: String(i + 1), issuer: own('o1'), holder: h, terms: ALONE })), says: 'all' });
  add('arrives: only the list of one of her keys, and only the lists she names', 'The holder list of a take that names her (H1) is not hers unless she says so; her own one-way list is.', w, m, { keys: [kA], holders: [] }, (a, m) => { assert.deepEqual(ids(a.arrives), [m.id + '/1']); assert.equal(a.others.length, 6); });
  add('arrives: mine.holders names lists; two keys give two own lists', 'H1 and the list {alice:2} are named hers; bob\'s own list arrives for his key.', w, m, { keys: [kA, key('bob')], holders: [H(H1), H(outs[3])] }, (a, m) => { assert.deepEqual(ids(a.arrives), [0, 1, 2, 3].map(i => m.id + '/' + i).sort(cmp)); assert.equal(a.others.length, 3); });
  add('arrives: a malformed member of mine names nothing', 'A holder with an extra key, a ways of 0 or 1.5, a root that is no text, a text for a list, a key that is no text: none names anything. A list of the right shape that is in the move arrives.', w, m, { keys: [kA, 7, null], holders: [{ ways: 2, root: H1.root, extra: 1 }, { ways: 0, root: H1.root }, { ways: 1.5, root: H1.root }, { ways: 2, root: 5 }, 'x', null, [H1.ways, H1.root], H(outs[6])] }, (a, m) => { assert.deepEqual(ids(a.arrives), [m.id + '/1', m.id + '/6']); });
  add('mine: nothing, or not an object, is no key and no list', 'mine of {} , {keys: "alice"} and null all name nothing: no leaves, nothing arrives.', w, m, {}, (a, m) => { assert.deepEqual(a.leaves, []); assert.deepEqual(a.arrives, []); assert.equal(a.others.length, 7); });
  { const EL = list({ keys: { '': 1 }, reach: 1, to: 'any' }), me = draft(w, { take: [take(P), take(Q)], make: [{ value: '1', issuer: own('o1'), holder: EL, terms: ALONE }] });
    add('mine: the empty text is no key', 'A key is non empty text, so "" names nothing: the one way list of "" does not arrive.', w, me, { keys: [''], holders: [] }, (a) => { assert.deepEqual(a.arrives, []); assert.equal(a.others.length, 1); }); }
  add('mine: a key that is no array and a holders that is no array', 'Both are empty.', w, m, { keys: 'alice', holders: 'x' }, (a) => { assert.deepEqual(a.arrives, []); });
}
{
  const w = new B(), mine = mkP(w, ALONE, own('o2'), { issuer: own('alice') }), iss = T(way({ o2: 1 }, 1), way({ alice: 1, o1: 1 }, 2));
  const m = draft(w, { take: [take(mine, 0, 0)], make: [
    { value: '1', issuer: own('alice'), holder: own('o2'), terms: ALONE }, { value: '2', issuer: own('o1'), holder: own('o2'), terms: ALONE },
    { value: '4', issuer: iss, issuerWay: 1, holder: own('o2'), terms: ALONE }, { value: '5', issuer: iss, issuerWay: 0, holder: own('o2'), terms: ALONE },
    { value: '5', carry: mine, from: mine, holder: own('o2') }] });
  add('owes: each fresh promise whose shown issuer way has her key; others holds the rest', 'Place 0 and 2 are owed (the way shown has her). Place 3 shows the way of o2, so it is not owed though the list has her. A promise that carries on is never owed. All five go to o2: others.', w, m, { keys: [kA], holders: [] }, (a, m) => { assert.deepEqual(ids(a.owes), [m.id + '/0', m.id + '/2']); assert.deepEqual(ids(a.others), [0, 1, 2, 3, 4].map(i => m.id + '/' + i)); assert.deepEqual(a.owes[1].issuer, H(iss)); });
}
{
  const w = new B(), mk12 = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), issuer: own('alice'), holder: own('alice'), terms: T(way({ alice: 1, o3: 1, o1: 1, o2: 1 }, 1)) })), src = w.move({ make: mk12, yes: [] });
  const takes = [2, 10, 0, 11, 1].map(i => take(src.ps[i], 0)), m = draft(w, { take: takes, make: mk12.map(x => ({ ...x, terms: ALONE })) });
  add('order: every list is sorted by the bytes of its texts, `use` too', 'm/10 before m/2, issuer:10 before issuer:2, terms: after issuer:, keys by bytes.', w, m, { keys: [kA], holders: [] }, a => {
    for (const k of ['leaves', 'arrives', 'owes', 'others']) assert.deepEqual(ids(a[k]), ids(a[k]).sort(cmp)); assert.deepEqual(a.ways.map(x => x.use), a.ways.map(x => x.use).sort(cmp)); assert.deepEqual(a.ways.map(x => x.use).slice(0, 4), ['issuer:0', 'issuer:1', 'issuer:10', 'issuer:11']);
  });
  add('order: others is sorted too', 'None of the twelve is hers: all twelve are in others, m/10 before m/2.', w, m, NONE, a => { assert.equal(a.arrives.length, 0); assert.deepEqual(ids(a.others), ids(a.others).sort(cmp)); assert.deepEqual(ids(a.others).slice(0, 4).map(x => x.slice(65)), ['0', '1', '10', '11']); });
}
{
  const w = new B(), HL = T(way({ alice: 1 }, 1), way({ o1: 1 }, 1)), P = mkP(w, T(way({ holder: 1 }, 1)), HL), m0 = draft(w, { take: [take(P, 0, 0)] }), m1 = draft(w, { take: [take(P, 0, 1)] });
  add('leaves: the holder way she shows is the one that counts (hers)', 'The holder way shown names alice: the take has her; the terms way is only holder.', w, m0, { keys: [kA], holders: [] }, a => { assert.deepEqual(ids(a.leaves), [P.id]); });
  add('leaves: the holder way shown is another\'s', 'The holder way shown names o1, not her: nothing leaves.', w, m1, { keys: [kA], holders: [] }, a => { assert.deepEqual(a.leaves, []); });
}
{
  const w = new B(), P = mkP(w, T(way({ alice: 1 }, 1)), own('o2')), good = draft(w, { take: [take(P)] });
  const bytes = { '{}': '{}', 'array': '[]', 'not json': 'not json', 'empty': '', 'extra key': canon({ type: 'move', zz: 1 }), 'a yes': canon({ type: 'yes' }), 'bad promise': canon({ type: 'move', makes: [{ amount: { unit: 'GBP', value: '0' }, holder: own('a'), issuer: own('a'), terms: ALONE, show: {} }] }), 'another core': canon({ type: 'other' }), 'bom': '﻿' + canon(good.mv), 'spaced': JSON.stringify(good.mv) };
  for (const [n, b] of Object.entries(bytes)) { const m = { id: 'x', mv: good.mv }; cases.push({ name: 'fails: ' + n, why: 'Bytes that are not a move of the page\'s shape give no answer.', blocks: w.blocks.map(place), move: place(b), mine: { keys: [kA], holders: [] }, fails: true }); }
  const wrong = draft(w, { take: [take(P)], mod: m => { m.takes[P.id].terms.index = 5; } });
  add('not judged: a move that breaks rule 3 still has an effect', 'The show is not of the list: effect judges nothing.', w, wrong, { keys: [kA], holders: [] }, a => { assert.deepEqual(ids(a.leaves), [P.id]); });
  add('empty move: nothing in any list', 'A reading has no leaves, arrives, owes, others or ways.', w, draft(w, { says: 'e' }), NONE, a => { for (const k of ['leaves', 'arrives', 'owes', 'others', 'ways']) assert.deepEqual(a[k], []); });
}
writeFileSync(EFFECTS_FILE, JSON.stringify({ about: 'Cases of effect(move, blocks, mine), made by check/record/record-effects.mjs. See conformance/README.md for the format.', pool, cases }));
console.log(cases.length + ' effect cases, ' + pool.length + ' blocks');
