use tauri::{AppHandle, Manager, State};

use crate::achievement_unlocker::AchievementUnlockerManager;
use crate::card_farming::CardFarmingManager;
use crate::error::AppResult;
use crate::games::commands::{resolve_steam_id, GamesAccount};
use crate::idling::auto_stop::IdleAutoStopRegistry;
use crate::idling::claims::{IdleClaimsRegistry, OWNER_AUTO_IDLE, OWNER_MANUAL};
use crate::idling::IdlingManager;
use crate::steam_agent::AgentManager;

use super::{cache, HiddenGame};

#[tauri::command]
pub async fn get_hidden_games(
    app_handle: AppHandle,
    agent_manager: State<'_, AgentManager>,
    account: GamesAccount,
) -> AppResult<Vec<HiddenGame>> {
    let steam_id = resolve_steam_id(&account, &agent_manager).await?;
    cache::read(&app_handle, &steam_id).await
}

/// Hides a game and stops anything currently running it. The list is written first, so a feature
/// picking its next games while this runs already skips it.
#[tauri::command]
pub async fn hide_game(
    app_handle: AppHandle,
    agent_manager: State<'_, AgentManager>,
    account: GamesAccount,
    game: HiddenGame,
) -> AppResult<Vec<HiddenGame>> {
    let steam_id = resolve_steam_id(&account, &agent_manager).await?;
    let app_id = game.app_id;
    let name = game.name.clone();
    let games = match cache::add(&app_handle, &steam_id, game).await {
        Ok(games) => games,
        Err(e) => {
            tracing::warn!(steam_id, app_id, error = %e, "hidden games: failed to hide game");
            return Err(e);
        }
    };
    tracing::info!(steam_id, app_id, name, "hidden games: game hidden");

    // The game is hidden either way by now, so failing to stop it isn't reported as a failed hide.
    if let Err(e) = stop_everywhere(&app_handle, &account, &steam_id, app_id).await {
        tracing::warn!(steam_id, app_id, error = %e, "hidden games: failed to stop idling the hidden game");
    }
    Ok(games)
}

#[tauri::command]
pub async fn unhide_game(
    app_handle: AppHandle,
    agent_manager: State<'_, AgentManager>,
    account: GamesAccount,
    app_id: u32,
) -> AppResult<Vec<HiddenGame>> {
    let steam_id = resolve_steam_id(&account, &agent_manager).await?;
    let result = cache::remove(&app_handle, &steam_id, app_id).await;
    match &result {
        Ok(_) => tracing::info!(steam_id, app_id, "hidden games: game unhidden"),
        Err(e) => {
            tracing::warn!(steam_id, app_id, error = %e, "hidden games: failed to unhide game")
        }
    }
    result
}

#[tauri::command]
pub async fn unhide_all_games(
    app_handle: AppHandle,
    agent_manager: State<'_, AgentManager>,
    account: GamesAccount,
) -> AppResult<Vec<HiddenGame>> {
    let steam_id = resolve_steam_id(&account, &agent_manager).await?;
    let result = cache::clear(&app_handle, &steam_id).await;
    match &result {
        Ok(_) => tracing::info!(steam_id, "hidden games: all games unhidden"),
        Err(e) => tracing::warn!(steam_id, error = %e, "hidden games: failed to unhide all games"),
    }
    result
}

/// Takes `app_id` out of every running session and idle claim. Close to what
/// `idling::commands::toggle_manual_idle` does for a manual stop, except that nothing is excluded
/// for the rest of the session: the hidden list already keeps the game out, and unhiding should let
/// a running session pick it up again.
async fn stop_everywhere(
    app_handle: &AppHandle,
    account: &GamesAccount,
    steam_id: &str,
    app_id: u32,
) -> AppResult<()> {
    let auto_stop = app_handle.state::<IdleAutoStopRegistry>();
    auto_stop.bump(steam_id, app_id, OWNER_MANUAL).await;
    auto_stop.bump(steam_id, app_id, OWNER_AUTO_IDLE).await;

    app_handle
        .state::<CardFarmingManager>()
        .drop_game(app_handle, steam_id, app_id)
        .await;
    app_handle
        .state::<AchievementUnlockerManager>()
        .drop_game(app_handle, steam_id, app_id)
        .await;

    let agent_manager = app_handle.state::<AgentManager>();
    let claims = app_handle.state::<IdleClaimsRegistry>();
    if claims.is_claimed(&agent_manager, account, app_id).await? {
        claims
            .release_app_id(
                app_handle,
                agent_manager,
                app_handle.state::<IdlingManager>(),
                account.clone(),
                app_id,
            )
            .await?;
    }
    Ok(())
}
