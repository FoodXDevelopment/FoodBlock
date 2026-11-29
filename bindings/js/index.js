// Node: load the WebAssembly beside this file.
import { readFileSync } from 'node:fs';
import { initSync } from './pkg/foodblock.js';
initSync({ module: readFileSync(new URL('./pkg/foodblock_bg.wasm', import.meta.url)) });
export * from './wrap.js';
