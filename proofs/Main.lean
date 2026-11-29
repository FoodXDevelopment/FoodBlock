import FoodBlock.Digest
open Lean

/-- `fbmodel DIGEST.json`: the digest is `{worlds: [digest, ...]}` or one digest.
    Prints one line per world: `{"name": ..., "answers": [...]}`. -/
def main (args : List String) : IO UInt32 := do
  match args with
  | [path] =>
    let txt ← IO.FS.readFile path
    match Json.parse txt with
    | .error e => IO.eprintln s!"bad json: {e}"; return 2
    | .ok j =>
      let ws := match j.getObjVal? "worlds" with
        | .ok a => (a.getArr?.toOption.getD #[]).toList
        | .error _ => [j]
      for w in ws do
        let name := (w.getObjVal? "name").toOption.getD (Json.str "")
        match FB.runDigest w with
        | .ok as => IO.println (Json.mkObj [("name", name), ("answers", Json.arr as.toArray)]).compress
        | .error e => IO.println (Json.mkObj [("name", name), ("error", Json.str e)]).compress
      return 0
  | _ => IO.eprintln "usage: fbmodel DIGEST.json"; return 2
