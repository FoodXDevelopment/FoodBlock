import FoodBlock.Basic
set_option linter.deprecated false
set_option linter.unusedVariables false
set_option linter.unusedSectionVars false
/-!
  Law 1, her word only.  The page says three things:
  1. "A promise binds its signer, to what it says and no more.  No later yes makes it more"
     -> `law1_fixed` (a promise is what its maker said, in every larger set of blocks) and
        `law1_terms_unchanged` (a carried-on promise has the terms of what it draws from).
  2. "no move takes out more than went in"
     -> `law1_conservation`: for each take of a standing move, all that the move's promises draw from it is
        at most its amount (exactly its amount where the fence has no "none"), each carried-on promise's
        amount is the sum of its draws, in the unit, with the issuer and terms of every take it draws from.
  3. "A promise taken twice names every key that said yes to two takers through ways shown for it"
     -> `law1_names_every` (every such key is named) and `law1_names_only` (and no other key is: see also
        `no_framing` in Blame.lean).
-/
namespace FB
variable [Oracle] [HashInj] (wf : Move → Prop) {B : List Block} {i : Id} {mv : Move} {ks : Key → Prop}

/-- **No later yes makes it more.**  What a promise is (its amount, unit, issuer, terms, holder) is fixed
    by the move that made it: in every larger set of blocks it is the same. -/
theorem law1_fixed {B' : List Block} (hs : B ⊆ B') {p : PRef} {pr : Prom}
    (h : lookup wf B p = some pr) : lookup wf B' p = some pr := lookup_mono wf hs h

/-- **No move takes out more than went in.**  For a move that stands, for each take (the root of a draw):
    the promise it names is really there; all that the move's promises draw from it is at most its
    amount, and exactly its amount where the way used on it is fenced and its `to` has no "none"
    (and then nothing drawn from it draws from another take).  And no promise comes out of thin air:
    each carry-on promise has a `from` whose every entry is a take of this move, drawn in a positive amount,
    from a promise of the same unit, `issuer` and terms, and its amount is exactly the sum of what it draws. -/
