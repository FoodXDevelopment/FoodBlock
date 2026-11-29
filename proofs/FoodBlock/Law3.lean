import FoodBlock.Basic
set_option linter.deprecated false
set_option linter.unusedSectionVars false
set_option linter.unusedVariables false
set_option linter.unusedSimpArgs false
/-!
  Law 3, bounded checking.  Fewer blocks say less, never otherwise.

  The order `⊑` ("the answer from more blocks is the same or more") is now the page's own, written in law 3:
  "More blocks only move an answer up: missing, lacks makers, lacks yeses, stands; incomplete, no taker,
  taken, taken twice."  A break stays.
  * a move:  missing  ⊑  lacks makers (fewer makers missing)  ⊑  lacks yeses (fewer ways unmet)  ⊑  stands
             (more keys, for a reading);  a break stays the same break (a lacks-makers answer may become any
             break from rule 2 to 6, which are "lacks makers"'s own successors by the page's rule order).
  * a promise: incomplete ⊑ every answer;  no taker ⊑ taken ⊑ taken twice (takers, keys and conflicts only grow);
             "no such promise" and "past the bound" stay.
-/
namespace FB
open Classical
variable [Oracle] [HashInj] (wf : Move → Prop) {B B' : List Block} {i : Id} {mv : Move} {p : PRef} {n : Nat} {pr : Prom}

def MAns.le : MAns → MAns → Prop
  | .missing, _ => True
  | .lacksMakers l, .lacksMakers l' => ∀ m, l' m → l m
  | .lacksMakers _, .breaks r => 2 ≤ r
  | .lacksMakers _, .lacksYeses _ => True
  | .lacksMakers _, .stands _ => True
  | .breaks r, .breaks r' => r = r'
  | .lacksYeses w, .lacksYeses w' => ∀ x, w' x → w x
  | .lacksYeses _, .stands _ => True
  | .stands k, .stands k' => ∀ x, k x → k' x
  | _, _ => False

theorem MAns.le_missing (a : MAns) : MAns.le .missing a := by cases a <;> trivial

theorem C2_mono (hs : B ⊆ B') : C2 wf B mv → C2 wf B' mv := by
  rintro ⟨tk, ht, mk, g, n⟩
  exact ⟨tk, ht, mk, given_mono hs g, n⟩

theorem ansMove_mono (hs : B ⊆ B') : MAns.le (ansMove wf B i mv) (ansMove wf B' i mv) := by
  by_cases h1 : ¬ Rule1 wf mv
  · simp [ansMove, h1, MAns.le]
  by_cases h2 : C2 wf B mv
  · have h2' := C2_mono wf hs h2
    simp [ansMove, h1, h2, h2', MAns.le]
  by_cases h3 : C3 B mv
  · -- lacks makers: B' may say anything but missing or break 1
    have h : ansMove wf B i mv = .lacksMakers (fun m => ∃ tk ∈ mv.takes, tk.p.mid = m ∧ ¬ ∃ mk, Given B m mk) := by
      simp [ansMove, h1, h2, h3]
    rw [h]
    unfold ansMove
    rw [if_neg h1]
    repeat' split
    all_goals simp [MAns.le]
    intro tk' htk n
    exact ⟨tk', htk, rfl, fun x g => n x (given_mono hs g)⟩
  obtain ⟨h2', h3'⟩ := noC_mono wf hs h2 h3
  have hT := lt_lookup_eq wf hs h2 h3
  have e1 : ansMove wf B i mv = (
      if ¬ R3 (Lt (lookup wf B) mv) mv then .breaks 3
      else if ¬ R4 mv then .breaks 4
      else if ¬ R5 (Lt (lookup wf B) mv) mv then .breaks 5
      else if ¬ R6 (Lt (lookup wf B) mv) mv then .breaks 6
      else if ∃ w, Unmet B i mv w then .lacksYeses (Unmet B i mv)
      else .stands (fun k => mv.takes = [] ∧ mv.makes = [] ∧ Yes B i k) : MAns) := by
    unfold ansMove; rw [if_neg h1, if_neg h2, if_neg h3]
  have e2 : ansMove wf B' i mv = (
      if ¬ R3 (Lt (lookup wf B) mv) mv then .breaks 3
      else if ¬ R4 mv then .breaks 4
      else if ¬ R5 (Lt (lookup wf B) mv) mv then .breaks 5
      else if ¬ R6 (Lt (lookup wf B) mv) mv then .breaks 6
      else if ∃ w, Unmet B' i mv w then .lacksYeses (Unmet B' i mv)
      else .stands (fun k => mv.takes = [] ∧ mv.makes = [] ∧ Yes B' i k) : MAns) := by
    unfold ansMove; rw [if_neg h1, if_neg h2', if_neg h3', hT]
  rw [e1, e2]
  by_cases a3 : ¬ R3 (Lt (lookup wf B) mv) mv
  · simp [a3, MAns.le]
  by_cases a4 : ¬ R4 mv
  · simp [a3, a4, MAns.le]
  by_cases a5 : ¬ R5 (Lt (lookup wf B) mv) mv
  · simp [a3, a4, a5, MAns.le]
  by_cases a6 : ¬ R6 (Lt (lookup wf B) mv) mv
  · simp [a3, a4, a5, a6, MAns.le]
  simp only [a3, a4, a5, a6, if_false]
  by_cases u : ∃ w, Unmet B i mv w
  · rw [if_pos u]
    by_cases u' : ∃ w, Unmet B' i mv w
    · rw [if_pos u']
      exact fun x hx => unmet_anti hs hx
    · rw [if_neg u']; trivial
  · have u' : ¬ ∃ w, Unmet B' i mv w := fun ⟨w, hw⟩ => u ⟨w, unmet_anti hs hw⟩
    rw [if_neg u, if_neg u']
    exact fun k ⟨a, b, c⟩ => ⟨a, b, yes_mono hs c⟩

/-- Law 3 for a move: for B ⊆ B', the answer from B' is the same or more. -/
theorem law3_move (hs : B ⊆ B') : MAns.le (ans wf B i) (ans wf B' i) := by
  unfold ans
  by_cases h : ∃ mv, Given B i mv
  · have h' : ∃ mv, Given B' i mv := h.elim fun mv g => ⟨mv, given_mono hs g⟩
    rw [dif_pos h, dif_pos h']
    have : h'.choose = h.choose := given_unique h'.choose_spec (given_mono hs h.choose_spec)
    rw [this]
    exact ansMove_mono wf hs
  · rw [dif_neg h]
    exact MAns.le_missing _

/-! ### Promises -/

theorem MAns.le_stands {k : Key → Prop} {a : MAns} (h : MAns.le (.stands k) a) : ∃ k', a = .stands k' := by
  cases a <;> simp [MAns.le] at h ⊢

theorem stands_mono (hs : B ⊆ B') : Stands wf B mv → Stands wf B' mv := by
  rintro ⟨ks, h⟩
  have := ansMove_mono wf (i := idOf mv) (mv := mv) hs
  rw [h] at this
  obtain ⟨k', e⟩ := MAns.le_stands this
  exact ⟨k', e⟩

theorem stands_rule1 : Stands wf B mv → Rule1 wf mv := by
  rintro ⟨ks, h⟩
  refine Classical.byContradiction fun c => ?_
  unfold ansMove at h
  rw [if_pos c] at h
  cases h

theorem step_mono (hs : B ⊆ B') {p q : PRef} : Step wf B p q → Step wf B' p q := by
  rintro ⟨mv, pr, g, st, e, n, h⟩
  exact ⟨mv, pr, given_mono hs g, stands_mono wf hs st, e, n, h⟩

theorem anc_mono (hs : B ⊆ B') {p q : PRef} (h : Anc wf B p q) : Anc wf B' p q := by
  induction h with
  | one s => exact .one (step_mono wf hs s)
  | tr s _ ih => exact .tr (step_mono wf hs s) ih

theorem behind_mono (hs : B ⊆ B') {p : PRef} {m : Id} : Behind wf B p m → Behind wf B' p m := by
  rintro (h | ⟨q, a, e⟩)
  · exact Or.inl h
  · exact Or.inr ⟨q, anc_mono wf hs a, e⟩

theorem standsId_mono (hs : B ⊆ B') {m : Id} : StandsId wf B m → StandsId wf B' m := by
  rintro ⟨mv, g, st⟩
  exact ⟨mv, given_mono hs g, stands_mono wf hs st⟩

theorem pastBound_mono (hs : B ⊆ B') {p : PRef} {n : Nat} : PastBound wf B p n → PastBound wf B' p n := by
  rintro ⟨l, nd, ln, h⟩
  exact ⟨l, nd, ln, fun m hm => behind_mono wf hs (h m hm)⟩

theorem taker_mono (hs : B ⊆ B') {p : PRef} {t : Id} : Taker wf B p t → Taker wf B' p t := by
  rintro ⟨mv, g, st, h⟩
  exact ⟨mv, given_mono hs g, stands_mono wf hs st, h⟩

theorem named_mono (hs : B ⊆ B') {p : PRef} {t : Id} {k : Key} : Named B p t k → Named B' p t k := by
  rintro ⟨mv, g, tk, ht, e, y, h⟩
  exact ⟨mv, given_mono hs g, tk, ht, e, yes_mono hs y, h⟩

theorem twice_mono (hs : B ⊆ B') {p : PRef} : Twice wf B p → Twice wf B' p := by
  rintro ⟨a, b, ne, ha, hb⟩
  exact ⟨a, b, ne, taker_mono wf hs ha, taker_mono wf hs hb⟩

theorem keysN_mono (hs : B ⊆ B') {p : PRef} {k : Key} : KeysN wf B p k → KeysN wf B' p k := by
  rintro ⟨a, b, ne, ha, hb, na, nb⟩
  exact ⟨a, b, ne, taker_mono wf hs ha, taker_mono wf hs hb, named_mono hs na, named_mono hs nb⟩

def Conf.le (c c' : Conf) : Prop :=
  (∀ q, c.is q → c'.is q) ∧ (∀ q t, c.tk q t → c'.tk q t) ∧ (∀ q k, c.ky q k → c'.ky q k)

theorem confOf_mono (hs : B ⊆ B') (p : PRef) : Conf.le (confOf wf B p) (confOf wf B' p) :=
  ⟨fun q ⟨a, t⟩ => ⟨anc_mono wf hs a, twice_mono wf hs t⟩,
   fun q t h => taker_mono wf hs h,
   fun q k h => keysN_mono wf hs h⟩

def PAns.le : PAns → PAns → Prop
  | .incomplete _, _ => True
  | .noSuch, .noSuch => True
  | .pastBound, .pastBound => True
  | .noTaker c, .noTaker c' => Conf.le c c'
  | .noTaker c, .taken _ c' => Conf.le c c'
  | .noTaker c, .twice _ _ c' => Conf.le c c'
  | .taken ts c, .taken ts' c' => (∀ t, ts t → ts' t) ∧ Conf.le c c'
  | .taken ts c, .twice ts' _ c' => (∀ t, ts t → ts' t) ∧ Conf.le c c'
  | .twice ts ks c, .twice ts' ks' c' => (∀ t, ts t → ts' t) ∧ (∀ k, ks k → ks' k) ∧ Conf.le c c'
  | _, _ => False

/-- all that is behind a promise stands -/
def Complete (B : List Block) (p : PRef) : Prop := ∀ m, Behind wf B p m → StandsId wf B m

theorem step_back (hs : B ⊆ B') {p q : PRef} (hc : Complete wf B p) (h : Step wf B' p q) : Step wf B p q := by
  obtain ⟨mv, pr, g, st, e, n, hq⟩ := h
  obtain ⟨mv0, g0, st0⟩ := hc p.mid (Or.inl rfl)
  have h := given_unique g (given_mono hs g0)
  rw [← h] at g0 st0
  exact ⟨mv, pr, g0, st0, e, n, hq⟩

theorem anc_back (hs : B ⊆ B') {p q : PRef} (h : Anc wf B' p q) : Complete wf B p → Anc wf B p q := by
  induction h with
  | one s => exact fun hc => .one (step_back wf hs hc s)
  | @tr p q r s _ ih =>
    intro hc
    have sB := step_back wf hs hc s
    apply Anc.tr sB
    apply ih
    intro m hm
    apply hc
    rcases hm with e | ⟨r', a, e⟩
    · exact Or.inr ⟨q, .one sB, e.symm⟩
    · exact Or.inr ⟨r', .tr sB a, e⟩

theorem behind_back (hs : B ⊆ B') {p : PRef} {m : Id} (hc : Complete wf B p) : Behind wf B' p m → Behind wf B p m := by
  rintro (h | ⟨q, a, e⟩)
  · exact Or.inl h
  · exact Or.inr ⟨q, anc_back wf hs a hc, e⟩

theorem two_elems {l : List Id} (nd : l.Nodup) (h : 2 ≤ l.length) (x : Id) : ∃ m ∈ l, m ≠ x := by
  match l, nd, h with
  | a :: b :: t, nd, _ =>
    by_cases hax : a = x
    · refine ⟨b, by simp, ?_⟩
      intro hb
      rw [List.nodup_cons] at nd
      exact nd.1 (by simp [hax, hb])
    · exact ⟨a, by simp, hax⟩

/-- a promise whose walk has two moves has a maker that stands -/
theorem past_maker (hn : 1 ≤ n) (h : PastBound wf B p n) :
    ∃ mv pr, Given B p.mid mv ∧ Rule1 wf mv ∧ mv.makes[p.place]? = some pr := by
  obtain ⟨l, nd, ln, hl⟩ := h
  obtain ⟨m, hm, ne⟩ := two_elems nd (by omega) p.mid
  rcases hl m hm with e | ⟨q, a, e⟩
  · exact absurd e ne
  · have : ∃ q', Step wf B p q' := by
      cases a with
      | one s => exact ⟨_, s⟩
      | tr s _ => exact ⟨_, s⟩
    obtain ⟨q', mv, pr, g, st, e, _⟩ := this
    exact ⟨mv, pr, g, stands_rule1 wf st, e⟩

theorem noSuch_cond_false (hn : ¬ ∃ mv, Given B p.mid mv ∧ (¬ Rule1 wf mv ∨ mv.makes.length ≤ p.place))
    (mv : Move) (g : Given B p.mid mv) (r : Rule1 wf mv) (e : mv.makes[p.place]? = some pr)
    (hs : B ⊆ B') : ¬ ∃ mv, Given B' p.mid mv ∧ (¬ Rule1 wf mv ∨ mv.makes.length ≤ p.place) := by
  rintro ⟨mv', g', c⟩
  have := given_unique g' (given_mono hs g)
  subst this
  rcases c with c | c
  · exact c r
  · have := (List.getElem?_eq_some_iff.1 e).1
    omega

theorem law3_promise (hs : B ⊆ B') (hn : 1 ≤ n) : PAns.le (pans wf B p n) (pans wf B' p n) := by
  by_cases a : ∃ mv, Given B p.mid mv ∧ (¬ Rule1 wf mv ∨ mv.makes.length ≤ p.place)
  · have a' : ∃ mv, Given B' p.mid mv ∧ (¬ Rule1 wf mv ∨ mv.makes.length ≤ p.place) :=
      a.elim fun mv ⟨g, c⟩ => ⟨mv, given_mono hs g, c⟩
    simp only [pans, if_pos a, if_pos a', PAns.le]
  by_cases pb : PastBound wf B p n
  · obtain ⟨mv, pr, g, r, e⟩ := past_maker wf hn pb
    have a' := noSuch_cond_false wf a mv g r e hs
    simp only [pans, if_neg a, if_neg a', if_pos pb, if_pos (pastBound_mono wf hs pb), PAns.le]
  by_cases inc : ∃ m, Incomplete wf B p m
  · simp only [pans, if_neg a, if_neg pb, if_pos inc]
    split <;> simp [PAns.le]
  -- complete
  have hc : Complete wf B p := fun m h =>
    Classical.byContradiction fun c => inc ⟨m, h, c⟩
  obtain ⟨mv, g, st⟩ := hc p.mid (Or.inl rfl)
  have r := stands_rule1 wf st
  have pr : ∃ pr, mv.makes[p.place]? = some pr := by
    by_cases c : mv.makes.length ≤ p.place
    · exact absurd ⟨mv, g, Or.inr c⟩ a
    · exact ⟨_, List.getElem?_eq_getElem (by omega)⟩
  obtain ⟨pr, e⟩ := pr
  have a' := noSuch_cond_false wf a mv g r e hs
  have pb' : ¬ PastBound wf B' p n := by
    rintro ⟨l, nd, ln, h⟩
    exact pb ⟨l, nd, ln, fun m hm => behind_back wf hs hc (h m hm)⟩
  have inc' : ¬ ∃ m, Incomplete wf B' p m := by
    rintro ⟨m, h, ns⟩
    exact ns (standsId_mono wf hs (hc m (behind_back wf hs hc h)))
  have cf := confOf_mono wf hs p
  simp only [pans, if_neg a, if_neg a', if_neg pb, if_neg pb', if_neg inc, if_neg inc']
  by_cases t1 : Twice wf B p
  · have t1' := twice_mono wf hs t1
    simp only [if_pos t1, if_pos t1', PAns.le]
    exact ⟨fun t h => taker_mono wf hs h, fun k h => keysN_mono wf hs h, cf⟩
  · by_cases t2 : ∃ t, Taker wf B p t
    · simp only [if_neg t1, if_pos t2, PAns.le]
      by_cases t1' : Twice wf B' p
      · simp only [if_pos t1', PAns.le]
        exact ⟨fun t h => taker_mono wf hs h, cf⟩
      · have t2' : ∃ t, Taker wf B' p t := t2.elim fun t h => ⟨t, taker_mono wf hs h⟩
        simp only [if_neg t1', if_pos t2', PAns.le]
        exact ⟨fun t h => taker_mono wf hs h, cf⟩
    · simp only [if_neg t1, if_neg t2]
      by_cases t1' : Twice wf B' p
      · simp only [if_pos t1', PAns.le]; exact cf
      · by_cases t2' : ∃ t, Taker wf B' p t
        · simp only [if_neg t1', if_pos t2', PAns.le]; exact cf
        · simp only [if_neg t1', if_neg t2', PAns.le]; exact cf

end FB
