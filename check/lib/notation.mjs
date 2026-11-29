// The story notation of core.md, as code. storiesOf(md) reads the fenced blocks of the page's Stories section; buildStory(block) builds the
// worlds with build.mjs (deterministic keys) and yields, in order, each world's blocks and every written expectation; fmt() writes an answer
// in the page's notation. A stranger needs only the page; this file is how this project checks that the page's text is a whole, exact world.
import { B, K, LISTS, ALONE, FACT, list, own, way, cmp, sha256hex } from './build.mjs';

export const storiesOf = md => {
  const a = md.indexOf('\n## Stories') + 1, sec = md.slice(a), out = []; const re = /```\n([\s\S]*?)```/g; let m;   // the stories are the last section of the page
  while ((m = re.exec(sec))) out.push(m[1].split('\n').map(l => l.replace(/\s+#.*$/, '').trimEnd()).filter(l => l.trim()));
  return out;
};
export const keyName = new Map();
const nameOf = k => keyName.get(k) ?? k.slice(0, 8);
export const facts = {};   // the facts of the story so far: name -> the token of build.mjs's FACT (the key of a name and the id of an earlier move)
const parseWay = (src, lists) => {
  const m = /^(\S+)\/(\d+)(?: to\[([^\]]*)\])?$/.exec(src.trim()); if (!m) throw new Error('bad way: ' + src);
  const ks = {}; for (const t of m[1].split('+')) { const k = /^([a-z0-9]+|[A-Z][A-Za-z0-9]*)(?:\((\d+)\))?$/.exec(t); if (!k) throw new Error('bad key ' + t); if (/^[A-Z]/.test(k[1])) { if (!facts[k[1]]) throw new Error('no fact ' + k[1]); ks[facts[k[1]]] = k[2] ? +k[2] : 1; } else { ks[k[1]] = k[2] ? +k[2] : 1; reg(k[1]); } }
  const to = m[3] === undefined ? 'any' : m[3] === '' ? [] : m[3].split(',').map(x => x === 'self' || x === 'none' ? x : atom(x, lists));
  return way(ks, +m[2], to);
};
const reg = n => { if (n !== 'holder') keyName.set(K(n).pub, n); };
const atom = (s, lists) => s.startsWith('@') ? (reg(s.slice(1)), own(s.slice(1))) : lists[s] ?? (() => { throw new Error('no list ' + s); })();
const parseList = (src, lists) => { const t = src.trim(); if (!t.startsWith('{')) return atom(t, lists); return list(...t.slice(1, -1).split('|').map(w => parseWay(w, lists))); };

export const lenient = { ids: false };   // fill-ids.mjs sets lenient.ids: a wrong or TBD id on the page is not an error
export const created = [];   // [label, id] of every move built, in the order of the text
export function* buildStory(lines) {
  let w = new B(), lists = { ALONE }, mv = {}, pr = {}, cur = null; const BOUND = 50;
  const flush = () => { if (!cur) return; const o = w.move(cur.o); mv[cur.name] = o; created.push([cur.name, o.id]); if (!lenient.ids && cur.idExp && cur.idExp !== 'TBD' && !o.id.startsWith(cur.idExp)) throw new Error(`id of ${cur.name} is ${o.id.slice(0, 16)}, the page says ${cur.idExp}`); cur.makes.forEach((l, i) => { pr[l] = o.ps[i]; }); cur = null; return o; };
  const names = () => { const n = new Map(); for (const [k, v] of Object.entries(mv)) n.set(v.id, k); for (const [k, v] of Object.entries(pr)) n.set(v.id, k); return n; };
  for (const L of lines) {
    const line = L.trim(), words = line.split(/\s+/);
    if (/^[A-Za-z0-9]+ = \{/.test(line) || /^[A-Z0-9]+ = [A-Z0-9]+$/.test(line)) { flush(); const i = line.indexOf(' = '); lists[line.slice(0, i)] = parseList(line.slice(i + 3), lists); continue; }
    { const f = /^([A-Z][A-Za-z0-9]*) = fact ([a-z0-9]+) (m\d+)$/.exec(line); if (f) { flush(); reg(f[2]); if (!mv[f[3]]) throw new Error('no move ' + f[3]); facts[f[1]] = FACT(f[2], mv[f[3]].id); continue; } }
    if (line === 'world') { flush(); for (const k of Object.keys(facts)) delete facts[k]; yield { world: w.blocks }; w = new B(); mv = {}; pr = {}; lists = { ALONE }; continue; }   // a world keeps no name, no list either
    if (/^m\d+( |$)/.test(line) && !L.startsWith(' ')) {
      flush(); const name = words[0]; const o = { take: [], make: [], cite: [], yes: [] }; cur = { name, o, makes: [] };
      const idm = line.match(/ id ([0-9a-fA-FTBD]+)$/); if (idm) cur.idExp = idm[1]; const line2 = idm ? line.slice(0, idm.index) : line;
      const sy = line2.match(/ says (.*)$/); const head = sy ? line2.slice(0, sy.index) : line2; if (sy) { if (!/^"[^"]*"$/.test(sy[1])) throw new Error('says needs "words": ' + sy[1]); o.words = sy[1].slice(1, -1); o.saysHash = sha256hex(o.words); }
      const y = head.match(/ yes (.*)$/); if (y) { o.yes = y[1].trim().split(/\s+/); o.yes.forEach(reg); }
      continue;
    }
    if (words[0] === 'yes') { flush(); if (!mv[words[1]]) throw new Error('no move ' + words[1]); reg(words[2]); w.yes(mv[words[1]], words[2]); continue; }   // one more yes block, at this place
    if (words[0] === 'cite') { if (!mv[words[1]]) throw new Error('no move ' + words[1]); cur.o.cite.push(mv[words[1]]); continue; }
    if (words[0] === 'take') { const o = { ref: pr[words[1]] }; for (const x of words.slice(2)) { if (x[0] === 't') o.t = +x.slice(1); else if (x[0] === 'h') o.h = +x.slice(1); } if (!o.ref) throw new Error('no promise ' + words[1]); cur.o.take.push(o); continue; }
    if (words[0] === 'make') {
      const [, label, value, ...rest] = words; const o = { value }; cur.makes.push(label);
      let i = 0; if (rest[i] && !['issuer', 'from', 'holder'].includes(rest[i])) o.unit = rest[i++];
      while (i < rest.length) { const k = rest[i++];
        if (k === 'from') { o.draw = []; while (rest[i] && rest[i] !== 'holder') { const [l, a] = rest[i++].split('='); if (!pr[l]) throw new Error('no promise ' + l); o.draw.push([pr[l], a ?? value]); } }
        else { const v = rest[i++]; if (k === 'issuer') o.issuer = atom(v, lists); else if (k === 'holder') o.holder = atom(v, lists); else if (k === 'terms') o.terms = atom(v, lists); else throw new Error('bad make word ' + k); } }
      cur.o.make.push(o); continue;
    }
    if (words[0] === '=' || words[0] === '?') {
      const o = flush() ?? null; let bound = BOUND, target, exp;
      if (words[0] === '=') { target = Object.keys(mv).at(-1); exp = line.slice(2); yield { kind: 'move', id: mv[target].id, exp, blocks: w.blocks, names: names(), label: target }; continue; }
      let rest = line.slice(2); const q = /^(\S+)(?: @(\d+))? = (.*)$/.exec(rest); target = q[1]; if (q[2]) bound = +q[2]; exp = q[3];
      if (mv[target] && !pr[target]) { yield { kind: 'move', id: mv[target].id, exp, blocks: w.blocks, names: names(), label: target }; continue; }
      yield { kind: 'promise', id: pr[target].id, bound, exp, blocks: w.blocks, names: names(), label: target }; continue;
    }
    throw new Error('story line not understood: ' + line);
  }
  flush(); yield { world: w.blocks };
}

// write an answer in the page's notation. Lists are written in label order.
export function fmt(a, names, keyOf = k => k) {
  const nm = id => names.get(id) ?? id.slice(0, 8), ls = xs => xs.map(nm).sort().join(' '), ks = xs => xs.length ? xs.map(keyOf).sort().join(' ') : '-';
  const take = t => { let s = ''; if (t.rung === 'no taker') s = 'no taker'; else if (t.rung === 'taken') s = 'taken by ' + ls(t.takers); else if (t.rung === 'taken twice') s = 'taken twice by ' + ls(t.takers) + ' keys ' + ks(t.keys); else if (t.rung === 'incomplete') s = 'incomplete ' + ls(t.incomplete); else s = t.rung;
    for (const c of (t.conflicts ?? []).slice().sort((x, y) => nm(x.promise) < nm(y.promise) ? -1 : 1)) s += ' conflict ' + nm(c.promise) + ' by ' + ls(c.takers) + ' keys ' + ks(c.keys); return s; };
  if (a.rung) return take(a);
  let s = a.answer === 'breaks' ? 'breaks ' + a.rule : a.answer;
  if (a.makers) s += ' ' + ls(a.makers); if (a.ways) s += ' ' + a.ways.map(x => { const [k, id] = x.split(':'); return k === 'issuer' ? x : k + ':' + nm(id); }).sort().join(' ');
  if (a.keys) s += ' keys ' + ks(a.keys);
  return s;
}
export const norm = s => s.replace(/\s+/g, ' ').trim();

