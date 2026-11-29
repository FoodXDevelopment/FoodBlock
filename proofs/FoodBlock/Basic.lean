import FoodBlock.Model
set_option linter.deprecated false
set_option linter.unusedSectionVars false
open Classical
set_option linter.unusedVariables false
/-! Monotonicity of the pieces: more blocks only add makers, yeses and facts. -/
namespace FB
variable [Oracle] [HashInj] (wf : Move → Prop) {B B' : List Block} {i : Id} {mv : Move}

theorem given_unique {m m' : Move} (h : Given B i m) (h' : Given B i m') : m = m' := by
  obtain ⟨_, e⟩ := h
  obtain ⟨_, e'⟩ := h'
  exact HashInj.inj _ _ (e.trans e'.symm)

theorem given_mono (hs : B ⊆ B') {m : Move} : Given B i m → Given B' i m
  | ⟨h, e⟩ => ⟨hs h, e⟩

theorem yes_mono (hs : B ⊆ B') {k : Key} : Yes B i k → Yes B' i k := fun h => hs h

theorem wsum_mono {α : Type} {P Q : α → Prop} (h : ∀ a, P a → Q a) (l : List (α × Nat)) : wsum P l ≤ wsum Q l := by
  unfold wsum
  induction l with
  | nil => simp
  | cons a l ih =>
    simp only [List.map_cons, List.sum_cons]
    by_cases hp : P a.1
    · have hq := h _ hp
      simp only [hp, hq, if_true]
      omega
    · by_cases hq : Q a.1
      · simp only [hp, hq, if_true, if_false]
        omega
      · simp only [hp, hq, if_false]
        omega

theorem weightOf_mono (hs : B ⊆ B') {hm hm' : Prop} (hh : hm → hm') (w : Way) :
    weightOf B i hm w ≤ weightOf B' i hm' w := by
  unfold weightOf
  have h1 := wsum_mono (P := fun k => Yes B i k) (Q := fun k => Yes B' i k) (fun k h => yes_mono hs h) w.keys
  have h2 := wsum_mono (P := fun f : Id × Key => Yes B f.1 f.2) (Q := fun f : Id × Key => Yes B' f.1 f.2)
    (fun k h => yes_mono hs h) w.facts
  have h3 : (if hm then w.holder.getD 0 else 0) ≤ (if hm' then w.holder.getD 0 else 0) := by
    by_cases a : hm
    · simp [a, hh a]
    · simp [a]
  omega

theorem met_mono (hs : B ⊆ B') {hm hm' : Prop} (hh : hm → hm') {w : Way} : Met B i hm w → Met B' i hm' w := by
  rintro ⟨h1, h2⟩
  refine ⟨Nat.le_trans h1 (weightOf_mono hs hh w), ?_⟩
  rcases h2 with ⟨x, hx, y⟩ | ⟨a, b⟩
  · exact Or.inl ⟨x, hx, yes_mono hs y⟩
  · exact Or.inr ⟨hh a, b⟩

theorem holderMet_mono (hs : B ⊆ B') {tk : Take} : HolderMet B i tk → HolderMet B' i tk := by
  rintro ⟨h, e, m⟩
  exact ⟨h, e, met_mono hs id m⟩

theorem termsMet_mono (hs : B ⊆ B') {tk : Take} : TermsMet B i tk → TermsMet B' i tk :=
  met_mono hs (holderMet_mono hs)

theorem unmet_anti (hs : B ⊆ B') {w : WL} : Unmet B' i mv w → Unmet B i mv w := by
  cases w with
  | terms p =>
    rintro ⟨tk, h, e, n⟩
    exact ⟨tk, h, e, fun m => n (termsMet_mono hs m)⟩
  | holder p =>
    rintro ⟨tk, h, e, hh, e2, n⟩
    exact ⟨tk, h, e, hh, e2, fun m => n (met_mono hs id m)⟩
  | issuer j =>
    rintro ⟨s, e, n⟩
    exact ⟨s, e, fun m => n (met_mono hs id m)⟩

/-! lookup -/

theorem promOf_unique {p : PRef} {pr pr' : Prom} (h : PromOf wf B p pr) (h' : PromOf wf B p pr') : pr = pr' := by
  obtain ⟨m, g, _, e⟩ := h
  obtain ⟨m', g', _, e'⟩ := h'
  cases given_unique g g'
  rw [e] at e'
  exact Option.some.inj e'

theorem lookup_eq_some {p : PRef} {pr : Prom} : lookup wf B p = some pr ↔ PromOf wf B p pr := by
  unfold lookup
  by_cases h : ∃ pr, PromOf wf B p pr
  · rw [dif_pos h]
    constructor
    · intro e
      have := Option.some.inj e
      rw [← this]
      exact h.choose_spec
    · intro e
      rw [promOf_unique wf h.choose_spec e]
  · rw [dif_neg h]
    constructor
    · intro e; cases e
    · intro e; exact absurd ⟨pr, e⟩ h

theorem promOf_mono (hs : B ⊆ B') {p : PRef} {pr : Prom} : PromOf wf B p pr → PromOf wf B' p pr
  | ⟨m, g, r, e⟩ => ⟨m, given_mono hs g, r, e⟩

theorem lookup_mono (hs : B ⊆ B') {p : PRef} {pr : Prom} (h : lookup wf B p = some pr) : lookup wf B' p = some pr :=
  (lookup_eq_some wf).2 (promOf_mono wf hs ((lookup_eq_some wf).1 h))

/-- a move that is neither `breaks 2` nor `lacks makers` has every take resolved -/
theorem resolved {tk : Take} (h2 : ¬ C2 wf B mv) (h3 : ¬ C3 B mv) (ht : tk ∈ mv.takes) :
    ∃ pr, lookup wf B tk.p = some pr := by
  have : ∃ mk, Given B tk.p.mid mk := Classical.byContradiction fun c => h3 ⟨tk, ht, c⟩
  obtain ⟨mk, g⟩ := this
  have h := fun n => h2 ⟨tk, ht, mk, g, n⟩
  have : Rule1 wf mk ∧ ∃ pr, mk.makes[tk.p.place]? = some pr := Classical.byContradiction fun c => h c
  obtain ⟨r, pr, e⟩ := this
  exact ⟨pr, (lookup_eq_some wf).2 ⟨mk, g, r, e⟩⟩

theorem noC_mono (hs : B ⊆ B') (h2 : ¬ C2 wf B mv) (h3 : ¬ C3 B mv) : ¬ C2 wf B' mv ∧ ¬ C3 B' mv := by
  constructor
  · rintro ⟨tk, ht, mk', g', n⟩
    have : ∃ mk, Given B tk.p.mid mk := Classical.byContradiction fun c => h3 ⟨tk, ht, c⟩
    obtain ⟨mk, g⟩ := this
    have := given_unique g' (given_mono hs g)
    subst this
    exact n (Classical.byContradiction fun c => h2 ⟨tk, ht, mk', g, c⟩)
  · rintro ⟨tk, ht, n⟩
    have : ∃ mk, Given B tk.p.mid mk := Classical.byContradiction fun c => h3 ⟨tk, ht, c⟩
    obtain ⟨mk, g⟩ := this
    exact n ⟨mk, given_mono hs g⟩

theorem Lt_congr {L L' : PRef → Option Prom} (h : ∀ tk ∈ mv.takes, L tk.p = L' tk.p) : Lt L mv = Lt L' mv := by
  funext q
  unfold Lt
  by_cases c : ∃ tk ∈ mv.takes, tk.p = q
  · obtain ⟨tk, ht, e⟩ := c
    have hc : ∃ tk ∈ mv.takes, tk.p = q := ⟨tk, ht, e⟩
    rw [if_pos hc]
    rw [if_pos hc]
    rw [← e]; exact h tk ht
  · simp only [if_neg c]

theorem lt_lookup_eq (hs : B ⊆ B') (h2 : ¬ C2 wf B mv) (h3 : ¬ C3 B mv) :
    Lt (lookup wf B') mv = Lt (lookup wf B) mv := by
  apply Lt_congr
  intro tk ht
  obtain ⟨pr, e⟩ := resolved wf h2 h3 ht
  rw [e, lookup_mono wf hs e]

/-! What a standing move gives (the one place the stands rules are unfolded). -/

theorem ans_eq {g : Given B i mv} : ans wf B i = ansMove wf B i mv := by
  unfold ans
  have h : ∃ mv, Given B i mv := ⟨mv, g⟩
  rw [dif_pos h, given_unique h.choose_spec g]

theorem lt_take {L : PRef → Option Prom} {q : PRef} (h : ∃ tk ∈ mv.takes, tk.p = q) : Lt L mv q = L q := by
  unfold Lt; rw [if_pos h]

theorem stands_conds {ks : Key → Prop} (g : Given B i mv) (h : ans wf B i = MAns.stands ks) :
    Rule1 wf mv ∧ ¬ C2 wf B mv ∧ ¬ C3 B mv ∧ R3 (Lt (lookup wf B) mv) mv ∧ R4 mv ∧
    R5 (Lt (lookup wf B) mv) mv ∧ R6 (Lt (lookup wf B) mv) mv ∧ ∀ w, ¬ Unmet B i mv w := by
  rw [ans_eq wf (g := g)] at h
  unfold ansMove at h
  by_cases c1 : ¬ Rule1 wf mv
  · rw [if_pos c1] at h; cases h
  rw [if_neg c1] at h
  by_cases c2 : C2 wf B mv
  · rw [if_pos c2] at h; cases h
  rw [if_neg c2] at h
  by_cases c3 : C3 B mv
  · rw [if_pos c3] at h; cases h
  rw [if_neg c3] at h
  by_cases c4 : ¬ R3 (Lt (lookup wf B) mv) mv
  · rw [if_pos c4] at h; cases h
  rw [if_neg c4] at h
  by_cases c5 : ¬ R4 mv
  · rw [if_pos c5] at h; cases h
  rw [if_neg c5] at h
  by_cases c6 : ¬ R5 (Lt (lookup wf B) mv) mv
  · rw [if_pos c6] at h; cases h
  rw [if_neg c6] at h
  by_cases c7 : ¬ R6 (Lt (lookup wf B) mv) mv
  · rw [if_pos c7] at h; cases h
  rw [if_neg c7] at h
  by_cases c8 : ∃ w, Unmet B i mv w
  · rw [if_pos c8] at h; cases h
  refine ⟨Classical.byContradiction c1 |> fun x => x, c2, c3, ?_, ?_, ?_, ?_, fun w hw => c8 ⟨w, hw⟩⟩
  · exact Classical.byContradiction c4
  · exact Classical.byContradiction c5
  · exact Classical.byContradiction c6
  · exact Classical.byContradiction c7

end FB
