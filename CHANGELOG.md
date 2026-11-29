# Changelog

## 2.0.0

FoodBlock 2.0 is a new protocol, not an update of 1.x. The protocol is one page, `core.md`, and a reader can be built from that page alone.

What it is:

- **One shape, the promise**: *if this happens, this of mine becomes yours, and this person settles it.* One thing the core reads, the move. Three laws: her word only, named yes, bounded checking.
- **Two block types, told by `type`**: a `"move"` and a `"yes"`. Any other type is refused. A move is flat, `{type, takes?, cites?, makes?, says?}`, and its id is the SHA-256 of its own canonical bytes. Every block has one limit, 65,536 bytes and 32 levels.
- **A yes is batched**: `{type, key, root, count, moves, signature}`. The key signs `{"count":N,"root":"...","yes":true}`, where `root` is the Merkle root of `count` move ids, with the FIPS 205 context string `foodblock`. One signature can cover many moves, and `moves` may be cut down for a stranger or joined with another yes of the same signature.
- **One signature scheme, SLH-DSA-SHA2-128s (FIPS 205), and one assumption, the hash.** A new scheme or a new hash is a new block type. Only a key spelt `slh-dsa-sha2-128s:` and 64 lowercase hex can say yes.
- **Ways are typed**: `{keys?, holder?, facts?, reach, to}`. A fact is a key and an id: it has said yes when that key's yes to that id is among the blocks, and it only adds weight. The fence `to` is "any", or a list of holder lists, "self" and "none". No meaning is read from inside a text.
- **Blame is a law and is proved in Lean**: a promise taken twice names every key that said yes to two takers through ways shown for it.
- **`says`** is the SHA-256 of the signer's own words, which travel beside the move and are never read by the core.
- **The reader is honest**: `move(id)` judges that move alone and takes no bound; history is `promise(id, bound)`. `effect(move, blocks, mine)` is the arithmetic of a draft move for a signer: what leaves her, what arrives, what she owes, and which ways and fences it uses. Nothing is hers unless she says so in `mine`.
- **One reader in Rust** (`foodblock-core`), compiled to WebAssembly for the npm package `foodblock`, with a tiny writer (`keygen`, `makePromise`, `makeMove`, `sign`). No wallet, no policy, no storage, no transport. Two further readers in JavaScript, and a Lean model, are checkers and are never shipped.
- **`conformance/` is data only**: worlds with signed blocks and exact answers, the 28 signature cases and the cases of `effect`. A reader in any language can be tested against it. `./gate` holds the page to a word count and makes four readers give every question exactly the page's answer.

What left 1.x:

- The old block shape, the seven types and seven verbs, `seq` and `audience`.
- Ed25519 and the other signature suites, and rule sets.
- The SDKs for each language, the MCP server, the command line, the node and the spec folder.

Version 1.x history is in git.
