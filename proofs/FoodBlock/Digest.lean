import FoodBlock.Exec
import Lean.Data.Json
/-!
  Reading a digest and running the executable model on it.  Everything in a digest is a number or a
  list: the harness (`check/lean/digest.mjs`) turns bytes into ids, shapes and oracle answers, because the
  model has no bytes, SHA-256, signature or Merkle.  Ids, keys, units and roots are numbers the harness
  assigned; it maps the answers back.
-/
open Lean
namespace FB

abbrev P := Except String

def jget (j : Json) (k : String) : P Json := j.getObjVal? k
def jnat (j : Json) : P Nat := j.getNat?
def jarr (j : Json) : P (Array Json) := j.getArr?
def jbig (j : Json) : P Nat :=
  match j.getStr? with
  | .ok s => match s.toNat? with | some n => .ok n | none => .error s!"not a number: {s}"
  | .error _ => j.getNat?
def mapA {α} (j : Json) (f : Json → P α) : P (List α) := do (← jarr j).toList.mapM f
def jlref (j : Json) : P LRef := do
  let a ← jarr j
  if a.size = 2 then return ⟨← jnat a[0]!, ⟨← jnat a[1]!⟩⟩ else throw "lref"

def jway (j : Json) : P Way := do
  let keys ← mapA (← jget j "keys") fun x => do
    let a ← jarr x
    return (⟨← jnat a[0]!⟩, ← jnat a[1]!)
  let holder ← match (← jget j "holder") with
    | .null => pure none
    | h => pure (some (← jnat h))
  let facts ← mapA (← jget j "facts") fun x => do
    let a ← jarr x
    return ((⟨← jnat a[0]!⟩, (⟨← jnat a[1]!⟩ : Key)), ← jnat a[2]!)
  let reach ← jnat (← jget j "reach")
  let tj ← jget j "to"
  let to ← match tj with
    | .str "any" => pure To.any
    | _ => do
      let es ← mapA tj fun e => match e with
        | .str "self" => pure ToE.self
        | .str "none" => pure ToE.none
        | l => do pure (ToE.lst (← jlref l))
      pure (To.only es)
  return ⟨keys, holder, facts, reach, to⟩

def jshow (j : Json) : P Shw := do return ⟨← jnat (← jget j "index"), ← jway (← jget j "way")⟩

def jprref (j : Json) : P PRef := do
  let a ← jarr j
  return ⟨⟨← jnat a[0]!⟩, ← jnat a[1]!⟩

def jtake (j : Json) : P Take := do
  let hj ← jget j "holder"
  let holder ← match hj with | .null => pure none | h => pure (some (← jshow h))
  return ⟨← jprref (← jget j "p"), ← jshow (← jget j "terms"), holder⟩

def jprom (j : Json) : P Prom := do
  let from_ ← mapA (← jget j "from") fun x => do
    let a ← jarr x
    return (⟨⟨← jnat a[0]!⟩, ← jnat a[1]!⟩, ← jbig a[2]!)
  return ⟨← jbig (← jget j "amount"), ⟨← jnat (← jget j "unit")⟩, ← jlref (← jget j "issuer"),
    ← jlref (← jget j "terms"), ← jlref (← jget j "holder"), from_⟩

def jmove (j : Json) (says : Nat) : P Move := do
  return ⟨← mapA (← jget j "takes") jtake, ← mapA (← jget j "makes") jprom,
    ← mapA (← jget j "fresh") jshow, says⟩

structure Digest where
  blocks : List Block
  bad : List Id                           -- moves whose rule 1 the harness says fails
  opens : List (LRef × Shw)
  qs : List Json

def jdigest (j : Json) : P Digest := do
  let mut blocks : List Block := []
  let mut bad : List Id := []
  for b in (← jarr (← jget j "blocks")) do
    let k ← (← jget b "k").getStr?
    if k == "move" then
      let id ← jnat (← jget b "id")
      let wf ← (← jget b "wf").getBool?
      let m ← jmove (← jget b "move") id
      blocks := blocks ++ [Block.move m]
      if !wf then bad := bad ++ [⟨id⟩]
    else
      blocks := blocks ++ [Block.yes ⟨← jnat (← jget b "id")⟩ ⟨← jnat (← jget b "key")⟩]
  let opens ← mapA (← jget j "opens") fun o => do
    return (← jlref (← jget o "list"), ← jshow o)
  return ⟨blocks, bad, opens, (← jarr (← jget j "questions")).toList⟩

/-! ### answers as JSON -/

def idJ (i : Id) : Json := Json.num i.n
def keyJ (k : Key) : Json := Json.num k.n
def prJ (p : PRef) : Json := Json.arr #[Json.num p.mid.n, Json.num p.place]
def wlJ : WL → Json
  | .terms p => Json.arr #[Json.str "terms", prJ p]
  | .holder p => Json.arr #[Json.str "holder", prJ p]
  | .issuer j => Json.arr #[Json.str "issuer", Json.num j]
def lj {α} (f : α → Json) (l : List α) : Json := Json.arr (l.map f).toArray
def confJ (c : XConf) : Json :=
  Json.mkObj [("promise", prJ c.p), ("takers", lj idJ c.takers), ("keys", lj keyJ c.keys)]

def ansJ : XAns → Json
  | .missing => Json.mkObj [("answer", "missing")]
  | .breaks r => Json.mkObj [("answer", "breaks"), ("rule", Json.num r)]
  | .lacksMakers ms => Json.mkObj [("answer", "lacks makers"), ("makers", lj idJ ms)]
  | .lacksYeses ws => Json.mkObj [("answer", "lacks yeses"), ("ways", lj wlJ ws)]
  | .stands ks => Json.mkObj [("answer", "stands"), ("keys", lj keyJ ks)]

def pansJ : XPAns → Json
  | .noSuch => Json.mkObj [("rung", "no such promise")]
  | .pastBound => Json.mkObj [("rung", "past the bound")]
  | .incomplete ms => Json.mkObj [("rung", "incomplete"), ("incomplete", lj idJ ms)]
  | .noTaker c => Json.mkObj [("rung", "no taker"), ("conflicts", lj confJ c)]
  | .taken ts c => Json.mkObj [("rung", "taken"), ("takers", lj idJ ts), ("conflicts", lj confJ c)]
  | .twice ts ks c => Json.mkObj [("rung", "taken twice"), ("takers", lj idJ ts), ("keys", lj keyJ ks),
      ("conflicts", lj confJ c)]

/-- run every question of a digest -/
def runDigest (j : Json) : P (List Json) := do
  let d ← jdigest j
  let tbl := d.opens
  let O : Oracle := { idOf := fun m => ⟨m.says⟩, opens := fun l s => tbl.any fun x => decide (x.1 = l ∧ x.2 = s) }
  letI := O
  let wf : Move → Bool := fun m => !(d.bad.contains ⟨m.says⟩)
  d.qs.mapM fun q => do
    let kind ← (← jget q "q").getStr?
    if kind == "move" then
      return ansJ (eAns wf d.blocks ⟨← jnat (← jget q "id")⟩)
    else
      let p : PRef := ⟨⟨← jnat (← jget q "mid")⟩, ← jnat (← jget q "place")⟩
      return pansJ (ePans wf d.blocks p (← jnat (← jget q "bound")))

end FB
