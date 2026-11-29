/-
  FoodBlock 2.0, the core (core.md sections 1 to 6), as a small model.

  The one assumption is a hypothesis, not an axiom: `HashInj` (a move's id is its hash; two moves with
  one id are one move).  The model has no bytes, hash, signature or Merkle: the `Oracle` class holds the
  two things that come from them (`idOf`, and `opens`: whether a show opens to a list), and a theorem about
  the model holds for every oracle.  The executable model (`Exec.lean`) fills the oracle from a digest.
  Amounts are `Nat`, in the smallest unit (the page's decimals are whole numbers of a fixed small unit).
-/
namespace FB

structure Id where n : Nat deriving DecidableEq, Inhabited
structure Key where n : Nat deriving DecidableEq, Inhabited
structure UnitT where n : Nat deriving DecidableEq, Inhabited
structure Root where n : Nat deriving DecidableEq, Inhabited
/-- a promise id: the making move's id and its place in `makes` -/
structure PRef where
  mid : Id
  place : Nat
deriving DecidableEq

/-- a list of ways, as the page writes it: `{ways, root}` -/
structure LRef where
  ways : Nat
  root : Root
deriving DecidableEq

/-- an entry of a fence's `to`: "self", "none", or a holder list -/
inductive ToE
  | self
  | none
  | lst (l : LRef)
deriving DecidableEq

/-- the fence: "any", or a list of entries -/
inductive To
  | any
  | only (es : List ToE)
deriving DecidableEq

/-- a way: keys with weights, perhaps `holder` (a weight), facts `(id, key)` with weights, a weight to reach, and a fence -/
structure Way where
  keys : List (Key × Nat)
  holder : Option Nat
  facts : List ((Id × Key) × Nat)
  reach : Nat
  to : To
deriving DecidableEq

/-- a show: the way used and its place in its list (the Merkle proof is the oracle's) -/
structure Shw where
  index : Nat
  way : Way
deriving DecidableEq

/-- a promise.  Fresh when `from_ = []`.  A list is its `{ways, root}`. -/
structure Prom where
  amount : Nat
  unit : UnitT
  issuer : LRef
  terms : LRef
  holder : LRef
  from_ : List (PRef × Nat)
deriving DecidableEq

structure Take where
  p : PRef
  terms : Shw
  holder : Option Shw
deriving DecidableEq

/-- a move.  `says` is the hash of its `says` bytes: the core never reads it.  `cites` are not modelled
    (they play no part). -/
structure Move where
  takes : List Take
  makes : List Prom
  fresh : List Shw           -- the `issuer` shows, one per fresh promise, in order
  says : Nat
deriving DecidableEq

/-- a block the reader accepts: a move, or a yes (a key and a move id).  A yes is one key's yes to one id:
    a yes block that covers many ids (the batch) is, in the model, one `yes` for each id it covers, so
    batching lies outside the model.  Refused blocks are not modelled: they read as nothing. -/
inductive Block
  | move (m : Move)
  | yes (i : Id) (k : Key)
deriving DecidableEq

/-- what the model takes from bytes and hashing.  `idOf`: a move's id (SHA-256 of its bytes).
    `opens`: whether a show opens to a list (the Merkle rule). -/
class Oracle where
  idOf : Move → Id
  opens : LRef → Shw → Bool
export Oracle (idOf)

/-- THE one assumption: the hash.  Two moves with one id are one move. -/
class HashInj [Oracle] : Prop where
  inj : ∀ a b : Move, idOf a = idOf b → a = b

variable [Oracle]
-- Rule 1 beyond the shape below (canonical bytes, limits, ordering, amounts above zero ...) is abstracted:
-- an arbitrary predicate on a move, as a function of the move alone.
variable (wf : Move → Prop)

/-! ### What the blocks give -/

def Given (B : List Block) (i : Id) (m : Move) : Prop := Block.move m ∈ B ∧ idOf m = i

/-- the yeses: pooled from every yes block.  A yes is data: the model has no way to make one that is not
    in the blocks.  A key said yes to an id (a move's, or a fact's: no difference). -/
def Yes (B : List Block) (i : Id) (k : Key) : Prop := Block.yes i k ∈ B

/-! ### Shape (the parts of rule 1 the laws read) -/

def Way.fenced (w : Way) : Prop := w.to ≠ To.any
def Way.hasNone (w : Way) : Prop := ∃ es, w.to = To.only es ∧ ToE.none ∈ es
def Way.hasHolder (w : Way) : Prop := ∃ n, w.holder = some n
def Opens (l : LRef) (s : Shw) : Prop := Oracle.opens l s = true

def freshProms (mv : Move) : List Prom := mv.makes.filter (fun p => p.from_.isEmpty)

def Shape (mv : Move) : Prop :=
  (freshProms mv).length = mv.fresh.length ∧
  (∀ tk ∈ mv.takes, ∀ hs, tk.holder = some hs → hs.way.holder = none) ∧
  (∀ s ∈ mv.fresh, s.way.holder = none ∧ s.way.facts = [])

def Rule1 (mv : Move) : Prop := wf mv ∧ Shape mv

/-! ### Promises -/

def PromOf (B : List Block) (p : PRef) (pr : Prom) : Prop :=
  ∃ mk, Given B p.mid mk ∧ Rule1 wf mk ∧ mk.makes[p.place]? = some pr

open Classical in
noncomputable def lookup (B : List Block) (p : PRef) : Option Prom :=
  if h : ∃ pr, PromOf wf B p pr then some h.choose else none

-- the promise a take names, read only for refs the move takes
open Classical in
noncomputable def Lt (L : PRef → Option Prom) (mv : Move) (q : PRef) : Option Prom :=
  if ∃ tk ∈ mv.takes, tk.p = q then L q else none

/-! ### Ways met -/

open Classical in
/-- the sum of the weights of the entries whose name satisfies `P` (exact) -/
noncomputable def wsum {α : Type} (P : α → Prop) (l : List (α × Nat)) : Nat :=
  (l.map fun x => if P x.1 then x.2 else 0).sum

open Classical in
/-- the weight that has said yes to the move `i`: its keys, `holder` if it has (`hm`), and its facts
    (a fact is met by that key's yes to that id) -/
noncomputable def weightOf (B : List Block) (i : Id) (hm : Prop) (w : Way) : Nat :=
  wsum (fun k => Yes B i k) w.keys + (if hm then w.holder.getD 0 else 0) +
  wsum (fun f : Id × Key => Yes B f.1 f.2) w.facts

/-- met: the weights that said yes reach `reach`, and one of them is a key of `keys` or `holder`
    (never a fact alone) -/
def Met (B : List Block) (i : Id) (hm : Prop) (w : Way) : Prop :=
  w.reach ≤ weightOf B i hm w ∧ ((∃ x ∈ w.keys, Yes B i x.1) ∨ (hm ∧ w.hasHolder))

def HolderMet (B : List Block) (i : Id) (tk : Take) : Prop :=
  ∃ hs, tk.holder = some hs ∧ Met B i False hs.way

def TermsMet (B : List Block) (i : Id) (tk : Take) : Prop :=
  Met B i (HolderMet B i tk) tk.terms.way

inductive WL
  | terms (p : PRef)
  | holder (p : PRef)
  | issuer (j : Nat)

def Unmet (B : List Block) (i : Id) (mv : Move) : WL → Prop
  | .terms p => ∃ tk ∈ mv.takes, tk.p = p ∧ ¬ TermsMet B i tk
  | .holder p => ∃ tk ∈ mv.takes, tk.p = p ∧ ∃ hs, tk.holder = some hs ∧ ¬ Met B i False hs.way
  | .issuer j => ∃ s, mv.fresh[j]? = some s ∧ ¬ Met B i False s.way

/-! ### Rules 3 to 6 -/

def R3 (T : PRef → Option Prom) (mv : Move) : Prop :=
  ∀ tk ∈ mv.takes, ∀ pr, T tk.p = some pr →
    Opens pr.terms tk.terms ∧ ∀ hs, tk.holder = some hs → Opens pr.holder hs ∧ tk.terms.way.hasHolder

def R4 (mv : Move) : Prop :=
  ∀ x ∈ List.zip (freshProms mv) mv.fresh, Opens x.1.issuer x.2 ∧ ¬ x.2.way.fenced

def drawnBy (pr : Prom) (q : PRef) : Nat := ((pr.from_.filter (fun x => x.1 = q)).map (·.2)).sum
/-- all that the move's promises draw from the take `q` -/
def drawn (mv : Move) (q : PRef) : Nat := (mv.makes.map (fun pr => drawnBy pr q)).sum
def DrawsFrom (pr : Prom) (q : PRef) : Prop := ∃ n, (q, n) ∈ pr.from_

def R5 (T : PRef → Option Prom) (mv : Move) : Prop :=
  (∀ tk ∈ mv.takes, ∀ t, T tk.p = some t → drawn mv tk.p ≤ t.amount) ∧
  ∀ pr ∈ mv.makes, pr.from_ ≠ [] →
    (∀ x ∈ pr.from_, 0 < x.2 ∧ ∃ tk ∈ mv.takes, tk.p = x.1) ∧
    pr.amount = (pr.from_.map (·.2)).sum ∧
    (∀ x ∈ pr.from_, ∀ t, T x.1 = some t →
        t.unit = pr.unit ∧ t.issuer = pr.issuer ∧ t.terms = pr.terms)

/-- a promise drawn from take `t` meets the fence of `w`: an entry of `to` it matches ("self" is the take's
    holder list; "none" meets no holder) -/
def ToOk (w : Way) (t pr : Prom) : Prop :=
  match w.to with
  | .any => True
  | .only es => ∃ e ∈ es, match e with
      | .self => pr.holder = t.holder
      | .none => False
      | .lst l => l = pr.holder

/-- the fence of the way `w` used on take `q` (the promise `t`).  Where `to` has no "none", all of the take
    is drawn and nothing drawn from it draws from another take. -/
def Fence (mv : Move) (q : PRef) (t : Prom) (w : Way) : Prop :=
  w.fenced →
    (∀ pr ∈ mv.makes, DrawsFrom pr q → ToOk w t pr) ∧
    (¬ w.hasNone → drawn mv q = t.amount ∧ ∀ pr ∈ mv.makes, DrawsFrom pr q → ∀ x ∈ pr.from_, x.1 = q)

def R6 (T : PRef → Option Prom) (mv : Move) : Prop :=
  ∀ tk ∈ mv.takes, ∀ t, T tk.p = some t →
    Fence mv tk.p t tk.terms.way ∧
    ∀ hs, tk.holder = some hs → Fence mv tk.p t hs.way

/-! ### The answer about a move -/

inductive MAns
  | missing
  | breaks (r : Nat)
  | lacksMakers (ms : Id → Prop)
  | lacksYeses (ws : WL → Prop)
  | stands (ks : Key → Prop)

def C2 (B : List Block) (mv : Move) : Prop :=
  ∃ tk ∈ mv.takes, ∃ mk, Given B tk.p.mid mk ∧ ¬ (Rule1 wf mk ∧ ∃ pr, mk.makes[tk.p.place]? = some pr)

def C3 (B : List Block) (mv : Move) : Prop := ∃ tk ∈ mv.takes, ¬ ∃ mk, Given B tk.p.mid mk

open Classical in
noncomputable def ansMove (B : List Block) (i : Id) (mv : Move) : MAns :=
  if ¬ Rule1 wf mv then .breaks 1
  else if C2 wf B mv then .breaks 2
  else if C3 B mv then .lacksMakers (fun m => ∃ tk ∈ mv.takes, tk.p.mid = m ∧ ¬ ∃ mk, Given B m mk)
  else if ¬ R3 (Lt (lookup wf B) mv) mv then .breaks 3
  else if ¬ R4 mv then .breaks 4
  else if ¬ R5 (Lt (lookup wf B) mv) mv then .breaks 5
  else if ¬ R6 (Lt (lookup wf B) mv) mv then .breaks 6
  else if ∃ w, Unmet B i mv w then .lacksYeses (Unmet B i mv)
  else .stands (fun k => mv.takes = [] ∧ mv.makes = [] ∧ Yes B i k)

open Classical in
noncomputable def ans (B : List Block) (i : Id) : MAns :=
  if h : ∃ mv, Given B i mv then ansMove wf B i h.choose else .missing

/-- a move stands, as the reader answers it -/
def Stands (B : List Block) (mv : Move) : Prop := ∃ ks, ansMove wf B (idOf mv) mv = MAns.stands ks

/-! ### The answer about a promise -/

def Step (B : List Block) (p q : PRef) : Prop :=
  ∃ mv pr, Given B p.mid mv ∧ Stands wf B mv ∧ mv.makes[p.place]? = some pr ∧ ∃ n, (q, n) ∈ pr.from_

inductive Anc (B : List Block) : PRef → PRef → Prop
  | one {p q} : Step wf B p q → Anc B p q
  | tr {p q r} : Step wf B p q → Anc B q r → Anc B p r

/-- the moves behind a promise: its maker, and, while makers stand, the makers of what it came from -/
def Behind (B : List Block) (p : PRef) (m : Id) : Prop := m = p.mid ∨ ∃ q, Anc wf B p q ∧ q.mid = m

def StandsId (B : List Block) (m : Id) : Prop := ∃ mv, Given B m mv ∧ Stands wf B mv

def PastBound (B : List Block) (p : PRef) (n : Nat) : Prop :=
  ∃ l : List Id, l.Nodup ∧ n < l.length ∧ ∀ m ∈ l, Behind wf B p m

def Incomplete (B : List Block) (p : PRef) (m : Id) : Prop := Behind wf B p m ∧ ¬ StandsId wf B m

def Taker (B : List Block) (p : PRef) (t : Id) : Prop :=
  ∃ mv, Given B t mv ∧ Stands wf B mv ∧ ∃ tk ∈ mv.takes, tk.p = p

/-- the key `k` is in a way that taker `t` shows for `p`, and said yes to `t` -/
def Named (B : List Block) (p : PRef) (t : Id) (k : Key) : Prop :=
  ∃ mv, Given B t mv ∧ ∃ tk ∈ mv.takes, tk.p = p ∧ Yes B t k ∧
    ((∃ n, (k, n) ∈ tk.terms.way.keys) ∨
     ∃ hs, tk.holder = some hs ∧ ∃ n, (k, n) ∈ hs.way.keys)

def Twice (B : List Block) (p : PRef) : Prop := ∃ t1 t2, t1 ≠ t2 ∧ Taker wf B p t1 ∧ Taker wf B p t2

def KeysN (B : List Block) (p : PRef) (k : Key) : Prop :=
  ∃ t1 t2, t1 ≠ t2 ∧ Taker wf B p t1 ∧ Taker wf B p t2 ∧ Named B p t1 k ∧ Named B p t2 k

/-- the conflicts: each promise `p` came from that was taken twice, with takers and keys -/
structure Conf where
  is : PRef → Prop
  tk : PRef → Id → Prop
  ky : PRef → Key → Prop

def confOf (B : List Block) (p : PRef) : Conf :=
  ⟨fun q => Anc wf B p q ∧ Twice wf B q, fun q => Taker wf B q, fun q => KeysN wf B q⟩

inductive PAns
  | noSuch
  | pastBound
  | incomplete (l : Id → Prop)
  | noTaker (c : Conf)
  | taken (ts : Id → Prop) (c : Conf)
  | twice (ts : Id → Prop) (ks : Key → Prop) (c : Conf)

open Classical in
noncomputable def pans (B : List Block) (p : PRef) (n : Nat) : PAns :=
  if ∃ mv, Given B p.mid mv ∧ (¬ Rule1 wf mv ∨ mv.makes.length ≤ p.place) then .noSuch
  else if PastBound wf B p n then .pastBound
  else if ∃ m, Incomplete wf B p m then .incomplete (Incomplete wf B p)
  else if Twice wf B p then .twice (Taker wf B p) (KeysN wf B p) (confOf wf B p)
  else if ∃ t, Taker wf B p t then .taken (Taker wf B p) (confOf wf B p)
  else .noTaker (confOf wf B p)

end FB
