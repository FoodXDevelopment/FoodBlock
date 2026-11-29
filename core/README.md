# foodblock-core

The FoodBlock 2.0 reader and writer in plain safe Rust. The protocol is one page, [`core.md`](https://github.com/FoodXDevelopment/FoodBlock/blob/main/core.md). This crate is its reference reader: it takes blocks (bytes) and answers what the page says, nothing more.

```rust
use foodblock_core::Reader;

let reader = Reader::new(blocks);            // blocks: any iterator of byte strings
reader.move_answer(&move_id);                // stands, breaks, lacks yeses ...
reader.promise_answer(&promise_id, 50);      // no taker, taken, taken twice ...
```

`write` makes the bytes a reader takes: canonical bytes, ids, Merkle lists, key generation and yes blocks. `effect` is the arithmetic a signer reads before she signs. `verify_yes` is the signature test of the page.

Features: `cli` builds the `fbcore` binary the checkers drive; `story-keys` derives the page's test keys from names (never for real keys).

The data every reader must answer is in the repository's `conformance/` folder. Public domain, CC0 1.0.
