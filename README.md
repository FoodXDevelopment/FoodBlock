# FoodBlock 2.0

[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/15657/badge)](https://www.bestpractices.dev/projects/15657)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/FoodXDevelopment/FoodBlock/badge)](https://scorecard.dev/viewer/?uri=github.com/FoodXDevelopment/FoodBlock)

FoodBlock is a small language for promises between strangers. It has no boss, no server and no food words. Everything else is data.

The page is [`core.md`](core.md). It is the only truth. A reader can be built from that page alone, and where two readers built from it differ, the page has a gap.

## The idea

- **One shape: a promise.** *If this happens, this of mine becomes yours, and this person settles it.* A promise has an amount, an issuer, terms (the ways it can move, fixed for its life) and a holder (whose list may move it next).
- **Moves and yeses.** A move uses up promises and makes new ones. A block is a move or a yes, nothing else. A yes is a key's signature on one root of many move ids (one move's id is a root of one). Anyone may write a move. Writing binds nobody. Only a signed yes does.
- **Three laws.**
  1. *Her word only.* A promise binds its signer to what it says and no more. No later yes makes it more, and no move takes out more than went in. A promise taken twice names every key that said yes to two takers through ways shown for it.
  2. *Named yes.* Every "if" and every "this person settles it" is the yes of keys someone named ahead. It is never a date, a missing block or "the latest".
  3. *Bounded checking.* A check reads only the blocks it is given and stops at the reader's bound. Fewer blocks give less, never something different.
- **The answer ladder.** A reader answers about a move (`missing`, `breaks`, `lacks makers`, `lacks yeses`, `stands`) and about a promise (`incomplete`, `no taker`, `taken`, `taken twice`).
- **Quantum-safe signatures only.** The yes is SLH-DSA-SHA2-128s (FIPS 205), signed with the context string `foodblock`. There is no other scheme: a new scheme or hash is a new block type.
- **One assumption: the hash** (SHA-256). A later upgrade is a new block type. The protocol has no transport, storage, clock, dictionary or default judge.

The core is 1,428 words. `gate.json` holds that number, and the gate fails if the core grows.

## A small example

