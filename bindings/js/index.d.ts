// The answer shapes of core.md.
export type PromiseAnswer =
  | { rung: 'no such promise' }
  | { rung: 'past the bound' }
  | { rung: 'incomplete'; incomplete: string[] }
  | { rung: 'no taker'; conflicts: Conflict[] }
  | { rung: 'taken'; takers: string[]; conflicts: Conflict[] }
  | { rung: 'taken twice'; takers: string[]; keys: string[]; conflicts: Conflict[] };
export interface Conflict { promise: string; takers: string[]; keys: string[] }
export type MoveAnswer =
  | { answer: 'missing' }
  | { answer: 'breaks'; rule: 1 | 2 | 3 | 4 | 5 | 6 }
  | { answer: 'lacks makers'; makers: string[] }
  | { answer: 'lacks yeses'; ways: string[] }
  | { answer: 'stands'; keys?: string[] };

/** A block is bytes (a Uint8Array, a Buffer too) or text read as its UTF-8. Anything else is a refused block (see README.md). */
export type Block = Uint8Array | string;

export interface Reader {
  /** The move, judged alone: no bound, and nothing of the moves behind its takes. */
  move(id: string): MoveAnswer;
  /** `bound` is a whole number of at least 1, a number or a bigint, of any size; anything else throws a RangeError. */
  promise(id: string, bound: number | bigint): PromiseAnswer;
  /** How many of the given blocks were refused. */
  readonly refused: number;
  /** Let go of the reader's memory now. Not needed in normal use: the garbage collector does it. A freed reader cannot be asked again. */
  free(): void;
  [Symbol.dispose](): void;
}
export function makeReader(blocks: readonly Block[]): Reader;
/** The yes: SLH-DSA-SHA2-128s. `key` and `signature` are text, `message` is bytes. */
export function verify(key: string, signature: string, message: Uint8Array): boolean;

/** What she says is hers: her keys, and the holder lists (`{ ways, root }`) she knows to be hers. Nothing is ever inferred from a take. A member that is not of this shape names nothing. */
export interface Mine { keys: readonly string[]; holders: ReadonlyArray<{ ways: number; root: string }> }
export interface ListHead { ways: number; root: string }
export interface Item { promise: string; unit: string; value: string; issuer: ListHead; terms: ListHead; holder: ListHead }
/** What a signer reads before she signs (see core.md, the reader section). Pure arithmetic: it judges nothing. `move` is the bytes of an unsigned move, `blocks` are those the reader would be given, `mine` is hers.
 *  Throws when `move` is not a move of the page's shape. Every list is in ascending order of the UTF-8 bytes of each id, key or `use` text. */
export interface Effect {
  /** The move's id, 64 lowercase hex. */
  move: string;
  /** The move's `says` hash, when it has one. */
  says?: string;
  /** Each take that has one of her keys in its shown terms way or holder way, as its maker made it, or `{ promise, missing: true }` when the maker is not among the blocks, breaks rule 1 or has no such place. */
  leaves: Array<Item | { promise: string; missing: true }>;
  /** Each promise the move makes whose holder list is in `mine.holders` or is the one way list of one of her keys. */
  arrives: Item[];
  /** Each fresh promise whose shown issuer way has one of her keys. */
  owes: Item[];
  /** Every promise the move makes that is not in `arrives`. */
  others: Item[];
  /** Each way the move shows. `alone` is true when the way could be met with none of her keys saying yes (keys that can say yes, `holder` and facts counted as they could). */
  ways: Array<{ use: string; to: 'any' | Array<'self' | 'none' | { ways: number; root: string }>; others: string[]; alone: boolean }>;
}
export function effect(move: Block, blocks: readonly Block[], mine: Mine): Effect;

// ---- the writer. No wallet, no policy, no storage, no transport.

/** A key pair: `key` is `slh-dsa-sha2-128s:` and 64 hex; `secretKey` is 64 bytes in 128 lowercase hex. Keep it secret. */
export interface KeyPair { key: string; secretKey: string }
/** FIPS 205 key generation, from secure randomness (`crypto.getRandomValues`). */
export function keygen(): KeyPair;

/** A way is a key (that key alone, weight 1, reach 1), or keys with weights, perhaps a `holder` weight and `facts` (move id to key to weight), a reach, and a fence. `to` is 'any', or an array of 'self', 'none' and lists. */
export type Way = string | { keys?: Record<string, number>; holder?: number; facts?: Record<string, Record<string, number>>; reach?: number; to?: 'any' | Array<'self' | 'none' | List> };
/** A list is one way or an array of ways. */
export type List = Way | Way[];

/** A promise ready to put in a move (not a JavaScript Promise). After `makeMove` returns it, it has its `id`. A fresh one shows way 0 of its issuer list, which must be open. */
export interface FbPromise {
  amount: { unit: string; value: string };
  from?: Record<string, string>;
  id?: string;
  readonly [part: string]: unknown;
}
export interface FreshPromise { value: string; unit: string; issuer: List; holder: List; terms: List }
export interface CarriedPromise { from: Array<FbPromise | [FbPromise, string]>; holder: List; value?: string }
/** A promise: fresh, or carrying on the promises of `from` (their issuer, unit and terms; the whole amount of one take unless `value` is written). */
export function makePromise(p: FreshPromise | CarriedPromise): FbPromise;

export interface Take { promise: FbPromise; terms?: number; holder?: number }
/** `says` is the 64 lowercase hex of the SHA-256 of her words (`saysHash`). The words travel beside the move; the core never sees them. */
export interface MoveSpec { takes?: Array<FbPromise | Take>; makes?: FbPromise[]; cites?: string[]; says?: string;
  /** Her words, text or bytes. The writer puts 32 bytes of secure randomness before them (unless `salt: false`), sets `says` to the SHA-256 of those bytes and returns them as `wordsBytes`. Writer convention, not a core rule. */
  words?: string | Uint8Array; salt?: boolean }
export interface MadeMove { id: string; block: Uint8Array; makes: Array<FbPromise & { id: string }>; /** the exact words bytes whose SHA-256 is `says`; keep them and hand them on beside the move */ wordsBytes?: Uint8Array }
/** The words a writer made with its salt: the first 32 bytes and the rest. */
export function openWords(wordsBytes: Uint8Array): { salt: Uint8Array; content: Uint8Array };
/** A move: its canonical bytes (`block`), its `id`, and its promises with their ids. It reads its own block with the reader first and throws when the reader would refuse it or the move breaks rule 1. */
export function makeMove(m?: MoveSpec): MadeMove;

/** One yes block (bytes) over a move id or an array of move ids, under one signature: the key's signature of `{"count":<n>,"root":"<root>","yes":true}` with the context `foodblock`. It signs with Node's native SLH-DSA (OpenSSL) when there is one, and with the WebAssembly signer where there is not (`native: false` forces it); the yes has the same shape either way.
 *  It throws when there is no id, an id is not 64 lowercase hex, or the block would be over 65,536 bytes (batch fewer ids). */
export function sign(secretKey: string, moveIds: string | string[], options?: { native?: boolean }): Promise<Uint8Array>;

/** The SHA-256 of her words, 64 lowercase hex: what a move's `says` holds. */
export function saysHash(words: Uint8Array): string;

/** The keys that are in the `keys` of every way of a terms list and needed in each (the other keys, the `holder` and the facts cannot reach without them): every double take of a promise with these terms names them. Sorted. */
export function accountable(terms: List): string[];
