# FoodBlock 2.0: the three laws, machine-checked in Lean 4

Proofs about a **model** of the core in `core.md`. They are not proofs about the reader or any other code: nobody has proved that code matches the model, and the model leaves out bytes, signatures, Merkle proofs, batching and decimals (see `MODEL.md` for each simplification). What is proved is that the page's rules, as written in the model, imply the laws, and the blame statements of the page's "Blame, exactly".

## Build

```
cd proofs && lake build        # from the repository root: the theorems, and the executable `fbmodel`
```

Lean 4.36.0 (`lean-toolchain`), core only, no Mathlib. Zero `sorry`.

## What is assumed

**No axiom of ours.** The one assumption, the hash (two moves with one id are one move), is the hypothesis `[HashInj]` of each theorem (class `FB.HashInj`, over an `Oracle` that gives `idOf` and `opens`); every theorem holds for every oracle that satisfies it. `FoodBlock/Check.lean` prints the axioms of every theorem; this is the output (`lake build`):

```
FB.law1_fixed            [propext, Classical.choice, Quot.sound]
FB.law1_conservation     [propext, Classical.choice, Quot.sound]
FB.law1_terms_unchanged  [propext, Classical.choice, Quot.sound]
FB.law1_names_every      [propext, Classical.choice, Quot.sound]
FB.law1_names_only       [propext, Classical.choice, Quot.sound]
FB.law2_named_yes        [propext, Classical.choice, Quot.sound]
FB.fact_alone            [propext, Classical.choice, Quot.sound]
FB.law3_move             [propext, Classical.choice, Quot.sound]
FB.law3_promise          [propext, Classical.choice, Quot.sound]
FB.no_framing            [propext, Classical.choice, Quot.sound]
FB.not_named_of_one      [propext, Classical.choice, Quot.sound]
FB.guaranteed_blame      [propext, Classical.choice, Quot.sound]
FB.guaranteed_blame_answer [propext, Classical.choice, Quot.sound]
FB.blame_intersection    [propext, Classical.choice, Quot.sound]
FB.sufficient_one_way    [propext, Classical.choice, Quot.sound]
FB.trap_main             [propext, Classical.choice, Quot.sound]
FB.trap_unnamed          [propext, Classical.choice, Quot.sound]
FB.reading_stands        [propext, Classical.choice, Quot.sound]
```

`propext`, `Classical.choice`, `Quot.sound` are Lean's own three foundations (the answers are defined with classical `if`). Nothing else.

## Law 1, her word only — `law1_fixed`, `law1_conservation`, `law1_terms_unchanged`, `law1_names_every`, `law1_names_only`

The page's law 1 has three sentences; each is a theorem.

