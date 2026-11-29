import FoodBlock.Basic
set_option linter.deprecated false
set_option linter.unusedSectionVars false
set_option linter.unusedVariables false
/-!
  Law 2, named yes.
  "Every 'if', and every 'this person settles it', is the yes of keys someone named ahead.
   It is never a date, a missing block or 'the latest'.  No silence is read, and the core names no key."
-/
namespace FB
variable [Oracle] [HashInj] (wf : Move → Prop) {B : List Block} {i : Id} {mv : Move} {ks : Key → Prop}

/-- a fact alone never meets a way: if no key of the way said yes, and `holder` has not, the way is not met -/
theorem fact_alone (B : List Block) (i : Id) (hm : Prop) (w : Way)
    (h : ∀ x ∈ w.keys, ¬ Yes B i x.1) (hh : ¬ (hm ∧ w.hasHolder)) : ¬ Met B i hm w := by
  rintro ⟨_, a | a⟩
  · obtain ⟨x, hx, y⟩ := a
    exact h x hx y
  · exact hh a

/-- **Law 2, named yes.**  If a move stands, then for each take:
    the way it used is a way of the terms its maker named (it opens in them), it is met, and some key that
    said yes to this move is named in it, either in the way itself or (through `holder`) in a way of the
    holder list that the maker named, shown and met.  For each fresh promise, a key of its `issuer` way said yes.
    So there is no stand without a named key's yes; a fact only adds weight (`fact_alone`). -/
theorem law2_named_yes (g : Given B i mv) (h : ans wf B i = MAns.stands ks) :
    (∀ tk ∈ mv.takes, ∀ t, lookup wf B tk.p = some t →
        Opens t.terms tk.terms ∧ TermsMet B i tk ∧
        (∀ hs, tk.holder = some hs →
            Opens t.holder hs ∧ Met B i False hs.way) ∧
        ∃ k, Yes B i k ∧
          ((∃ n, (k, n) ∈ tk.terms.way.keys) ∨
           (tk.terms.way.hasHolder ∧
            ∃ hs, tk.holder = some hs ∧ Opens t.holder hs ∧ ∃ n, (k, n) ∈ hs.way.keys))) ∧
    (∀ x ∈ List.zip (freshProms mv) mv.fresh, Opens x.1.issuer x.2) ∧
    (∀ s ∈ mv.fresh, Met B i False s.way ∧
        ∃ k, Yes B i k ∧ ∃ n, (k, n) ∈ s.way.keys) := by
  obtain ⟨_, c2, c3, r3, r4, _, _, u⟩ := stands_conds wf g h
  refine ⟨?_, fun x hx => (r4 x hx).1, ?_⟩
  · intro tk ht t e
    have hc : ∃ tk' ∈ mv.takes, tk'.p = tk.p := ⟨tk, ht, rfl⟩
    have e' : Lt (lookup wf B) mv tk.p = some t := by rw [lt_take hc]; exact e
    obtain ⟨o, ho⟩ := r3 tk ht t e'
    have tm : TermsMet B i tk :=
      Classical.byContradiction fun n => u (.terms tk.p) ⟨tk, ht, rfl, n⟩
    have hm : ∀ hs, tk.holder = some hs → Met B i False hs.way := fun hs hh =>
      Classical.byContradiction fun n => u (.holder tk.p) ⟨tk, ht, rfl, hs, hh, n⟩
    refine ⟨o, tm, fun hs hh => ⟨(ho hs hh).1, hm hs hh⟩, ?_⟩
    obtain ⟨_, a | ⟨hh, hhold⟩⟩ := tm
    · obtain ⟨⟨k, n⟩, hx, y⟩ := a
      exact ⟨k, y, Or.inl ⟨n, hx⟩⟩
    · obtain ⟨hs, e1, _, a2 | ⟨f, _⟩⟩ := hh
      · obtain ⟨⟨k, n⟩, hx, y⟩ := a2
        exact ⟨k, y, Or.inr ⟨hhold, hs, e1, (ho hs e1).1, n, hx⟩⟩
      · exact absurd f id
  · intro s hs
    obtain ⟨j, hj⟩ := List.getElem?_of_mem hs |>.imp fun j hj => hj
    have hm : Met B i False s.way :=
      Classical.byContradiction fun n => u (.issuer j) ⟨s, by simpa using hj, n⟩
    refine ⟨hm, ?_⟩
    obtain ⟨_, a | ⟨f, _⟩⟩ := hm
    · obtain ⟨⟨k, n⟩, hx, y⟩ := a
      exact ⟨k, y, n, hx⟩
    · exact absurd f id

end FB
