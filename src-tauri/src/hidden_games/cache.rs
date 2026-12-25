//! Persists one account's hidden games, keyed by resolved SteamID64 - same layout and locking
//! pattern as `favorites::cache` (one file per account, one process-wide lock held across each
//! read-modify-write cycle).

use std::collections::HashSet;
use std::fs;
use std::path::PathBuf;
use std::sync::LazyLock;

use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use tokio::sync::Mutex;

use crate::error::{AppError, AppResult};
use crate::fs_utils::atomic_write_json;
use crate::platform;

use super::HiddenGame;

const CACHE_FILE_NAME: &str = "hidden_games.json";

/// The list caches call [`visible`]/[`merge_reordered`] while holding their own write lock, so
/// nothing in here may ever call back into one of them.
static WRITE_LOCK: LazyLock<Mutex<()>> = LazyLock::new(|| Mutex::new(()));

#[derive(Debug, Default, Serialize, Deserialize)]
struct CachedHiddenGames {
    games: Vec<HiddenGame>,
}

fn cache_file_path(app_handle: &AppHandle, steam_id: &str) -> AppResult<PathBuf> {
    Ok(platform::cache_dir(app_handle)?
        .join(steam_id)
        .join(CACHE_FILE_NAME))
}

/// A malformed file resets to an empty list instead of failing: every list and automation reads
/// this, so an error here would take all of them down at once.
fn read_unlocked(app_handle: &AppHandle, steam_id: &str) -> AppResult<Vec<HiddenGame>> {
    let path = cache_file_path(app_handle, steam_id)?;
    if !path.exists() {
        return Ok(Vec::new());
    }

    let contents =
        fs::read_to_string(&path).map_err(|e| AppError::HiddenGamesCacheIo(e.to_string()))?;
    match serde_json::from_str::<CachedHiddenGames>(&contents) {
        Ok(cached) => Ok(cached.games),
        Err(e) => {
            tracing::warn!(steam_id, error = %e, "hidden games: file is malformed, resetting it");
            write_unlocked(app_handle, steam_id, &[])?;
            Ok(Vec::new())
        }
    }
}

fn write_unlocked(app_handle: &AppHandle, steam_id: &str, games: &[HiddenGame]) -> AppResult<()> {
    let path = cache_file_path(app_handle, steam_id)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| AppError::HiddenGamesCacheIo(e.to_string()))?;
    }
    atomic_write_json(
        &path,
        &CachedHiddenGames {
            games: games.to_vec(),
        },
    )
    .map_err(|e| AppError::HiddenGamesCacheIo(e.to_string()))
}

pub async fn read(app_handle: &AppHandle, steam_id: &str) -> AppResult<Vec<HiddenGame>> {
    let _guard = WRITE_LOCK.lock().await;
    read_unlocked(app_handle, steam_id)
}

pub async fn app_ids(app_handle: &AppHandle, steam_id: &str) -> AppResult<HashSet<u32>> {
    Ok(read(app_handle, steam_id)
        .await?
        .into_iter()
        .map(|game| game.app_id)
        .collect())
}

/// Idempotent, not an error, if the game is already hidden. Returns the resulting full list.
pub async fn add(
    app_handle: &AppHandle,
    steam_id: &str,
    game: HiddenGame,
) -> AppResult<Vec<HiddenGame>> {
    let _guard = WRITE_LOCK.lock().await;
    let mut games = read_unlocked(app_handle, steam_id)?;
    if !games.iter().any(|g| g.app_id == game.app_id) {
        games.push(game);
        write_unlocked(app_handle, steam_id, &games)?;
    }
    Ok(games)
}

/// Idempotent, not an error, if the game isn't hidden. Returns the resulting full list.
pub async fn remove(
    app_handle: &AppHandle,
    steam_id: &str,
    app_id: u32,
) -> AppResult<Vec<HiddenGame>> {
    let _guard = WRITE_LOCK.lock().await;
    let mut games = read_unlocked(app_handle, steam_id)?;
    games.retain(|g| g.app_id != app_id);
    write_unlocked(app_handle, steam_id, &games)?;
    Ok(games)
}

