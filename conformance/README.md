# Conformance

What every reader of `core.md` must answer. This folder is data only, so a reader in any language can use it. Nothing here needs a key, a signer, a clock or a network: the blocks are already signed.

```
signatures.json      the 28 signature cases of the page's signature rule: { base, cases: [{ n, key, signature, message (hex), expect }] }
worlds/*.json        the worlds: blocks and questions, with the answer every reader gives
effects.json         the cases of effect(move, blocks, mine): blocks, the move's bytes, mine, and the exact answer
```

## A world file

One file holds a list of worlds, written once as JSON.

```json
{ "about": "...", "pool": [ "<block text>", { "hex": "<bytes>" } ], "worlds": [ ... ] }
```

- `pool` holds every distinct block of the file once. A block is its text, or `{"hex": "..."}` when it is bytes (a block that is not valid UTF-8). A signature is 15,712 hex characters, so a block that many worlds share is stored once.
- A world is `{ "name", "why", "blocks", "refused", "questions" }`.
  - `name` and `why` say what the world is for, in one line.
  - `blocks` is the list of blocks as places in `pool` (`0` is `pool[0]`), in the order the reader is given them. A reader is given the blocks as an array of texts and byte arrays.
  - `refused` is the number the reader must report as `refused` (blocks it refused), when it is present.
  - `questions` is a list of `{ "move": id, "expect": answer }` or `{ "promise": id, "bound": n, "expect": answer }`. A move question has no bound: `move(id)` judges that move alone. A promise question keeps its bound. `expect` is exactly the answer shape of the reader section of `core.md`: the same field names, the same values, lists in the page's order. Key order in an object does not matter.

## Run your own reader against it

0. The reader's entry points are the page's, whatever a language calls them (the JavaScript package uses these names): `makeReader(blocks)`, which gives `move(id)`, `promise(id, bound)` and `refused`; `verify(key, signature, message)`; and `effect(move, blocks, mine)`.
1. Read every file in `worlds/`. For each world, give your reader its blocks in order (`makeReader(blocks)` in the JavaScript package; any call that takes the blocks and returns something to ask). A pool entry that is a JSON string is a block of text, passed as that text (its UTF-8 bytes); a pool entry `{"hex": "..."}` is a block of bytes, passed as the bytes the hex spells (in JavaScript a `Uint8Array`, never a string). A language whose reader takes only bytes passes the UTF-8 bytes of the text. A `bound` is always a JSON number, passed as a whole number. A world with no `refused` has no check of it.
2. For each question, call `move(id)` or `promise(id, bound)` and compare the answer with `expect` (deep equality, object key order free). Compare `refused` when the world has it.
2b. Read `effects.json` (below) and compare each case. Every case is `effect(move, blocks, mine)` with a `mine` of the shape `{keys, holders}`; `effect` fails, with no answer, for a case marked `fails`.
3. Read `signatures.json`. For each case, `verify(key, signature, message)` must return `expect`. `message` is hex. Every signature is made with the context string `foodblock`.
4. A reader built from `core.md` alone passes every question. If it does not, the page has a gap or the reader has a bug; open an issue with the world's `name`.

`node check/run/worlds.mjs` does steps 1 and 2 for the four readers of this repository (the checkers engine1 and engine2, the Rust bin and the WebAssembly package); `node check/run/effects.mjs` does step 2b for the same four; `node check/run/signatures.mjs` does step 3. The gate runs all three.

## The files

