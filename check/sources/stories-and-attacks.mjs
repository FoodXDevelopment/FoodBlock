// The first nine stories of the page and the attacks, as worlds with the expected answer written first. A move answers alone (`move(id)`, no bound); what lies behind its takes is asked of `promise(id, bound)`.
// Each test builds its blocks with B and asks the engine the runner has set in B.view, and reads the answers in the page's shapes.
import assert from 'node:assert/strict';
import { B, F, K_, ALONE, canon, cmp, key, list, own, way } from '../lib/build.mjs';

export const STORIES_AND_ATTACKS = [];
const t = (name, fn) => STORIES_AND_ATTACKS.push([name, fn]);
const same = (a, b) => assert.equal(canon(a), canon(b));
const BOUND = 50, BR = rule => ({ answer: 'breaks', rule }), ST = { answer: 'stands' };
const rung = (w, ref, bound = BOUND) => w.w.promise(ref.id, bound).rung;
const ways = (...xs) => xs.flat().sort(cmp);
const lacks = (...xs) => ({ answer: 'lacks yeses', ways: ways(xs) });

// ================= the first nine stories of the page. EXPECT is written first; the worlds below are checked against it.
const EXPECT = {
  s1: { ruling: ST, rulingAfter: { p105: 'taken', p84: 'no taker' }, payment: ST, wrongPlace: BR(6), noJo: 'lacks yeses' },
  s2: { sale: ST, oldOwe: 'taken', ruling: ST, toHarry: BR(6), harryOnly: 'lacks yeses' },
  s3: { thiefPhoneOnly: 'lacks yeses', thiefFresh: 'lacks yeses', drawer: 'stands', afterDrawer: 'taken' },
  s4: { ai: 'stands', pay: 'stands', eve: BR(6), aiAlone: 'lacks yeses', race: { rung: 'taken twice', keys: ['ai', 'node'] }, ends: 'stands' },
  s5: { will: 'stands', twoWitnesses: 'lacks yeses', toEve: BR(6) },
  s6: { paying: ST, oneKey: 'lacks yeses', invoiceAfterPotMoves: 'no taker' },
  s7: { entrust: 'stands', sale: ST, carl: 'lacks yeses', both: { rung: 'taken twice', keys: ['harry', 'wick'] } },
  s8: { ring: ST, secret: { rung: 'taken twice', keys: ['harry'] } },
  s9: { njeri: { rung: 'no taker' }, tight: 'past the bound', roomy: 'no taker', doublePass: { rung: 'no taker', conflictKeys: ['hand2'] } },
};
t('story 1: Friday loaves, a short delivery and a ruling', () => {
  const w = new B(), Lb = own('leila'), Ab = own('amara'), Jl = own('jo');
  const E1 = list(way({ leila: 1, amara: 1 }, 2), way({ jo: 1 }, 1, [Ab, 'none']));
  const E2 = list(way({ leila: 1, amara: 1 }, 2), way({ jo: 1 }, 1, [Lb, 'none']));
  const m1 = w.move({ make: [{ value: '105', issuer: Lb, holder: E1, terms: ALONE }, { value: '10', issuer: Ab, holder: E2, terms: ALONE }, { value: '10', issuer: Lb, holder: E1, terms: ALONE }, { value: '0.2', issuer: Lb, holder: Jl, terms: ALONE }], yes: ['leila', 'amara'] });
  same(w.w.move(m1.id), ST);
  const [p105, sA, sL] = m1.ps, tk = [{ ref: p105, t: 0, h: 1 }, { ref: sA, t: 0, h: 1 }, { ref: sL, t: 0, h: 1 }];
  const bad = w.move({ take: tk, make: [{ value: '84', carry: p105, holder: Lb }, { value: '5', carry: sA, holder: Lb }], yes: ['jo'] });
  assert.deepEqual(w.w.move(bad.id), EXPECT.s1.wrongPlace);
  const noJo = w.move({ take: tk, make: [{ value: '84', carry: p105, holder: Ab }, { value: '5', carry: sA, holder: Lb }], yes: ['leila', 'amara'] });
  assert.deepEqual(w.w.move(noJo.id), lacks('holder:' + p105.id, 'holder:' + sA.id, 'holder:' + sL.id, 'terms:' + p105.id, 'terms:' + sA.id, 'terms:' + sL.id));   // the ruling way is not met by the two who were to settle it
  const rul = w.move({ take: tk, make: [{ value: '84', carry: p105, holder: Ab }, { value: '5', carry: sA, holder: Lb }], yes: ['jo'], says: { r: 'ruling' } });
  assert.deepEqual(w.w.move(rul.id), EXPECT.s1.ruling);
  assert.equal(rung(w, p105), EXPECT.s1.rulingAfter.p105); assert.equal(rung(w, sA), 'taken'); assert.equal(rung(w, sL), 'taken'); assert.equal(rung(w, rul.ps[0]), EXPECT.s1.rulingAfter.p84);
  assert.deepEqual(w.w.promise(p105.id, BOUND), { rung: 'taken', takers: [rul.id], conflicts: [] });
  const pay = w.move({ take: [{ ref: rul.ps[0], t: 0, h: 0 }, { ref: rul.ps[1], t: 0, h: 0 }], make: [{ value: '79', issuer: Lb, holder: Ab, terms: ALONE }], yes: ['leila', 'amara'] });
  assert.deepEqual(w.w.move(pay.id), EXPECT.s1.payment); assert.equal(rung(w, rul.ps[0]), 'taken'); assert.equal(rung(w, rul.ps[1]), 'taken');
});
t('story 2: a flour credit, sold, then 12.5 kg short', () => {
  const w = new B(), Hl = own('harry'), Ll = own('lena'), Bl = own('bea'), Kl = own('bank');
  const T = list(way({ holder: 1 }, 1), way({ jo: 1 }, 1, ['self', 'none']));
  const m0 = w.move({ make: [{ value: '390', issuer: Bl, holder: Hl, terms: T }, { value: '382', issuer: Kl, holder: Ll, terms: ALONE }], yes: ['bea', 'bank'] });
  const owe = m0.ps[0], cash = m0.ps[1];
  const half = w.move({ take: [{ ref: owe, t: 0, h: 0 }, { ref: cash, t: 0, h: 0 }], make: [{ value: '390', carry: owe, holder: Ll }, { value: '382', carry: cash, holder: Hl }], yes: ['harry'] });
  assert.deepEqual(w.w.move(half.id), lacks('holder:' + cash.id, 'terms:' + cash.id)); assert.equal(rung(w, cash), 'no taker');   // Lena reads the answer before she signs
  w.yes(half, 'lena'); const sale = half;
  assert.deepEqual(w.w.move(sale.id), EXPECT.s2.sale); assert.equal(rung(w, cash), 'taken');
  assert.equal(rung(w, owe), EXPECT.s2.oldOwe);
  const lena = sale.ps[0];
  const toH = w.move({ take: [{ ref: lena, t: 1 }], make: [{ value: '380', carry: lena, holder: Hl }], yes: ['jo'] });
  assert.deepEqual(w.w.move(toH.id), EXPECT.s2.toHarry);
  const rul = w.move({ take: [{ ref: lena, t: 1 }], make: [{ value: '380', carry: lena, from: lena, holder: Ll }], yes: ['jo'] });
  assert.deepEqual(w.w.move(rul.id), EXPECT.s2.ruling);   // £380 of the £390: "none" lets the ruling end the rest
  const again = w.move({ take: [{ ref: rul.ps[0], t: 1 }], make: [{ value: '380', carry: rul.ps[0], from: rul.ps[0], holder: Ll }], yes: ['jo'] }); assert.equal(w.w.move(again.id).answer, 'stands');   // the terms went on unchanged, so jo may rule again
  const fresh = w.move({ take: [{ ref: again.ps[0], t: 0, h: 0 }], make: [{ value: '380', issuer: Bl, holder: Ll, terms: ALONE }], yes: ['lena', 'bea'] }); assert.equal(w.w.move(fresh.id).answer, 'stands');   // lena and bea make it fresh, with no past
  const third = w.move({ take: [{ ref: fresh.ps[0], t: 0, h: 0 }], make: [{ value: '380', carry: fresh.ps[0], from: fresh.ps[0], holder: own('eve') }], yes: ['jo'] }); assert.equal(w.w.move(third.id).answer, 'lacks yeses');   // jo has no way in the new terms
  const back = w.move({ take: [{ ref: rul.ps[0], t: 0, h: 0 }], make: [{ value: '380', carry: rul.ps[0], from: rul.ps[0], holder: Hl }], yes: ['lena'] }); assert.equal(w.w.move(back.id).answer, 'stands');
});
t('story 3: a lost phone', () => {
  const w = new B(), BL = list(way({ phone: 1, node: 1 }, 2), way({ drawer: 1 }, 1)), By = list(way({ phone: 1, node: 1 }, 2));
  const m0 = w.move({ make: [{ value: '200', issuer: By, holder: BL, terms: ALONE }], yes: ['phone', 'node'] }), p = m0.ps[0];
  const thief = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [{ value: '200', carry: p, holder: own('thief') }], yes: ['phone'] });
  assert.equal(w.w.move(thief.id).answer, EXPECT.s3.thiefPhoneOnly); assert.deepEqual(w.w.move(thief.id).ways, ways('holder:' + p.id, 'terms:' + p.id));
  const fresh = w.move({ make: [{ value: '1', issuer: By, holder: own('thief'), terms: ALONE }], yes: ['phone'] }); assert.equal(w.w.move(fresh.id).answer, EXPECT.s3.thiefFresh); assert.deepEqual(w.w.move(fresh.id).ways, ['issuer:0']);
  const NL = list(way({ phone2: 1, node: 1 }, 2), way({ drawer: 1 }, 1));
  const dr = w.move({ take: [{ ref: p, t: 0, h: 1 }], make: [{ value: '200', carry: p, holder: NL }], yes: ['drawer'] });
  assert.equal(w.w.move(dr.id).answer, EXPECT.s3.drawer); assert.equal(rung(w, p), EXPECT.s3.afterDrawer);
  assert.equal(w.w.move(w.move({ take: [{ ref: p, t: 0, h: 1 }], make: [{ value: '200', carry: p, holder: own('thief') }], yes: ['phone', 'node'] }).id).answer, 'lacks yeses');   // the drawer's way is the one shown: the phone is not in it
});
t('story 4: stopping her AI', () => {
  const w = new B(), Hl = own('harry'), Sl = own('sam'), BL = list(way({ ai: 1, node: 1 }, 2, [Hl, Sl, 'self']), way({ phone: 1, node: 1 }, 2), way({ drawer: 1 }, 1));
  const m0 = w.move({ make: [{ value: '200', issuer: own('bea'), holder: BL, terms: ALONE }], yes: ['bea'] }), p = m0.ps[0];
  const ai = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '50', carry: p, from: p, holder: Hl }, { value: '100', carry: p, from: p, holder: BL }, { value: '50', carry: p, from: p, holder: BL }], yes: ['ai', 'node'] });
  assert.equal(w.w.move(ai.id).answer, EXPECT.s4.ai);
  const [, c100, c50] = ai.ps;
  const pay = w.move({ take: [{ ref: c100, h: 0 }, { ref: c50, h: 0 }], make: [{ value: '100', carry: p, from: c100, holder: Hl }, { value: '50', carry: p, from: c50, holder: Hl }], yes: ['ai', 'node'] }); assert.equal(w.w.move(pay.id).answer, EXPECT.s4.pay);   // one output for each take, so the payment is atomic and no phantom can spoil it
  const eve = w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '200', carry: p, from: p, holder: own('eve') }], yes: ['ai', 'node'] });
  assert.deepEqual(w.w.move(eve.id), EXPECT.s4.eve);
  assert.equal(w.w.move(w.move({ take: [{ ref: p, h: 0 }], make: [{ value: '200', carry: p, from: p, holder: Hl }], yes: ['ai'] }).id).answer, EXPECT.s4.aiAlone);   // node stopped saying yes
  const viaB = w.move({ take: [{ ref: c100, h: 1 }], make: [{ value: '1', carry: c100, holder: Hl }], yes: ['phone', 'node'] });
  assert.equal(w.w.move(viaB.id).answer, 'stands');   // the second way is open: it may be drawn in part
  const viaA = w.move({ take: [{ ref: c100, h: 0 }], make: [{ value: '100', carry: c100, from: c100, holder: BL }], yes: ['ai', 'node'] }); assert.equal(w.w.move(viaA.id).answer, 'stands');
  const r = w.w.promise(c100.id, BOUND); assert.equal(r.rung, 'taken twice'); assert.equal(r.takers.length, 3); assert.deepEqual(r.keys, K_(['ai', 'node']));  // pay, viaA and viaB took it: ai signed twice, node signed all three, the phone once
  const w2 = new B(); const n0 = w2.move({ make: [{ value: '150', issuer: own('bea'), holder: BL, terms: ALONE }], yes: ['bea'] });
  const ends = w2.move({ take: [{ ref: n0.ps[0], h: 1 }], make: [], yes: ['phone', 'node'] }); assert.equal(w2.w.move(ends.id).answer, EXPECT.s4.ends);
  const stopped = w2.move({ take: [{ ref: n0.ps[0], h: 0 }], make: [], yes: ['ai', 'node'] }); assert.deepEqual(w2.w.move(stopped.id), BR(6));   // the AI's way has no "none": it must pass on all it takes, and cannot just end it
});
t('story 5: death and a will', () => {
  const w = new B(), Leo = own('leo'), will = way({ sam: 1, ola: 1, dee: 1, clock: 2 }, 4, [Leo]), BL = list(way({ phone: 1 }, 1), will);
  const m0 = w.move({ make: [{ value: '100', issuer: own('bea'), holder: BL, terms: ALONE }, { value: '60', issuer: own('bea'), holder: BL, terms: ALONE }], yes: ['bea'] });
  const tk = m0.ps.map(ref => ({ ref, h: 1 })), mk = [{ value: '100', carry: m0.ps[0], from: m0.ps[0], holder: Leo }, { value: '60', carry: m0.ps[1], from: m0.ps[1], holder: Leo }];
  assert.equal(w.w.move(w.move({ take: tk, make: mk, yes: ['sam', 'ola', 'dee'] }).id).answer, EXPECT.s5.twoWitnesses);
  assert.equal(w.w.move(w.move({ take: tk, make: mk, yes: ['sam', 'ola', 'clock'] }).id).answer, EXPECT.s5.will);
  assert.deepEqual(w.w.move(w.move({ take: tk, make: [{ value: '100', carry: m0.ps[0], from: m0.ps[0], holder: own('eve') }, mk[1]], yes: ['sam', 'ola', 'clock'] }).id), EXPECT.s5.toEve);
  assert.deepEqual(w.w.move(w.move({ take: tk, make: [{ value: '100', carry: m0.ps[0], from: m0.ps[0], holder: Leo }], yes: ['sam', 'ola', 'clock'] }).id), BR(6));   // the £60 is not drawn at all: no "none"
  // the second world: the 100 and the 60 come from two moves; the will cannot merge them into one 160, it gives Leo two, and Leo merges them himself
  const w2 = new B(), BL2 = list(way({ phone: 1 }, 1), way({ sam: 1, ola: 1, dee: 1, clock: 2 }, 4, [Leo])), a100 = w2.move({ make: [{ value: '100', issuer: own('bea'), holder: BL2, terms: ALONE }], yes: ['bea'] }).ps[0], a60 = w2.move({ make: [{ value: '60', issuer: own('bea'), holder: BL2, terms: ALONE }], yes: ['bea'] }).ps[0], tk2 = [a100, a60].map(ref => ({ ref, h: 1 })), y = ['sam', 'ola', 'clock'];
  assert.deepEqual(w2.w.move(w2.move({ take: tk2, make: [{ value: '150', draw: [[a100, '100'], [a60, '50']], holder: Leo }], yes: y }).id).rule, 6);
  assert.deepEqual(w2.w.move(w2.move({ take: tk2, make: [{ value: '170', draw: [[a100, '100'], [a60, '70']], holder: Leo }], yes: y }).id).rule, 5);
  assert.deepEqual(w2.w.move(w2.move({ take: tk2, make: [{ value: '160', draw: [[a100, '100'], [a60, '60']], holder: Leo }], yes: y }).id).rule, 6);   // no "none", and a promise drawn from the take names another take
  const sep = w2.move({ take: tk2, make: [{ value: '100', carry: a100, from: a100, holder: Leo }, { value: '60', carry: a60, from: a60, holder: Leo }], yes: y }); assert.equal(w2.w.move(sep.id).answer, 'stands'); assert.equal(rung(w2, { id: sep.id + '/0' }), 'no taker');
  const lm = w2.move({ take: sep.ps.map(ref => ({ ref, h: 0 })), make: [{ value: '160', draw: [[sep.ps[0], '100'], [sep.ps[1], '60']], holder: Leo }], yes: ['leo'] }); assert.equal(w2.w.move(lm.id).answer, 'stands'); assert.equal(rung(w2, { id: lm.id + '/0' }), 'no taker');
});
t('story 6: a cafe of three pays an invoice; together has no default reach', () => {
  const w = new B(), CAFE = list(way({ ann: 1, ben: 1, cy: 1 }, 2)), Hl = own('harry');
  const inv = w.move({ make: [{ value: '390', issuer: CAFE, holder: Hl, terms: ALONE }], yes: ['ann', 'ben'] }).ps[0];
  const pot = w.move({ make: [{ value: '5000', issuer: own('bank'), holder: CAFE, terms: ALONE }], yes: ['bank'] }).ps[0];
  const tk = [{ ref: pot, h: 0 }, { ref: inv, h: 0 }], mk = [{ value: '390', carry: pot, holder: Hl }, { value: '4610', carry: pot, holder: CAFE }];
  const one = w.move({ take: tk, make: mk, yes: ['ann', 'harry'] }); assert.equal(w.w.move(one.id).answer, EXPECT.s6.oneKey); assert.deepEqual(w.w.move(one.id).ways, ways('holder:' + pot.id, 'terms:' + pot.id));
  assert.equal(rung(w, inv), 'no taker');                                        // the invoice is not ended unless a move that takes it stands
  const pay = w.move({ take: tk, make: mk, yes: ['ann', 'cy', 'harry'] });
  assert.deepEqual(w.w.move(pay.id), EXPECT.s6.paying); assert.equal(rung(w, inv), 'taken'); assert.equal(rung(w, pot), 'taken');
  const w2 = new B(), inv2 = w2.move({ make: [{ value: '390', issuer: CAFE, holder: Hl, terms: ALONE }], yes: ['ann', 'ben'] }).ps[0];
  const pot2 = w2.move({ make: [{ value: '5000', issuer: own('bank'), holder: CAFE, terms: ALONE }], yes: ['bank'] }).ps[0];
  w2.move({ take: [{ ref: pot2, h: 0 }], make: [{ value: '5000', carry: pot2, holder: own('newcafe') }], yes: ['ann', 'ben'] });   // the pot walks away
  const ia = w2.w.promise(inv2.id, BOUND); assert.equal(ia.rung, EXPECT.s6.invoiceAfterPotMoves);
  assert.deepEqual(Object.keys(ia).sort(), ['conflicts', 'rung']);              // the answer holds no members, no liability: nothing is filled in
});
t('story 7: a warehouse transfer', () => {
  const w = new B(), Hl = own('harry'), Bl = own('bea'), Wl = own('wick'), KT = list(way({ holder: 1, wick: 1 }, 2));
  const h0 = w.move({ make: [{ value: '1000', unit: 'sacks', issuer: Hl, holder: Hl, terms: ALONE }, { value: '8000', issuer: own('bank'), holder: Bl, terms: ALONE }], yes: ['harry', 'bank'], says: { keep: ['k0'] } });
  const ent = w.move({ take: [{ ref: h0.ps[0], h: 0 }], make: [{ value: '1000', unit: 'sacks', issuer: Wl, holder: Hl, terms: KT }], yes: ['harry', 'wick'], says: { keep: ['k1'] } });
  assert.equal(w.w.move(ent.id).answer, EXPECT.s7.entrust); const keep = ent.ps[0];
  const sale = w.move({ take: [{ ref: keep, t: 0, h: 0 }, { ref: h0.ps[1], h: 0 }], make: [{ value: '1000', unit: 'sacks', carry: keep, holder: Bl }, { value: '8000', carry: h0.ps[1], holder: Hl }, { value: '120', issuer: Bl, holder: Wl, terms: ALONE }], yes: ['harry', 'wick', 'bea'] });
  assert.deepEqual(w.w.move(sale.id), EXPECT.s7.sale); assert.equal(rung(w, keep), 'taken'); assert.equal(rung(w, h0.ps[1]), 'taken');
  const carl = w.move({ take: [{ ref: keep, t: 0, h: 0 }], make: [{ value: '1000', unit: 'sacks', carry: keep, holder: own('carl') }], yes: ['harry', 'carl'] });
  const c = w.w.move(carl.id); assert.equal(c.answer, EXPECT.s7.carl); assert.deepEqual(c.ways, ['terms:' + keep.id]);
  w.yes(carl, 'wick'); const both = w.w.promise(keep.id, BOUND);
  assert.equal(both.rung, 'taken twice'); assert.deepEqual(both.keys, K_(EXPECT.s7.both.keys));                 // Bea and Carl are not named
  assert.equal(rung(w, { id: sale.id + '/1' }), 'no taker');
});
t('story 8: a debt ring, and a secret sale', () => {
  const w = new B(), Hl = own('harry'), Fl = own('fay'), Bl = own('bea');
  const m = w.move({ make: [{ value: '390', issuer: Bl, holder: Hl, terms: ALONE }, { value: '390', issuer: Hl, holder: Fl, terms: ALONE }, { value: '120', issuer: Fl, holder: Bl, terms: ALONE }], yes: ['bea', 'harry', 'fay'] });
  const [bh, hf, fb] = m.ps, tk = [{ ref: bh, h: 0 }, { ref: hf, h: 0 }, { ref: fb, h: 0 }];
  const mk = [{ value: '270', carry: bh, holder: Hl }, { value: '270', carry: hf, holder: Fl }];
  const ring = w.move({ take: tk, make: mk, yes: ['harry', 'fay', 'bea'] });
  assert.deepEqual(w.w.move(ring.id), EXPECT.s8.ring); for (const x of [bh, hf, fb]) assert.deepEqual(w.w.promise(x.id, BOUND), { rung: 'taken', takers: [ring.id], conflicts: [] });
  const sold = w.move({ take: [{ ref: bh, h: 0 }], make: [{ value: '390', carry: bh, holder: own('lena') }], yes: ['harry'] });
  assert.deepEqual(w.w.move(ring.id), ST);                              // the other legs stand: a conflict never undoes a move
  const hit = w.w.promise(bh.id, BOUND); assert.equal(hit.rung, 'taken twice'); assert.deepEqual(hit.takers, [ring.id, sold.id].sort()); assert.deepEqual(hit.keys, K_(EXPECT.s8.secret.keys));
  assert.equal(rung(w, hf), 'taken'); assert.equal(rung(w, fb), 'taken');
});
t('story 9: an offline voucher', () => {
  const w = new B(), chama = list(way(Object.fromEntries('abcdefghij'.split('').map(c => ['c' + c, 1])), 6));
  const first = w.move({ make: [{ value: '3', issuer: chama, holder: own('hand0'), terms: ALONE }], yes: ['ca', 'cb', 'cc', 'cd', 'ce', 'cf'] }).ps[0];
  let cur = first; const hands = [cur];
  for (let i = 1; i <= 4; i++) { const m = w.move({ take: [{ ref: cur, h: 0 }], make: [{ value: '3', carry: cur, holder: own('hand' + i) }], yes: ['hand' + (i - 1)] }); cur = m.ps[0]; hands.push(cur); }
  assert.equal(w.w.promise(cur.id, 10).rung, EXPECT.s9.roomy); assert.equal(w.w.promise(cur.id, 3).rung, 'past the bound'); assert.deepEqual(w.w.promise(cur.id, 3), { rung: 'past the bound' }); assert.equal(w.w.promise(cur.id, 5).rung, 'no taker');   // five moves lie behind the last
  const dbl = w.move({ take: [{ ref: hands[2], h: 0 }], make: [{ value: '3', carry: hands[2], holder: own('other') }], yes: ['hand2'] });
  const r = w.w.promise(cur.id, 10); assert.equal(r.rung, 'no taker'); assert.deepEqual(r.conflicts.map(c => [c.promise, c.keys]), [[hands[2].id, K_(EXPECT.s9.doublePass.conflictKeys)]]);
  const fresh = w.move({ take: [{ ref: cur, h: 0 }], make: [{ value: '3', issuer: chama, holder: own('hand5'), terms: ALONE }], yes: ['hand4', 'ca', 'cb', 'cc', 'cd', 'ce', 'cf'] });   // holder and chama make it fresh: its past is nothing
  assert.equal(w.w.move(fresh.id).answer, 'stands'); assert.deepEqual(w.w.promise(fresh.id + '/0', 1), { rung: 'no taker', conflicts: [] });
  void dbl;
});

