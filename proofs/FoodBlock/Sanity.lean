import FoodBlock.Basic
set_option linter.deprecated false
set_option linter.unusedSectionVars false
set_option linter.unusedVariables false
/-! A sanity check that the model is not empty: a reading (takes nothing, makes nothing) stands,
    and it names exactly the keys that said yes. -/
namespace FB
variable [Oracle] [HashInj]

def reading : Move := ⟨[], [], [], 0⟩

theorem reading_stands (B : List Block) (hB : Block.move reading ∈ B) :
    ans (fun _ => True) B (idOf reading) =
      MAns.stands (fun k => reading.takes = [] ∧ reading.makes = [] ∧ Yes B (idOf reading) k) := by
  have g : Given B (idOf reading) reading := ⟨hB, rfl⟩
  rw [ans_eq (fun _ => True) (g := g)]
  have r1 : Rule1 (fun _ => True) reading := ⟨trivial, by simp [Shape, freshProms, reading]⟩
  have c2 : ¬ C2 (fun _ => True) B reading := by simp [C2, reading]
  have c3 : ¬ C3 B reading := by simp [C3, reading]
  have r3 : R3 (Lt (lookup (fun _ => True) B) reading) reading := by simp [R3, reading]
  have r4 : R4 reading := by simp [R4, freshProms, reading]
  have r5 : R5 (Lt (lookup (fun _ => True) B) reading) reading := by simp [R5, reading]
  have r6 : R6 (Lt (lookup (fun _ => True) B) reading) reading := by simp [R6, reading]
  have u : ¬ ∃ w, Unmet B (idOf reading) reading w := by
    rintro ⟨w, hw⟩
    cases w <;> simp [Unmet, reading] at hw
  unfold ansMove
  rw [if_neg (fun h => h r1), if_neg c2, if_neg c3, if_neg (fun h => h r3), if_neg (fun h => h r4),
      if_neg (fun h => h r5), if_neg (fun h => h r6), if_neg u]

end FB
