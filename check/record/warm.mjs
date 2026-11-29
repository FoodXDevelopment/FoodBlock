// node check/record/warm.mjs : fills check/cache/ (keys.json, sigs.bin, sigs.idx.json, not in git) with every yes (a name and the message text of {"count":N,"root":..,"yes":true}) the random properties and the random diff ask for. The world files need none.
// ROUNDS (default 8) caps the rounds: the quick gate does two and signs the small rest on the spot. Pass 1 runs the builders with FBCOLLECT set (a yes is a dummy and its (name, id) is recorded, answers are meaningless), pass 2 signs the missing ones with N workers.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync, appendFileSync, statSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { availableParallelism } from 'node:os';
const HERE = dirname(fileURLToPath(import.meta.url)), DIR = process.env.FBCACHE ?? join(HERE, '../cache'), N = +(process.env.WORKERS ?? availableParallelism());
if (isMainThread) {
  mkdirSync(DIR, { recursive: true });
  // A world can depend on an answer, and an answer on a signature, so one pass is not enough: collect, sign what is new, and collect again until nothing is new.
  async function oneRound() {
  const reqFile = join(DIR, 'requests.json'); let all = [];
  const jobs = [['../props/props.mjs'], ['../diff/diff.mjs', process.env.DIFFN ?? '17000']];
  for (const [i, job] of jobs.entries()) { const part = reqFile + '.' + i; const r = spawnSync('node', job, { cwd: HERE, env: { ...process.env, FBCACHE: DIR, FBCOLLECT: part, ENGINES: 'engine1', WORLDS: process.env.WORLDS ?? '600' }, stdio: ['ignore', 'ignore', 'inherit'], maxBuffer: 1 << 28 }); console.log('collected', job.join(' '), 'exit', r.status); if (existsSync(part)) all.push(...JSON.parse(readFileSync(part, 'utf8'))); }
  const { keyOf, cacheState } = await import('../lib/keysig.mjs');
  const idx = existsSync(join(DIR, 'sigs.idx.json')) ? JSON.parse(readFileSync(join(DIR, 'sigs.idx.json'), 'utf8')) : {}; let off = existsSync(join(DIR, 'sigs.bin')) ? statSync(join(DIR, 'sigs.bin')).size : 0;
  const todo = [...new Map(all.map(([n, msg]) => [n + '\n' + msg, [n, msg]])).values()].filter(([n, msg]) => idx[n + '\n' + msg] === undefined);
  const names = [...new Set(todo.map(x => x[0]))]; for (const n of names) keyOf(n);
  const st = cacheState(); writeFileSync(join(DIR, 'keys.json'), JSON.stringify(st.KEYS));
  console.log(`${all.length} requests, ${todo.length} to sign, ${names.length} names, ${N} workers`);
  const chunks = Array.from({ length: N }, (_, i) => todo.filter((_, j) => j % N === i));
  const t0 = Date.now(); let done = 0;
  const results = await Promise.all(chunks.map(c => new Promise((res, rej) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { c, keys: st.KEYS } }); w.on('message', m => { if (m.progress) { done += m.progress; if (done % 500 < 50) process.stdout.write(`\r${done}/${todo.length} ${Math.round((Date.now() - t0) / 1000)}s`); } else res(m); }); w.on('error', rej); })));
  for (const { items, buf } of results) { appendFileSync(join(DIR, 'sigs.bin'), buf); items.forEach((k, i) => { idx[k] = off + i * 7856; }); off += items.length * 7856; }
  writeFileSync(join(DIR, 'sigs.idx.json'), JSON.stringify(idx)); console.log(`\nsigned ${todo.length} in ${Math.round((Date.now() - t0) / 1000)}s; cache holds ${Object.keys(idx).length}`);
    return todo.length;
  }
  for (let round = 1; round <= +(process.env.ROUNDS ?? 8); round++) { const n = await oneRound(); console.log('round', round, 'signed', n); if (!n) break; }
} else {
  const { createPrivateKey, sign } = await import('node:crypto'); const P = Buffer.from('3052020100300b06096086480165030403140440', 'hex'), objs = {}, items = [], bufs = [];
  let n = 0;
  for (const [name, msg] of workerData.c) { objs[name] ??= createPrivateKey({ key: Buffer.concat([P, Buffer.from(workerData.keys[name].sk, 'hex')]), format: 'der', type: 'pkcs8' }); bufs.push(sign(null, Buffer.from(msg), { key: objs[name], context: Buffer.from('foodblock') })); items.push(name + '\n' + msg); if (++n % 50 === 0) parentPort.postMessage({ progress: 50 }); }
  parentPort.postMessage({ items, buf: Buffer.concat(bufs) });
}