1. "A promise binds its signer, to what it says and no more. No later yes makes it more": `law1_fixed` (a promise, once read from its maker, is the same in every larger set of blocks) and `law1_terms_unchanged` (a carried-on promise has exactly the terms of every take it draws from: terms never change while it carries on).
2. "**no move takes out more than went in**": `law1_conservation`. For a move that stands, for each take, all that the move's promises draw from it is at most its amount, and exactly its amount where the way used on it is fenced and its `to` has no `none` (then nothing drawn from it draws from another take); each carried-on promise has a `from` whose entries are takes of the move, drawn in a positive amount from promises of its unit, issuer and terms, and its amount is the exact sum of its draws.
3. "**A promise taken twice names every key that said yes to two takers through ways shown for it**": `law1_names_every` (if the answer is "taken twice", every key that, for two distinct standing takers, is in the `keys` of a way the taker showed for the promise and said yes to that taker's move, is in its `keys`) and `law1_names_only` (and no other key is).

Does not cover: **a global reading of 2.** Two different moves can both stand while taking one promise, each drawing all of it (the page's "taken twice", which never undoes a move). Then more comes out of the promise in the record than went in. Law 1 is true per move, per take; the page makes the double take visible, not impossible. Counterexample: `m1` makes `p 100` fresh; `m2` takes `p` and makes `a 100`; `m3` takes `p` and makes `b 100`; both stand; `p` is "taken twice by m2 m3". Also not covered: that `from` has no repeated key, positivity of `amount` (page's rule 1), exact decimals.

## Law 2, named yes — `law2_named_yes`, `fact_alone`

If a move stands, every way it used on a take is a way of the terms its maker named (`Opens t.terms`), is met, and a key that said yes to this move is named in it: in its `keys`, or through `holder` in a way of the holder list the maker named (shown, opened, met). Every fresh promise's `issuer` way is met by a named key's yes. A fact alone never meets a way (`fact_alone`: if no key of the way said yes and `holder` has not, the way is not met).

Does not cover: that a yes is genuine. In the model a yes is a datum in the blocks; the model has no forging, and no theorem says a signature cannot be forged. That rests on the signature scheme, outside this proof. "Not a date, a missing block or the latest" holds by construction: no rule in the model mentions time, absence or order.

## Law 3, bounded checking — `law3_move`, `law3_promise`

For blocks `B ⊆ B'`, the answer from `B'` is the same or more than the answer from `B`. **The order is the page's own** (law 3 of the page writes it): missing < lacks makers < lacks yeses < stands, a break stays; incomplete < no taker < taken < taken twice (`MAns.le`, `PAns.le`, `FoodBlock/Law3.lean`). Takers, keys and conflicts only grow; `no such promise` and `past the bound` stay. `law3_promise` needs bound at least 1, as the reader requires. Same blocks and bound, same answer: the answers are functions. No answer mentions "now": the model has no time.

Does not cover: that the page's order is the best one (it is the page's); a move answer's `takes` (the page's `move(id)` has none); the sorted order of lists in an answer; refused blocks and everything about bytes (a refused block "reads as nothing", so more blocks cannot make the reader's answer less, but that is outside the model).

## Blame — `FoodBlock/Blame.lean`, `FoodBlock/FactTrap.lean`

In plain words. A promise is *taken twice* when two different moves that stand both take it. A key is *named* only if it is in the `keys` of a way a taker showed for the promise (its terms way or its holder way) and said yes to that taker's move, for at least two takers. The key of a fact, and `holder`, are never named for being a fact or `holder`.

- (a) `no_framing`: if the answer is "taken twice", every key it names said yes to two different standing takers, and for each is among the `keys` of a way that taker showed; never as a fact or as `holder`. `not_named_of_one`: a key that said yes to at most one taker's move is never named, so nobody is named by what others write.
- (b) `guaranteed_blame`: if a key `k` is in the `keys` of every way that opens in the promise's terms, and in each is needed (the weights of the way's other keys, plus its `holder` weight, plus its fact weights, are below `reach`), then every standing taker has `k`'s yes and shows a way with `k` in its `keys`, so every double take names `k`. `guaranteed_blame_answer` says it in the answer: a "taken twice" answer has `k` among its `keys`.
- (c) `blame_intersection`: if every two sets of keys that can meet ways of the terms (a set of keys of the way whose weight, plus `holder`, plus all the facts, reaches `reach`: `CanMeet`) share a key, every double take names a key.
- (d) the fact-weight trap: `trap_main`, in a concrete world: the way `{a(1)+b(1)+fact(1) reach 2}` (the fact is `c`'s yes to an id `F`). One taker uses `a` and the fact, the other `b` and the fact; both stand; the promise is taken twice, and no key is named (`trap_unnamed`: whatever the "taken twice" answer is, it names nothing). It holds for every oracle in which the way opens in the promise's terms list. And the condition that does hold for one way: `sufficient_one_way`: if `W_keys + 2 * (W_facts + W_holder) < 2 * reach`, any two quorums (`CanMeet` sets) of that way share a key of its `keys`.

Does not cover: facts as a defence in (b) and (c) are only as strong as their hypotheses (a way that can be met mostly by facts breaks them: that is (d)); and the model cannot say that two yeses of a fact's signer, "pass" and "fail", contradict: meaning is hers, as the page says.

## Sanity

`reading_stands` shows the model is not empty: a reading given in the blocks stands, and names exactly the keys that said yes.

## The executable model, as a fifth reader

`FoodBlock/Exec.lean` writes the model's definitions as plain functions over finite lists; `FoodBlock/Digest.lean` reads a digest with `Lean.Json`; `lake exe fbmodel digest.json` prints the model's answers. `check/lean/digest.mjs` turns a world file into a digest (it carries the oracle answers the model cannot compute: ids, `wf` = rule 1, Merkle opens, verified (key, id) yeses, from engine1's trusted crypto), and `check/lean/run.mjs` runs the whole thing and compares each answer with the file's. **Exec is not proved equal to Model**: the check is the worlds. The run command is at the top of `check/lean/run.mjs`.

## Files

`FoodBlock/Model.lean` model; `Basic.lean` monotonicity of the pieces and `stands_conds`; `Law1.lean`; `Law2.lean`; `Law3.lean`; `Blame.lean` (a, b, c, the one-way condition); `FactTrap.lean` (d); `Sanity.lean`; `Exec.lean`, `Digest.lean`, `Main.lean` the executable; `Check.lean` the axiom printout; `MODEL.md` the simplifications.
