# Security

## Reporting a weakness

Email hello@foodx.network with "Security" in the subject. Please do not open a public issue.

Tell us what you found, how to reproduce it, and which part it affects (the page, the Rust core, the WebAssembly package or a checker). We reply within 3 working days, keep you told as we fix it, and credit you when it is public unless you ask us not to.

## What counts

- A move that stands when it should not, or does not when it should.
- A signature that verifies when it should not, or is refused when it should verify.
- Two readers that disagree on an answer (the gate's differential test finds these).
- A panic, a hang or a runaway use of memory in the reader on any input.

## Known limits

- The Rust verifier uses the `slh-dsa` crate at `0.2.0-rc.5`. It is a release candidate and its authors say it has not been audited. The two JavaScript checkers verify with Node's own `crypto`, so a signature flaw would have to hit both.
- `sign()` in the JavaScript package signs with Node's own SLH-DSA (`node:crypto`, OpenSSL) whenever it is available. The unaudited `slh-dsa` crate signs only where no native signer exists (browsers, or a Node built without SLH-DSA), or when `{ native: false }` is asked. Neither is claimed to run in constant time. Sign on a machine you trust, and keep `secretKey` out of logs and out of anything shared: the key text shown in a story is derived from a name, so anyone can make it. A real key must come from `keygen()`, which draws secure randomness (FIPS 205 key generation).
- A yes is made with the context string `foodblock`. A signature made with another context, or none, is no yes. One signature covers many moves (a Merkle root and its width): a signer must never sign a root she was merely handed, only one she built from moves she has read. A wallet shows what a yes does with `effect()`, which is arithmetic only.
- `says` is the hash of her words. Short, guessable words can be found from the hash, so the writer adds random bytes to them. Words can go missing: take no promise without its words.
- A fact is a key's yes to an id, so a key that signs two readings that contradict each other is not caught by the core: meaning is hers.
- The protocol rests on one assumption: SHA-256 is a good hash. If it breaks, the protocol breaks.
- The protocol does not keep a lost key safe, and it cannot stop someone who holds your key from signing with it.

## Supported versions

Only the current version, FoodBlock 2.0.
