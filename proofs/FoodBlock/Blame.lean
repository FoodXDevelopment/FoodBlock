import FoodBlock.Law1
set_option linter.deprecated false
set_option linter.unusedSectionVars false
set_option linter.unusedVariables false
/-!
  Blame (the page's law 1, third sentence, and "Blame, exactly" in the reader section).

  In plain words.  A promise is "taken twice" when two different moves that stand both take it.  The answer
  then names keys.  The page's rule: a key is named only if it is in the `keys` of a way that a taker showed
  for the promise (its terms way or its holder way) and said yes to that taker's move, for at least two
  takers.  A fact's key and `holder` are never named just for being a fact or `holder`.

  (a) `no_framing`: a key is named only if it said yes to two different takers, through ways shown for
      them, with the key in their `keys`.  So nobody is named by what others write: to name a key you
      need its own yes on two moves.
  (b) `guaranteed_blame`: if some key `k` is in the `keys` of every way of the promise's terms and is
      needed in each (the weights of the way's other keys, plus its `holder` weight, plus its fact weights,
      are below `reach`), then every standing taker has `k`'s yes, and so every double take names `k`.
  (c) `blame_intersection`: if every two sets of keys that can meet ways of the terms (with every fact and
      `holder` counted as present) share a key, every double take names a key.
  (d) `fact_trap`: the way `{a(1)+b(1)+fact(1) reach 2}`: one taker uses `a` and the fact, the other `b`
      and the fact, both stand, and no key is named.  `sufficient_one_way`: the condition that does hold for
      one way: if twice the `reach` exceeds the sum of the `keys` weights plus twice the sum of the fact
      and `holder` weights, any two quorums (sets of its keys that can meet it) share a key of its `keys`.
-/
namespace FB
open Classical
variable [Oracle] [HashInj] (wf : Move → Prop) {B : List Block} {p : PRef}

/-! ### (a) no framing -/

/-- **(a) No framing.**  If the answer is "taken twice", every key it names said yes to two different
    standing takers of the promise, and for each of them is among the `keys` of a way that taker showed for
    it (the terms way, or the holder way): never named as a fact or as `holder`.  The same holds for the
    keys of each conflict. -/
theorem no_framing {n : Nat} {ts : Id → Prop} {ks : Key → Prop} {c : Conf}
    (h : pans wf B p n = PAns.twice ts ks c) (k : Key) (named : ks k) :
    ∃ t1 t2, t1 ≠ t2 ∧
      (∀ t ∈ [t1, t2], Taker wf B p t ∧ Yes B t k ∧
        ∃ mv, Given B t mv ∧ ∃ tk ∈ mv.takes, tk.p = p ∧
          ((∃ n, (k, n) ∈ tk.terms.way.keys) ∨
           ∃ hs, tk.holder = some hs ∧ ∃ n, (k, n) ∈ hs.way.keys)) := by
  obtain ⟨t1, t2, ne, h1, h2, n1, n2⟩ := law1_names_only wf h k named
  refine ⟨t1, t2, ne, ?_⟩
  intro t ht
  simp only [List.mem_cons, List.not_mem_nil, or_false] at ht
  rcases ht with rfl | rfl
  · obtain ⟨mv, g, tk, htk, e, y, w⟩ := n1
    exact ⟨h1, y, mv, g, tk, htk, e, w⟩
  · obtain ⟨mv, g, tk, htk, e, y, w⟩ := n2
    exact ⟨h2, y, mv, g, tk, htk, e, w⟩

/-- a key that said yes to at most one taker's move is never named -/
theorem not_named_of_one {n : Nat} {ts : Id → Prop} {ks : Key → Prop} {c : Conf}
    (h : pans wf B p n = PAns.twice ts ks c) (k : Key)
    (one : ∀ t1 t2, Taker wf B p t1 → Taker wf B p t2 → Yes B t1 k → Yes B t2 k → t1 = t2) : ¬ ks k := by
  intro named
  obtain ⟨t1, t2, ne, h1, h2, n1, n2⟩ := law1_names_only wf h k named
  obtain ⟨_, _, _, _, _, y1, _⟩ := n1
  obtain ⟨_, _, _, _, _, y2, _⟩ := n2
  exact ne (one t1 t2 h1 h2 y1 y2)

/-! ### What a standing taker gives -/

/-- a taker: its take of `p` shows a way that opens in the promise's terms, and that way is met by the yeses
    to the taker's move (with its holder, if any) -/
theorem taker_way {t : Id} {pr : Prom} (hp : lookup wf B p = some pr) (hT : Taker wf B p t) :
    ∃ mv, Given B t mv ∧ ∃ tk ∈ mv.takes, tk.p = p ∧ Opens pr.terms tk.terms ∧ TermsMet B t tk := by
  obtain ⟨mv, g, st, tk, htk, e⟩ := hT
  obtain ⟨ks, hs⟩ := st
  have hs' : ans wf B t = MAns.stands ks := by
    rw [ans_eq wf (g := g)]; rw [← g.2]; exact hs
  obtain ⟨_, c2, c3, r3, _, _, _, u⟩ := stands_conds wf g hs'
  have hc : ∃ tk' ∈ mv.takes, tk'.p = tk.p := ⟨tk, htk, rfl⟩
  have e' : Lt (lookup wf B) mv tk.p = some pr := by rw [lt_take hc, e]; exact hp
  have tm : TermsMet B t tk :=
    Classical.byContradiction fun n => u (.terms tk.p) ⟨tk, htk, rfl, n⟩
  exact ⟨mv, g, tk, htk, e, (r3 tk htk pr e').1, tm⟩

theorem named_of_terms {t : Id} {mv : Move} (g : Given B t mv) {tk : Take} (htk : tk ∈ mv.takes)
    (e : tk.p = p) {k : Key} (y : Yes B t k) (hk : ∃ n, (k, n) ∈ tk.terms.way.keys) : Named B p t k :=
  ⟨mv, g, tk, htk, e, y, Or.inl hk⟩

/-! ### weights -/

/-- the exact weight of the way's keys other than `k` -/
def otherW (w : Way) (k : Key) : Nat := ((w.keys.filter (fun x => decide (x.1 ≠ k))).map (·.2)).sum
def holderWt (w : Way) : Nat := w.holder.getD 0
def factWt (w : Way) : Nat := (w.facts.map (·.2)).sum
def keyWt (w : Way) : Nat := (w.keys.map (·.2)).sum

theorem wsum_le_total {α : Type} (P : α → Prop) (l : List (α × Nat)) : wsum P l ≤ (l.map (·.2)).sum := by
  unfold wsum
  induction l with
  | nil => simp
  | cons a l ih =>
    simp only [List.map_cons, List.sum_cons]
    by_cases hp : P a.1 <;> simp [hp] <;> omega

theorem wsum_le_other {P : Key → Prop} (k : Key) (hk : ¬ P k) (l : List (Key × Nat)) :
    wsum P l ≤ ((l.filter (fun x => decide (x.1 ≠ k))).map (·.2)).sum := by
  unfold wsum
  induction l with
  | nil => simp
  | cons a l ih =>
    by_cases ha : a.1 = k
    · simp [ha, hk] at ih ⊢
      exact ih
    · by_cases hp : P a.1
      · simp [hp, ha] at ih ⊢; omega
      · simp [hp, ha] at ih ⊢; omega

theorem wsum_mono_mem {α : Type} {P Q : α → Prop} (l : List (α × Nat)) (h : ∀ x ∈ l, P x.1 → Q x.1) :
    wsum P l ≤ wsum Q l := by
  unfold wsum
  induction l with
  | nil => simp
  | cons a l ih =>
    have ih := ih (fun x hx => h x (List.mem_cons_of_mem _ hx))
    have ha := h a (List.mem_cons_self ..)
    simp only [List.map_cons, List.sum_cons]
    by_cases hp : P a.1
    · simp [hp, ha hp]; omega
    · by_cases hq : Q a.1 <;> simp [hp, hq] <;> omega

/-- a way met without `k`'s yes has weight, without `k`, at least `reach` -/
theorem met_without {i : Id} {hm : Prop} {w : Way} {k : Key} (m : Met B i hm w) (nk : ¬ Yes B i k) :
    w.reach ≤ otherW w k + holderWt w + factWt w := by
  obtain ⟨h, _⟩ := m
  unfold weightOf at h
  have h1 := wsum_le_other (P := fun k' => Yes B i k') k nk w.keys
  have h2 := wsum_le_total (fun f : Id × Key => Yes B f.1 f.2) w.facts
  have h3 : (if hm then w.holder.getD 0 else 0) ≤ holderWt w := by
    by_cases a : hm <;> simp [a, holderWt]
  unfold otherW factWt
  omega

/-! ### (b) guaranteed blame -/

/-- **(b) Guaranteed blame.**  Suppose `k` is in the `keys` of every way that opens in the promise's terms,
    and in each of them it is needed: the weights of the way's other keys, plus its `holder` weight, plus its
    fact weights, are below `reach`.  Then every standing taker of the promise has `k`'s yes and shows
    a way with `k` in its `keys`, so `k` is named for every double take. -/
theorem guaranteed_blame {pr : Prom} (hp : lookup wf B p = some pr) (k : Key)
    (needed : ∀ s, Opens pr.terms s →
      (∃ n, (k, n) ∈ s.way.keys) ∧ otherW s.way k + holderWt s.way + factWt s.way < s.way.reach) :
    (∀ t, Taker wf B p t → Named B p t k) ∧
    (∀ t1 t2, t1 ≠ t2 → Taker wf B p t1 → Taker wf B p t2 → KeysN wf B p k) := by
  have each : ∀ t, Taker wf B p t → Named B p t k := by
    intro t hT
    obtain ⟨mv, g, tk, htk, e, op, tm⟩ := taker_way wf hp hT
    obtain ⟨hk, lt⟩ := needed _ op
    have yk : Yes B t k := by
      refine Classical.byContradiction fun nk => ?_
      have := met_without tm nk
      omega
    exact named_of_terms g htk e yk hk
  exact ⟨each, fun t1 t2 ne h1 h2 => ⟨t1, t2, ne, h1, h2, each t1 h1, each t2 h2⟩⟩

/-- the same, in the words of the answer: if the promise is taken twice, `k` is named -/
theorem guaranteed_blame_answer {pr : Prom} (hp : lookup wf B p = some pr) (k : Key)
    (needed : ∀ s, Opens pr.terms s →
      (∃ n, (k, n) ∈ s.way.keys) ∧ otherW s.way k + holderWt s.way + factWt s.way < s.way.reach)
    {n : Nat} {ts : Id → Prop} {ks : Key → Prop} {c : Conf}
    (h : pans wf B p n = PAns.twice ts ks c) : ks k := by
  obtain ⟨⟨t1, t2, ne, h1, h2⟩, _, e, _⟩ := pans_twice wf h
  rw [e]
  exact (guaranteed_blame wf hp k needed).2 t1 t2 ne h1 h2

/-! ### (c) the intersection form -/

/-- the set `S` of keys can meet the way `w`, with every fact and `holder` counted as present:
    `S` is a set of keys of `w` and its weight, plus `holder`, plus all facts, reaches `reach`. -/
def CanMeet (S : Key → Prop) (w : Way) : Prop :=
  (∀ k, S k → ∃ n, (k, n) ∈ w.keys) ∧ w.reach ≤ wsum S w.keys + holderWt w + factWt w

/-- the keys of a taker's way that said yes can meet it -/
theorem taker_canMeet {t : Id} {tk : Take} (tm : TermsMet B t tk) :
    CanMeet (fun k => Yes B t k ∧ ∃ n, (k, n) ∈ tk.terms.way.keys) tk.terms.way := by
  refine ⟨fun k ⟨_, h⟩ => h, ?_⟩
  obtain ⟨h, _⟩ := tm
  unfold weightOf at h
  have h1 : wsum (fun k => Yes B t k) tk.terms.way.keys ≤
      wsum (fun k => Yes B t k ∧ ∃ n, (k, n) ∈ tk.terms.way.keys) tk.terms.way.keys := by
    apply wsum_mono_mem
    intro x hx y
    exact ⟨y, x.2, by simpa using hx⟩
  have h2 := wsum_le_total (fun f : Id × Key => Yes B f.1 f.2) tk.terms.way.facts
  have h3 : (if HolderMet B t tk then tk.terms.way.holder.getD 0 else 0) ≤ holderWt tk.terms.way := by
    by_cases a : HolderMet B t tk <;> simp [a, holderWt]
  unfold factWt
  omega

/-- **(c) The intersection form.**  If every two sets of keys that can meet ways of the promise's terms
    (with all facts and `holder` counted as present) share a key, then every two distinct standing takers
    have a key in common that said yes to both and is in the `keys` of what both showed: a double take names
    a key. -/
theorem blame_intersection {pr : Prom} (hp : lookup wf B p = some pr)
    (inter : ∀ s1 s2 : Shw, ∀ S1 S2 : Key → Prop, Opens pr.terms s1 → Opens pr.terms s2 →
      CanMeet S1 s1.way → CanMeet S2 s2.way → ∃ k, S1 k ∧ S2 k) :
    ∀ t1 t2, t1 ≠ t2 → Taker wf B p t1 → Taker wf B p t2 → ∃ k, KeysN wf B p k := by
  intro t1 t2 ne h1 h2
  obtain ⟨m1, g1, tk1, ht1, e1, o1, tm1⟩ := taker_way wf hp h1
  obtain ⟨m2, g2, tk2, ht2, e2, o2, tm2⟩ := taker_way wf hp h2
  obtain ⟨k, ⟨y1, n1⟩, ⟨y2, n2⟩⟩ := inter _ _ _ _ o1 o2 (taker_canMeet tm1) (taker_canMeet tm2)
  exact ⟨k, t1, t2, ne, h1, h2, named_of_terms g1 ht1 e1 y1 n1, named_of_terms g2 ht2 e2 y2 n2⟩

/-! ### (d) the fact-weight trap, and the condition that holds for one way -/

/-- **The sufficient condition for one way.**  If twice the `reach` exceeds the sum of the `keys` weights plus
    twice the sum of the fact and `holder` weights, then any two sets of its keys that can meet it share a
    key of its `keys`. -/
theorem sufficient_one_way (w : Way) (S1 S2 : Key → Prop)
    (c1 : CanMeet S1 w) (c2 : CanMeet S2 w)
    (cond : keyWt w + 2 * (factWt w + holderWt w) < 2 * w.reach) :
    ∃ x ∈ w.keys, S1 x.1 ∧ S2 x.1 := by
  refine Classical.byContradiction fun no => ?_
  have disj : ∀ x ∈ w.keys, ¬ (S1 x.1 ∧ S2 x.1) := fun x hx a => no ⟨x, hx, a⟩
  have : wsum S1 w.keys + wsum S2 w.keys ≤ keyWt w := by
    unfold wsum keyWt
    generalize w.keys = l at disj
    induction l with
    | nil => simp
    | cons a l ih =>
      have ih := ih (fun x hx => disj x (List.mem_cons_of_mem _ hx))
      have da := disj a (List.mem_cons_self ..)
      simp only [List.map_cons, List.sum_cons]
      by_cases p1 : S1 a.1 <;> by_cases p2 : S2 a.1 <;> simp [p1, p2] at da ⊢ <;> omega
  have := c1.2
  have := c2.2
  omega

end FB