// ================= attacks, each with its expected verdict
t('attack N1: a one hop laundered receipt shows its conflicts', () => {
  const w = new B(), Hl = own('harry'), K0 = w.move({ make: [{ value: '1000', unit: 'sacks', issuer: Hl, holder: own('h1'), terms: ALONE }], yes: ['harry'] }).ps[0];
  const carl = w.move({ take: [{ ref: K0, h: 0 }], make: [{ value: '1000', unit: 'sacks', carry: K0, holder: own('carl') }], yes: ['h1'] });
  const hop = w.move({ take: [{ ref: K0, h: 0 }], make: [{ value: '1000', unit: 'sacks', carry: K0, holder: own('h2') }], yes: ['h1'] });
  const dep = w.move({ take: [{ ref: hop.ps[0], h: 0 }], make: [{ value: '1000', unit: 'sacks', issuer: own('wick'), holder: own('h2'), terms: ALONE }], yes: ['h2', 'wick'] });
  assert.equal(w.w.move(dep.id).answer, 'stands');
  const tk = w.w.promise(hop.ps[0].id, BOUND);   // the answer of the take lists the double spend one hop back
  assert.equal(tk.rung, 'taken'); assert.deepEqual(tk.takers, [dep.id]); assert.deepEqual(tk.conflicts.map(c => [c.promise, c.takers.length, c.keys]), [[K0.id, 2, K_(['h1'])]]);
  assert.deepEqual(w.w.promise(K0.id, BOUND), { rung: 'taken twice', takers: [carl.id, hop.id].sort(), keys: K_(['h1']), conflicts: [] });
  const w1 = w.w.promise(dep.id + '/0', BOUND); assert.equal(w1.rung, 'no taker'); assert.deepEqual(w1.conflicts, []);   // LIMIT: a fresh promise is only asked through its maker; deeper chains are read move by move
});
t('attack N2: order of the move answer; forged proof is permanent; fenced issuer is permanent; drafts list their ways', () => {
  const w = new B(), p = w.move({ make: [{ value: '10', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0];
  const forged = w.move({ take: [{ ref: p, h: 0 }], make: [], yes: ['b'], mod: m => { Object.values(m.takes)[0].terms.way.reach = 2; } }); same(w.w.move(forged.id), BR(3));
  const fen = w.move({ make: [{ value: '1', issuer: list(way({ a: 1 }, 1, [])), holder: own('b'), terms: ALONE }], yes: ['a'] }); assert.deepEqual(w.w.move(fen.id), BR(4));
  const w2 = new B(), q = w2.move({ make: [{ value: '10', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0], ghost = { id: 'f'.repeat(64) + '/0', p: q.p, root: 'f'.repeat(64) + '/0' };
  const over = w2.move({ take: [{ ref: ghost }, { ref: q, h: 0 }], make: [{ value: '99999', carry: q, holder: own('b') }], yes: [] });   // rule 5 would break, but a maker is missing: lacks makers first
  const o = w2.w.move(over.id); assert.deepEqual(o, { answer: 'lacks makers', makers: ['f'.repeat(64)] }); assert.equal(rung(w2, q), 'no taker'); assert.deepEqual(w2.w.promise(ghost.id, BOUND), { rung: 'incomplete', incomplete: ['f'.repeat(64)] });
  const draft = w.move({ take: [{ ref: p, h: 0 }], make: [], yes: [] }); assert.deepEqual(w.w.move(draft.id), lacks('holder:' + p.id, 'terms:' + p.id)); assert.equal(rung(w, p), 'no taker');
});
t('attack N3: bound closure never erases a listed conflict; missing makers are not root blind', () => {
  const w = new B(), Hl = own('h'), P0 = w.move({ make: [{ value: '5', issuer: Hl, holder: own('x0'), terms: ALONE }], yes: ['h'] }).ps[0];
  let cur = P0;
  for (let i = 1; i <= 4; i++) { const m = w.move({ take: [{ ref: cur, h: 0 }], make: [{ value: '5', carry: cur, holder: own('x' + i) }], yes: ['x' + (i - 1)] }); cur = m.ps[0]; }
  w.move({ take: [{ ref: P0, h: 0 }], make: [{ value: '5', carry: P0, holder: own('y') }], yes: ['x0'] });
  const lo = w.w.promise(cur.id, 2), hi = w.w.promise(cur.id, 9);
  assert.equal(lo.rung, 'past the bound'); assert.equal(hi.rung, 'no taker'); assert.equal(hi.conflicts.length, 1); assert.equal(hi.conflicts[0].promise, P0.id);
  assert.deepEqual(w.w.promise(cur.id, 6).conflicts, hi.conflicts); assert.equal('conflicts' in lo, false);
  const w2 = new B(), q = w2.move({ make: [{ value: '5', issuer: Hl, holder: own('x0'), terms: ALONE }], yes: ['h'] }).ps[0];
  const ghost = { id: 'e'.repeat(64) + '/0', p: q.p, root: q.root };
  const m = w2.move({ take: [{ ref: ghost, h: 0 }], make: [{ value: '5', carry: ghost, holder: own('z') }], yes: ['x0'] });
  assert.equal(w2.w.move(m.id).answer, 'lacks makers');
  const a = w2.w.promise(m.id + '/0', 9); assert.equal(a.rung, 'incomplete'); assert.deepEqual(a.incomplete, [m.id]);
});
t('attack N4: an equivocator cannot wipe herself by a third take through another way', () => {
  const w = new B(), T = list(way({ holder: 1 }, 1), way({ drawer: 1 }, 1)), K0 = w.move({ make: [{ value: '5', issuer: own('h'), holder: own('harry'), terms: T }], yes: ['h'] }).ps[0];
  for (const n of ['1', '2']) w.move({ take: [{ ref: K0, t: 0, h: 0 }], make: [{ value: '5', carry: K0, holder: own('o' + n) }], yes: ['harry'] });
  w.move({ take: [{ ref: K0, t: 1 }], make: [{ value: '5', carry: K0, holder: own('o3') }], yes: ['drawer'] });
  const a = w.w.promise(K0.id, BOUND); assert.equal(a.rung, 'taken twice'); assert.equal(a.takers.length, 3); assert.deepEqual(a.keys, K_(['harry']));
});
t('attack N5: a self fence under two holders fails closed', () => {
  const w = new B(), T = list(way({ holder: 1 }, 1), way({ jo: 1 }, 1, ['self', 'none'])), l1 = own('l1'), l2 = own('l2'), p = w.move({ make: [{ value: '20', issuer: own('b'), holder: l1, terms: T }], yes: ['b'] }).ps[0];
  const sp = w.move({ take: [{ ref: p, t: 0, h: undefined }], make: [{ value: '10', carry: p, holder: l1 }, { value: '10', carry: p, holder: l2 }], yes: [] }); w.yes(sp, 'l1');
  assert.deepEqual(w.w.move(sp.id), lacks('terms:' + p.id));   // the holder alone way needs its holder show; the split below is made with it
  const sp2 = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [{ value: '10', carry: p, holder: l1 }, { value: '10', carry: p, holder: l2 }], yes: ['l1'] }); assert.equal(w.w.move(sp2.id).answer, 'stands');
  const [a, b] = sp2.ps, one = w.move({ take: [{ ref: a, t: 1 }], make: [{ value: '5', carry: a, holder: l1 }], yes: ['jo'] }); assert.equal(w.w.move(one.id).answer, 'stands');
  const r = w.move({ take: [{ ref: a, t: 1 }, { ref: b, t: 1 }], make: [{ value: '10', draw: [[a, '5'], [b, '5']], holder: l1 }], yes: ['jo'] }); assert.deepEqual(w.w.move(r.id), BR(6));   // one promise drawn from both takes meets each take's own self fence; b's holder is l2
  const nothing = w.move({ take: [{ ref: a, t: 1 }, { ref: b, t: 1 }], make: [], yes: ['jo'] }); assert.equal(w.w.move(nothing.id).answer, 'stands');   // "none": only "to nothing" moves
  const T2 = list(way({ holder: 1 }, 1), way({ jo: 1 }, 1, ['self'])), p2 = w.move({ make: [{ value: '20', issuer: own('b'), holder: l1, terms: T2 }], yes: ['b'] }).ps[0];
  assert.deepEqual(w.w.move(w.move({ take: [{ ref: p2, t: 1 }], make: [], yes: ['jo'] }).id), BR(6));   // no "none": ending it is not allowed
  assert.deepEqual(w.w.move(w.move({ take: [{ ref: p2, t: 1 }], make: [{ value: '20', carry: p2, from: p2, holder: l1 }], yes: ['jo'] }).id), ST);
});
t('attack N6: 0.2 is an amount, 0.20 is not (one spelling for each number); zero is not; a rule 1 maker is rule 2 for its taker; every key is checked', () => {
  const w = new B(), mk = v => w.move({ make: [{ value: v, issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] });
  for (const v of ['0.2', '0.5', '1.2', '10', '0.001', '1.05']) assert.equal(w.w.move(mk(v).id).answer, 'stands', v);
  for (const v of ['0', '0.00', '-1', '00.5', '1.', '.5', '', '1e3', ' 1', '1'.repeat(41), '0.20', '0.50', '1.20', '1.00', '10.0', '0.10']) assert.equal(w.w.move(mk(v).id).rule, 1, v);
  assert.equal(w.w.move(mk('1'.repeat(40)).id).answer, 'stands'); assert.equal(w.w.move(mk('0.' + '0'.repeat(38) + '1').id).answer, 'stands');   // 40 digits; the point is not counted
  const bad = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], says: 1, mod: m => { m.makes[0].extra = 1; } });
  assert.equal(w.w.move(bad.id).rule, 1);
  const t2 = w.move({ take: [{ ref: bad.ps[0], h: 0 }], make: [], yes: ['b'] }); same(w.w.move(t2.id), BR(2));
  const T3 = list(way({ holder: 1 }, 1), way({ k1: 1, k2: 1, k3: 1 }, 2)), q = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: T3 }], yes: ['a'] }).ps[0];
  w.move({ take: [{ ref: q, t: 1 }], make: [{ value: '5', carry: q, holder: own('c') }], yes: ['k1', 'k2', 'k3'] });
  w.move({ take: [{ ref: q, t: 1 }], make: [{ value: '5', carry: q, holder: own('d') }], yes: ['k1', 'k2', 'k3'] });
  assert.deepEqual(w.w.promise(q.id, 9).keys, K_(['k1', 'k2', 'k3']));
});
t('attack N7: no framing by an unneeded holder show; a key in both lists counts in both', () => {
  const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: list(way({ k: 1 }, 1)) }], yes: ['a'] }).ps[0];
  const fr = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [], yes: ['k', 'b'] }); assert.deepEqual(w.w.move(fr.id), BR(3));   // a holder show where the terms way has no `holder`
  const q = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('k'), terms: list(way({ holder: 1, k: 1 }, 2)) }], yes: ['a'] }).ps[0];
  const one = w.move({ take: [{ ref: q, t: 0, h: 0 }], make: [], yes: ['k'] }); assert.equal(w.w.move(one.id).answer, 'stands');
  const hold = w.move({ take: [{ ref: q, t: 0 }], make: [], yes: ['k'] }); assert.deepEqual(w.w.move(hold.id), lacks('terms:' + q.id));   // the holder show left out: `holder` is unsaid
  const noHolder = w.move({ take: [{ ref: q, t: 0, h: 0 }], make: [], yes: ['b'], says: 'b alone' }); assert.deepEqual(w.w.move(noHolder.id), lacks('holder:' + q.id, 'terms:' + q.id));
});
t('attack N8: together; no default reach, a pot that walks leaves the invoice as it was', () => {
  const w = new B(), C = list(way({ ann: 1, ben: 1 }, 2)), inv = w.move({ make: [{ value: '390', issuer: C, holder: own('h'), terms: ALONE }], yes: ['ann', 'ben'] }).ps[0];
  assert.deepEqual(w.w.promise(inv.id, 9), { rung: 'no taker', conflicts: [] });
});
t('attack N9: a carried on promise names takes of its own move; a root not taken is rule 5; more drawn than a take has is rule 5', () => {
  const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }, { value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }), [x, y] = p.ps;
  const o = w.move({ take: [{ ref: x, h: 0 }], make: [{ value: '5', carry: y, holder: own('c') }], yes: ['b'] }); assert.equal(w.w.move(o.id).rule, 5);
  const big = w.move({ take: [{ ref: x, h: 0 }], make: [{ value: '5.01', carry: x, holder: own('c') }], yes: ['b'] }); assert.equal(w.w.move(big.id).rule, 5);
});
t('attack A1: a forged swap leg does not stand and does not spoil the other', () => {
  const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0];
  const forged = { id: p.id.slice(0, 64) + '/7', p: p.p, root: p.root };
  const m = w.move({ take: [{ ref: forged, h: 0 }, { ref: p, h: 0 }], make: [], yes: ['b'] }); assert.equal(w.w.move(m.id).rule, 2); assert.equal(rung(w, p, 9), 'no taker'); assert.equal(w.w.promise(forged.id, 9).rung, 'no such promise');
});
t('attack A3: apples do not cloud flour', () => {
  const w = new B(), ap = w.move({ make: [{ value: '1', unit: 'apples', issuer: own('f'), holder: own('g'), terms: ALONE }], yes: ['f'] }).ps[0], fl = w.move({ make: [{ value: '1', unit: 'flour', issuer: own('f'), holder: own('g'), terms: ALONE }], yes: ['f'] }).ps[0];
  w.move({ take: [{ ref: ap, h: 0 }], make: [], yes: ['g'] }); w.move({ take: [{ ref: ap, h: 0 }], make: [{ value: '1', unit: 'apples', carry: ap, holder: own('z') }], yes: ['g'] });
  const mix = w.move({ take: [{ ref: ap, h: 0 }, { ref: fl, h: 0 }], make: [{ value: '1', unit: 'x', issuer: own('wick'), holder: own('g'), terms: ALONE }], yes: ['g', 'wick'] });
  assert.equal(rung(w, { id: mix.id + '/0' }, 9), 'no taker'); assert.equal(rung(w, fl, 9), 'taken'); assert.equal(rung(w, ap, 9), 'taken twice');
});
t('attack A5/A6: a troll is not named; a bad or doubled yes is nothing', () => {
  const w = new B(), K0 = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: ALONE }], yes: ['a'] }).ps[0];
  const m1 = w.move({ take: [{ ref: K0, h: 0 }], make: [{ value: '5', carry: K0, holder: own('x') }], yes: ['h'] }), m2 = w.move({ take: [{ ref: K0, h: 0 }], make: [{ value: '4', carry: K0, holder: own('x') }], yes: ['h'] });
  w.yes(m1, 'troll'); w.yes(m2, 'troll'); assert.deepEqual(w.w.promise(K0.id, 9).keys, K_(['h']));
  const J = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('h'), terms: list(way({ holder: 1, p: 1 }, 2)) }], yes: ['a'] }).ps[0];
  const ok = w.move({ take: [{ ref: J, t: 0, h: 0 }], make: [], yes: ['h', 'p'], junk: [{ key: key('h'), signature: '00'.repeat(7856) }, { key: 'x', signature: 'y' }] }); assert.equal(w.w.move(ok.id).answer, 'stands');
  const dbl = w.move({ make: [{ value: '5', issuer: list(way({ a: 1 }, 2), way({ a: 1, b: 1 }, 2)), holder: own('h'), terms: ALONE }], yes: ['a', 'a'] }); assert.equal(w.w.move(dbl.id).answer, 'lacks yeses');   // one key twice is one yes
  const dbl2 = w.move({ make: [{ value: '6', issuer: list(way({ a: 1, b: 1 }, 2)), holder: own('h'), terms: ALONE }], yes: ['a', 'a'] }); assert.deepEqual(w.w.move(dbl2.id), { answer: 'lacks yeses', ways: ['issuer:0'] });
  const both = w.move({ make: [{ value: '6', issuer: list(way({ a: 1, b: 1 }, 2)), holder: own('h'), terms: ALONE }], yes: ['a', 'b', 'a'] }); assert.equal(w.w.move(both.id).answer, 'stands');
});
t('attack A7/A8/A9/A10: fences mix; no receiver yes; zero is refused; "any one of us" names nobody', () => {
  const w = new B(), Xl = own('x'), Yl = own('y'), T = list(way({ holder: 1 }, 1, [Xl, 'none'])), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: list(way({ h: 1 }, 1, [Yl, 'none'])), terms: T }], yes: ['a'] }).ps[0];
  const both = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [{ value: '5', carry: p, holder: Xl }], yes: ['h'] }); assert.deepEqual(w.w.move(both.id), BR(6));   // the terms fence allows x, the holder fence allows y: both are checked
  const bothY = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [{ value: '5', carry: p, holder: Yl }], yes: ['h'] }); assert.deepEqual(w.w.move(bothY.id), BR(6));
  const fine = w.move({ take: [{ ref: p, t: 0, h: 0 }], make: [], yes: ['h'] }); assert.equal(w.w.move(fine.id).answer, 'stands');
  const gift = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('nobody asked'), terms: ALONE }], yes: ['a'] }); assert.equal(w.w.move(gift.id).answer, 'stands');
  const any = list(way({ u: 1, v: 1 }, 1)), q = w.move({ make: [{ value: '5', issuer: own('a'), holder: any, terms: ALONE }], yes: ['a'] }).ps[0];
  w.move({ take: [{ ref: q, h: 0 }], make: [{ value: '5', carry: q, holder: own('m') }], yes: ['u'] }); w.move({ take: [{ ref: q, h: 0 }], make: [{ value: '5', carry: q, holder: own('n') }], yes: ['v'] });
  const a = w.w.promise(q.id, 9); assert.equal(a.rung, 'taken twice'); assert.deepEqual(a.keys, []);
});

