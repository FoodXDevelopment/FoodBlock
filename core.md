# FoodBlock 2.0

A reader can be built from this page alone: the core (the premise, three laws and sections 1 to 6), the exact bytes and the signature, the reader's calls and answers, and twelve stories written as whole worlds with their answers. The 28 signature cases are data, in `conformance/signatures.json`, and the cases of `effect` in `conformance/effects.json`. FoodBlock defines no food vocabulary, and no reader needs any outside file. Where two readers built from this page differ, the page has a gap.

## The core

**Premise, fixed.** Only a signed word binds, and only its signer, never their body. One hands on only what one acquired or was handed. Nothing fills silence. Nobody rules by default, and no middle is privileged.

**The three laws.**

1. **Her word only.** A promise binds its signer, to what it says and no more. No later yes makes it more, and no move takes out more than went in. A promise taken twice names every key that said yes to two takers through ways shown for it.
2. **Named yes.** Every "if", and every "this person settles it", is the yes of keys someone named ahead. It is never a date, a missing block or "the latest". No silence is read, and the core names no key.
3. **Bounded checking.** A check reads only the blocks it is given and stops at the reader's bound. Fewer blocks say less, never otherwise, and no answer says "now". The same blocks and bound give the same answer. More blocks only move an answer up: missing, lacks makers, lacks yeses, stands (and from missing or lacks makers to breaks); incomplete, no taker, taken, taken twice (and from incomplete to no such promise or past the bound).

## 1. The one shape

The one shape is a **promise**: *if this happens, this of mine becomes yours, and this person settles it.* A promise states four things.

- **Amount**: how much, of what. Always more than nothing.
- **Issuer**: whose word it is.
- **Terms**: the ways it can move. They never change while it carries on.
- **Holder**: whose list may move it next.

Issuer, terms and holder are each a list of ways, kept as one hash, so a move shows only the way it uses.

## 2. Ways

A **way** is keys with a weight each, perhaps `holder` and facts, a weight to reach, and a fence. It is met when the weights that said yes reach that weight.

`holder`, a weight, may stand in a way of the terms. It has said yes when a way of the holder's list that the move shows is met.

A **fact** is a key and an id, with a weight, in a way of the terms or holder. It has said yes when that key's yes to that id is among the blocks. Nothing else is read. A fact only adds weight: no way is met unless a key that said yes to this move, or `holder`, counts in it.

A **fence**, `to`, bounds where what a way takes may go: "any", or a list of holder lists, "self" (the take's holder) and "none" (it may end). A way is **open** when `to` is "any", else **fenced**.

## 3. Moves and yeses

A **move** is the only thing the reader reads.

- **Takes**: the promises it spends, each whole, with the way it uses shown and proved.
- **Cites**: ids it points at, plain public pointers. Only their spelling is checked.
- **Makes**: new promises, **fresh** (an open way of its issuer shown) or **carrying on** the takes its `from` names.
- **Says**: the hash of the signer's own words, which travel beside the move. The reader never sees them.

Anyone may write a move; writing binds nobody. A **yes** is a key's signature on one root of many ids (one move's id is a root of one), and is that key's yes to each id it covers. One that does not verify is nothing, and spoils nothing.

A move that takes nothing and makes nothing is a **reading**: its signers cannot deny it, and it moves nothing. One that takes something and makes nothing is no reading.

## 4. When a move stands

A move stands when all of these are true.

1. Its bytes are canonical, within the limits, and as the bytes section says.
2. For each promise it takes, the move that made it is among the blocks read, passes rule 1, and makes that promise.
3. Each promise it takes goes through one way of its terms, shown with its proof.
4. Each fresh promise has an open way of its `issuer`, shown with its proof.
5. Each promise it makes is fresh, or carries on: its `from` names takes of this move and a positive amount drawn from each, its amount is their sum, and no take has more drawn than its amount. It has the issuer, unit and terms of every take it draws from.
6. For each fenced way it uses, in terms or holder, every promise drawn from its take goes to holders on the way's `to` ("self" is the take's holder). Where `to` has no "none", all of the take is drawn, and no promise drawn from it draws from another take.

A way shown but not met lacks yeses, never breaks. A move stands or falls whole.

## 5. What a move binds

- **A key is a thing.** A yes is the word of whoever's key it is, so a tool's yes is its operator's word. It reaches her promise only through a way that names its key.
- **Naming binds nothing.** Being named, as holder or in a way, needs no yes. What is made to her is its makers' word until she uses it.
- **Owe and keep.** A promise has no kind: a debt, or goods held for someone, is the maker's own words, hashed in `says`.
- **Together.** What a promise by many keys reaches is in its terms or a judge's word.
- **Power.** The reader sees keys, never people. Which lists are one person is her own word, in a reading. Power is a key in a way, and no rule takes it back. It ends when a key the way needs stops saying yes, or when the holder and the issuer, if the terms need only them, take it together and make it fresh, with no past.
- **Never the body.** An amount is of goods or of someone's word, never of a person or her work.
- **The record, never the right.** An answer is arithmetic over signed words. Nobody signed it, so it acts on nothing. Who is right is a judge's word, and a ruling is a yes like any other, and orders nothing.
- **Force is named, never called consent.** A yes shows that a key signed, never that she was free. A yes under force is not her word, and she says so in a reading.

## 6. Answers

A reader has blocks. A promise's answer has a bound: the most moves she reads behind it.

**A move**, judged alone. The answer is the first that holds: **missing** (not given or refused, or its id is not 64 lowercase hex); **breaks** rule 1, or 2 (a maker that is given fails it) before any lacks makers; **lacks makers** (makers missing, listed); **breaks** the lowest of rules 3 to 6, all its takes before any yes; **lacks yeses** (ways not met, listed); else **stands**, and for a reading names the keys that said yes. The moves behind its takes are a promise's answer.