/// Unhides everything. Always returns an empty list.
pub async fn clear(app_handle: &AppHandle, steam_id: &str) -> AppResult<Vec<HiddenGame>> {
    let _guard = WRITE_LOCK.lock().await;
    write_unlocked(app_handle, steam_id, &[])?;
    Ok(Vec::new())
}

/// `entries` without the account's hidden games - what every stored list's cache module returns to
/// its callers instead of the raw file contents.
pub async fn visible<T>(
    app_handle: &AppHandle,
    steam_id: &str,
    mut entries: Vec<T>,
    app_id_of: impl Fn(&T) -> u32,
) -> AppResult<Vec<T>> {
    let hidden = app_ids(app_handle, steam_id).await?;
    entries.retain(|entry| !hidden.contains(&app_id_of(entry)));
    Ok(entries)
}

/// Combines a list's stored entries with the new order the user gave its visible ones, for the
/// `set_order` of each reorderable list. The caller only ever saw the visible entries, so writing
/// its list as-is would delete every hidden one.
pub async fn merge_reordered<T>(
    app_handle: &AppHandle,
    steam_id: &str,
    stored: Vec<T>,
    reordered: Vec<T>,
    app_id_of: impl Fn(&T) -> u32,
) -> AppResult<Vec<T>> {
    let hidden = app_ids(app_handle, steam_id).await?;
    Ok(merge_order(stored, reordered, &hidden, app_id_of))
}

/// Hidden entries keep their position in the list and the visible ones fill the places between
/// them in their new order, with any extra ones at the end. An empty `reordered` is the "Clear"
/// button, which empties the list completely, hidden entries included.
fn merge_order<T>(
    stored: Vec<T>,
    reordered: Vec<T>,
    hidden: &HashSet<u32>,
    app_id_of: impl Fn(&T) -> u32,
) -> Vec<T> {
    if reordered.is_empty() {
        return Vec::new();
    }
    // A stale caller could still send a game that was hidden meanwhile - the stored entry wins.
    let stored_hidden: HashSet<u32> = stored
        .iter()
        .map(&app_id_of)
        .filter(|app_id| hidden.contains(app_id))
        .collect();
    let mut visible = reordered
        .into_iter()
        .filter(|entry| !stored_hidden.contains(&app_id_of(entry)))
        .collect::<Vec<_>>()
        .into_iter();
    let mut merged: Vec<T> = Vec::new();
    for entry in stored {
        if stored_hidden.contains(&app_id_of(&entry)) {
            merged.push(entry);
        } else if let Some(next) = visible.next() {
            merged.push(next);
        }
    }
    merged.extend(visible);
    merged
}

#[cfg(test)]
mod tests {
    use super::*;

    fn merge(stored: &[u32], reordered: &[u32], hidden: &[u32]) -> Vec<u32> {
        let hidden = hidden.iter().copied().collect();
        merge_order(stored.to_vec(), reordered.to_vec(), &hidden, |id| *id)
    }

    #[test]
    fn reordering_keeps_hidden_entries_in_place() {
        assert_eq!(merge(&[1, 2, 3, 4], &[4, 3, 1], &[2]), [4, 2, 3, 1]);
    }

    #[test]
    fn entries_added_by_the_reorder_go_to_the_end() {
        assert_eq!(merge(&[1, 2], &[1, 5, 6], &[2]), [1, 2, 5, 6]);
    }

    #[test]
    fn entries_dropped_by_the_reorder_are_removed() {
        assert_eq!(merge(&[1, 2, 3], &[3], &[2]), [3, 2]);
    }

    #[test]
    fn a_stale_reorder_does_not_duplicate_a_hidden_entry() {
        assert_eq!(merge(&[1, 2, 3], &[3, 2, 1], &[2]), [3, 2, 1]);
    }

    #[test]
    fn clearing_removes_hidden_entries_too() {
        assert!(merge(&[1, 2, 3], &[], &[2]).is_empty());
    }

    #[test]
    fn nothing_hidden_is_a_plain_replace() {
        assert_eq!(merge(&[1, 2, 3], &[3, 1], &[]), [3, 1]);
    }
}
