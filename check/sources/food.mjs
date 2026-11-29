// Twelve food stories as whole worlds, and a thirteenth: a lab's "no listeria" releases a payment. Worked examples only:
// FoodBlock defines no food vocabulary. The money moves are core moves; every statement is a reading (a move that takes and makes nothing) whose `says`
// is the signer's own words, here small JSON; the core never reads it. A statement about another links to it with `cites`.
// Each test takes an engine E, builds the world, and asserts the core's answers and that each statement binds its signer alone. `says` is the 64 hex hash of her words (the builder hashes them); a cite is a plain pointer that changes no answer.
import assert from 'node:assert/strict';
import { B, ALONE, F, K, canon, list, own, sha256hex, way } from '../lib/build.mjs';

export const FOOD = [];
const t = (name, fn) => FOOD.push([name, fn]);
class Story {
  constructor(E) { this.E = E; this.w = new B(); this.mv = {}; this.stmts = []; }
  view() { return this.E.view(this.w.blocks); }
  // a core move: take [[label, t, h]], make [...], yes [names]; the made promises are labelled `name/i`
  move(name, o) {
    const take = (o.take ?? []).map(([l, t = 0, h = 0]) => ({ ref: this.p(l), t, h: h === null ? undefined : h })), make = (o.make ?? []).map(x => x.draw ? { ...x, draw: x.draw.map(([l, v]) => [this.p(l), v]) } : x);
    const keeps = make.flatMap((x, i) => x.keeps ? [i] : []), says = keeps.length ? { s: 'keep', made: keeps } : undefined;   // a keep is her own words in the move's says; the core never reads them
    const m = this.w.move({ take, make, yes: o.yes, cite: o.cite ?? [], says }); this.mv[name] = m; m.ps.forEach((p, i) => { this.mv[name + '/' + i] = p; }); return m;
  }
  p(l) { if (typeof l === 'object') return l; const r = this.mv[l]; assert.ok(r, 'no promise ' + l); return r; }
  id(l) { return (this.mv[l].id); }
  // a statement: a reading signed by `who`, its says the object, with placeholders {M1/0} for ids of the story
  say(who, text, cited) {
    const obj = JSON.parse(text.replace(/\{([A-Za-z0-9_]+(?:\/\d+)?)\}/g, (_, l) => { assert.ok(this.mv[l] || /^[a-z0-9]+$/.test(l), l); return this.mv[l]?.id ?? K(l).pub; }));
    const c = cited ? [this.stmts.find(s => s.name === cited)?.m ?? assert.fail('no statement ' + cited)] : [];
    const m = this.w.move({ make: [], yes: [who], says: obj, cite: c }); this.stmts.push({ name: m.id, who, obj, m, alias: null }); return m;
  }
  named(alias, who, text, cited) { const m = this.say(who, text, cited); this.stmts.at(-1).name = alias; return m; }
  stands(label, extra) { const a = this.view().move(this.mv[label].id); assert.equal(a.answer, 'stands', label + ' ' + JSON.stringify(a).slice(0, 200)); if (extra) extra(a); return a; }
  rung(label) { return this.view().promise(this.mv[label].id, 50); }
  checkStatements() { const v = this.view(); for (const s of this.stmts) assert.deepEqual(v.move(s.m.id), { answer: 'stands', keys: [K(s.who).pub] }, 'a statement is its signer\'s word alone'); assert.equal(v.refused, 0); }
}
const keep = (who, value, unit, o = {}) => ({ value, unit, keeps: true, issuer: own(who), holder: own(o.holder ?? who), terms: o.terms ?? ALONE });
const bank = (w, h, v) => w.move({ make: [{ value: v, issuer: own('bank'), holder: own(h), terms: ALONE }], yes: ['bank'] }).ps[0];
const bankStory = (S, name, h, v) => { const p = bank(S.w, h, v); S.mv[name] = p; return p; };
const rungOf = (S, l, rung, takers) => { const a = S.rung(l); assert.equal(a.rung, rung, l + ' ' + JSON.stringify(a)); if (takers) assert.deepEqual(a.takers, takers.map(x => S.id(x)).sort()); return a; };