**A promise.** If its id is not spelt as a promise id, or its maker is given and either breaks rule 1 or has no such place: "no such promise". A promise that carries on draws from the takes its `from` names. The moves **behind** a promise are its maker, given or not, and, if its maker stands, the moves behind each promise it draws from. A maker that does not stand ends the walk there. If more than the bound lie behind it, counting each move once, the answer is "past the bound" and no more. Else it is one rung:

1. **Incomplete**: a move behind it is missing or does not stand. It lists each once, and no conflict.
2. **No taker**: every move behind it stands, and no move that stands among these blocks takes it. It never says that nobody did.
3. **Taken**: one does, named.
4. **Taken twice**: two or more do, named, with each key that, in at least two takers, is among the `keys` of a way shown for this promise and said yes to that move. It may name none.

Rungs 2 to 4 also list each promise it draws from, at any depth, that was taken twice, with takers and keys the same way. A taker counts when it stands by section 4, whatever lies behind it. A conflict never undoes a move.

## Bytes and crypto (an exact wire spec, not counted in the core)

**Canonical bytes.** A block is bytes, and a reader takes it only if they are exactly the canonical bytes of a value, which are these. UTF-8 text with no space or line break outside a string. An object is `{`, members parted by `,`, then `}`, each member a string key, `:`, a value. Keys are in **byte order**: ascending by their UTF-8 bytes, compared byte by byte, a shorter text before a longer one it begins, so `M/10` comes before `M/2` and `～` before `😀`. No key is written twice. An array is `[`, its values in order parted by `,`, then `]`. A string is `"`, its characters, `"`: `"` is `\"`, `\` is `\\`, U+0008, U+0009, U+000A, U+000C and U+000D are `\b`, `\t`, `\n`, `\f` and `\r`, any other character below U+0020 is `\u00` and two lowercase hex digits, and every other character is written as itself (`/` and U+007F too). Text is well formed: no surrogate code point, in any spelling, and bytes that are not UTF-8 are not canonical. A byte order mark first is not a `{`, so not canonical. A number is a whole number from -9007199254740991 to 9007199254740991 in decimal, with no `+`, no leading zero, no `-0`, no point and no exponent. `true` and `false` are written so. There is no `null`, and any other number and any other spelling are not canonical.

**Blocks.** A block is **refused**, and reads as nothing with no id, unless it is the canonical bytes of an object of at most 65,536 bytes and at most 32 levels, the depth being the most `{` and `[` open at once (a bracket inside a string is no bracket). Every block has this one limit. It is also refused unless it has a `type` that is text: `"move"` is a **move**, `"yes"` is a **yes**, any other text is another block type, which is refused and counted too, and a yes of a wrong shape, the shape below, is refused. A move's id is the SHA-256 of its own canonical bytes, 64 lowercase hex, so no yes changes it. A move of a wrong shape breaks rule 1. A block refused spoils nothing else, so no relay can spoil a move with a bad yes.

**Yeses.** A yes is exactly `{type, key, root, count, moves, signature}`: `key` is non empty text, `signature` is text, `root` is 64 lowercase hex, `count` is a whole number from 1 to 2,147,483,647, the number of move ids under `root`, and `moves` is an object from move ids (64 lowercase hex) to exactly `{index, proof}`, `index` a whole number from 0 to 2,147,483,647 and `proof` an array of 64 lowercase hex texts (`moves` may be empty). The signature is the key's, over the message below. A yes covers an id of `moves` whose `index` is below `count` and whose `proof` opens to `root` by the Merkle rule below, the leaf being the id's 64 ASCII bytes; any other entry of the right shape covers nothing, and an entry of any other shape makes the whole yes refused. A single move's yes is `count` 1, `index` 0, `proof` `[]`, and `root` the leaf of its id. Only the signature binds: `moves` may be cut down or joined with another block of the same `key`, `root`, `count` and `signature`, so a signer batches many moves under one signature. A key has said yes to an id when a yes of that key that verifies covers it. The yeses are pooled by key and id, and a repeat counts once. Signing is randomized, so one key may give an id yeses of different bytes: each is its own block, and the key counts once. A reader verifies each distinct `(key, root, count, signature)` once. A yes that does not verify covers nothing. A yes for an id that is no move's, or is not given, still counts as a fact's, and is kept for when its move arrives.

**Ids.** A promise's id is the move's id, `/`, and its place in `makes` counted from 0, a whole number from 0 to 2,147,483,647 in decimal with no sign and no leading zero. Any other spelling names nothing: asked of a reader it is "no such promise" for a promise and "missing" for a move, and as a `from` key or a take it breaks rule 1. A place past the end of `makes` is "no such promise".

**Keys.** A key is any non empty text. A key says yes only if it is exactly `slh-dsa-sha2-128s:` and 64 lowercase hex, the 32 byte public key of SLH-DSA-SHA2-128s (FIPS 205). Any other key, uppercase hex and a wrong length included, says no yes and does not break rule 1. So a new signature scheme or a new hash is a new block type. No meaning is read from inside a text: `holder` and facts are members of a way, never a text. The whole protocol rests on one assumption, the hash: ids, Merkle roots and the signature all stand on the security of SHA-256.

**The signature.** A reader that is more lenient or stricter reads a different record, so the test is fixed here. A yes verifies only if its key says yes (Keys), the signature is 7,856 bytes in 15,712 lowercase hex, and FIPS 205's slh-verify for SLH-DSA-SHA2-128s accepts it for the message `M` (for a yes, the canonical bytes of `{"count":<count>,"root":"<root>","yes":true}`), pure, with the context string `foodblock` (9 ASCII bytes, `666f6f64626c6f636b`). A signature made with another context, or none, is no yes. Verification never reads how a signature was made, so a randomized signature and any other that verifies are alike.

`conformance/signatures.json` gives 28 cases, each a test of `verify(key, signature, message)`, and a reader must give each its `expect`. `conformance/effects.json` gives the cases of `effect`.

**The move.** Exactly `type` and, each only when it is not empty, `takes`, `cites`, `makes` and `says`; an empty one, or an extra key anywhere in a move, promise, amount, list, way, entry or show, breaks rule 1. `type` is `"move"`. `takes` is an object from promise ids to `{terms: <show>}`, with `holder: <show>` when a way of the holder's list is used (its keys are in the canonical order of the bytes, and each is spelt as a promise id). `cites` is an array of ids, each a move id (64 lowercase hex) or a promise id, in byte order without repeat, so `m/10` comes before `m/2`. `makes` is an array of promises. `says` is 64 lowercase hex, the SHA-256 of the signer's words, which are any bytes and are not in the block. A hash of short or predictable words can be guessed. Wherever this page says a value is text, a number, an array or an object, a value of another type breaks rule 1: nothing is turned into the type wanted.

**Promises.** A promise is exactly `{amount, holder, issuer, terms}` and one of `from` or `show`, never both and never neither. `amount` is exactly `{unit, value}`: `unit` is non empty text, compared byte for byte, and `value` is a decimal above zero with no trailing zero, `^(0\.[0-9]*[1-9]|[1-9][0-9]*(\.[0-9]*[1-9])?)$`, so `0.2` and `1.25` pass and `0.20`, `1.0`, `0`, `0.00`, `00.5` and `1.` do not, of at most 40 digits, every digit counted and only the point not (`0.5` is two). `from` is a non empty object from promise ids to such decimals (the amount drawn from that take, in the unit of the promise), and the limit of 40 digits holds for each of them as for `value`; a promise with `from` carries on. `show` is a show of a way of the promise's `issuer`; a promise with `show` is fresh. Amounts and `from` values are compared and summed as exact numbers. A number has one spelling, so equal numbers are equal text: the page forbids a trailing zero rather than say that `1.20` equals `1.2`.

**Lists.** `issuer`, `terms` and `holder` are each exactly `{ways, root}`. `ways` is the number of ways, from 1 to 2,147,483,647. `root` is 64 lowercase hex, the Merkle root of the canonical bytes of each way, in order, as the next lines say. A list of one way has an empty proof, and its root is its leaf.

**Merkle.** A leaf is the SHA-256 of the byte `00` and then an item's bytes: a way's canonical bytes, or the 64 ASCII bytes of a move id. A node is the SHA-256 of the byte `01`, the left hash and the right hash, 32 bytes each. Neighbours are joined in pairs left to right, and an odd last hash is carried up unchanged. The root is the one hash left, as 64 lowercase hex. A proof for index `i` of `n` items is the sibling hashes from the leaf up, one at each level where the node has a neighbour. To open it, start with the leaf, width `n` and index `i`. While the width is above 1: if `i` is odd, take the next sibling as the left; else if `i + 1` is below the width, take it as the right; else take none. Then `i` becomes `i` halved down and the width halved up. The proof must be used up exactly, and the hash must be the `root`.

**Ways.** Exactly `reach`, `to`, and `keys`, `holder`, `facts`, each only when it is not empty, with `keys` or `holder` present. `keys` maps one or more keys to weights, each key a non empty text. `holder` is a weight, and breaks rule 1 in a way of a holder or an issuer show. `facts` maps ids (move ids, 64 lowercase hex) to a non empty `{key: weight}`, each key a non empty text; it breaks rule 1 in a way of an issuer show. Weights and `reach` are whole numbers from 1 to 2,147,483,647, and the sum of the weights is exact, past 32 bits. `to` is `"any"`, or an array, possibly empty, of entries without repeat (a repeated entry breaks rule 1), each `"self"`, `"none"` or a list `{ways, root}`. A way with `to` "any" is open: its `to` binds nothing. "self" and a list equal to the holder may both stand in one `to`. A way is **met** when the weights of what said yes reach `reach`: a key of `keys` that said yes to this move, `holder` when a way of the holder's list that the move shows is met, and each pair of a fact id and key, when that key has said yes to that id; and at least one of them is a key of `keys` or `holder`, never a fact alone. A fact is counted for each pair, so one key in two facts counts twice.

**Shows.** A **show** is exactly `{index, proof, way}`: `way` is a way, `index` a whole number from 0 to 2,147,483,647, and `proof` an array of 64 lowercase hex texts. Any other shape breaks rule 1. A show whose `index` is not below its list's `ways`, or that does not open to its list's `root`, fails.

**Permanent failures.** A terms or holder show that fails, or a holder show where the terms way has no `holder`, breaks rule 3. A fresh promise's `show` that fails, or whose way is fenced, breaks rule 4. A holder show that is present must open to the promise's `holder.root`, and its way must be met: if it is not, the move lacks yeses. No later yes cures a permanent failure, so it is "breaks", never "lacks". A way whose keys cannot reach its weight is not a permanent failure: the answer is "lacks yeses", and does not judge whether a key will ever sign. A holder show that is absent while the terms way has a `holder` leaves it unsaid, and the way is judged on its other entries. Within one rule number the order of the checks changes no answer. A holder show that is present and not met is listed as `holder:` even when the terms way is met.

**Rules 5 and 6.** Amounts are summed exactly, and units are never mixed. A promise that carries on draws from the takes its `from` names: a key of `from` that is not one of the move's takes breaks rule 5, and so does an amount that is not the sum of its `from`, a take whose unit, `issuer` or `terms` (the lists, by their `ways` and `root`) differ from the promise's or from those of another take it draws from, and a take with more drawn from it by all the promises of the move than its amount. Holder is free. In rule 6, a fenced way is checked on the take it is used on, against every promise that draws from that take and nothing else the move makes: each such holder meets an entry of `to` when its list (`ways` and `root`) equals it, "self" being the holder list of that take, and "none" meeting no holder; where `to` has no `"none"`, the sum drawn from the take must equal its amount, so a take through such a way with nothing drawn from it breaks rule 6, and a promise that draws from the take may name no other take in `from`, or rule 6 is broken. A fence of `["none"]` is met only when nothing is drawn. A fence checks the move's own sums, never what stands behind a take. A fresh promise draws from nothing, so no fence reaches it.

**Readings.** A reading with no yes stands, and its answer has `keys: []`. A reading's keys are those that have said yes to its id, once each. Only a reading names keys: a move that takes or makes something has none.

## The reader and the answer shapes (counted apart, exact)

**The reader.** A reader is made from blocks, a list of byte strings, and gives `move(id)`, `promise(id, bound)` and `refused`. How a host language hands over its blocks is that language's binding, and no part of this page.
- The blocks are read once, when the reader is made. `refused` is a whole number: the number of blocks given that are refused (Blocks above). A repeated block that is read is not refused.
- `move(id)` and `promise(id, bound)` each return an answer of the shapes below. The reader holds nothing between calls and reads only its blocks.
- `move(id)` judges that move alone, by section 4 and its own yeses: it takes no bound and says nothing of the moves behind its takes, so a "stands" is never a verdict on the history. A caller who would lean on a move asks `promise(take, bound)` for each promise it takes, and reads each rung.
- `bound` must be a whole number of at least 1, of any size. Anything else (zero, a negative, a fraction, not a number) is no question: `promise` reads nothing and gets no answer, however a language says so. A bound is judged before the `id`.
- An `id` that is not text is not spelt as an id: `move` answers "missing" and `promise` "no such promise".
- `verify(key, signature, message)` is the signature section's test: `key` and `signature` are texts and `message` is bytes, and it answers true or false. A `key` or `signature` that is not text, or a `message` that is not bytes, answers false.
- `effect(move, blocks, mine)` is pure arithmetic for a signer to read before she signs, and gives the same answer to every signer. `move` is the bytes of a move not yet signed, `blocks` are those the reader would be given, and `mine` is `{keys, holders}`: her keys, and the holder lists `{ways, root}` she knows to be hers. Nothing else is hers: being named binds nobody, so a counterparty may name her anywhere, and a take never makes a list hers. An item of `mine.keys` that is not non empty text, or of `mine.holders` that is not exactly a list `{ways, root}`, names nothing, and so does a `keys`, `holders` or `mine` of another type. `effect` does not judge the move: if its bytes are not a move of the shape above, it fails and returns no answer. It returns `{move, says, leaves, arrives, owes, others, ways}`: `move` is the move's id, 64 lowercase hex, and `says` is its `says` hash, left out when it has none.
  - A take **has me** when a key of `mine.keys` is among the `keys` of its shown terms way or holder way. `leaves` lists each take that has me.
  - `arrives` lists each promise the move makes whose holder list is in `mine.holders`, or is the one way list of a key of `mine.keys` (its way `{keys: {<key>: 1}, reach: 1, to: "any"}`). `owes` lists each fresh promise whose shown issuer way has a key of `mine.keys` among its `keys`. `others` lists every promise the move makes that is not in `arrives`.
  - Each entry of those four is `{promise, unit, value, issuer, terms, holder}`, the last three as `{ways, root}`, for a made promise the move's id, `/` and its place. An entry of `leaves` is as its maker made it, or `{promise, missing: true}` when its maker is not among the blocks, breaks rule 1 or has no such place.
  - `ways` lists each way the move shows, `{use, to, others, alone}`: `use` is `terms:<promise id>`, `holder:<promise id>` or `issuer:<place>`, `to` is the way's own `to`, and `others` are its keys that are not in `mine.keys`. `alone` is true when the way could be met with none of `mine.keys` saying yes. Let K be the sum of the weights of those keys of the way that are not in `mine.keys` and can say yes (a key that says yes, by Keys), H its `holder` weight (0 if it has none) and F the sum of all its fact weights. Then `alone` is true exactly when K + H + F is at least `reach` and K or H is above 0. It is what could be, not what will be: `holder` and facts count as if they will say yes, so `alone: false` means her yes is needed, and `true` that it may not be.
  - Lists are in byte order of the text of each id, key or `use`.

**Blame, exactly.** A key is named for a promise only if it is in the `keys` of a way shown for it and said yes to two of its takers; a key is never named for being the key of a fact or for the weight `holder`, only for being in the `keys` of a terms or holder way a taker shows. It follows that if some key is in the `keys` of every way of the terms, and is needed, meaning the other weights of that way, with its `holder` and facts, cannot reach without it, then every double take names it. More widely, if every two sets of `keys` that can meet ways of the terms share a key, every double take names one. The weight of a fact or `holder` can break this: in `{a(1)+b(1)+fact(1) reach 2}` one taker may use `a` and the fact, the other `b` and the fact, and no key is named. The condition that holds for a single way is that twice the `reach` exceeds the sum of its `keys` weights plus twice the sum of its fact and `holder` weights. The reader cannot know that two yeses of a fact's signer, say "pass" and "fail", contradict: meaning is hers. For one taker the keys of its terms way and of its holder way are pooled, so a key counts once for a taker wherever it sits, and a key in the terms way of one taker and in the holder way of another is named. A key a taker did not show, or that is only in the other taker's way, is not named.

**Known limits.** A yes never ends, so an offer is withdrawn only by spending what it offers (story 11). A promise whose terms have no way that may end, no `"none"` in the `to` of any way, can never be made fresh again. Making a promise fresh again hides the past of its old takes, so it moves the risk of a second take to its issuer, who signed the new one.

An answer has named fields, and their order means nothing. Every list below is in byte order of each id, key or way text, so `issuer:10` comes before `issuer:2` and `m/10` before `m/2`.

| Answer | Shape |
|---|---|
| move not among the blocks | `{answer: "missing"}` |
| move breaks | `{answer: "breaks", rule: 1..6}` |
| move lacks makers | `{answer: "lacks makers", makers: [ids of the missing makers]}` |
| move lacks yeses | `{answer: "lacks yeses", ways: [...]}` where each way is `terms:<promise id>`, `holder:<promise id>` or `issuer:<place in makes>` |
| move stands | `{answer: "stands"}`, and `keys: [...]` for a reading |
| promise has no such place | `{rung: "no such promise"}` |
| promise past the bound | `{rung: "past the bound"}` |
| promise rung 1 | `{rung: "incomplete", incomplete: [ids of the moves behind it that are missing or do not stand]}` |
| promise rung 2 | `{rung: "no taker", conflicts: [...]}` |
| promise rung 3 | `{rung: "taken", takers: [id], conflicts: [...]}` |
| promise rung 4 | `{rung: "taken twice", takers: [ids], keys: [...], conflicts: [...]}` |
| a conflict | `{promise: <id>, takers: [ids], keys: [...]}`, one for each promise it draws from that was taken twice, in ascending id order |

Lacks makers lists the missing makers, once each. Lacks yeses lists each unmet way once. A move that breaks or is missing has none of these fields. A way is unmet when it is not met (Ways above), `holder` counting where its holder show is present and met: `terms:` is listed for the terms way and `holder:` for the holder way. The walk reads each promise once.

## Stories (twelve whole worlds, counted apart)

Each fenced block is one story, written so that a builder who follows the rules below makes the same bytes, and a reader built from this page gives the same answers. Everything a story needs is in its block.

**Keys and lists.** A name of lowercase letters and digits is a key. Its key is made by rule: SK.seed, SK.prf and PK.seed (16 bytes each) are the first 16 bytes of SHA-256 of the name's UTF-8 followed by the byte 00, 01 and 02, FIPS 205's slh_keygen_internal gives the key pair, and the key is `slh-dsa-sha2-128s:` and its 32 byte public key in 64 hex (Keys). The stories derive keys from names for testing only: a name is public, so a real key must come from secure randomness (FIPS 205 key generation). `holder` is the holder weight of a way. `@x` is the list of one way `{x/1}`, and `ALONE` is `{holder/1}`, and it is built into every world. A **way** is `keys/reach`: keys joined by `+`, a weight in brackets where it is not 1 (`clock(2)`), then `to[...]` if written, a comma list of `@x`, list names, `self` and `none`. With no `to` it is "any". A **fact** is named by a line `F1 = fact lab m4`: the key of `lab` and the id of the move m4, written earlier in the world. A name that begins with a capital letter and was so defined stands in a way as a fact (`F1(2)` gives it weight 2). A list is `{way | way}`, in order, and `E1 = {...}` or `E3 = E1` names one for the rest of the story. A list is `{ways, root}` as the Lists and Merkle rules say.

**A move** is a line `mN yes a b id H`: the move's block, then a yes block for each of a and b (`yes` and its names may be left out), and `H`, the first 16 hex of its id. It may end `says "words"` before `id`, where the words are the text in the quotes, any bytes, and `says` is their SHA-256. The lines indented under it follow.
- `take P tI hJ`: a promise it takes. `tI` is the way of P's terms list it shows. `hJ`, if written, is the way of P's holder list it shows. Each goes in `takes` under P's id.
- `make Q V [UNIT] issuer L holder L terms L`: a fresh promise of amount `V` (the text as written), unit GBP unless written. Its `show` is way 0 of the list after `issuer`.
- `cite mN`: a move it cites, in `cites`.
- `make Q V [UNIT] from P[=x] ... holder L`: a promise that carries on each P written: their issuer and terms, the unit written, and `from` gives for each P the amount written after `=`, or `V` if there is none.
Q and P are labels of promises. The label Q names the promise this make writes: the move's id, `/`, and its place among all the move's makes counted from 0. A show is `{index, proof, way}` of the named way of its list, with that way's Merkle proof. `yes a b` writes, for each of a and b, a yes block of ways 1 that covers the move's id (signing is randomized, and no answer here depends on which signature). A line `yes mN x` writes, at that place in the world, one more yes block of x for move N. The blocks of a world are, in order of the lines, each move and its yes blocks, and each such line. `world` begins a second world and keeps no name: no list, fact, move or promise label (`ALONE` apart), so a world defines all else it uses. A line `mN` that writes a move again, with the same lines under it and other yeses, is the same move with the same id, and an answer names a move by the last line that wrote it (story 5, m2 and m3). The first word after `make` is always its label, whatever the label is.

**Answers.** A line `= A` is the answer of `move(id)` for the move just written, at that point in the world. `? L = A` is the answer for the label L, a promise (`promise(id, 50)`) or a move, and `? L @n = A` is the same with bound n. In A, `stands`, `missing`, `breaks N`, `lacks makers M..` and `lacks yeses W..` are as in the shapes, W being `terms:P`, `holder:P` or `issuer:i`, and a reading's `stands` ends `keys k..`. A promise's answer is a rung: `no taker`, `taken by M..`, `taken twice by M.. keys k..` (`-` for no key), `incomplete M..`, `past the bound` or `no such promise`, each followed by ` conflict P by M.. keys k..` for each conflict. Here lists are written in label order (byte order, so `m10` comes before `m2`); the answers themselves order them by id.

**1. Friday loaves, a short delivery, a ruling.** Leila bakes for Amara and Jo is the judge. m1 makes four fresh promises. m2 is Jo's ruling with the £84 sent to the wrong place. m3 puts the right place but is signed by the wrong keys. m4 is Jo's ruling, which may end what it does not send (`none`). m5 pays.

```
E1 = {leila+amara/2 | jo/1 to[@amara,none]}
E2 = {leila+amara/2 | jo/1 to[@leila,none]}
m1 yes leila amara id 48d573977a8f9805
  make p105 105 issuer @leila holder E1 terms ALONE
  make sA 10 issuer @amara holder E2 terms ALONE
  make sL 10 issuer @leila holder E1 terms ALONE
  make fee 0.2 issuer @leila holder @jo terms ALONE
= stands
m2 yes jo id f105057b67a49520
  take p105 t0 h1
  take sA t0 h1
  take sL t0 h1
  make a84 84 from p105 holder @leila
  make a5 5 from sA holder @leila
= breaks 6
m3 yes leila amara id c1517f96ad9200d1
  take p105 t0 h1
  take sA t0 h1
  take sL t0 h1
  make a84 84 from p105 holder @amara
  make a5 5 from sA holder @leila
= lacks yeses holder:p105 holder:sA holder:sL terms:p105 terms:sA terms:sL
m4 yes jo says "ruling" id 57799dfbce7c1152
  take p105 t0 h1
  take sA t0 h1
  take sL t0 h1
  make a84 84 from p105 holder @amara
  make a5 5 from sA holder @leila
= stands
? p105 = taken by m4
? sA = taken by m4
? sL = taken by m4
? a84 = no taker
m5 yes leila amara id 3d307dfc9e7b15c1
  take a84 t0 h0
  take a5 t0 h0
  make a79 79 issuer @leila holder @amara terms ALONE
= stands
? a5 = taken by m5
? a84 = taken by m5
```

**2. A flour credit, sold, then 12.5 kg short.** Bea owes Harry £390 and the bank owes Lena £382. Harry swaps them with Lena, whose yes arrives as a yes block of its own. Jo then rules on the £390 through the fence `to[self,none]`. The terms go on unchanged with what carries on, so Jo could rule again (m5). Lena and Bea take it together and make it fresh under terms without Jo (m6), and Jo cannot rule again.

```
T = {holder/1 | jo/1 to[self,none]}
m1 yes bea bank id 63e720142fc401b3
  make owe 390 issuer @bea holder @harry terms T
  make cash 382 issuer @bank holder @lena terms ALONE
= stands
m2 yes harry id 66c96f9ba6b9d491
  take owe t0 h0
  take cash t0 h0
  make a390 390 from owe holder @lena
  make a382 382 from cash holder @harry
= lacks yeses holder:cash terms:cash
yes m2 lena
= stands
? cash = taken by m2
? owe = taken by m2
m3 yes jo id eced18195095a542
  take a390 t1
  make b380 380 from a390 holder @harry
= breaks 6
m4 yes jo id 87f03895204a3341
  take a390 t1
  make c380 380 from a390 holder @lena
= stands
? a390 = taken by m4
m5 yes jo id dd770e34fd4f0084
  take c380 t1
  make d380 380 from c380 holder @lena
= stands
? c380 = taken by m5
m6 yes lena bea id 68f4ab57f29737bd
  take d380 t0 h0
  make e380 380 issuer @bea holder @lena terms ALONE
= stands
? d380 = taken by m6
m7 yes jo id ff8efa43ee20af61
  take e380 t0 h0
  make f380 380 from e380 holder @eve
= lacks yeses holder:e380 terms:e380
m8 yes lena id b1973e76dde801ee
  take e380 t0 h0
  make g380 380 from e380 holder @harry
= stands
? e380 = taken by m8
```

**3. A lost phone.** Bea's £200 is held by a list with a way for her phone and node and a way for a drawer. A thief with the phone alone cannot move it, nor make a fresh promise in her name. The drawer moves it to a new list.

```
BL = {phone+node/2 | drawer/1}
BY = {phone+node/2}
m1 yes phone node id 7f34e87c76e0f0cb
  make p 200 issuer BY holder BL terms ALONE
= stands
m2 yes phone id fc98a59bf5766e31
  take p t0 h0
  make a200 200 from p holder @thief
= lacks yeses holder:p terms:p
m3 yes phone id 44bbef221dd4feb5
  make f1 1 issuer BY holder @thief terms ALONE
= lacks yeses issuer:0
NL = {phone2+node/2 | drawer/1}
m4 yes drawer id 6574bbc53f45c1d8
  take p t0 h1
  make n200 200 from p holder NL
= stands
? p = taken by m4
```

**4. Stopping her AI.** Bea's £200 is held by a list whose first way, for her AI and her node, may only pay Harry, Sam or her own list, and must pass on all it takes. The second world is a fresh £150 taken by a move that makes nothing.

```
BL = {ai+node/2 to[@harry,@sam,self] | phone+node/2 | drawer/1}
m1 yes bea id 29defee6f0ee83ee
  make p 200 issuer @bea holder BL terms ALONE
= stands
m2 yes ai node id e7467b7bb03cc45d
  take p t0 h0
  make a50 50 from p holder @harry
  make c100 100 from p holder BL
  make c50 50 from p holder BL
= stands
? p = taken by m2
m3 yes ai node id c201c64ca1445f13
  take c100 t0 h0
  take c50 t0 h0
  make d100 100 from c100 holder @harry
  make d50 50 from c50 holder @harry
= stands
? c100 = taken by m3
? c50 = taken by m3
m4 yes ai node id 7f58df92ba5e62b9
  take p t0 h0
  make e200 200 from p holder @eve
= breaks 6
m5 yes ai id 8431f1acfd287799
  take p t0 h0
  make f200 200 from p holder @harry
= lacks yeses holder:p terms:p
? p = taken by m2
m6 yes phone node id f810a2a020e20354
  take c100 t0 h1
  make g1 1 from c100 holder @harry
= stands
? c100 = taken twice by m3 m6 keys node
m7 yes ai node id 3e11b2e6e424c060
  take c100 t0 h0
  make h100 100 from c100 holder BL
= stands
? c100 = taken twice by m3 m6 m7 keys ai node
world
BL = {ai+node/2 to[@harry,@sam,self] | phone+node/2 | drawer/1}
m1 yes bea id 734497352953f82c
  make q 150 issuer @bea holder BL terms ALONE
= stands
m2 yes phone node id 34a757ac995ae7ec
  take q t0 h1
= stands
? q = taken by m2
```

**5. Death and a will.** Bea's £100 and £60 are held by a list with a way for her phone and a will way of three witnesses and a clock, reach 4 and a fence to Leo. In the second world the £100 and the £60 come from two moves. The will way, which has no "none", cannot merge them into one £160 for Leo, since a fake take drawn in with the real one could destroy it: it gives Leo two promises, and Leo merges them himself.

```
BL = {phone/1 | sam+ola+dee+clock(2)/4 to[@leo]}
m1 yes bea id 176ce3836b4c8872
  make a100 100 issuer @bea holder BL terms ALONE
  make a60 60 issuer @bea holder BL terms ALONE
= stands
m2 yes sam ola dee id 82ba403a82cc9c60
  take a100 t0 h1
  take a60 t0 h1
  make b100 100 from a100 holder @leo
  make b60 60 from a60 holder @leo
= lacks yeses holder:a100 holder:a60 terms:a100 terms:a60
m3 yes sam ola clock id 82ba403a82cc9c60
  take a100 t0 h1
  take a60 t0 h1
  make b100 100 from a100 holder @leo
  make b60 60 from a60 holder @leo
= stands
? a100 = taken by m3
? a60 = taken by m3
m4 yes sam ola clock id d64d90dd10a18cac
  take a100 t0 h1
  take a60 t0 h1
  make e100 100 from a100 holder @eve
= breaks 6
world
BL = {phone/1 | sam+ola+dee+clock(2)/4 to[@leo]}
m1 yes bea id 2575008c6b14085c
  make a100 100 issuer @bea holder BL terms ALONE
= stands
m2 yes bea id 7f3d0db05aa776e7
  make a60 60 issuer @bea holder BL terms ALONE
= stands
m3 yes sam ola clock id 55d77c599d52b562
  take a100 t0 h1
  take a60 t0 h1
  make b150 150 from a100=100 a60=50 holder @leo
= breaks 6
m4 yes sam ola clock id d10d87693432e971
  take a100 t0 h1
  take a60 t0 h1
  make b170 170 from a100=100 a60=70 holder @leo
= breaks 5
m5 yes sam ola clock id ba5db0219ff24b98
  take a100 t0 h1
  take a60 t0 h1
  make b160 160 from a100=100 a60=60 holder @leo
= breaks 6
m6 yes sam ola clock id 3bdd24cd8b59ed78
  take a100 t0 h1
  take a60 t0 h1
  make b100 100 from a100 holder @leo
  make b60 60 from a60 holder @leo
= stands
? a100 = taken by m6
? a60 = taken by m6
? b100 = no taker
m7 yes leo id 7a144b36d20fabe5
  take b100 t0 h0
  take b60 t0 h0
  make b160 160 from b100=100 b60=60 holder @leo
= stands
? b100 = taken by m7
? b60 = taken by m7
```


**6. A cafe of three pays an invoice.** The cafe is a list of three keys, reach 2. m1 is its invoice to Harry, m2 the bank's £5,000 pot, m3 a payment signed by one cafe key and Harry, m4 the same signed by two. In the second world the pot walks away to a new cafe and the invoice is not ended.

```
CAFE = {ann+ben+cy/2}
m1 yes ann ben id e55a65d869598fe0
  make inv 390 issuer CAFE holder @harry terms ALONE
= stands
m2 yes bank id e7324a832b119921
  make pot 5000 issuer @bank holder CAFE terms ALONE
= stands
m3 yes ann harry id 3ccb3aca764c790e
  take pot t0 h0
  take inv t0 h0
  make a390 390 from pot holder @harry
  make a4610 4610 from pot holder CAFE
= lacks yeses holder:pot terms:pot
? inv = no taker
m4 yes ann cy harry id 3ccb3aca764c790e
  take pot t0 h0
  take inv t0 h0
  make a390 390 from pot holder @harry
  make a4610 4610 from pot holder CAFE
= stands
? inv = taken by m4
? pot = taken by m4
world
CAFE = {ann+ben+cy/2}
m1 yes ann ben id e55a65d869598fe0
  make inv 390 issuer CAFE holder @harry terms ALONE
= stands
m2 yes bank id e7324a832b119921
  make pot 5000 issuer @bank holder CAFE terms ALONE
= stands
m3 yes ann ben id 75cbbc734ec2242a
  take pot t0 h0
  make n5000 5000 from pot holder @newcafe
= stands
? pot = taken by m3
? inv = no taker
```

**7. A warehouse transfer.** Harry holds 1,000 sacks by himself, and the bank owes Bea £8,000. Harry makes the sacks again by Wick, the warehouse. Each has words, hashed in its `says`, that the sacks are a keep, and the core never sees them. A sale moves it to Bea, a second sale to Carl is missing Wick's yes, and when Wick says yes to it as well the sacks are taken twice.

```
KT = {holder+wick/2}
m1 yes harry bank says "keep k0" id 1a5765ea75439868
  make k0 1000 sacks issuer @harry holder @harry terms ALONE
  make b8 8000 issuer @bank holder @bea terms ALONE
= stands
m2 yes harry wick says "keep k1" id 121f53030f897793
  take k0 t0 h0
  make k1 1000 sacks issuer @wick holder @harry terms KT
= stands
? k0 = taken by m2
m3 yes harry wick bea id c844f1db8d7c65d2
  take k1 t0 h0
  take b8 t0 h0
  make bk 1000 sacks from k1 holder @bea
  make hb 8000 from b8 holder @harry
  make fee 120 issuer @bea holder @wick terms ALONE
= stands
? b8 = taken by m3
? k1 = taken by m3
m4 yes harry carl id 7dbfe26ab5327382
  take k1 t0 h0
  make ck 1000 sacks from k1 holder @carl
= lacks yeses terms:k1
? k1 = taken by m3
yes m4 wick
? k1 = taken twice by m3 m4 keys harry wick
? hb = no taker
```

**8. A debt ring, and a secret sale.** Three debts in a ring are cancelled by one move. Harry had also sold his £390 to Lena.

```
m1 yes bea harry fay id 77b2609667444a2b
  make bh 390 issuer @bea holder @harry terms ALONE
  make hf 390 issuer @harry holder @fay terms ALONE
  make fb 120 issuer @fay holder @bea terms ALONE
= stands
m2 yes harry fay bea id c2c87660a1a98b96
  take bh t0 h0
  take hf t0 h0
  take fb t0 h0
  make r1 270 from bh holder @harry
  make r2 270 from hf holder @fay
= stands
? bh = taken by m2
? fb = taken by m2
? hf = taken by m2
m3 yes harry id 542374752fc379c0
  take bh t0 h0
  make s390 390 from bh holder @lena
= stands
? bh = taken twice by m2 m3 keys harry
? m2 = stands
? fb = taken by m2
? hf = taken by m2
```

**9. An offline voucher.** A chama of ten keys, reach 6, makes a £3 voucher that passes through four hands. With bound 3, five moves lie behind the last. Then hand2 sells again.

```
CHAMA = {ca+cb+cc+cd+ce+cf+cg+ch+ci+cj/6}
m1 yes ca cb cc cd ce cf id 8b186089b3ad6c1e
  make v0 3 issuer CHAMA holder @hand0 terms ALONE
= stands
m2 yes hand0 id 184bcb75b74e34de
  take v0 t0 h0
  make v1 3 from v0 holder @hand1
= stands
? v0 = taken by m2
m3 yes hand1 id 34261363c92f7c47
  take v1 t0 h0
  make v2 3 from v1 holder @hand2
= stands
? v1 = taken by m3
m4 yes hand2 id 30efbcf0c0033cc5
  take v2 t0 h0
  make v3 3 from v2 holder @hand3
= stands
? v2 = taken by m4
m5 yes hand3 id 8b02b2867933d8df
  take v3 t0 h0
  make v4 3 from v3 holder @hand4
= stands
? v3 = taken by m5
? v4 @10 = no taker
? v4 @3 = past the bound
m6 yes hand2 id 465ac6536dfc1420
  take v2 t0 h0
  make w3 3 from v2 holder @other
= stands
? v2 = taken twice by m4 m6 keys hand2
? v4 @10 = no taker conflict v2 by m4 m6 keys hand2
m7 yes hand4 ca cb cc cd ce cf id 3d12b0a6de0a46a2
  take v4 t0 h0
  make v5 3 issuer CHAMA holder @hand5 terms ALONE
= stands
? v4 = taken by m7 conflict v2 by m4 m6 keys hand2
? v5 @1 = no taker
```


**10. A lab's word releases a payment.** The bank issues the cheesemaker's £500 under terms of two ways: the cheesemaker and the farm together, or the farm with the fact `F1`, the lab's yes to its reading m2 (no listeria), to the farm only (the pot may also be partly spent: `none`). The lab says yes to m1 (listeria), which meets nothing. The farm's m4, which cites m1, lacks yeses. m2 has no yes yet. When the lab's yes to m2 arrives, `F1` is met and m4 stands: cites change nothing, and a yes never ends. The lab does not move the payment, and though it signs two later takers it is named in neither, for a fact is no key. In the second world a fact alone meets no way, and a key with it does.

```
m1 yes lab says "batch b7: listeria yes" id 67aaad7c3e8f7d7c
= stands keys lab
m2 says "batch b7: listeria no" id d7ce25359af0ab65
= stands keys -
F1 = fact lab m2
PT = {chee+farm/2 | farm+F1/2 to[@farm,none]}
m3 yes bank id e50f84d462bb78a7
  make pot 500 issuer @bank holder @chee terms PT
= stands
m4 yes farm id 7231153ea91436bf
  cite m1
  take pot t1
  make paid 500 from pot holder @farm
= lacks yeses terms:pot
? pot = no taker
m5 yes farm id 5c42ec806026da26
  cite m2
  take pot t1
  make paid 500 from pot holder @eve
= breaks 6
yes m2 lab
? m4 = stands
? pot = taken by m4
m6 yes farm lab id ce8466d460e566eb
  cite m2
  take pot t1
  make other 450 from pot holder @farm
= stands
m7 yes farm lab id f060097885e71e13
  cite m2
  take pot t1
  make third 400 from pot holder @farm
= stands
? pot = taken twice by m4 m6 m7 keys farm
world
m1 yes lab says "batch b7: listeria no" id d7ce25359af0ab65
= stands keys lab
F1 = fact lab m1
FT = {farm+F1(4)/4}
m2 yes bank id 4f488cc1580eadc1
  make pot 500 issuer @bank holder @eve terms FT
= stands
m3 yes eve id 21c670e8f9a62b92
  take pot t0
  make x 500 from pot holder @eve
= lacks yeses terms:pot
m4 yes farm id e08742e7d38d6649
  take pot t0
  make y 500 from pot holder @farm
= stands
? pot = taken by m4
```

**11. A stale offer, completed late.** Harry offers 10 sacks for Carl's £50: m2 takes both, and has only Harry's yes. He thinks it withdrawn and sells the sacks to Dee (m3). A yes never ends, so when Carl's yes comes, m2 stands, and the sacks are taken twice, with Harry named. An offer is withdrawn only by spending what it offers, and then it still stands if the other side says yes.

```
m1 yes harry bank id da24ab439dfbe128
  make k 10 sacks issuer @harry holder @harry terms ALONE
  make c 50 issuer @bank holder @carl terms ALONE
= stands
m2 yes harry id 0155cfba74a647f0
  take c t0 h0
  take k t0 h0
  make ak 10 sacks from k holder @carl
  make ac 50 from c holder @harry
= lacks yeses holder:c terms:c
m3 yes harry id 885b4e00950130e8
  take k t0 h0
  make bk 10 sacks from k holder @dee
= stands
? k = taken by m3
yes m2 carl
? m2 = stands
? k = taken twice by m2 m3 keys harry
? c = taken by m2
```

**12. A witness caught signing twice.** Bea's £100 can move only with two of three witnesses, Sam, Ola and Dee (any two share a witness, since 2 of 3). Two moves take it, each with a pair of witnesses: m2 to Leo with Sam and Ola, m3 to Max with Ola and Dee. Both stand, and the promise is taken twice. Ola is named, for she said yes to both. Sam and Dee signed one each.

```
W = {sam+ola+dee/2}
m1 yes bea id fad928bff6ac8cc1
  make p 100 issuer @bea holder @eve terms W
= stands
m2 yes sam ola id 55a9535a508d38a2
  take p t0
  make a 100 from p holder @leo
= stands
? p = taken by m2
m3 yes ola dee id 8293d6f348846c31
  take p t0
  make b 100 from p holder @max
= stands
? p = taken twice by m2 m3 keys ola
```