theorem law1_conservation (g : Given B i mv) (h : ans wf B i = MAns.stands ks) :
    (∀ tk ∈ mv.takes, ∃ t, lookup wf B tk.p = some t ∧
        drawn mv tk.p ≤ t.amount ∧
        (((tk.terms.way.fenced ∧ ¬ tk.terms.way.hasNone) ∨
          (∃ hs, tk.holder = some hs ∧ hs.way.fenced ∧ ¬ hs.way.hasNone)) →
          drawn mv tk.p = t.amount ∧
          ∀ pr ∈ mv.makes, DrawsFrom pr tk.p → ∀ x ∈ pr.from_, x.1 = tk.p)) ∧
    (∀ pr ∈ mv.makes, pr.from_ ≠ [] →
        pr.amount = (pr.from_.map (·.2)).sum ∧
        ∀ x ∈ pr.from_, 0 < x.2 ∧ ∃ tk ∈ mv.takes, tk.p = x.1 ∧
          ∃ t, lookup wf B x.1 = some t ∧ t.unit = pr.unit ∧ t.issuer = pr.issuer ∧ t.terms = pr.terms) := by
  obtain ⟨_, c2, c3, _, _, r5, r6, _⟩ := stands_conds wf g h
  constructor
  · intro tk ht
    obtain ⟨t, e⟩ := resolved wf c2 c3 ht
    have hc : ∃ tk' ∈ mv.takes, tk'.p = tk.p := ⟨tk, ht, rfl⟩
    have e' : Lt (lookup wf B) mv tk.p = some t := by rw [lt_take hc]; exact e
    refine ⟨t, e, r5.1 tk ht t e', ?_⟩
    intro hb
    obtain ⟨f1, f2⟩ := r6 tk ht t e'
    rcases hb with ⟨hf, hb⟩ | ⟨hs, hhs, hf, hb⟩
    · exact ⟨(f1 hf).2 hb |>.1, (f1 hf).2 hb |>.2⟩
    · have := f2 hs hhs hf
      exact ⟨this.2 hb |>.1, this.2 hb |>.2⟩
  · intro pr hpr hne
    obtain ⟨a, b, c⟩ := r5.2 pr hpr hne
    refine ⟨b, fun x hx => ⟨(a x hx).1, ?_⟩⟩
    obtain ⟨tk, ht, e⟩ := (a x hx).2
    obtain ⟨t, et⟩ := resolved wf c2 c3 ht
    have hc : ∃ tk' ∈ mv.takes, tk'.p = x.1 := ⟨tk, ht, e⟩
    have e' : Lt (lookup wf B) mv x.1 = some t := by rw [lt_take hc]; rw [← e]; exact et
    refine ⟨tk, ht, e, t, by rw [← e]; exact et, ?_⟩
    exact (c x hx t e')

/-- **Terms unchanged.**  A carried-on promise has exactly the terms of every take it draws from:
    terms are fixed for a promise's life. -/
theorem law1_terms_unchanged (g : Given B i mv) (h : ans wf B i = MAns.stands ks) :
    ∀ pr ∈ mv.makes, pr.from_ ≠ [] → ∀ x ∈ pr.from_, ∀ t, lookup wf B x.1 = some t →
      pr.terms = t.terms := by
  obtain ⟨_, c2, c3, _, _, r5, _, _⟩ := stands_conds wf g h
  intro pr hpr hne x hx t et
  obtain ⟨a, b, c⟩ := r5.2 pr hpr hne
  obtain ⟨tk, ht, e⟩ := (a x hx).2
  have hc : ∃ tk' ∈ mv.takes, tk'.p = x.1 := ⟨tk, ht, e⟩
  have e' : Lt (lookup wf B) mv x.1 = some t := by rw [lt_take hc]; exact et
  exact ((c x hx t e').2.2).symm

/-- what a "taken twice" answer holds -/
theorem pans_twice {p : PRef} {n : Nat} {ts : Id → Prop} {ks' : Key → Prop} {c : Conf}
    (h : pans wf B p n = PAns.twice ts ks' c) :
    Twice wf B p ∧ ts = Taker wf B p ∧ ks' = KeysN wf B p ∧ c = confOf wf B p := by
  unfold pans at h
  split at h
  · cases h
  · split at h
    · cases h
    · split at h
      · cases h
      · split at h
        · rename_i t
          cases h
          exact ⟨t, rfl, rfl, rfl⟩
        · split at h <;> cases h

/-- **A promise taken twice names every key that said yes to two takers through ways shown for it.**
    If the answer is "taken twice", every key that, for two distinct standing takers, is among the `keys`
    of a way the taker showed for the promise (terms way or holder way) and said yes to that taker's move,
    is in the answer's `keys`. -/
theorem law1_names_every {p : PRef} {n : Nat} {ts : Id → Prop} {ks' : Key → Prop} {c : Conf}
    (h : pans wf B p n = PAns.twice ts ks' c) (k : Key)
    (two : ∃ t1 t2, t1 ≠ t2 ∧ Taker wf B p t1 ∧ Taker wf B p t2 ∧ Named B p t1 k ∧ Named B p t2 k) :
    ks' k := by
  obtain ⟨_, _, e, _⟩ := pans_twice wf h
  rw [e]
  obtain ⟨a, b, ne, ha, hb, na, nb⟩ := two
  exact ⟨a, b, ne, ha, hb, na, nb⟩

/-- and no other key is named: a named key said yes to two distinct standing takers, through ways shown. -/
theorem law1_names_only {p : PRef} {n : Nat} {ts : Id → Prop} {ks' : Key → Prop} {c : Conf}
    (h : pans wf B p n = PAns.twice ts ks' c) (k : Key) (named : ks' k) :
    ∃ t1 t2, t1 ≠ t2 ∧ Taker wf B p t1 ∧ Taker wf B p t2 ∧ Named B p t1 k ∧ Named B p t2 k := by
  obtain ⟨_, _, e, _⟩ := pans_twice wf h
  rw [e] at named
  exact named

end FB
