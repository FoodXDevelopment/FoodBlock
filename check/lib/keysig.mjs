// Keys and yeses for the builders. A name is a key by rule (the page's Keys paragraph): SK.seed, SK.prf and PK.seed are the first 16 bytes of SHA-256 of the
// name's UTF-8 and the byte 0, 1 and 2, and FIPS 205 slh_keygen_internal gives the key. The Rust crate does that (`fbcore --serve`, op keygen); a key is made once
// and kept in cache/keys.json. Signing takes about 130 ms, so a yes (name, message) is signed once and kept in cache/sigs.bin (7,856 bytes each) with its
// index in cache/sigs.idx.json. Every signature is SLH-DSA-SHA2-128s pure with the context 'foodblock' (CTX). A signature is randomized, so the one that was kept is the one every run uses; only `signFresh` makes another.
// Misses are signed on the spot and kept in memory only (a run never writes the cache; `warm.mjs` does, with 10 workers). FBCOLLECT=<file> records the requests instead of signing.
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, openSync, readSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
export const SCHEME = 'slh-dsa-sha2-128s:', SIG_BYTES = 7856, CTX = Buffer.from('foodblock');
const HERE = dirname(fileURLToPath(import.meta.url)), DIR = process.env.FBCACHE ?? join(HERE, '../cache'), FBCORE = process.env.FBCORE ?? join(HERE, '../../target/release/fbcore');
const PKCS8 = Buffer.from('3052020100300b06096086480165030403140440', 'hex');
const readJson = f => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
const KEYS = readJson(join(DIR, 'keys.json')), IDX = readJson(join(DIR, 'sigs.idx.json')), MEM = new Map(), OBJ = new Map();
let fd = null, MISSES = 0; export const REQ = new Map();
export const keyOf = name => {
  if (!KEYS[name]) { const r = spawnSync(FBCORE, ['--serve'], { input: JSON.stringify({ op: 'story_key', name }) + '\n', encoding: 'utf8', maxBuffer: 1 << 20 }); const o = JSON.parse(r.stdout); if (!o.sk) throw new Error('story_key failed for ' + name); KEYS[name] = { sk: o.sk, pk: o.pk }; }
  if (!OBJ.has(name)) OBJ.set(name, createPrivateKey({ key: Buffer.concat([PKCS8, Buffer.from(KEYS[name].sk, 'hex')]), format: 'der', type: 'pkcs8' }));
  return { pub: SCHEME + KEYS[name].pk, priv: OBJ.get(name) };
};
// The yeses already in conformance/worlds are the first source after the cache: a build that needs the yes of (name, message) takes one that is there and verifies,
// so a fresh checkout builds its tests without signing. (A file also holds forged yeses of the same pair; only one that verifies is taken.)
const SPKI = Buffer.from('3030300b0609608648016503040314032100', 'hex'), WDIR = join(HERE, '../../conformance/worlds');
let PRIOR = null;
const prior = () => { if (PRIOR) return PRIOR; PRIOR = new Map(); if (!existsSync(WDIR)) return PRIOR;
  const add = (key, msg, sig) => { if (typeof sig === 'string' && sig.length === 2 * SIG_BYTES) { const k = key + '\n' + msg; (PRIOR.get(k) ?? PRIOR.set(k, []).get(k)).push(sig); } };
  for (const f of readdirSync(WDIR).filter(f => f.endsWith('.json'))) for (const b of JSON.parse(readFileSync(join(WDIR, f), 'utf8')).pool) { if (typeof b !== 'string' || !b.includes('"signature"')) continue;
    let o; try { o = JSON.parse(b); } catch { continue; } if (o && typeof o === 'object' && o.type === 'yes' && typeof o.root === 'string' && Number.isInteger(o.count)) add(o.key, canonMsg(o.root, o.count), o.signature); }   // a yes block; only one that verifies is taken
  return PRIOR; };
const canonMsg = (root, count) => `{"count":${count},"root":${JSON.stringify(root)},"yes":true}`;   // the yes message of the page
const fromFiles = (name, msg) => { const pk = KEYS[name]?.pk ?? (keyOf(name), KEYS[name].pk), pub = SCHEME + pk; let pubObj;
  for (const sig of prior().get(pub + '\n' + msg.toString()) ?? []) { pubObj ??= createPublicKey({ key: Buffer.concat([SPKI, Buffer.from(pk, 'hex')]), format: 'der', type: 'spki' }); if (verify(null, msg, { key: pubObj, context: CTX }, Buffer.from(sig, 'hex'))) return sig; }
  return undefined; };
export const signFresh = (name, msg, context = CTX) => sign(null, msg, { key: keyOf(name).priv, context }).toString('hex');
export const sigOf = (name, msg) => {   // msg: the bytes of {"count":N,"root":..,"yes":true}; a yes is kept by (name, message text)
  const k = name + '\n' + msg.toString(); if (MEM.has(k)) return MEM.get(k);
  let hex;
  if (process.env.FBNOSIGN) hex = '0'.repeat(2 * SIG_BYTES);   // a build that asks no reader needs no real yes
  else if (IDX[k] === undefined && process.env.FBCOLLECT) { REQ.set(k, [name, msg.toString()]); hex = '0'.repeat(2 * SIG_BYTES); }   // not kept yet: a dummy now, and signed by warm.mjs
  else if (IDX[k] !== undefined) { fd ??= openSync(join(DIR, 'sigs.bin'), 'r'); const b = Buffer.alloc(SIG_BYTES); readSync(fd, b, 0, SIG_BYTES, IDX[k]); hex = b.toString('hex'); }
  else { hex = process.env.FBNOPRIOR ? undefined : fromFiles(name, msg); if (hex === undefined) { hex = signFresh(name, msg); MISSES++; } }
  MEM.set(k, hex); return hex;
};
export const cacheState = () => ({ KEYS, IDX, DIR });
if (process.env.FBCOLLECT) process.on('exit', () => writeFileSync(process.env.FBCOLLECT, JSON.stringify([...REQ.values()])));

if (process.env.FBSTATS) process.on('exit', () => console.error('keysig: signed on a miss', MISSES, 'yeses'));
