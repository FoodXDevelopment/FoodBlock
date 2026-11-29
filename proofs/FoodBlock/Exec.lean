import FoodBlock.Model
/-!
  The executable model: the SAME rules as `Model.lean`, written as plain functions over finite lists
  (no `Classical`, no `choose`), so that `lake exe fbmodel` can run them on a world.

  It is NOT proved equal to `Model.lean` (that would be a second development).  It is checked the way every
  reader is: the world files' questions, with the answers the page gives (`check/lean/run.mjs`).
  Each function is named after the model definition it mirrors (`eAnsMove` is `ansMove`, ...).
  Payloads are lists (the model's sets); the page's sorted order is not modelled.
-/
namespace FB
section exec
variable [Oracle]

def eYes (B : List Block) (i : Id) (k : Key) : Bool := B.any fun b => decide (b = Block.yes i k)

def eGiven (B : List Block) (i : Id) : Option Move :=
  B.findSome? fun
    | .move m => if idOf m = i then some m else none
    | _ => none

def eFresh (mv : Move) : List Prom := mv.makes.filter (fun p => p.from_.isEmpty)

def eShape (mv : Move) : Bool :=
  (eFresh mv).length == mv.fresh.length &&
  mv.takes.all (fun tk => match tk.holder with | some hs => hs.way.holder.isNone | none => true) &&
  mv.fresh.all (fun s => s.way.holder.isNone && s.way.facts.isEmpty)

/-- `wf` is the oracle's verdict on the rest of rule 1 -/
def eRule1 (wf : Move → Bool) (mv : Move) : Bool := wf mv && eShape mv

def eLookup (wf : Move → Bool) (B : List Block) (p : PRef) : Option Prom :=
  B.findSome? fun
    | .move mk => if idOf mk = p.mid && eRule1 wf mk then mk.makes[p.place]? else none
    | _ => none

def eOpens (l : LRef) (s : Shw) : Bool := Oracle.opens l s

def ewsum {α : Type} (P : α → Bool) (l : List (α × Nat)) : Nat :=
  (l.map fun x => if P x.1 then x.2 else 0).sum

def eWeight (B : List Block) (i : Id) (hm : Bool) (w : Way) : Nat :=
  ewsum (fun k => eYes B i k) w.keys + (if hm then w.holder.getD 0 else 0) +
  ewsum (fun f : Id × Key => eYes B f.1 f.2) w.facts

def eMet (B : List Block) (i : Id) (hm : Bool) (w : Way) : Bool :=
  decide (w.reach ≤ eWeight B i hm w) &&
  (w.keys.any (fun x => eYes B i x.1) || (hm && w.holder.isSome))

def eHolderMet (B : List Block) (i : Id) (tk : Take) : Bool :=
  match tk.holder with | some hs => eMet B i false hs.way | none => false

def eTermsMet (B : List Block) (i : Id) (tk : Take) : Bool := eMet B i (eHolderMet B i tk) tk.terms.way

/-- the ways not met, as the model's `Unmet` -/
def eUnmet (B : List Block) (i : Id) (mv : Move) : List WL :=
  (mv.takes.filter (fun tk => !eTermsMet B i tk)).map (fun tk => WL.terms tk.p) ++
  (mv.takes.filterMap (fun tk => match tk.holder with
      | some hs => if eMet B i false hs.way then none else some (WL.holder tk.p)
      | none => none)) ++
  -- `issuer:<place in makes>`: the place among ALL the move's makes of the j-th fresh promise
  (let places := ((mv.makes.zipIdx).filter (fun (pr, _) => pr.from_.isEmpty)).map (·.2)
   (List.zip mv.fresh places).filterMap (fun (s, pl) => if eMet B i false s.way then none else some (WL.issuer pl)))

def eFenced (w : Way) : Bool := decide (w.to ≠ To.any)
def eHasNone (w : Way) : Bool := match w.to with | .only es => es.any (fun e => decide (e = ToE.none)) | .any => false

def eR3 (wf : Move → Bool) (B : List Block) (mv : Move) : Bool :=
  mv.takes.all fun tk => match eLookup wf B tk.p with
    | some pr => eOpens pr.terms tk.terms &&
        (match tk.holder with | some hs => eOpens pr.holder hs && tk.terms.way.holder.isSome | none => true)
    | none => true

def eR4 (mv : Move) : Bool :=
  (List.zip (eFresh mv) mv.fresh).all fun x => eOpens x.1.issuer x.2 && !eFenced x.2.way

def eDrawsFrom (pr : Prom) (q : PRef) : Bool := pr.from_.any fun x => decide (x.1 = q)

def eR5 (wf : Move → Bool) (B : List Block) (mv : Move) : Bool :=
  (mv.takes.all fun tk => match eLookup wf B tk.p with
    | some t => decide (drawn mv tk.p ≤ t.amount) | none => true) &&
  (mv.makes.all fun pr => pr.from_.isEmpty ||
    ((pr.from_.all fun x => decide (0 < x.2) && mv.takes.any (fun tk => decide (tk.p = x.1))) &&
     decide (pr.amount = (pr.from_.map (·.2)).sum) &&
     (pr.from_.all fun x => match eLookup wf B x.1 with
       | some t => decide (t.unit = pr.unit ∧ t.issuer = pr.issuer ∧ t.terms = pr.terms)
       | none => true)))

def eToOk (w : Way) (t pr : Prom) : Bool :=
  match w.to with
  | .any => true
  | .only es => es.any fun e => match e with
      | .self => decide (pr.holder = t.holder)
      | .none => false
      | .lst l => decide (l = pr.holder)

def eFence (mv : Move) (q : PRef) (t : Prom) (w : Way) : Bool :=
  !eFenced w ||
  ((mv.makes.all fun pr => !eDrawsFrom pr q || eToOk w t pr) &&
   (eHasNone w ||
     (decide (drawn mv q = t.amount) &&
      (mv.makes.all fun pr => !eDrawsFrom pr q || pr.from_.all fun x => decide (x.1 = q)))))

def eR6 (wf : Move → Bool) (B : List Block) (mv : Move) : Bool :=
  mv.takes.all fun tk => match eLookup wf B tk.p with
    | some t => eFence mv tk.p t tk.terms.way &&
        (match tk.holder with | some hs => eFence mv tk.p t hs.way | none => true)
    | none => true

def eC2 (wf : Move → Bool) (B : List Block) (mv : Move) : Bool :=
  mv.takes.any fun tk => match eGiven B tk.p.mid with
    | some mk => !(eRule1 wf mk && (mk.makes[tk.p.place]?).isSome)
    | none => false

def eMissing (B : List Block) (mv : Move) : List Id :=
  ((mv.takes.filter fun tk => (eGiven B tk.p.mid).isNone).map (·.p.mid)).eraseDups

/-- the answer about a move, as lists -/
inductive XAns
  | missing
  | breaks (r : Nat)
  | lacksMakers (ms : List Id)
  | lacksYeses (ws : List WL)
  | stands (ks : List Key)

def eAnsMove (wf : Move → Bool) (B : List Block) (i : Id) (mv : Move) : XAns :=
  if !eRule1 wf mv then .breaks 1
  else if eC2 wf B mv then .breaks 2
  else if !(eMissing B mv).isEmpty then .lacksMakers (eMissing B mv)
  else if !eR3 wf B mv then .breaks 3
  else if !eR4 mv then .breaks 4
  else if !eR5 wf B mv then .breaks 5
  else if !eR6 wf B mv then .breaks 6
  else if !(eUnmet B i mv).isEmpty then .lacksYeses (eUnmet B i mv)
  else .stands (if mv.takes.isEmpty && mv.makes.isEmpty then
      (B.filterMap (fun b => match b with | .yes j k => if j = i then some k else none | _ => none)).eraseDups
    else [])

def eAns (wf : Move → Bool) (B : List Block) (i : Id) : XAns :=
  match eGiven B i with | some mv => eAnsMove wf B i mv | none => .missing

def eStands (wf : Move → Bool) (B : List Block) (mv : Move) : Bool :=
  match eAnsMove wf B (idOf mv) mv with | .stands _ => true | _ => false

/-! ### promises -/

/-- `Step`: the promises a promise comes from, when its maker stands -/
def eStep (wf : Move → Bool) (B : List Block) (p : PRef) : List PRef :=
  match eGiven B p.mid with
  | some mv => if eStands wf B mv then
      (match mv.makes[p.place]? with | some pr => pr.from_.map (·.1) | none => []) else []
  | none => []

/-- the promises it came from, at any depth (`Anc`) -/
partial def eAnc (wf : Move → Bool) (B : List Block) (todo seen : List PRef) : List PRef :=
  match todo with
  | [] => seen
  | q :: rest =>
    let ns := (eStep wf B q).filter (fun r => !(seen.contains r) && !(rest.contains r))
    eAnc wf B (rest ++ ns) (seen ++ ns)

def eBehind (wf : Move → Bool) (B : List Block) (p : PRef) : List Id :=
  (p.mid :: ((eAnc wf B [p] []).map (·.mid))).eraseDups

def eStandsId (wf : Move → Bool) (B : List Block) (m : Id) : Bool :=
  match eGiven B m with | some mv => eStands wf B mv | none => false

def eTakers (wf : Move → Bool) (B : List Block) (p : PRef) : List Id :=
  (B.filterMap fun b => match b with
    | .move mv => if eStands wf B mv && mv.takes.any (fun tk => decide (tk.p = p)) then some (idOf mv) else none
    | _ => none).eraseDups

def eNamed (B : List Block) (p : PRef) (t : Id) (k : Key) : Bool :=
  match eGiven B t with
  | some mv => mv.takes.any fun tk => decide (tk.p = p) && eYes B t k &&
      (tk.terms.way.keys.any (fun x => decide (x.1 = k)) ||
       (match tk.holder with | some hs => hs.way.keys.any (fun x => decide (x.1 = k)) | none => false))
  | none => false

/-- the keys of the ways the takers showed -/
def eShownKeys (B : List Block) (p : PRef) (ts : List Id) : List Key :=
  (ts.flatMap fun t => match eGiven B t with
    | some mv => mv.takes.flatMap fun tk =>
        if tk.p = p then tk.terms.way.keys.map (·.1) ++
          (match tk.holder with | some hs => hs.way.keys.map (·.1) | none => [])
        else []
    | none => []).eraseDups

/-- `KeysN`: keys named by at least two takers -/
def eKeysN (wf : Move → Bool) (B : List Block) (p : PRef) : List Key :=
  let ts := eTakers wf B p
  (eShownKeys B p ts).filter fun k => decide (2 ≤ (ts.filter fun t => eNamed B p t k).length)

structure XConf where
  p : PRef
  takers : List Id
  keys : List Key

def eConfs (wf : Move → Bool) (B : List Block) (p : PRef) : List XConf :=
  ((eAnc wf B [p] []).filter fun q => 2 ≤ (eTakers wf B q).length).map
    fun q => ⟨q, eTakers wf B q, eKeysN wf B q⟩

inductive XPAns
  | noSuch
  | pastBound
  | incomplete (ms : List Id)
  | noTaker (c : List XConf)
  | taken (ts : List Id) (c : List XConf)
  | twice (ts : List Id) (ks : List Key) (c : List XConf)

def ePans (wf : Move → Bool) (B : List Block) (p : PRef) (n : Nat) : XPAns :=
  if (B.any fun b => match b with
      | .move mv => idOf mv = p.mid && (!eRule1 wf mv || decide (mv.makes.length ≤ p.place))
      | _ => false) then .noSuch
  else if n < (eBehind wf B p).length then .pastBound
  else if !((eBehind wf B p).filter fun m => !eStandsId wf B m).isEmpty then
    .incomplete ((eBehind wf B p).filter fun m => !eStandsId wf B m)
  else if 2 ≤ (eTakers wf B p).length then .twice (eTakers wf B p) (eKeysN wf B p) (eConfs wf B p)
  else if 1 ≤ (eTakers wf B p).length then .taken (eTakers wf B p) (eConfs wf B p)
  else .noTaker (eConfs wf B p)

end exec
end FB
