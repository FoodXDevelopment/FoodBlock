import FoodBlock.Blame
set_option linter.deprecated false
set_option linter.unusedSectionVars false
set_option linter.unusedVariables false
set_option linter.unusedSimpArgs false
/-!
  (d) The fact-weight trap, as a concrete world.

  The way `{a(1) + b(1) + fact(1), reach 2}` (the fact is `c`'s yes to the id `F`).  Move `m2` takes the
  promise and shows this way; `a` and the fact say yes.  Move `m3` takes the same promise and shows the same
  way; `b` and the fact say yes.  Both stand, so the promise is taken twice, and NO key is named: `a` said yes
  to one taker only, `b` to one only, and `c` is a fact, not in any `keys`.
  So a fact's weight can break the guarantee of (b) and (c); `sufficient_one_way` is the condition that holds.

  Stated for every oracle (`idOf`, `opens`) in which the way opens in the promise's terms list.
-/
namespace FB
open Classical

section trap
variable [Oracle] [HashInj]

def ka : Key := ⟨1⟩
def kb : Key := ⟨2⟩
def kc : Key := ⟨3⟩
def kl : Key := ⟨4⟩
def LT : LRef := ⟨1, ⟨1⟩⟩
def LI : LRef := ⟨1, ⟨2⟩⟩
def LH : LRef := ⟨1, ⟨3⟩⟩
/-- the way {a(1)+b(1)+fact(1) reach 2}; `F` is the fact's id -/
def trapWay (F : Id) : Way := ⟨[(ka, 1), (kb, 1)], none, [((F, kc), 1)], 2, To.any⟩
def issWay : Way := ⟨[(kl, 1)], none, [], 1, To.any⟩
def trapProm : Prom := ⟨10, ⟨0⟩, LI, LT, LH, []⟩
def tm1 : Move := ⟨[], [trapProm], [⟨0, issWay⟩], 1⟩
def tk0 (F : Id) : Take := ⟨⟨idOf tm1, 0⟩, ⟨0, trapWay F⟩, none⟩
def tm2 (F : Id) : Move := ⟨[tk0 F], [], [], 2⟩
def tm3 (F : Id) : Move := ⟨[tk0 F], [], [], 3⟩
def trapB (F : Id) : List Block :=
  [.move tm1, .move (tm2 F), .move (tm3 F), .yes (idOf tm1) kl, .yes (idOf (tm2 F)) ka,
   .yes (idOf (tm3 F)) kb, .yes F kc]
def trapP : PRef := ⟨idOf tm1, 0⟩

theorem trap_yes (F : Id) (x : Id) (k : Key) :
    Yes (trapB F) x k ↔ (x = idOf tm1 ∧ k = kl) ∨ (x = idOf (tm2 F) ∧ k = ka) ∨
      (x = idOf (tm3 F) ∧ k = kb) ∨ (x = F ∧ k = kc) := by
  simp [Yes, trapB]

theorem trap_given1 (F : Id) : Given (trapB F) (idOf tm1) tm1 := ⟨by simp [trapB], rfl⟩

theorem trap_lookup (F : Id) : lookup (fun _ => True) (trapB F) trapP = some trapProm := by
  rw [lookup_eq_some]
  exact ⟨tm1, trap_given1 F, ⟨trivial, by simp [Shape, freshProms, tm1, trapProm, issWay]⟩, by simp [tm1, trapP]⟩

/-- a move that takes the promise through the trap way, with the yes of `k0` and the fact, stands -/
theorem trap_stands (F : Id) (hop : Opens LT ⟨0, trapWay F⟩) (m : Move) (k0 : Key) (hk0 : k0 = ka ∨ k0 = kb)
    (hT1 : m.takes = [tk0 F]) (hM : m.makes = []) (hFr : m.fresh = [])
    (hmem : Block.move m ∈ trapB F) (y0 : Yes (trapB F) (idOf m) k0) :
    Stands (fun _ => True) (trapB F) m := by
  have g : Given (trapB F) (idOf m) m := ⟨hmem, rfl⟩
  have lk := trap_lookup F
  have yF : Yes (trapB F) F kc := (trap_yes F F kc).2 (Or.inr (Or.inr (Or.inr ⟨rfl, rfl⟩)))
  have g1 := trap_given1 F
  have p1 : Rule1 (fun _ => True) tm1 := ⟨trivial, by simp [Shape, freshProms, tm1, trapProm, issWay]⟩
  have r1 : Rule1 (fun _ => True) m := ⟨trivial, by simp [Shape, freshProms, hM, hFr, hT1, tk0]⟩
  have c2 : ¬ C2 (fun _ => True) (trapB F) m := by
    rintro ⟨tk, ht, mk, g', n⟩
    rw [hT1] at ht
    simp only [List.mem_singleton] at ht
    subst ht
    have := given_unique g' g1
    subst this
    exact n ⟨p1, trapProm, by simp [tm1, tk0]⟩
  have c3 : ¬ C3 (trapB F) m := by
    rintro ⟨tk, ht, n⟩
    rw [hT1] at ht
    simp only [List.mem_singleton] at ht
    subst ht
    exact n ⟨tm1, g1⟩
  have r3 : R3 (Lt (lookup (fun _ => True) (trapB F)) m) m := by
    intro tk ht pr e
    have ht' := ht
    rw [hT1] at ht'
    simp only [List.mem_singleton] at ht'
    subst ht'
    rw [lt_take ⟨_, ht, rfl⟩] at e
    have e2 : trapP = (tk0 F).p := rfl
    rw [← e2, lk] at e
    cases e
    exact ⟨hop, by simp [tk0]⟩
  have r4 : R4 m := by simp [R4, freshProms, hM]
  have r5 : R5 (Lt (lookup (fun _ => True) (trapB F)) m) m := by simp [R5, drawn, hM]
  have r6 : R6 (Lt (lookup (fun _ => True) (trapB F)) m) m := by
    intro tk ht t e
    have ht' := ht
    rw [hT1] at ht'
    simp only [List.mem_singleton] at ht'
    subst ht'
    refine ⟨fun h => absurd rfl h, fun hs h => by simp [tk0] at h⟩
  have met : Met (trapB F) (idOf m) (HolderMet (trapB F) (idOf m) (tk0 F)) (trapWay F) := by
    refine ⟨?_, Or.inl ⟨(k0, 1), ?_, y0⟩⟩
    · unfold weightOf wsum
      rcases hk0 with rfl | rfl
      · simp [trapWay, y0, yF, holderWt]
        try (split <;> omega)
      · simp [trapWay, y0, yF, holderWt]
        try (split <;> omega)
    · rcases hk0 with rfl | rfl <;> simp [trapWay]
  have u : ¬ ∃ w, Unmet (trapB F) (idOf m) m w := by
    rintro ⟨w, hw⟩
    cases w with
    | terms q =>
      obtain ⟨tk, ht, _, n⟩ := hw
      rw [hT1] at ht
      simp only [List.mem_singleton] at ht
      subst ht
      exact n met
    | holder q =>
      obtain ⟨tk, ht, _, hs, e, _⟩ := hw
      rw [hT1] at ht
      simp only [List.mem_singleton] at ht
      subst ht
      simp [tk0] at e
    | issuer j =>
      obtain ⟨s, e, _⟩ := hw
      rw [hFr] at e
      simp at e
  refine ⟨fun k => m.takes = [] ∧ m.makes = [] ∧ Yes (trapB F) (idOf m) k, ?_⟩
  unfold ansMove
  rw [if_neg (fun h => h r1), if_neg c2, if_neg c3, if_neg (fun h => h r3), if_neg (fun h => h r4),
      if_neg (fun h => h r5), if_neg (fun h => h r6), if_neg u]

theorem trap_main (F : Id) (hop : Opens LT ⟨0, trapWay F⟩) :
    Taker (fun _ => True) (trapB F) trapP (idOf (tm2 F)) ∧
    Taker (fun _ => True) (trapB F) trapP (idOf (tm3 F)) ∧
    idOf (tm2 F) ≠ idOf (tm3 F) ∧
    ∀ k, ¬ KeysN (fun _ => True) (trapB F) trapP k := by
  have n12 : idOf tm1 ≠ idOf (tm2 F) := fun h => by have := HashInj.inj _ _ h; simp [tm1, tm2] at this
  have n13 : idOf tm1 ≠ idOf (tm3 F) := fun h => by have := HashInj.inj _ _ h; simp [tm1, tm3] at this
  have n23 : idOf (tm2 F) ≠ idOf (tm3 F) := fun h => by have := HashInj.inj _ _ h; simp [tm2, tm3] at this
  have t2 : Taker (fun _ => True) (trapB F) trapP (idOf (tm2 F)) :=
    ⟨tm2 F, ⟨by simp [trapB], rfl⟩,
     trap_stands F hop _ ka (Or.inl rfl) rfl rfl rfl (by simp [trapB]) ((trap_yes F _ _).2 (Or.inr (Or.inl ⟨rfl, rfl⟩))),
     tk0 F, by simp [tm2], rfl⟩
  have t3 : Taker (fun _ => True) (trapB F) trapP (idOf (tm3 F)) :=
    ⟨tm3 F, ⟨by simp [trapB], rfl⟩,
     trap_stands F hop _ kb (Or.inr rfl) rfl rfl rfl (by simp [trapB]) ((trap_yes F _ _).2 (Or.inr (Or.inr (Or.inl ⟨rfl, rfl⟩)))),
     tk0 F, by simp [tm3], rfl⟩
  refine ⟨t2, t3, n23, ?_⟩
  -- the takers are exactly these two
  have only : ∀ t, Taker (fun _ => True) (trapB F) trapP t → t = idOf (tm2 F) ∨ t = idOf (tm3 F) := by
    rintro t ⟨mv, ⟨hm, e⟩, _, tk, ht, _⟩
    simp only [trapB, List.mem_cons, Block.move.injEq, reduceCtorEq, or_false, List.not_mem_nil] at hm
    rcases hm with rfl | rfl | rfl
    · simp [tm1] at ht
    · exact Or.inl e.symm
    · exact Or.inr e.symm
  rintro k ⟨t1, t2', ne, h1, h2, ⟨mv1, g1, tk1, ht1, e1, y1, w1⟩, ⟨mv2, g2, tk2, ht2, e2, y2, w2⟩⟩
  have gk : ∀ mv t, Given (trapB F) t mv → ∀ tk ∈ mv.takes, tk.p = trapP →
      ∀ k, ((∃ n, (k, n) ∈ tk.terms.way.keys) ∨ ∃ hs, tk.holder = some hs ∧ ∃ n, (k, n) ∈ hs.way.keys) →
      k = ka ∨ k = kb := by
    rintro mv t ⟨hm, e⟩ tk ht _ k (⟨n, hk⟩ | ⟨hs, hh, _⟩)
    · simp only [trapB, List.mem_cons, Block.move.injEq, reduceCtorEq, or_false, List.not_mem_nil] at hm
      rcases hm with rfl | rfl | rfl
      · simp [tm1] at ht
      · simp only [tm2, tk0, List.mem_singleton] at ht
        subst ht
        have := (by simpa [trapWay] using hk : (k = ka ∧ n = 1) ∨ (k = kb ∧ n = 1))
        rcases this with ⟨h, _⟩ | ⟨h, _⟩
        · exact Or.inl h
        · exact Or.inr h
      · simp only [tm3, tk0, List.mem_singleton] at ht
        subst ht
        have := (by simpa [trapWay] using hk : (k = ka ∧ n = 1) ∨ (k = kb ∧ n = 1))
        rcases this with ⟨h, _⟩ | ⟨h, _⟩
        · exact Or.inl h
        · exact Or.inr h
    · simp only [trapB, List.mem_cons, Block.move.injEq, reduceCtorEq, or_false, List.not_mem_nil] at hm
      rcases hm with rfl | rfl | rfl
      · simp [tm1] at ht
      · simp only [tm2, tk0, List.mem_singleton] at ht
        subst ht
        simp [tk0] at hh
      · simp only [tm3, tk0, List.mem_singleton] at ht
        subst ht
        simp [tk0] at hh
  have hk1 := gk _ _ g1 tk1 ht1 e1 k w1
  rcases only _ h1 with r1 | r1 <;> rcases only _ h2 with r2 | r2 <;> subst r1 <;> subst r2
  · exact ne rfl
  · rw [trap_yes] at y1 y2
    rcases hk1 with rfl | rfl <;> simp [n12, n13, n23, n12.symm, n13.symm, n23.symm, ka, kb, kc, kl] at y1 y2
  · rw [trap_yes] at y1 y2
    rcases hk1 with rfl | rfl <;> simp [n12, n13, n23, n12.symm, n13.symm, n23.symm, ka, kb, kc, kl] at y1 y2
  · exact ne rfl

/-- so whatever the answer for this promise says when it is "taken twice", it names no key -/
theorem trap_unnamed (F : Id) (hop : Opens LT ⟨0, trapWay F⟩) {n : Nat} {ts : Id → Prop} {ks : Key → Prop}
    {c : Conf} (h : pans (fun _ => True) (trapB F) trapP n = PAns.twice ts ks c) : ∀ k, ¬ ks k := by
  intro k named
  obtain ⟨t1, t2, ne, h1, h2, n1, n2⟩ := law1_names_only _ h k named
  exact (trap_main F hop).2.2.2 k ⟨t1, t2, ne, h1, h2, n1, n2⟩

end trap
end FB
