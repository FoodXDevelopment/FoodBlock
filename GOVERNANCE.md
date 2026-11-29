# Governance

How this copy of FoodBlock is changed. Nobody governs the protocol: it is whatever the computers of the people who choose to run it compute alike. This repository is FOODX WORLD LIMITED's copy, and this page is only about how FoodX changes its own copy. It says nothing about what the protocol should contain, and it binds nobody else.

## How a change is proposed

1. **Open an issue** at https://github.com/FoodXDevelopment/FoodBlock/issues. Say what you saw, what you expected, and why it matters. A failing world or signature case is the best report.
2. **Open a pull request.** One change, small, with a test world that proves it (see [`CONTRIBUTING.md`](CONTRIBUTING.md)).
3. **The page governs.** `core.md` is the protocol. If code and page disagree, one of them is a bug. A change to a rule changes the page first, in the same pull request.
4. **Four readers must agree.** Two JavaScript checkers written from the page, the Rust core and the WebAssembly package must give the same answer on every world (`./gate`). If a checker cannot be written from the text, the text is unclear, and the text is what gets fixed.
5. **The core does not grow.** `gate.json` holds its word count. A change that needs more words must remove more elsewhere.
6. FoodX's maintainers merge into this copy when the gate passes and the change makes the system simpler, and give a reason when they decline. A merge changes this copy only. Anyone's fork is equal to it, and each reader chooses which to run.

## How upgrades work

An upgrade is a new block type. A reader reads a move whose `type` is `"move"`, and refuses a block of any other type. No flag turns a rule on or off, and no one's list says which types count. Each reader chooses which cores to read.

## Anyone may fork

FoodBlock is in the public domain (CC0 1.0): an idea is not property, so nobody holds a claim on it. Anyone may copy, change, run and publish their own version, with no permission. What keeps people able to read each other's blocks is the shared page: blocks that hash and verify the same way everywhere. That is a fact about bytes, not a membership rule: a fork that changes how blocks hash or verify writes blocks that the others cannot read, and a fork that keeps it writes blocks everyone can.

## Who wrote it

FOODX WORLD LIMITED wrote it and waived its copyright by the CC0 dedication. It holds no power over the protocol and plans no steward: a steward, however neutral, would be a new governor. On the name, it makes a promise that restrains only itself: FOODX WORLD LIMITED will never sue or threaten anyone for calling their copy or fork "FoodBlock" . Readers tell copies apart by what they compute, not by a trademark.

## Security and conduct

Report a weakness as [`SECURITY.md`](SECURITY.md) says, not in an issue. Everyone here follows [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
