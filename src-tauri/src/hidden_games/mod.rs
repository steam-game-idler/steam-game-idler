//! Games the user has hidden from the whole app, per account. Unlike the card-farming blacklist
//! (which only stops a game being farmed), a hidden game is left out of every library view, list
//! and automation, as if the account didn't own it.
//!
//! **Hidden games are skipped, never removed.** Each stored list (favorites, the card-farming
//! whitelist/blacklist, the achievement-unlocker queue, the auto-idle queue) keeps its entry on
//! disk, and its own cache module filters what it returns through [`cache::visible`]. Doing it at
//! that one level covers the managers and the UI alike, and unhiding puts a game straight back
//! where it was. The two features that don't work from a stored list filter on their own:
//! `card_farming` (its games come from the Steam Community badge pages) and the Debug tab's
//! library-wide achievement run (`games::commands::all_owned_app_ids`).
//!
//! **What still sees hidden games, on purpose:** the owned-games cache and `get_owned_games`, which
//! return the whole library plus the hidden list. The frontend needs both to show the "Hidden
//! games" view, and to know a hidden game is owned so Free Games doesn't offer to claim it again.
//! The Inventory Manager also keeps showing their cards and badges: those are items, not games.

pub mod cache;
pub mod commands;

use serde::{Deserialize, Serialize};

/// One hidden game. `name` is stored so a game missing from the current owned-games list (one added
/// by app id, or left out by the "games only" setting) can still be shown and unhidden.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HiddenGame {
    pub app_id: u32,
    pub name: String,
}