From story 1 of the page, shortened (the page's moves also take two £10 promises). Leila bakes for Amara, and Jo is the judge. Leila and Amara make a £105 promise whose holder list lets Jo's ruling go to Amara only (`to[@amara,none]`: Jo may send it to Amara only, or let it end):

```
E1 = {leila+amara/2 | jo/1 to[@amara,none]}
m1 yes leila amara
  make p105 105 issuer @leila holder E1 terms ALONE
= stands
```

Jo's ruling sends £84 to Leila by mistake. The fence forbids it, so the move breaks rule 6:

```
m2 yes jo
  take p105 t0 h1
  make a84 84 from p105 holder @leila
= breaks 6
```

Jo's later ruling sends it to Amara. It stands, and the promise is taken by that move:

```
m4 yes jo
  take p105 t0 h1
  make a84 84 from p105 holder @amara
= stands
? p105 = taken by m4
```

## Use it from JavaScript

```sh
npm install foodblock
```

Read blocks. `move` judges that move alone, with no bound and nothing of its history; `promise` is the check of history, to a bound:

```js
import { makeReader, verify, effect } from 'foodblock';

const reader = makeReader(blocks);       // blocks: an array of Uint8Array or string
reader.move(moveId);                     // { answer: 'stands' }: this move alone, no bound
reader.promise(promiseId, 50);           // { rung: 'taken', takers: [...], conflicts: [] }
reader.refused;                          // how many blocks were refused
verify(key, signature, messageBytes);    // true or false
effect(moveBytes, blocks, { keys: myKeys, holders: myLists });   // what a draft move takes from me and gives me, as arithmetic
```

Write them. A tiny writer makes keys, promises and moves and signs yeses; it has no wallet, no policy, no storage and no transport. This example is run by the gate.

<!-- example -->
```js
import { keygen, makePromise, makeMove, sign, makeReader } from 'foodblock';

const leila = keygen(), amara = keygen();                     // { key, secretKey }, from secure randomness
// Leila promises Amara £105. Only its holder may move it on (the way `{ holder: 1 }`).
const made = makeMove({ makes: [makePromise({ value: '105', unit: 'GBP', issuer: leila.key, holder: amara.key, terms: { holder: 1 } })] });
const [pound] = made.makes;                                   // the promise, now with its id
// Amara takes it and makes it again, held by Leila.
const taken = makeMove({ takes: [pound], makes: [makePromise({ from: [pound], holder: leila.key })] });

const blocks = [made.block, taken.block,                      // a move and a yes are separate blocks
  await sign(leila.secretKey, made.id),                       // Leila's yes makes the promise
  await sign(amara.secretKey, taken.id)];                     // Amara's yes moves it
const reader = makeReader(blocks);
// Judge by the promise, never by a move's own answer: a move that stands says nothing of its history.
console.log(reader.promise(pound.id, 10).rung);               // taken
```

The second argument of `promise` is the bound: a whole number of at least 1. `move` has none. The answers have the shapes the page gives, and `index.d.ts` types them. The package is the Rust core compiled to WebAssembly. The reader has no logic in the package, and the writer helpers only put pieces where the page names them. How JavaScript values become blocks and answers (arrays, `Uint8Array`, `RangeError`) is that binding's rule: see [`bindings/js/README.md`](bindings/js/README.md).

## What is in this repository

| Path | What |
|---|---|
| `core.md` | The page: core, exact bytes, answer shapes, twelve stories. |
| `conformance/` | What every reader must answer, as data only: `worlds/*.json` (blocks, already signed, and questions with the exact answers), `signatures.json` (the 28 signature cases) and `effects.json` (the cases of `effect`). Any language can read it. |
| `core/` | `foodblock-core`: the reader in plain safe Rust, and the `fbcore` command line. |
| `bindings/wasm/` | The WebAssembly wrapper. It only marshals values. |
| `bindings/js/` | The npm package `foodblock`: the reader and a tiny writer. |
| `check/` | Never shipped: how we hunt bugs. `engines/` (engine1 and engine2, two readers written from the page apart from each other, and the doors that put all four readers behind one call), `run/` (what the gate runs against `conformance/`), `tests/` (the writer, the hand-built `effect` worlds, the README example, and the tests no JSON world can hold), `record/` (writes `conformance/` and the signature cases), `lib/` (the builders they share), `sources/` (the JavaScript that defines the attack and edge worlds), `props/`, `diff/`, `fuzz/`, `mutants/`, `lean/` (the Lean model as a fifth reader) and `cache/` (signed yeses for the random tests, not in git). |
| `proofs/` | The three laws and blame, machine-checked in Lean 4, about a model of the core that also runs as a fifth reader. |
| `gate`, `gate.json` | The one command that decides whether a change is done. |

## Run the gate

You need Rust (with the `wasm32-unknown-unknown` target), `wasm-pack`, Lean 4 (`lake`, from [elan](https://github.com/leanprover/elan)) and Node 24 or later (`node:crypto` signs and verifies SLH-DSA from Node 24.7). The gate fails without Lean.

```sh
./gate --ci     # the world files on all four readers: no cache, no signing (what CI runs)
./gate          # quick: --ci, then a few random worlds
./gate --full   # all random worlds (long)
```

The gate checks the core's word count, builds Rust and WebAssembly, runs `cargo test` (with no features and with the command line) and `cargo package`, the 28 signature cases, that `conformance/worlds/stories.json` is what the page says, the README's example, and then every question of every world file and every case of `conformance/effects.json` on engine1, engine2, the Rust binary and the WebAssembly package: each must give exactly the answer in the file. Then it runs the tests no JSON file can hold, checks the contents of the npm package, builds the Lean proofs and asks the Lean model the stories and a sample of the worlds. The quick and full modes add the properties over random worlds and one differential test, where the four readers read the same worlds and must give the same answer to every question.

The random worlds use a cache of signed yeses (about 80 MB, `check/cache`, not in git; a quick gate with no cache signs 20 worlds of each bank first, and `check/record/warm.mjs` builds the whole cache). The world files need no cache.

## Licence

Public domain (CC0 1.0). See [`LICENSE`](LICENSE). Version 1.x history is in git.
