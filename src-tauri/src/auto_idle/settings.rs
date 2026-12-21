//! Per-account auto-idle preferences (`auto_idle_settings.json`, next to `auto_idle.json` in the
//! account's cache folder): how often to rotate a queue that holds more games than there are free
//! idle slots. Typed whole-struct get/set, same shape as
//! `inventory::settings`.
//!
//! The file also holds the rotation cursor - which game the next batch starts from - beside the
//! user-facing settings rather than in a file of its own. It's not a setting (the frontend never
//! sees or sends it), so [`set`] only replaces `settings` and leaves the cursor alone. It's
//! persisted, not kept in memory, so a queue keeps moving forward across restarts: with a 24-hour
//! interval and a daily autostart, an in-memory cursor would start every launch from the first
//! batch again and the end of the queue would never run.

use std::fs;
use std::path::PathBuf;
use std::sync::LazyLock;

use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use tokio::sync::Mutex;

use crate::error::{AppError, AppResult};
use crate::fs_utils::atomic_write_json;
use crate::platform;

const SETTINGS_FILE_NAME: &str = "auto_idle_settings.json";

/// The shortest rotation interval honoured, in minutes. Matches the shortest option the settings
/// tab offers; a hand-edited smaller value is raised to this. A rotation in CLI mode closes and
/// relaunches up to 32 idle processes, so very short intervals would mostly churn processes.
pub const MIN_ROTATION_INTERVAL_MINUTES: u32 = 30;

static WRITE_LOCK: LazyLock<Mutex<()>> = LazyLock::new(|| Mutex::new(()));

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AutoIdleSettings {
    /// Minutes between rotations; `0` means never rotate. Only has an effect when the queue holds
    /// more eligible games than there are free idle slots. Gamer-tier: the frontend gates the
    /// control and resets this to `0` on a downgrade (`useAutoIdleRotationProGuard`), and the
    /// rotation loop re-reads it on every pass, so a downgrade stops rotating at the next pass.
    #[serde(default)]
    pub rotation_interval_minutes: u32,
}

impl AutoIdleSettings {
    /// The rotation interval to actually use, or `None` when rotation is off.
    pub fn rotation_interval(&self) -> Option<u32> {
        (self.rotation_interval_minutes > 0).then(|| {
            self.rotation_interval_minutes
                .max(MIN_ROTATION_INTERVAL_MINUTES)
        })
    }
}

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CachedSettings {
    #[serde(default)]
    settings: AutoIdleSettings,
    /// The app id the running rotation batch started from. `None` starts from the top of the
    /// queue. See this module's doc comment.
    #[serde(default)]
    rotation_cursor: Option<u32>,
}

fn settings_file_path(app_handle: &AppHandle, steam_id: &str) -> AppResult<PathBuf> {
    Ok(platform::cache_dir(app_handle)?
        .join(steam_id)
        .join(SETTINGS_FILE_NAME))
}

fn read_unlocked(app_handle: &AppHandle, steam_id: &str) -> AppResult<CachedSettings> {
    let path = settings_file_path(app_handle, steam_id)?;
    if !path.exists() {
        return Ok(CachedSettings::default());
    }

    let contents =
        fs::read_to_string(&path).map_err(|e| AppError::AutoIdleSettingsIo(e.to_string()))?;
    if contents.trim().is_empty() {
        return Ok(CachedSettings::default());
    }

    match serde_json::from_str(&contents) {
        Ok(cached) => Ok(cached),
        Err(e) => {
            // Self-heal to defaults rather than failing every read for this account - see
            // `card_farming::settings::read_unlocked`'s matching comment for why.
            tracing::warn!(
                steam_id,
                error = %e,
                "auto-idle: auto_idle_settings.json failed to parse, resetting to defaults"
            );
            let defaults = CachedSettings::default();
            write_unlocked(app_handle, steam_id, &defaults)?;
            Ok(defaults)
        }
    }
}

fn write_unlocked(
    app_handle: &AppHandle,
    steam_id: &str,
    cached: &CachedSettings,
) -> AppResult<()> {
    let path = settings_file_path(app_handle, steam_id)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| AppError::AutoIdleSettingsIo(e.to_string()))?;
    }
    atomic_write_json(&path, cached).map_err(|e| AppError::AutoIdleSettingsIo(e.to_string()))
}

pub async fn get(app_handle: &AppHandle, steam_id: &str) -> AppResult<AutoIdleSettings> {
    let _guard = WRITE_LOCK.lock().await;
    Ok(read_unlocked(app_handle, steam_id)?.settings)
}

/// Whole-struct replace of the user-facing settings; the rotation cursor is kept.
pub async fn set(
    app_handle: &AppHandle,
    steam_id: &str,
    settings: AutoIdleSettings,
) -> AppResult<AutoIdleSettings> {
    let _guard = WRITE_LOCK.lock().await;
    let mut cached = read_unlocked(app_handle, steam_id)?;
    cached.settings = settings;
    write_unlocked(app_handle, steam_id, &cached)?;
    Ok(cached.settings)
}

pub async fn rotation_cursor(app_handle: &AppHandle, steam_id: &str) -> AppResult<Option<u32>> {
    let _guard = WRITE_LOCK.lock().await;
    Ok(read_unlocked(app_handle, steam_id)?.rotation_cursor)
}

pub async fn set_rotation_cursor(
    app_handle: &AppHandle,
    steam_id: &str,
    cursor: Option<u32>,
) -> AppResult<()> {
    let _guard = WRITE_LOCK.lock().await;
    let mut cached = read_unlocked(app_handle, steam_id)?;
    if cached.rotation_cursor == cursor {
        return Ok(());
    }
    cached.rotation_cursor = cursor;
    write_unlocked(app_handle, steam_id, &cached)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rotation_interval_zero_means_off() {
        let settings = AutoIdleSettings {
            rotation_interval_minutes: 0,
        };
        assert_eq!(settings.rotation_interval(), None);
    }

    #[test]
    fn rotation_interval_below_minimum_is_raised() {
        let settings = AutoIdleSettings {
            rotation_interval_minutes: 5,
        };
        assert_eq!(
            settings.rotation_interval(),
            Some(MIN_ROTATION_INTERVAL_MINUTES)
        );
    }

    #[test]
    fn settings_file_missing_fields_default() {
        let cached: CachedSettings = serde_json::from_str("{}").unwrap();
        assert_eq!(cached.settings.rotation_interval_minutes, 0);
        assert_eq!(cached.rotation_cursor, None);
    }
}