t('food 1: bakery batch, flour sacks to 200 loaves', E => {
  const S = new Story(E); S.move('M1', { make: [keep('mill', '100', 'kg')], yes: ['mill'] }); bankStory(S, 'Bank0', 'baker', '200');
  S.named('F1-thing', 'mill', '{"s":"thing","about":"self","name":"strong white bread flour, 4 x 25 kg sacks"}');
  S.say('mill', '{"s":"qty","about":"{M1/0}","as":"net","value":"25","unit":"kg","per":"sack"}'); S.say('mill', '{"s":"date","about":"{M1/0}","as":"made","on":"2026-11-20"}'); S.say('mill', '{"s":"date","about":"{M1/0}","as":"best-before","on":"2027-05-20"}');
  S.say('mill', '{"s":"claim","about":"{M1/0}","key":"cert","val":"food-grade"}'); S.say('mill', '{"s":"claim","about":"{M1/0}","key":"contains-gluten","val":"yes"}');
  S.move('M2', { take: [['M1/0'], ['Bank0']], make: [keep('baker', '100', 'kg'), { value: '80', carry: S.p('Bank0'), draw: [[S.p('Bank0'), '80']], holder: own('mill') }, { value: '120', draw: [[S.p('Bank0'), '120']], holder: own('baker') }], yes: ['mill', 'baker'] }); S.stands('M2');
  S.say('baker', '{"s":"from","about":"{M2/0}","of":"{M1/0}","value":"100","unit":"kg"}'); S.say('baker', '{"s":"date","about":"{M2/0}","as":"delivered","on":"2026-11-26"}'); S.say('baker', '{"s":"qty","about":"{M2/0}","as":"price","value":"0.80","unit":"GBP","per":"kg"}');
  S.move('M3', { take: [['M2/0']], make: [keep('baker', '200', 'loaf')], yes: ['baker'] }); S.stands('M3');
  S.say('baker', '{"s":"thing","about":"self","name":"white sourdough tin loaf"}'); S.say('baker', '{"s":"from","about":"{M3/0}","of":"{M2/0}","value":"100","unit":"kg"}'); S.say('baker', '{"s":"claim","about":"{M3/0}","key":"contains-nuts","val":"no"}');
  S.move('M4', { take: [['M3/0']], make: [{ value: '160', draw: [[S.p('M3/0'), '160']], holder: own('baker') }, keep('shop', '40', 'loaf')], yes: ['baker', 'shop'] }); S.stands('M4');
  S.say('baker', '{"s":"from","about":"{M4/1}","of":"{M3/0}","value":"40","unit":"loaf"}');
  rungOf(S, 'M1/0', 'taken', ['M2']); rungOf(S, 'M3/0', 'taken', ['M4']); rungOf(S, 'M4/0', 'no taker'); rungOf(S, 'M4/1', 'no taker'); rungOf(S, 'Bank0', 'taken', ['M2']); S.checkStatements();
});
t('food 2: a recall of that flour reaching every loaf', E => {
  const S = new Story(E); S.move('M1', { make: [keep('mill', '100', 'kg')], yes: ['mill'] }); const g = S.named('M1:4', 'mill', '{"s":"claim","about":"{M1/0}","key":"cert","val":"food-grade"}');
  bankStory(S, 'Bank0', 'baker', '200'); S.move('M2', { take: [['M1/0'], ['Bank0']], make: [keep('baker', '100', 'kg'), { value: '80', draw: [[S.p('Bank0'), '80']], holder: own('mill') }, { value: '120', draw: [[S.p('Bank0'), '120']], holder: own('baker') }], yes: ['mill', 'baker'] });
  S.move('M3', { take: [['M2/0']], make: [keep('baker', '200', 'loaf')], yes: ['baker'] }); S.move('M4', { take: [['M3/0']], make: [{ value: '160', draw: [[S.p('M3/0'), '160']], holder: own('baker') }, keep('shop', '40', 'loaf')], yes: ['baker', 'shop'] });
  S.named('M5:0', 'mill', '{"s":"claim","about":"{M1/0}","key":"recalled","val":"metal fragments from broken sieve"}'); S.say('mill', '{"s":"claim","about":"{M1/0}","key":"defect","val":"metal fragments"}');
  S.say('mill', '{"s":"withdraw","about":"cited","why":"metal fragments found in batch"}', 'M1:4'); S.say('mill', '{"s":"date","about":"cited","as":"observed","on":"2026-11-28"}', 'M5:0');
  S.say('baker', '{"s":"claim","about":"{M3/0}","key":"recalled","val":"made from recalled flour M1/0"}');
  S.move('M7', { take: [['M4/0']], make: [], yes: ['baker'] }); S.stands('M7'); S.say('baker', '{"s":"claim","about":"{M4/0}","key":"defect","val":"destroyed under recall"}');
  rungOf(S, 'M4/0', 'taken', ['M7']); S.checkStatements(); void g;
  const wd = S.stmts.find(s => s.obj.s === 'withdraw').m, a = S.view().move(wd.id); assert.deepEqual(a, { answer: 'stands', keys: [K('mill').pub] });
  const gone = S.w.move({ make: [], yes: ['mill'], says: { s: 'withdraw', about: 'cited', why: 'no such statement' }, cite: [{ id: 'a'.repeat(64) }] }); assert.equal(S.view().move(gone.id).answer, 'stands');   // a link to a statement nobody gave changes no answer; it is the signer's word, and says nothing the reader can follow
});
t('food 3: milk that spoils before its use-by', E => {
  const S = new Story(E), T = list(way({ holder: 1 }, 1), way({ judge: 1 }, 1, ['self', 'none'])); S.move('M1', { make: [keep('dairy', '500', 'L')], yes: ['dairy'] }); S.say('dairy', '{"s":"thing","about":"self","name":"whole unhomogenised pasteurised milk"}'); S.named('M1:2', 'dairy', '{"s":"date","about":"{M1/0}","as":"use-by","on":"2026-12-01"}');
  S.move('M2', { take: [['M1/0']], make: [{ value: '400', draw: [[S.p('M1/0'), '400']], holder: own('dairy') }, keep('grocer', '100', 'L'), { value: '110', issuer: own('grocer'), holder: own('dairy'), terms: T }], yes: ['dairy', 'grocer'] }); S.stands('M2');
  S.say('dairy', '{"s":"claim","about":"{M2/2}","key":"for","val":"{M2/1}"}'); S.say('grocer', '{"s":"claim","about":"{M2/1}","key":"defect","val":"spoiled: curdled and sour"}'); S.say('dairy', '{"s":"withdraw","about":"cited","why":"early spoilage confirmed"}', 'M1:2');
  const dispose = n => S.w.move({ take: [{ ref: S.p('M2/1'), h: 0 }, { ref: S.p('M2/2'), t: 1 }], make: [], yes: n }); const by = dispose(['judge']); assert.equal(S.view().move(by.id).answer, 'lacks yeses');   // judge alone cannot take the keep: its holder is the grocer
  S.move('M5', { take: [['M2/1'], ['M2/2']], make: [], yes: ['dairy', 'grocer'] }); const a = S.view().move(S.id('M5')); assert.equal(a.answer, 'stands');
  rungOf(S, 'M2/1', 'taken', ['M5']); rungOf(S, 'M2/2', 'taken', ['M5']); S.checkStatements();
});
t('food 4: an allergen claim proven wrong', E => {
  const S = new Story(E); S.move('M1', { make: [keep('bakery', '120', 'bar')], yes: ['bakery'] }); const c = S.named('M1:4', 'bakery', '{"s":"claim","about":"{M1/0}","key":"contains-nuts","val":"no"}');
  const l = S.named('M2:0', 'lab', '{"s":"claim","about":"{M1/0}","key":"contains-nuts","val":"yes"}'); S.say('lab', '{"s":"claim","about":"cited","key":"cert","val":"UKAS-17025"}', 'M2:0'); S.say('lab', '{"s":"claim","about":"{M1/0}","key":"defect","val":"420 mg/kg peanut protein detected"}');
  S.say('bakery', '{"s":"withdraw","about":"cited","why":"lab test found 420 mg/kg peanut protein"}', 'M1:4'); S.say('bakery', '{"s":"claim","about":"{M1/0}","key":"recalled","val":"undeclared nuts"}');
  S.stands('M1'); rungOf(S, 'M1/0', 'no taker'); S.checkStatements();
  const v = S.view(); assert.deepEqual(v.move(c.id).keys, [K('bakery').pub]); assert.deepEqual(v.move(l.id).keys, [K('lab').pub]);   // both stand side by side, each with its own signer
});
t('food 5: a 25 kg order where 12.5 kg arrived', E => {
  const S = new Story(E), T = list(way({ holder: 1, farm: 1 }, 2), way({ judge: 1 }, 1, ['self', 'none']));
  S.move('M1', { make: [{ value: '25', unit: 'kg', issuer: own('farm'), holder: own('kitchen'), terms: T }, { value: '45', issuer: own('kitchen'), holder: own('farm'), terms: T }], yes: ['farm', 'kitchen'] }); S.stands('M1');
  S.say('farm', '{"s":"thing","about":"self","name":"Maris Piper potatoes"}'); S.say('farm', '{"s":"claim","about":"{M1/0}","key":"cert","val":"class-1"}'); S.say('farm', '{"s":"qty","about":"{M1/1}","as":"price","value":"1.80","unit":"GBP","per":"kg"}');
  S.say('kitchen', '{"s":"qty","about":"{M1/0}","as":"measured","value":"12.5","unit":"kg"}');
  const settle = (name, take, make, yes) => S.move(name, { take, make, yes });
  // the judge rules on the £45 through his way: £22.50 to the farm; the terms go on unchanged with what carries on
  const rule = settle('M3b', [['M1/1', 1, null]], [{ value: '22.5', draw: [[S.p('M1/1'), '22.5']], holder: own('farm') }], ['judge']); const a = S.view().move(rule.id); assert.equal(a.answer, 'stands');
  const wrong = settle('M3c', [['M1/1', 1, null]], [{ value: '22.5', draw: [[S.p('M1/1'), '22.5']], holder: own('eve') }], ['judge']); assert.deepEqual(S.view().move(wrong.id), { answer: 'breaks', rule: 6 });   // to[self]: the judge cannot redirect it
  rungOf(S, 'M1/1', 'taken', ['M3b']); const again = S.w.move({ take: [{ ref: S.p('M3b/0'), t: 0, h: 0 }], make: [], yes: ['judge'] }), left = S.view().move(again.id); assert.equal(left.answer, 'lacks yeses');   // the judge alone is not the first way of the terms
  S.checkStatements();
});
t('food 6: a deposit on returnable crates', E => {
  const S = new Story(E), D = list(way({ baker: 1, cafe: 1 }, 2), way({ judge: 1 }, 1, [own('cafe'), own('baker'), 'none'])), CT = list(way({ holder: 1 }, 1), way({ judge: 1 }, 1, ['self', 'none'])); bankStory(S, 'Bank0', 'cafe', '100'); bankStory(S, 'Bank1', 'baker', '100');
  S.move('M1', { take: [['Bank0']], make: [{ value: '100', draw: [[S.p('Bank0'), '100']], holder: own('baker') }, { value: '20', unit: 'crate', keeps: true, issuer: own('cafe'), holder: own('baker'), terms: CT }, { value: '100', issuer: own('baker'), holder: D, terms: ALONE }], yes: ['baker', 'cafe'] }); S.stands('M1');
  S.say('baker', '{"s":"thing","about":"self","name":"600x400 mm collapsible plastic bakery crates"}'); S.say('baker', '{"s":"claim","about":"{M1/2}","key":"for","val":"{M1/1}"}'); S.say('baker', '{"s":"qty","about":"{M1/2}","as":"price","value":"5","unit":"GBP","per":"crate"}');
  S.move('M2', { take: [['M1/1'], ['M1/2'], ['Bank1']], make: [{ value: '85', draw: [[S.p('Bank1'), '85']], holder: own('cafe') }, { value: '15', draw: [[S.p('Bank1'), '15']], holder: own('baker') }], yes: ['baker', 'cafe'] });
  S.stands('M2');   // the crates by the baker's word, the deposit by both, the bank credit by the baker
  S.say('cafe', '{"s":"qty","about":"{M1/1}","as":"measured","value":"17","unit":"crate"}'); S.say('cafe', '{"s":"claim","about":"{M1/1}","key":"defect","val":"3 crates unreturned"}');
  S.checkStatements();
});
t('food 7: a co-op harvest split by share', E => {
  const S = new Story(E), coop = list(way({ ann: 1, ben: 1, cy: 1 }, 2)); const H = list(way({ ann: 1, ben: 1, cy: 1 }, 3), way({ judge: 1 }, 1, [own('ann'), own('ben'), own('cy'), 'none']));
  S.move('M1', { make: [{ value: '100', unit: 'share', issuer: coop, holder: coop, terms: ALONE }], yes: ['ann', 'ben'] }); S.say('ann', '{"s":"thing","about":"self","name":"Three Valleys Co-op 2026 apple harvest shares"}');
  S.move('M2', { take: [['M1/0']], make: [{ value: '50', draw: [[S.p('M1/0'), '50']], holder: own('ann') }, { value: '30', draw: [[S.p('M1/0'), '30']], holder: own('ben') }, { value: '20', draw: [[S.p('M1/0'), '20']], holder: own('cy') }], yes: ['ann', 'ben'] }); S.stands('M2');
  S.move('M3', { make: [{ value: '1200', unit: 'kg', keeps: true, issuer: coop, holder: H, terms: ALONE }], yes: ['ann', 'ben'] }); S.say('ann', '{"s":"qty","about":"{M3/0}","as":"measured","value":"1200","unit":"kg"}'); S.say('ann', '{"s":"claim","about":"{M3/0}","key":"for","val":"{M1/0}"}');
  const take = [['M3/0'], ['M2/0'], ['M2/1'], ['M2/2']]; const split = ys => S.move('M4', { take, make: [{ value: '600', draw: [[S.p('M3/0'), '600']], holder: own('ann') }, { value: '360', draw: [[S.p('M3/0'), '360']], holder: own('ben') }, { value: '240', draw: [[S.p('M3/0'), '240']], holder: own('cy') }], yes: ys });
  const m4 = split(['ann', 'ben']); const a = S.view().move(m4.id); assert.equal(a.answer, 'lacks yeses');   // the harvest's holder way needs all three
  S.w.yes(m4, 'cy'); S.stands('M4'); rungOf(S, 'M3/0', 'taken', ['M4']); rungOf(S, 'M2/0', 'taken', ['M4']); S.checkStatements();
});
t('food 8: a wholesale tab settled monthly', E => {
  const S = new Story(E), T = list(way({ holder: 1 }, 1), way({ judge: 1 }, 1, ['self', 'none'])); bankStory(S, 'Bank0', 'pub', '2000');
  S.named('M0:0', 'wholesaler', '{"s":"thing","about":"self","name":"The Crown Pub November 2026 wholesale tab"}'); S.say('wholesaler', '{"s":"date","about":"cited","as":"due","on":"2026-11-30"}', 'M0:0');
  [['M1', '320', '200', '2026-11-02'], ['M2', '285', '180', '2026-11-09'], ['M3', '410', '260', '2026-11-16'], ['M4', '185', '120', '2026-11-23']].forEach(([n, d, kg, on]) => {
    S.move(n, { make: [{ value: d, issuer: own('pub'), holder: own('wholesaler'), terms: T }, { value: kg, unit: 'kg', keeps: true, issuer: own('pub'), holder: own('pub'), terms: ALONE }], yes: ['pub', 'wholesaler'] }); S.stands(n);
    S.say('wholesaler', `{"s":"claim","about":"{${n}/0}","key":"for","val":"{M0:0}"}`.replace('{M0:0}', S.stmts[0].m.id)); S.say('wholesaler', `{"s":"date","about":"{${n}/1}","as":"delivered","on":"${on}"}`);
  });
  const w = S.p('M1/0'); void w;
  S.move('M5', { take: [['M1/0'], ['M2/0'], ['M3/0'], ['M4/0'], ['Bank0']], make: [{ value: '1200', draw: [[S.p('Bank0'), '1200']], holder: own('wholesaler') }, { value: '800', draw: [[S.p('Bank0'), '800']], holder: own('pub') }], yes: ['pub', 'wholesaler'] });
  S.stands('M5');
  for (const n of ['M1', 'M2', 'M3', 'M4']) rungOf(S, n + '/0', 'taken', ['M5']);
  S.checkStatements();
});
t('food 9: an organic certificate, and its withdrawal', E => {
  const S = new Story(E); S.named('M1:0', 'farm', '{"s":"thing","about":"self","name":"Fen Farm, Cambridgeshire"}');
  S.named('M2:0', 'certifier', JSON.stringify({ s: 'claim', about: S.stmts[0].m.id, key: 'cert', val: 'organic:GB-ORG-05' })); S.say('certifier', '{"s":"date","about":"cited","as":"valid-from","on":"2026-01-01"}', 'M2:0');
  S.move('M3', { make: [keep('farm', '5000', 'kg')], yes: ['farm'] }); S.say('farm', '{"s":"thing","about":"self","name":"winter wheat"}'); S.say('farm', JSON.stringify({ s: 'from', about: S.p('M3/0').id, of: S.stmts[0].m.id }));
  const wd = S.say('certifier', '{"s":"withdraw","about":"cited","why":"prohibited herbicide found in North Field"}', 'M2:0'); S.stands('M3');
  const v = S.view(); assert.deepEqual(v.move(wd.id).keys, [K('certifier').pub]); assert.deepEqual(v.move(S.stmts.find(s => s.name === 'M2:0').m.id).keys, [K('certifier').pub]);
  const without = S.E.view(S.w.blocks.filter(b => b !== canon(wd.mv) && !b.includes(wd.id))); assert.equal(without.refused, 0); assert.equal(without.move(wd.id).answer, 'missing'); assert.deepEqual(without.move(S.stmts.find(s => s.name === 'M2:0').m.id), { answer: 'stands', keys: [K('certifier').pub] });   // with the withdrawal missing, the certificate still stands: absence is not a withdrawal
  S.checkStatements();
});
t('food 10: a restaurant meal made from five suppliers', E => {
  const S = new Story(E); const ks = [['K1', 'cumbria', '5', 'kg'], ['K2', 'kent', '4', 'kg'], ['K3', 'valley', '2', 'kg'], ['K4', 'somerset', '0.6', 'kg'], ['K5', 'orchard', '0.4', 'kg']];
  for (const [n, who, v, u] of ks) { S.move(n, { make: [keep(who, v, u, { holder: 'kitchen' })], yes: [who] }); }
  bankStory(S, 'Bank0', 'diner', '50');
  S.move('M1', { take: ks.map(([n]) => [n + '/0']), make: [keep('kitchen', '20', 'portion')], yes: ['kitchen'] }); S.stands('M1');
  ks.forEach(([n, , v, u], i) => S.say('kitchen', JSON.stringify({ s: 'from', about: S.p('M1/0').id, of: S.p(n + '/0').id, value: v, unit: u })));
  S.say('kitchen', '{"s":"claim","about":"{M1/0}","key":"contains-milk","val":"yes"}'); S.say('kitchen', '{"s":"claim","about":"{M1/0}","key":"contains-nuts","val":"no"}'); S.say('kitchen', '{"s":"qty","about":"{M1/0}","as":"net","value":"400","unit":"g","per":"portion"}');
  S.move('M2', { take: [['M1/0'], ['Bank0']], make: [{ value: '19', draw: [[S.p('M1/0'), '19']], holder: own('kitchen') }, { value: '24', draw: [[S.p('Bank0'), '24']], holder: own('kitchen') }, { value: '26', draw: [[S.p('Bank0'), '26']], holder: own('diner') }], yes: ['kitchen', 'diner'] }); S.stands('M2');
  for (const [n] of ks) assert.equal(S.rung(n + '/0').rung, 'taken');
  rungOf(S, 'M1/0', 'taken', ['M2']); assert.equal(S.rung('M2/0').rung, 'no taker'); S.checkStatements();
});
t('food 11: a farm selling a future harvest before planting', E => {
  const S = new Story(E), O = list(way({ holder: 1 }, 1), way({ judge: 1 }, 1, ['self', 'none'])), E2 = list(way({ mill: 1, farm: 1 }, 2), way({ judge: 1 }, 1, [own('farm'), own('mill'), 'none'])); bankStory(S, 'Bank0', 'mill', '1100'); bankStory(S, 'Bank1', 'mill', '3300');
  S.move('M1', { take: [['Bank0']], make: [{ value: '1100', draw: [[S.p('Bank0'), '1100']], holder: own('farm') }, { value: '20000', unit: 'kg', issuer: own('farm'), holder: own('mill'), terms: O }, { value: '3300', issuer: own('mill'), holder: E2, terms: ALONE }], yes: ['farm', 'mill'] }); S.stands('M1');
  S.say('farm', '{"s":"thing","about":"self","name":"2027 Skyfall winter milling wheat, North Field"}'); S.say('farm', '{"s":"claim","about":"{M1/1}","key":"cert","val":"milling-group-1"}'); S.say('farm', '{"s":"qty","about":"{M1/1}","as":"price","value":"220","unit":"GBP","per":"tonne"}'); S.say('farm', '{"s":"claim","about":"{M1/2}","key":"for","val":"{M1/1}"}');
  S.move('M2', { take: [['M1/1'], ['M1/2', 0], ['Bank1']], make: [keep('farm', '20000', 'kg', { holder: 'mill' }), { value: '3300', draw: [[S.p('Bank1'), '3300']], holder: own('farm') }], yes: ['farm', 'mill'] }); S.stands('M2');
  S.say('farm', '{"s":"claim","about":"{M2/0}","key":"for","val":"{M1/1}"}'); S.say('farm', '{"s":"date","about":"{M2/0}","as":"delivered","on":"2027-08-20"}');
  assert.equal(S.mv.M1.mv.says, undefined); assert.equal(S.mv.M2.mv.says, sha256hex(canon({ s: 'keep', made: [0] })));   // the future harvest is a debt and says nothing of a kind; the delivery says it is goods held
  rungOf(S, 'M1/1', 'taken', ['M2']); rungOf(S, 'M1/2', 'taken', ['M2']); S.checkStatements();
});
t('food 12: a market stall trades surplus bread for veg with no money', E => {
  const S = new Story(E); S.move('Kb', { make: [keep('baker', '15', 'loaf')], yes: ['baker'] }); S.move('Kv', { make: [keep('veg', '10', 'kg')], yes: ['veg'] });
  S.move('M1', { take: [['Kb/0'], ['Kv/0']], make: [{ ...keep('veg', '15', 'loaf'), holder: own('veg') }, { ...keep('baker', '10', 'kg'), holder: own('baker') }], yes: ['baker', 'veg'] });
  const half = S.w.move({ take: [{ ref: S.p('Kb/0'), h: 0 }, { ref: S.p('Kv/0'), h: 0 }], make: [{ ...keep('veg', '15', 'loaf'), holder: own('veg') }, { ...keep('baker', '10', 'kg'), holder: own('baker') }], yes: ['baker'], says: { s: 'keep', made: [0, 1] } }); assert.equal(S.view().move(half.id).answer, 'stands', 'the second yes is already there: the move is the same move');
  S.say('baker', '{"s":"thing","about":"self","name":"day-old country sourdough loaf"}'); S.say('baker', JSON.stringify({ s: 'from', about: S.p('M1/0').id, of: S.p('Kb/0').id, value: '15', unit: 'loaf' })); S.say('veg', JSON.stringify({ s: 'from', about: S.p('M1/1').id, of: S.p('Kv/0').id, value: '10', unit: 'kg' }));
  S.say('veg', '{"s":"claim","about":"{M1/0}","key":"for","val":"{M1/1}"}'); S.say('baker', '{"s":"date","about":"{M1/0}","as":"delivered","on":"2026-11-28"}');
  S.stands('M1'); rungOf(S, 'Kb/0', 'taken', ['M1']); rungOf(S, 'Kv/0', 'taken', ['M1']); S.checkStatements();
});
t('food 13: a lab\'s "no listeria" reading releases a payment through a fact-gated way; a cite is only a pointer; the lab never signs the payment move', E => {
  const S = new Story(E); S.move('B', { make: [keep('farm', '500', 'L')], yes: ['farm'] });
  const says = { s: 'claim', about: S.p('B/0').id, key: 'contains-listeria', val: 'no' }, Fl = F('lab', says), PT = list(way({ cheese: 1, farm: 1 }, 2), way({ farm: 1, [Fl]: 1 }, 2, [own('farm'), 'none']));   // the pot may be partly spent: none
  S.move('Pot', { make: [{ value: '1500', issuer: own('bank'), holder: own('cheese'), terms: PT }], yes: ['bank'] });
  const yes = S.w.move({ make: [], yes: ['lab'], says: { ...says, val: 'yes' } }), no = S.w.move({ make: [], yes: [], says });   // the lab has not said yes to the "no" reading yet
  assert.equal(no.id, F.id(says), 'the fact is the id of the bare reading');
  const pot = S.id('Pot') + '/0', pay = (name, cite, yes2, v = '1500') => S.move(name, { take: [['Pot/0', 1, null]], make: [{ value: v, draw: [[S.p('Pot/0'), v]], holder: own('farm') }], cite, yes: yes2 });
  const lacks = m => { const a = S.view().move(m.id); assert.equal(a.answer, 'lacks yeses'); assert.deepEqual(a.ways, ['terms:' + pot]); };
  const p1 = pay('P1', [], ['farm']), p2 = pay('P2', [yes], ['farm']), p3 = pay('P3', [no], ['farm']);
  for (const m of [p1, p2, p3]) lacks(m);   // the lab said yes to another reading (listeria yes) or to nothing yet: a cite meets no way
  assert.deepEqual(S.view().move(yes.id), { answer: 'stands', keys: [K('lab').pub] }); assert.deepEqual(S.view().move(no.id), { answer: 'stands', keys: [] });
  S.w.yes(no, 'lab');   // the lab's yes to the reading arrives: it is a fact for every payment, cited or not
  for (const m of [p1, p2, p3]) assert.equal(S.view().move(m.id).answer, 'stands', 'a yes never ends, and the cite changed nothing');
  assert.deepEqual(S.view().move(no.id), { answer: 'stands', keys: [K('lab').pub] });
  const p0 = pay('P0', [], ['lab'], '1499'); assert.equal(S.view().move(p0.id).answer, 'lacks yeses');   // the lab's yes is a fact, never a key of the way: it cannot be the farm
  const p4 = pay('P4', [no], ['farm', 'lab'], '1400'); S.w.yes(p3, 'lab');
  const b = S.view().promise(pot, 50); assert.equal(b.rung, 'taken twice'); assert.deepEqual(b.takers, [p1.id, p2.id, p3.id, p4.id].sort()); assert.deepEqual(b.keys, [K('farm').pub]);   // the lab signed two payments and is named in neither: it is no key of any way
  const wd = S.w.move({ make: [], yes: ['lab'], says: { s: 'withdraw', about: 'cited', why: 'sample mixed up' }, cite: [no] });
  assert.equal(S.view().move(p3.id).answer, 'stands');   // a withdrawal does not undo a yes already given, and the move needs no later word
  assert.deepEqual(S.view().move(wd.id), { answer: 'stands', keys: [K('lab').pub] });
});