// ================= typed ways: keys, holder, facts, reach, to
t('typed ways: a way with neither keys nor holder, empty keys or empty facts, a weight or reach of 0 or above 2^31-1, or an extra field breaks rule 1 when shown', () => {
  const w = new B();
  const at = mod => w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'], mod: m => mod(m.makes[0].show.way) });
  assert.equal(w.w.move(at(() => {}).id).answer, 'stands');
  const bads = [['neither keys nor holder', y => { delete y.keys; }], ['holder in an issuer way', y => { y.holder = 1; }], ['facts in an issuer way', y => { y.facts = { ['a'.repeat(64)]: { [key('a')]: 1 } }; }], ['keys empty', y => { y.keys = {}; }], ['reach 0', y => { y.reach = 0; }],
    ['reach 2^31', y => { y.reach = 2 ** 31; }], ['a weight 0', y => { y.keys[key('a')] = 0; }], ['a weight 2^31', y => { y.keys[key('a')] = 2 ** 31; }], ['a weight as text', y => { y.keys[key('a')] = '1'; }], ['a negative weight', y => { y.keys[key('a')] = -1; }], ['an empty key', y => { y.keys[''] = 1; }],
    ['to missing', y => { delete y.to; }], ['to a text that is not any', y => { y.to = 'self'; }], ['to as an object', y => { y.to = {}; }], ['an extra field', y => { y.burn = true; }], ['reach missing', y => { delete y.reach; }], ['keys as a list', y => { y.keys = [key('a')]; }]];
  for (const [nm, f] of bads) assert.deepEqual(w.w.move(at(f).id), BR(1), nm);
  const BIG = 2 ** 31 - 1, big = w.move({ make: [{ value: '5', issuer: list(way({ a: BIG }, BIG)), holder: own('b'), terms: ALONE }], yes: ['a'] }); assert.equal(w.w.move(big.id).answer, 'stands');   // the greatest whole weight and reach
  const factOnly = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: list(way({ [F('lab', 'x')]: 1 }, 1)) }], yes: ['a'] }).ps[0];
  assert.deepEqual(w.w.move(w.move({ take: [{ ref: factOnly, h: 0 }], make: [], yes: ['b'] }).id), BR(1), 'a way of facts only has neither keys nor holder');
  const T = (...ws) => list(...ws), take = (terms, t, yes) => { const q = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms }], yes: ['a'] }).ps[0]; return w.move({ take: [{ ref: q, t, h: 0 }], make: [], yes }); };
  assert.equal(w.w.move(take(T({ reach: 1, to: 'any', keys: { x: 1 } }), 0, ['b']).id).answer, 'breaks');   // a holder show where the terms way has no `holder` is rule 3
  assert.equal(w.w.move(take(T(way({ holder: 1 }, 1)), 0, ['b']).id).answer, 'stands');
  const inHolder = w.move({ make: [{ value: '5', issuer: own('a'), holder: T({ reach: 1, to: 'any', holder: 1 }), terms: ALONE }], yes: ['a'] }).ps[0];
  assert.deepEqual(w.w.move(w.move({ take: [{ ref: inHolder, h: 0 }], make: [], yes: ['b'] }).id), BR(1));   // `holder` in a way of a holder show
  const fact = way({ [F('lab', 'x')]: 1, a: 1 }, 2), holderFact = w.move({ make: [{ value: '5', issuer: own('a'), holder: T(fact), terms: ALONE }], yes: ['a'] }).ps[0];
  assert.equal(w.w.move(w.move({ take: [{ ref: holderFact, h: 0 }], make: [], yes: ['a'] }).id).answer, 'lacks yeses');   // facts are allowed in a holder way, and a fact alone does not meet it
  const badFacts = [['a facts id that is not 64 hex', y => { y.facts = { ['a'.repeat(63)]: { [key('a')]: 1 } }; }], ['a facts id in capitals', y => { y.facts = { ['A'.repeat(64)]: { [key('a')]: 1 } }; }], ['a promise id as a facts id', y => { y.facts = { ['a'.repeat(64) + '/0']: { [key('a')]: 1 } }; }], ['an empty facts object', y => { y.facts = {}; }], ['an empty key map', y => { y.facts = { ['a'.repeat(64)]: {} }; }], ['an empty key in a fact', y => { y.facts = { ['a'.repeat(64)]: { '': 1 } }; }], ['a fact weight 0', y => { y.facts = { ['a'.repeat(64)]: { [key('a')]: 0 } }; }], ['a fact weight as text', y => { y.facts = { ['a'.repeat(64)]: { [key('a')]: '1' } }; }], ['a fact as a list', y => { y.facts = { ['a'.repeat(64)]: [key('a')] }; }], ['facts as a list', y => { y.facts = []; }]];
  const hmv = mod => { const q = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0]; return w.move({ take: [{ ref: q, h: 0 }], make: [], yes: ['b'], mod: m => mod(Object.values(m.takes)[0].holder.way) }); };
  for (const [nm, f] of badFacts) assert.deepEqual(w.w.move(hmv(y => { f(y); }).id), BR(1), nm);
});
t('typed ways: a key literally named `holder` or `fact:x:y` is an ordinary inert key; only the field `holder` is the holder weight', () => {
  const w = new B(), K1 = way({ '=holder': 1 }, 1), K2 = way({ '=fact:abc:def': 1, '=holder:x': 1 }, 2), T = list(K1, K2);
  assert.deepEqual(Object.keys(K1.keys), ['holder']); assert.equal(K1.holder, undefined);
  const q = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: T }], yes: ['a'] }).ps[0];
  const at = (t, yes) => w.move({ take: [{ ref: q, t }], make: [], yes });
  assert.deepEqual(w.w.move(at(0, ['b']).id), lacks('terms:' + q.id));   // the key `holder` is no holder weight: the holder's yes does not meet it
  assert.deepEqual(w.w.move(at(0, ['a']).id), lacks('terms:' + q.id));   // and no key of the world is called that
  assert.deepEqual(w.w.move(at(1, ['b']).id), lacks('terms:' + q.id));
  assert.equal(w.w.promise(q.id, 9).rung, 'no taker');
  // a key can only be met by a signature, so use a plain text key for the signer: the keys that can sign are the ones the page makes
  const inert = way({ a: 1, '=holder': 5 }, 1), q2 = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: list(inert) }], yes: ['a'] }).ps[0];
  assert.equal(w.w.move(w.move({ take: [{ ref: q2 }], make: [], yes: ['a'] }).id).answer, 'stands');   // met by a's key alone; the inert key adds nothing and breaks nothing
});
t('facts: a fact is (id, key, weight), met by that key\'s yes to that id; the id need not be given, the fact never anchors, and each (id, key) pair counts', () => {
  const w = new B(), says = { batch: 'b7' }, Fl = F('lab', says);
  const T = list(way({ holder: 1 }, 1), way({ a: 1, [Fl]: 1 }, 2), way({ z: 1, [Fl]: 5 }, 5), way({ a: 2, [Fl]: 3 }, 5), way({ a: 1, [Fl]: 3 }, 3));
  const q = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: T }], yes: ['a'] }).ps[0];
  const at = (t, yes) => w.move({ take: [{ ref: q, t }], make: [], yes }), R = { id: F.id(says) };
  const m1 = at(1, ['a']), m2 = at(2, ['lab']), m3 = at(3, ['a']), m4 = at(4, ['a']), L = () => [m1, m2, m3, m4].map(m => w.w.move(m.id).answer), lq = lacks('terms:' + q.id);
  assert.deepEqual(L(), ['lacks yeses', 'lacks yeses', 'lacks yeses', 'lacks yeses']);   // the lab's reading is not even given
  w.yes(R, 'eve'); assert.deepEqual(L(), ['lacks yeses', 'lacks yeses', 'lacks yeses', 'lacks yeses']);   // another key's yes to that id is another fact
  w.yes(R, 'lab'); assert.deepEqual(L(), ['stands', 'lacks yeses', 'stands', 'stands']);   // the lab's yes was kept for the id: a + the fact; a(2)+fact(3) = 5; a(1)+fact(3) = 4 >= 3
  assert.deepEqual(w.w.move(m2.id), lq, 'a fact alone never meets a way, whatever its weight (5 of 5)');
  const m5 = at(2, ['lab', 'a']); assert.deepEqual(w.w.move(m5.id), lq, 'a key of the world that is not in the way is no help');
  w.blocks.push(canon(w.move({ yes: [], says }).mv));   // the reading arrives: the yeses of the lab to its id change nothing now
  assert.deepEqual(L(), ['stands', 'lacks yeses', 'stands', 'stands']);
  assert.deepEqual(w.w.move(m1.id), ST);
  const rd = w.w.move(R.id); assert.deepEqual(rd, { answer: 'stands', keys: ['eve', 'lab'].map(n => K_([n])[0]).sort(cmp) });   // a reading names the keys that said yes to its id
});
t('facts: arithmetic past 32 bits; one key in two facts counts twice; the same key as key and as fact counts in both', () => {
  const w = new B(), BIG = 2 ** 31 - 1, Fa = F('lab', 'one'), Fb = F('lab', 'two'), Fc = F('eve', 'one');
  const T = list(way({ a: 1, [Fa]: 1, [Fb]: 1 }, 3), way({ a: 1, [Fa]: 1, [Fc]: 1 }, 3), way({ a: 1, [Fa]: 1 }, 3), way({ k1: BIG, k2: BIG, k3: BIG }, BIG), way({ lab: 1, [Fa]: 1 }, 2));
  const q = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: T }], yes: ['a'] }).ps[0];
  const at = (t, yes) => w.move({ take: [{ ref: q, t }], make: [], yes }), L = ms => ms.map(m => w.w.move(m.id).answer);
  const ms = [at(0, ['a']), at(1, ['a']), at(2, ['a']), at(3, ['k1', 'k2', 'k3']), at(4, ['lab'])];
  assert.deepEqual(L(ms), ['lacks yeses', 'lacks yeses', 'lacks yeses', 'stands', 'lacks yeses']);   // BIG + BIG + BIG is exact (past 32 bits) and reaches BIG
  w.yes({ id: F.id('one') }, 'lab'); assert.deepEqual(L(ms), ['lacks yeses', 'lacks yeses', 'lacks yeses', 'stands', 'stands']);   // the lab as a key (1) and as a fact (1) reach 2
  w.yes({ id: F.id('two') }, 'lab'); assert.deepEqual(L(ms), ['stands', 'lacks yeses', 'lacks yeses', 'stands', 'stands']);   // one key in two facts counts twice: a + one + two = 3
  w.yes({ id: F.id('one') }, 'eve'); assert.deepEqual(L(ms), ['stands', 'stands', 'lacks yeses', 'stands', 'stands']);   // a fact is a pair of an id and a key
  const lm = w.move({ take: [{ ref: q, t: 0 }], make: [], yes: ['lab'], says: 'lab' }); assert.deepEqual(w.w.move(lm.id), lacks('terms:' + q.id));   // the lab's yes to the move is no key of that way
});
t('fence none: a way whose `to` has none, `["none"]` and `[]`, as the page tells them, with the answer shapes of a single move', () => {
  const w = new B(), Y = own('y'), T = list(way({ holder: 1 }, 1), way({ a: 1 }, 1, [Y, 'none']), way({ a: 1 }, 1, ['none']), way({ a: 1 }, 1, []), way({ a: 1 }, 1, [Y]));
  const q = w.move({ make: [{ value: '10', issuer: own('z'), holder: own('b'), terms: T }], yes: ['z'] }).ps[0];
  const at = (t, make) => w.w.move(w.move({ take: [{ ref: q, t }], make, yes: ['a'] }).id), out = (v, h = Y) => ({ value: v, carry: q, from: q, holder: h });
  assert.deepEqual([at(1, []), at(2, []), at(3, []), at(4, [])], [ST, ST, BR(6), BR(6)]);
  assert.deepEqual([at(1, [out('4')]), at(2, [out('4')]), at(3, [out('4')]), at(4, [out('4')])], [ST, BR(6), BR(6), BR(6)]);
  assert.deepEqual([at(1, [out('10')]), at(2, [out('10')]), at(3, [out('10')]), at(4, [out('10')])], [ST, BR(6), BR(6), ST]);
  assert.deepEqual(at(4, [out('10', own('eve'))]), BR(6));
});
t('blame: a key needed in every way is named on every double take, whichever way each taker used', () => {
  const w = new B(), T = list(way({ a: 1, b: 1 }, 2), way({ a: 1, c: 1 }, 2)), q = w.move({ make: [{ value: '5', issuer: own('z'), holder: own('x'), terms: T }], yes: ['z'] }).ps[0];
  const take = (t, yes, h) => w.move({ take: [{ ref: q, t }], make: [{ value: '5', carry: q, holder: own(h) }], yes });
  assert.deepEqual(w.w.promise(q.id, 9), { rung: 'no taker', conflicts: [] });
  take(0, ['a', 'b'], 'h1'); assert.equal(w.w.promise(q.id, 9).rung, 'taken');
  const m2 = take(1, ['a', 'c'], 'h2'); const r = w.w.promise(q.id, 9);
  assert.equal(r.rung, 'taken twice'); assert.deepEqual(r.keys, K_(['a'])); assert.equal(r.takers.length, 2);   // b signed one and c signed one: only a is named
  const m3 = take(0, ['a', 'b'], 'h3'); assert.deepEqual(w.w.promise(q.id, 9).keys, K_(['a', 'b']));   // b signed two now
  const m4 = take(1, ['a', 'c', 'b'], 'h4'); assert.deepEqual(w.w.promise(q.id, 9).keys, K_(['a', 'b', 'c']), 'c signed two takers that showed a way with c in it');
  void m2; void m3; void m4;
});
t('blame: the fact-weight trap names nobody; a fact\'s signer is named only through a way that lists it in `keys`', () => {
  const w = new B(), Fl = F('lab', 'ok'), T = list(way({ a: 1, b: 1, [Fl]: 1 }, 2)), q = w.move({ make: [{ value: '5', issuer: own('z'), holder: own('x'), terms: T }], yes: ['z'] }).ps[0];
  w.reading('lab', 'ok'); w.yes({ id: F.id('ok') }, 'lab');
  const take = (yes, h) => w.move({ take: [{ ref: q, t: 0 }], make: [{ value: '5', carry: q, holder: own(h) }], yes });
  assert.equal(w.w.move(take(['a'], 'h0').id).answer, 'stands');                              // a and the fact reach 2
  take(['b'], 'h1'); const r = w.w.promise(q.id, 9);
  assert.equal(r.rung, 'taken twice'); assert.deepEqual(r.keys, []);                             // one taker used a and the fact, the other b and the fact: no key is named
  assert.deepEqual(r.takers.length, 2);
  take(['lab', 'a'], 'h2'); assert.deepEqual(w.w.promise(q.id, 9).keys, K_(['a']));            // the lab signed a taker: it is no key of the way, so it is not named; a signed two takers
  const w2 = new B(), L = way({ lab: 1, [Fl]: 1 }, 2), q2 = w2.move({ make: [{ value: '5', issuer: own('z'), holder: own('x'), terms: list(L) }], yes: ['z'] }).ps[0];
  w2.reading('lab', 'ok'); w2.yes({ id: F.id('ok') }, 'lab');
  for (const h of ['h1', 'h2']) w2.move({ take: [{ ref: q2, t: 0 }], make: [{ value: '5', carry: q2, holder: own(h) }], yes: ['lab'] });
  assert.deepEqual(w2.w.promise(q2.id, 9).keys, K_(['lab']));                                   // a way that lists the lab in `keys`: its yes to both takers names it
});
t('blame: three witnesses, two of three, always name one; three takers; holder way keys are pooled with the terms way\'s', () => {
  const W = list(way({ sam: 1, ola: 1, dee: 1 }, 2)), w = new B(), q = w.move({ make: [{ value: '5', issuer: own('z'), holder: own('x'), terms: W }], yes: ['z'] }).ps[0];
  const take = (yes, h) => w.move({ take: [{ ref: q, t: 0 }], make: [{ value: '5', carry: q, holder: own(h) }], yes });
  take(['sam', 'ola'], 'a'); take(['ola', 'dee'], 'b'); assert.deepEqual(w.w.promise(q.id, 9).keys, K_(['ola']));
  take(['sam', 'dee'], 'c'); const r = w.w.promise(q.id, 9); assert.equal(r.takers.length, 3); assert.deepEqual(r.keys, K_(['sam', 'ola', 'dee']));   // each signed two of three
  const w2 = new B(), T2 = list(way({ k: 1 }, 1), way({ holder: 1 }, 1)), q2 = w2.move({ make: [{ value: '5', issuer: own('z'), holder: own('k'), terms: T2 }], yes: ['z'] }).ps[0];
  w2.move({ take: [{ ref: q2, t: 0 }], make: [{ value: '5', carry: q2, holder: own('h1') }], yes: ['k'] });
  assert.equal(w2.w.promise(q2.id, 9).rung, 'taken');
  w2.move({ take: [{ ref: q2, t: 1, h: 0 }], make: [{ value: '5', carry: q2, holder: own('h2') }], yes: ['k'] });
  assert.deepEqual(w2.w.promise(q2.id, 9).keys, K_(['k']));          // a key in the terms way of one taker and in the holder way of another is named
  const w3 = new B(), q3 = w3.move({ make: [{ value: '5', issuer: own('z'), holder: own('k'), terms: T2 }], yes: ['z'] }).ps[0];
  w3.move({ take: [{ ref: q3, t: 0 }], make: [{ value: '5', carry: q3, holder: own('h1') }], yes: ['k'] });
  w3.move({ take: [{ ref: q3, t: 0 }], make: [{ value: '4', carry: q3, holder: own('h2') }], yes: ['other'] });
  assert.deepEqual(w3.w.promise(q3.id, 9).rung, 'taken');           // the other taker does not stand (nothing of the holder's k), so it is no taker: nobody is named
  const w4 = new B(), T4 = list(way({ holder: 1, p: 1 }, 2)), q4 = w4.move({ make: [{ value: '5', issuer: own('z'), holder: own('k'), terms: T4 }], yes: ['z'] }).ps[0];
  w4.move({ take: [{ ref: q4, t: 0, h: 0 }], make: [{ value: '5', carry: q4, holder: own('h1') }], yes: ['k', 'p'] });
  w4.move({ take: [{ ref: q4, t: 0, h: 0 }], make: [{ value: '4', carry: q4, holder: own('h2') }], yes: ['k', 'p'] });
  assert.deepEqual(w4.w.promise(q4.id, 9).keys, K_(['k', 'p']));    // k is in the holder way, p in the terms way: each counts once for a taker, both are named
  const w5 = new B(), q5 = w5.move({ make: [{ value: '5', issuer: own('z'), holder: own('k'), terms: T4 }], yes: ['z'] }).ps[0];
  w5.move({ take: [{ ref: q5, t: 0, h: 0 }], make: [{ value: '5', carry: q5, holder: own('h1') }], yes: ['k', 'p'] });
  assert.equal(w5.w.promise(q5.id, 9).rung, 'taken');                 // one taker only: nobody is named
});
t('blame: a taker whose move does not stand, or a yes that is not a way\'s key, names nobody; a key unseen in a way a taker did not show is not named', () => {
  const w = new B(), T = list(way({ a: 1 }, 1), way({ b: 1 }, 1)), q = w.move({ make: [{ value: '5', issuer: own('z'), holder: own('x'), terms: T }], yes: ['z'] }).ps[0];
  w.move({ take: [{ ref: q, t: 0 }], make: [{ value: '5', carry: q, holder: own('h1') }], yes: ['a', 'b'] });   // b is in the way a taker did not show
  w.move({ take: [{ ref: q, t: 1 }], make: [{ value: '5', carry: q, holder: own('h2') }], yes: ['b', 'a'] });
  assert.deepEqual(w.w.promise(q.id, 9).keys, [], 'each key is in only one taker\'s shown way');
  const m3 = w.move({ take: [{ ref: q, t: 0 }], make: [{ value: '5', carry: q, holder: own('h3') }], yes: [] }); assert.equal(w.w.move(m3.id).answer, 'lacks yeses');
  const r = w.w.promise(q.id, 9); assert.equal(r.takers.length, 2); assert.deepEqual(r.keys, []);   // m3 does not stand, so it is no taker
  w.yes(m3, 'a'); const r2 = w.w.promise(q.id, 9); assert.equal(r2.takers.length, 3); assert.deepEqual(r2.keys, K_(['a']));
});
// ================= the block types and the answer shapes, once more as attacks
t('attack: a block that is no move and no yes (another core, no type, a type that is not text) is refused, counted, and spoils no other', () => {
  const w = new B(), p = w.move({ make: [{ value: '5', issuer: own('a'), holder: own('b'), terms: ALONE }], yes: ['a'] }).ps[0], m = w.move({ take: [{ ref: p, h: 0 }], make: [], yes: ['b'] });
  const mv = JSON.parse(canon(m.mv));
  for (const x of [{ ...mv, type: 'move2' }, { ...mv, type: 'yes' }, (({ type, ...r }) => r)(mv), { ...mv, type: ['move'] }, { ...mv, type: 7 }, { ...mv, type: '' }]) w.blocks.push(canon(x));
  assert.equal(w.w.refused, 6); assert.equal(w.w.move(m.id).answer, 'stands'); assert.equal(rung(w, p), 'taken');
  w.blocks.push(canon({ ...mv, says: null })); assert.equal(w.w.refused, 7);
  w.blocks.push(canon(mv)); assert.equal(w.w.refused, 7);
});
t('attack: the bound is the most moves read behind a promise, counting each move once, the maker included, and ending where a maker does not stand', () => {
  const w = new B(), H = own('c'); let q = w.move({ make: [{ value: '4', issuer: own('a'), holder: H, terms: ALONE }], yes: ['a'] }).ps[0]; const first = q;
  const m1 = w.move({ take: [{ ref: q, h: 0 }], make: [{ value: '2', carry: q, holder: H }, { value: '2', carry: q, holder: H }], yes: ['c'] });
  const m2 = w.move({ take: m1.ps.map(ref => ({ ref, h: 0 })), make: [{ value: '4', carry: q, holder: H }], yes: ['c'] });   // a diamond: m2 comes from both pieces of m1, which come from the root
  const last = m2.ps[0]; assert.equal(w.w.promise(last.id, 3).rung, 'no taker'); assert.deepEqual(w.w.promise(last.id, 2), { rung: 'past the bound' }); assert.deepEqual(w.w.promise(last.id, 1), { rung: 'past the bound' });
  const stop = w.move({ take: [{ ref: last, h: 0 }], make: [{ value: '4', carry: last, holder: own('d') }], yes: [] }); assert.equal(w.w.move(stop.id).answer, 'lacks yeses');
  assert.deepEqual(w.w.promise(stop.ps[0].id, 9), { rung: 'incomplete', incomplete: [stop.id] });   // a maker that does not stand ends the walk there
  assert.deepEqual(w.w.promise(stop.ps[0].id, 1), { rung: 'incomplete', incomplete: [stop.id] });
  assert.deepEqual(w.w.promise(first.id + '9', 1), { rung: 'no such promise' }); assert.deepEqual(w.w.promise(first.id.split('/')[0] + '/1', 9), { rung: 'no such promise' });
  void q;
});