| File | What it holds |
|---|---|
| `effects.json` (next to `worlds/`, not in it) | The cases of `effect`: `{ about, pool, cases }`. `pool` is as in a world file. A case is `{ name, why, blocks, move, mine, expect }` (or `fails: true` in place of `expect`): `blocks` are places in `pool`, `move` is the place of the move's bytes (unsigned; a block text or `{hex}`), `mine` is exactly the value given to `effect`, and `expect` is the answer, compared by deep equality with key order free. It holds bait worlds (a counterparty names her, or hides a branch in a holder list: the bait never appears in `arrives`), a maker that is given but unreadable, `alone` for each kind of key, a malformed `mine`, and bytes that are no move. |
| `stories.json` | The twelve stories of the page, extracted from its text. The gate fails if the file is not what the page says. |
| `story-steps.json` | The stories built step by step, with the answer after each step. |
| `attacks.json` | Attacks on the rules: forgeries, swaps, laundered receipts, fences that fail closed, framing, junk yes blocks. |
| `limits.json` | Limits and exact spellings: 2^31, depth, the one block limit, digits, decimals, sorting by bytes, Merkle proofs, the bound and the walk. |
| `fences.json` | `from`, holder ways, `to` fences (and `none`), merges, rule 5 (the issuer, unit and terms of every take) and rule 6. |
| `facts.json` | Facts (a key's yes to an id, normally a reading's), cites (plain pointers) and readings. |
| `keys.json` | Yeses, the key spelling, the context, forged and doubled yeses, yes blocks that come before their move. |
| `bytes.json` | Blocks that are refused: BOM, bad UTF-8, a block too long or too deep, not an object, another block type, wrong spellings; and `null` (never canonical). |
| `food.json` | Worlds of a food economy (a recall, a deposit, a co-op, a lab's reading). |

## Checked outside the world files

A JSON file cannot hold a call that throws, an id or a bound that is not the right kind of value, a block that is not text or bytes, or a count of operations. These stay as small tests in `check/`, and every engine runs them (`check/props/props.mjs`; the list is `check/tests/runner-tests.json`). Most are the JavaScript binding's own rules, which are in `bindings/js/README.md` and not on the page:

- a bound that is not a whole number of at least 1 is no question and gets no answer (the page); each binding says how it fails. JavaScript throws a `RangeError`, before the id is read (`promise` only: `move(id)` takes no bound). A Rust caller gets `None`, in any other language an error or an empty result of that language's kind, never an answer;
- an id that is not text names nothing: `move(id)` answers "missing" and `promise` "no such promise";
- `makeReader` called with something that is not an array is no blocks; the array is read once; bytes are a `Uint8Array`; a hole in the blocks is a refused block, and so is a block that is neither bytes nor text, and it is counted;
- text with a unpaired surrogate is refused, never repaired, whether it comes as a string or as bytes. A JSON file cannot hold one. A language whose strings are UTF-16 (JavaScript, Java) passes the string; a language whose strings are UTF-8 (Rust, Go, Python's `str` with no escapes) cannot make one, so it passes the three bytes `ED A0 80` (the surrogate U+D800 written as UTF-8) as a block of bytes: they are not UTF-8, so the block is refused and counted;
- `verify` called with a key, a signature or a message that is not of the right kind opens nothing;
- timing and work: time and counted operations stay linear in the bytes read (junk yeses, repeated bad signatures, chains, diamonds, fences, facts, merges);
- properties over random worlds: monotonicity (fewer blocks or a lower bound never give more), determinism, conservation in exact amounts, rejection of mutated blocks.

Random worlds, the differential test between the four readers, the fuzzer and the mutation audit generate their worlds on the fly in `check/` and may use a local cache of signed yeses (`check/cache`, not in git).

## The signature cases

`signatures.json` is `{ base, cases }`. `base` holds two keys `K1` and `K2`, an `id`, its `root` (the leaf of the id, SHA-256 of the byte 00 and the id's 64 ASCII bytes) and four signatures `S1` to `S4`, each written in full. `M1` is the canonical bytes of `{"count":1,"root":"<root>","yes":true}`, the message of a single yes to that id, and `M0` is the empty message. `S1` and `S2` are two signatures of `K1` over `M1` (they differ because signing is randomized), `S3` is `K2`'s over `M0`, all with the context string `foodblock`. `S4` is `K1`'s signature of `M1` with the empty context, so it is no yes. Each case is `key signature message expect`, each of the first three one of those, edited. After a name: `^n` flips bit `n` of its bytes (bit `n` is `1 << (n % 8)` of byte `n >> 3`, of the 32 key bytes, the 7,856 signature bytes or the message bytes), `-` drops its last byte, `+` appends the byte 00, `U` writes its hex in capitals, `G` makes its first hex digit `g` (for a key, the hex after the tag), `!` drops the scheme tag, and `~tag` writes another tag in its place. `E` is the empty text. `T` is true and `F` is false. The cases are, in order: 1 to 3 open; 4 to 6 a flipped bit of the signature, first, middle and last; 7 and 8 of the key; 9 and 10 of the message; 11 another key; 12 a signature made with the empty context; 13 the wrong key for the empty message and 14 the wrong message; 15 and 16 a signature one byte short and one byte long; 17 an empty signature; 18 and 19 a signature that is not lowercase hex; 20 and 21 a key of 31 and 33 bytes; 22 a key in capitals, 23 a key with no tag and 24 a key that is not hex; 25 to 27 an unknown or other tag; 28 an empty key. The file holds each case already expanded (`key`, `signature` and `message` as the texts to give `verify`).

## Making and checking the files

`node check/record/record.mjs` writes the world files, `node check/record/record-effects.mjs` writes `effects.json` and `node check/record/slh-gen.mjs` writes `signatures.json`. The first runs the source worlds in `check/sources` on engine1 and records every question with the answer, and extracts the twelve stories from `core.md` (a move question is written `{ move, expect }`). The yeses are signed once with the keys the page's key rule gives each name (the name's SHA-256 is the seed), so a rebuild is reproducible apart from the signatures (made with the context `foodblock`), which are randomized: an existing signature that verifies is reused, a new one is written once, and the gate only verifies.

## Words (a writer convention)

A move's `says` is the SHA-256 of her words, any bytes. A hash of short words can be guessed, so the JavaScript writer puts 32 random bytes before the words by default and returns the exact bytes (`wordsBytes`); `openWords` splits them as `{salt, content}`. The core never sees the words and no world depends on this.
