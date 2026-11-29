# foodblock (JavaScript)

The FoodBlock 2.0 reader and a tiny writer, from the one Rust core compiled to WebAssembly. The protocol is one page, [`core.md`](https://github.com/FoodXDevelopment/FoodBlock/blob/main/core.md). The reader has no logic in this package: it hands JavaScript values to the core and gives its answers back as plain objects. The writer helpers (the one-key way, the holder show, the carried amount, the salt of her words, the native signer) only put pieces where the page names them.

```sh
npm install foodblock
```

The reader runs on Node 20 and later and in browsers. `sign()` uses Node's own SLH-DSA where it has one (Node 24.7 or later) and the WebAssembly signer anywhere else, so it works on Node 20 too, more slowly.

## The reader

```js
import { makeReader, verify, effect } from 'foodblock';

const reader = makeReader(blocks);       // blocks: an array of Uint8Array or string
reader.move(moveId);                     // { answer: 'stands' }: the move alone, no bound
reader.promise(promiseId, 50);           // { rung: 'taken', takers: [...], conflicts: [] }
reader.refused;                          // how many blocks were refused
verify(key, signature, messageBytes);    // true or false
effect(moveBytes, blocks, mine);         // { move, says?, leaves, arrives, owes, others, ways }: what a signer reads before she signs; mine is { keys, holders }
```

## The writer

`keygen()` makes a key pair from secure randomness (FIPS 205 key generation). `makePromise(...)` and `makeMove(...)` put the pieces of a move where the page names them and give back its canonical bytes and id; a fresh promise carries its `show` inline, and `says` is the hash of her words. `makeMove` reads its own block with the reader first and throws if the reader would refuse it or the move breaks rule 1. `sign(secretKey, ids)` (async) gives one yes block over a move id or a list of ids, under one signature (a block holds about 80 ids; more throws). It signs with Node's own SLH-DSA (`node:crypto`, OpenSSL, the context `foodblock`) whenever that is available, and with the WebAssembly signer (the Rust `slh-dsa` crate) only where it is not (browsers); `sign(secretKey, ids, { native: false })` forces the WebAssembly one. The yes has the same shape either way, and both verify on every reader. The core makes the message to sign and the block around the signature; only the signature itself comes from OpenSSL. `saysHash(bytes)` is the SHA-256 of her words, as 64 hex. `accountable(terms)` lists the keys every double take of a promise with those terms names. There is no wallet, no policy, no storage and no transport. Types are in `index.d.ts`.

```js
const bea = keygen();
const hold = { keys: { [bea.key]: 1 }, reach: 1 };                  // a way; `holder`, `facts`, `to` as the page has them
const p = makePromise({ value: '5', unit: 'GBP', issuer: bea.key, holder: bea.key, terms: hold });
const m = makeMove({ makes: [p], says: saysHash(new TextEncoder().encode('five pounds of flour')) });
const yes = await sign(bea.secretKey, [m.id]);
makeReader([m.block, yes]).move(m.id);                              // { answer: 'stands' }
const next = makeMove({ takes: [p], makes: [makePromise({ from: [p], holder: bea.key })] });
effect(next.block, [m.block, yes], { keys: [bea.key], holders: [] });                       // what that move takes from her and gives her
```

Words and `says`. A hash of short words can be guessed ("2 loaves"), so by writer convention (not a core rule) `makeMove({ words })` makes the words bytes as 32 bytes of secure randomness followed by the text (UTF-8) or bytes you give, sets `says` to their SHA-256 and returns the exact bytes as `wordsBytes`. Keep them and hand them on beside the move: whoever needs the words needs those bytes. `openWords(wordsBytes)` gives `{ salt, content }`, so any app strips the salt the same way. `makeMove({ words, salt: false })` leaves the salt off. Facts are unaffected: they are a key's yes to an id.

The page's stories derive keys from names, for testing only. A key from `keygen()` is the only kind to use.

## This binding's rules

The page says what a reader is given and what it answers in language-neutral words. How JavaScript hands blocks and values over is this binding's own rule:

- `makeReader(blocks)`: `blocks` must be an array (`Array.isArray`: a subclass of `Array` too); anything else is no blocks (`refused` is 0), never an error. The array is read once, when `makeReader` is called: changing it later changes nothing. A hole in it (a sparse array) reads as `undefined`, which is a refused block. An array that claims more than 2^24 places is not walked: every place is counted as refused.
- A block is bytes or text. Bytes are a value for which `instanceof Uint8Array` holds in this realm (a subclass and a `Buffer` count; an array from another realm does not; an `ArrayBuffer`, a `DataView` or any other typed array is not bytes). Text is a string, read as its UTF-8. Text with a unpaired surrogate is refused, never repaired, whether it comes as a string or as bytes. Anything else (an object, a number, `null`, `undefined`) is a refused block: it is counted in `refused`, never an error.
- `move(id)` takes no bound. `promise(id, bound)` (the page: a bound that is not a whole number of at least 1 is no question and gets no answer; this binding throws): `bound` must be a number or a `BigInt` that is a whole number of at least 1, of any size (`1n` and `2n ** 70n` are bounds). For anything else (0, a negative, a fraction, `NaN`, infinity, text, `null`, `undefined`, an array, a `BigInt` of 0 or less, a `Number` object) `promise` throws a `RangeError` before it reads anything. A bound is judged before the `id`. An `id` that is not a string is not spelt as an id: `move` answers "missing" and `promise` "no such promise".
- `verify(key, signature, message)`: `key` and `signature` are strings and `message` is a `Uint8Array` (a `Buffer` included). Anything else opens nothing: it answers `false`.
- The reader's memory is let go when the garbage collector runs. Call `reader.free()` (or use `using`) if you make many readers in a loop that never yields to the event loop. A freed reader cannot be asked again.
- `effect(move, blocks, mine)`: `move` is a block as `makeReader` takes one (bytes or text), `blocks` an array as for `makeReader`, `mine` is the object `{ keys, holders }`: `keys` an array of key texts and `holders` an array of `{ ways, root }` lists she knows to be hers. A `mine` that is not an object, a member that is not an array, a key that is not a string and a list that is not exactly `{ ways, root }` (`ways` a whole number, `root` a string) name nothing. It throws an `Error` when `move` is not a move of the page's shape. It returns a plain object.
- The writer takes plain values: a number must be a whole number within 2^53, text must be well formed, `undefined` members are left out, and there is no `null`. All bytes are lowercase hex wherever the page says hex.
