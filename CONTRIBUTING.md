# Contributing

FoodBlock is open to everyone. Here is how to get it, tell us something, and change it.

## Get it

Clone this repository. The page is [`core.md`](core.md). The README says how to run the gate.

## Tell us something

- **A bug or an idea:** open an issue at https://github.com/FoodXDevelopment/FoodBlock/issues. Say what you did, what you expected, and what happened. A world (a list of blocks) and the answer you expected is the best report.
- **A security weakness:** do not open an issue. Follow [`SECURITY.md`](SECURITY.md).
- **Conduct:** everyone here follows [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

## Change it

Changes come as pull requests on GitHub. How a change is proposed is in [`GOVERNANCE.md`](GOVERNANCE.md).

1. Fork the repository and make a branch.
2. Make one change. Keep it small. Every change should make the core smaller and safer, or leave it the same.
3. Change the page first, then every engine, then add the world that proves it (a source world in `check/sources`, written to `conformance/worlds` by `node check/record/record.mjs`).
4. Run `./gate`. It must pass. Automated checks run `./gate --ci` on every pull request.
5. Open the pull request and say what it changes and why.

## What a change must meet

- **The page governs.** If code and page disagree, one of them is a bug. Change the page first, in the same pull request.
- **No hand-written SDKs.** Other languages wrap the Rust core. The wrapper only marshals values.
- **The core does not grow.** `gate.json` holds the word count.
- **Strict.** Never repair a block: refuse it.
- **Plain writing.** Short sentences, simple words, no jargon without a one-line explanation.

By contributing you dedicate your contribution to the public domain under CC0 1.0, as the rest of FoodBlock is.

## Test your own reader

`conformance/` is data only: worlds (blocks, already signed, and questions with the exact answers of the page), the 28 signature cases and the cases of `effect`. Write a reader from `core.md`, point it at `conformance/worlds/*.json`, `conformance/signatures.json` and `conformance/effects.json`, and every answer must match. `conformance/README.md` gives the format on one page and says how. Where your reader differs, the page has a gap or your reader has a bug; open an issue with the world's name.
