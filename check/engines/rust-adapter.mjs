// The Rust engine as one more engine for diff.mjs. It speaks the page's answer shapes natively (fbcore --serve);
// this adapter only carries the calls over a pipe and makes them synchronous, as the other engines are. It changes no answer.
// A worker thread owns the child process; the main thread blocks on Atomics.wait for each reply.
import { Worker, MessageChannel, receiveMessageOnPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const BIN = process.env.FBCORE ?? path.join(here, '../../target/release/fbcore');

const WORKER = `
const { workerData, parentPort } = require('node:worker_threads');
const { spawn } = require('node:child_process');
const { sab, port, bin } = workerData; const flag = new Int32Array(sab);
const child = spawn(bin, ['--serve'], { stdio: ['pipe', 'pipe', 'inherit'] });
let buf = '';
child.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); port.postMessage(line); Atomics.store(flag, 0, 1); Atomics.notify(flag, 0); } });
child.on('exit', c => { port.postMessage(JSON.stringify({ error: 'child exited ' + c })); Atomics.store(flag, 0, 1); Atomics.notify(flag, 0); });
port.on('message', line => child.stdin.write(line + '\\n'));
`;

let chan = null;
function start() {
  const sab = new SharedArrayBuffer(4), { port1, port2 } = new MessageChannel();
  const w = new Worker(WORKER, { eval: true, workerData: { sab, port: port2, bin: BIN }, transferList: [port2] });
  w.unref(); chan = { flag: new Int32Array(sab), port: port1, w };
}
function call(obj) {
  if (!chan) start();
  Atomics.store(chan.flag, 0, 0);
  chan.port.postMessage(JSON.stringify(obj));
  Atomics.wait(chan.flag, 0, 0);
  const m = receiveMessageOnPort(chan.port);
  if (!m) throw new Error('fbcore gave no reply');
  return JSON.parse(m.message);
}

// A block is text or bytes. Text with a unpaired surrogate is not well formed and is refused by the engine ({ill}), never repaired.
const block = b => typeof b === 'string' ? (b.isWellFormed() ? b : { ill: true }) : b instanceof Uint8Array ? { hex: Buffer.from(b).toString('hex') } : { ill: true };   // anything else is a refused block

export const RUST = {
  name: 'rust', ops: null,
  verify: (key, sig, msg) => msg instanceof Uint8Array && call({ op: 'verify', key, signature: sig, message: Buffer.from(msg).toString('hex') }).ok === true,
  // effect(move, blocks, mine): pure; the move is bytes or text. Fails (throws) when the bytes are not a move of the page's shape.
  effect: (move, blocks, mine) => {
    const r = call({ op: 'effect', move: block(move), blocks: blocks.map(block), mine });
    if (r.error) throw new Error('fbcore: ' + r.error);
    return r.answer;
  },
  // view(blocks) -> { move(id), promise(id, bound), ids(), refused, effect(move, mine) }. A move takes no bound; an extra argument to `move` is ignored.
  view: (blocks) => {
    const w = call({ op: 'world', blocks: blocks.map(block) });
    if (w.error) throw new Error('fbcore: ' + w.error);
    const ask = (op, id, bound) => {
      const r = call({ op, world: w.world, id: typeof id === 'bigint' ? null : id, bound: typeof bound === 'bigint' ? (bound >= 1n ? Number(bound) : null) : bound instanceof Number ? null : bound });   // JSON has no BigInt: one of 1 or more is sent as a number (as large as it is), one of 0 or less is no bound; an id that is a BigInt is no id
      if (r.error === 'bound') throw new RangeError('bound is a whole number of at least 1');
      if (r.error) throw new Error('fbcore: ' + r.error);
      return r.answer;
    };
    return { move: (i) => ask('move', i), promise: (i, b) => ask('promise', i, b), ids: () => w.ids, refused: w.refused, effect: (move, mine) => RUST.effect(move, blocks, mine) };
  },
};
