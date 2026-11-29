//! FoodBlock 2.0, the reader. Plain, safe Rust: blocks in, answers out, nothing else.
//! Spec: `core.md`. The reader holds no clock, no key and no state beyond the blocks it is given.
#![forbid(unsafe_code)]

mod dec;
mod effect;
mod json;
mod model;
mod reader;
mod sig;
pub mod write;

pub use effect::effect;
pub use json::V;
pub use model::List;
pub use reader::{Conflict, MoveAnswer, PromiseAnswer, Reader};
pub use sig::{hex_lower, sha256, unhex, verify_yes};
#[cfg(feature = "story-keys")]
pub use sig::story_key_from_name;
