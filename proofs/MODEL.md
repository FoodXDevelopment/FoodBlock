# What is modelled, what is abstracted

Source: `core.md` (the core, sections 1 to 6; the Ways, Rules 5 and 6, Blame and Answers paragraphs). Code: `FoodBlock/Model.lean` (the model, in the classical logic of Lean's core), `FoodBlock/Exec.lean` (the same rules as plain functions, executable).

## Modelled

- **Blocks**: a finite list of blocks, each a move or a yes (a key and an id). A yes is one key's yes to one id.
- **Move**: takes (promise id, the terms show, an optional holder show), makes, the `issuer` shows of the fresh promises, and `says` (a number the core never reads). **Cites are not modelled: they play no part.**
- **Promise**: amount, unit, `issuer`, `terms`, `holder` (each a list `{ways, root}`), `from` (promise id with amount drawn). Fresh when `from` is empty.
- **Way** (typed, as on the page): `keys` with weights, perhaps `holder` (a weight), `facts` = `(id, key, weight)`, `reach`, and the fence `to`: `any`, or a list of entries `self`, `none` or a list. Where `to` has no `none`, all of the take must be drawn and nothing drawn from it draws from another take (rule 6).
- **Facts**: a fact `(id, key, weight)` is met by that key's yes to that id (`Yes B id key`). No cited readings, no `says` comparison. A way is met when the weights that said yes (its keys that said yes to this move, `holder` when a way of the holder list that the move shows is met, and each met fact) reach `reach`, and one of them is a key of `keys` or `holder`, never a fact alone (`Met`).
- **Rules 2 to 6 and the yeses** as the page writes them (`R3`, `R4`, `R5`, `R6`, `Unmet`, `C2`, `C3`), and the page's order of answers: missing, breaks 1, breaks 2, lacks makers, breaks 3 to 6 (lowest), lacks yeses, stands (a reading names its keys).
- **Promise answers**: the walk (`Step`, `Anc`, `Behind`), the bound (`PastBound`), the rungs, takers, named keys (`Named`: in the `keys` of a terms or holder way the taker showed, and said yes to that taker's move), conflicts.
- **move(id)** takes no bound and has no `takes` field: the model's move answer is `MAns` (missing, breaks r, lacks makers, lacks yeses, stands).

## Abstracted

| Page | Model |
|---|---|
| SHA-256 of canonical bytes | `Oracle.idOf : Move → Id`. The one assumption is a hypothesis of each theorem, not an axiom: `HashInj` (two moves with one id are one move). Promise id = (move id, place). |
| Merkle proofs | `Oracle.opens : LRef → Shw → Bool`: whether a show opens to a list `{ways, root}`. The model compares lists by `(ways, root)`. A list is not a list of ways: the other ways of a list are never needed. A theorem holds for every oracle. |
| Canonical bytes, depth and size limits, refused blocks, "another core", spelling of ids, text vs bytes | Gone. Every block in the list is accepted. A move is a value, not bytes. |
| Rule 1 | `Rule1 wf mv = wf mv ∧ Shape mv`. `wf` is an arbitrary predicate on a move (all theorems hold for every `wf`). `Shape` is the part the laws read: counts of fresh promises and `issuer` shows agree, no `holder` in a holder or `issuer` show's way, no fact in an `issuer` show. Not modelled: amounts above zero, decimal spelling, ordering and non-repetition of takes and keys, the digit limits, weight bounds, a key listed twice in a way (the model would count both). |
| Signatures, key schemes | `Yes B id k` is data: it holds only if the blocks contain that yes. Nothing in the model verifies; "only the owner makes a yes" is the modelling choice, not a theorem. |
| **Batching of yes blocks** | A yes block signs one root of many ids (a Merkle root). The model keeps `Yes B id k` as data, one per (key, id) it covers: **batching, the root, the proof and `count` stay outside the model.** The digest of `check/lean` expands each verified yes block to one `(key, id)` per id it covers. |
| Decimal amounts | `Nat` in the smallest unit (the digest scales by 10^40). Units are an opaque type compared for equality. |
| `says` | One number; the core never reads it. In a digest the harness sets it to the move's number so that two different moves are two different values. |
| Answers as lists | Payloads (`incomplete`, takers, keys, conflicts, unmet ways) are predicates (sets) in the model and lists in `Exec`. Order of output is not modelled. |
| The bound | A `Nat` at least 1 (the reader throws below 1). Counted on distinct moves behind the promise. |

## The order of answers (Law 3)

The page writes the order in law 3: **missing < lacks makers < lacks yeses < stands, a break stays; for promises incomplete < no taker < taken < taken twice.** `MAns.le` and `PAns.le` (`FoodBlock/Law3.lean`) are that order, read from the page:

- Moves: `missing` is below everything. `lacks makers` (a smaller list of missing makers) is below `breaks 2..6`, `lacks yeses`, `stands`, and below `lacks makers` with fewer missing. `lacks yeses` (fewer unmet ways) is below `stands`. `breaks r` is only below the same `breaks r`. `stands` is below `stands` with more keys (a reading).
- Promises: `incomplete` is below every answer (its list may change completely: a maker that arrives opens new makers behind it). `no taker` below `taken` below `taken twice`, with takers, keys and conflicts only growing. `no such promise` and `past the bound` stay as they are; `incomplete` is below them.

## The executable model

`Exec.lean` writes the same definitions as functions (`eAnsMove` for `ansMove`, `ePans` for `pans`, ...) and `Digest.lean` reads a digest (numbers and lists) and prints the answers; `lake exe fbmodel digest.json`. It is **not proved equal** to `Model.lean`; it is run as a fifth reader on world files (`check/lean/run.mjs`), where every answer is compared with the file's.

`WL.issuer j` in `Model.lean` indexes the fresh promises; `Exec.lean` reports the page's `issuer:<place in makes>` (the place among all the move's makes).
