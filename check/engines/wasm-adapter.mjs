// The WebAssembly package (bindings/js/) as a fourth engine. It is the very thing users import: makeReader, verify and effect, called with the blocks as given.
// The page's reader has no ids(); the checkers want a list of ids to ask about, so those come from engine1. An id engine1 reads and the package does not
// shows up as a different answer ("missing"), so nothing is hidden by borrowing the list.
// The checkers make millions of readers without ever yielding to the event loop, so the garbage collector never gets to let go of the WebAssembly memory.
// This adapter keeps the newest few readers and frees the older ones; a view whose reader was freed makes it again from the blocks it was given.
import { makeReader, verify, effect } from '../../bindings/js/index.js';
import { makeReader as make1 } from './engine1.mjs';

const LIVE = new Set(), KEEP = 6;
const view = blocks => {
  const snap = Array.isArray(blocks) ? Array.from(blocks) : blocks, st = { r: makeReader(blocks) }, refused = st.r.refused;
  const use = () => {
    st.r ??= makeReader(snap); LIVE.delete(st); LIVE.add(st);
    for (const old of LIVE) { if (LIVE.size <= KEEP) break; LIVE.delete(old); old.r.free(); old.r = null; }
    return st.r;
  };
  use();
  return { move: i => use().move(i), promise: (i, b) => use().promise(i, b), ids: () => make1(blocks).ids(), refused, effect: (move, mine) => effect(move, snap, mine) };
};
export const WASM = { name: 'wasm', ops: null, verify, effect, view };
