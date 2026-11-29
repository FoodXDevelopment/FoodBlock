// One door for the four engines. Each engine speaks the answer shapes of core.md natively; the adapter only fits the
// calls together: view(blocks) -> { move(id), promise(id, bound), ids(), refused }. A move has no bound: whatever a caller passes as a second argument of move is dropped here. It changes no answer.
import { makeReader as make1, getOps as ops1, slhVerify as slhVerify1 } from './engine1.mjs';
import { makeReader as make2, getOps as ops2, slhVerify as slhVerify2 } from './engine2.mjs';
import { RUST } from './rust-adapter.mjs';

// A block is bytes or the text of one; a Buffer goes in as it is, so bytes that are not UTF-8 can be tried.
const bytes = b => typeof b === 'string' ? b : b instanceof Uint8Array ? Buffer.from(b) : b;   // anything else (an object, null, a number) goes in as it is: the page refuses it
const native = (make, name, opsf, verify) => ({ name, ops: opsf, verify, view: (blocks) => { const r = make(Array.isArray(blocks) ? blocks.map(bytes) : blocks); return { move: i => r.move(i), promise: (i, b) => r.promise(i, b), ids: () => r.ids(), refused: r.refused }; } });
const noBound = E => ({ ...E, view: blocks => { const v = E.view(blocks); return { move: i => v.move(i), promise: (i, b) => v.promise(i, b), ids: () => v.ids(), get refused() { return v.refused; } }; } });   // move takes no bound, for every engine
const RUSTE = noBound({ ...RUST, view: (blocks) => RUST.view(Array.isArray(blocks) ? blocks.map(bytes) : []) });   // the Rust crate takes an iterator, so "not an array" is the wrapper's: no blocks
// FBNOWASM=1 leaves the package out (the mutation audit breaks the two JS checkers and needs no build). FBCOLLECT runs one engine: answers mean nothing then.
const WASM = process.env.FBNOWASM ? null : (await import('./wasm-adapter.mjs')).WASM;
const ALL = [
  native(make1, 'engine1', ops1, (key, sig, msg) => slhVerify1(key, sig, msg)),
  native(make2, 'engine2', ops2, (key, sig, msg) => slhVerify2(key, sig, msg)),
  RUSTE,
  ...(WASM ? [noBound(WASM)] : []),
];
export const ENGINES = process.env.FBCOLLECT ? ALL.slice(0, 1) : ALL;
