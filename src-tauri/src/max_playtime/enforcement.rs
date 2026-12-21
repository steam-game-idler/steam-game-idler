//! Background poll loop that force-stops a game the instant its total playtime crosses its
//! effective max-playtime cap while it's manually idling or auto-idling - the live-enforcement
//! half of `super`'s two effects (the other half, excluding an already-over-cap game from an
//! automatic queue, is each feature's own queue-building filter calling `settings::is_over_cap`
//! directly).
//!
//! **Scoped to `OWNER_MANUAL`/`OWNER_AUTO_IDLE` only - never achievement-unlocker/card-farming.**
//! Every owner claims idling through the shared `idling::claims::IdleClaimsRegistry`, but
//! achievement-unlocker and card-farming each also track their *own* active-game bookkeeping
//! outside that registry (`idling_apps`/`FarmingState::active`) and periodically re-announce their
//! own claim from that local state. A release from outside their own loop would get silently
//! undone by their very next re-announce, since their local state was never told the game
//! stopped. So the unlocker instead runs its own native max-playtime check inside its own loop
//! (`achievement_unlocker::manager::run_scan_phase`'s over-cap pre-check), on its own natural poll
//! cadence, and card farming does the same every pass
//! (`card_farming::manager::resolve_candidates`). `OWNER_MANUAL`/`OWNER_AUTO_IDLE` have no such
//! local state - the claims registry *is* their whole state - so a release from here is never
//! undone. This mirrors
//! `idling::auto_stop`'s identical scoping decision for the max-idle-time cap.
//!
//! **Estimates current playtime instead of asking Steam for it every tick.** The owned-games
//! cache (`games::cache`) only reflects the last `get_owned_games` fetch, not live playtime, and
//! re-fetching per app id every tick would mean a Web API call (CLI mode) or SteamKit2 round trip
//! (agent mode) every ~60s per actively-idling game for every signed-in account. Instead, the
//! first tick a game is observed idling records `cached_playtime + 0` as its baseline and starts
//! a wall-clock timer; every later tick estimates current playtime as `baseline + elapsed`. This
//! mirrors `idling::auto_stop`'s existing assumption that only this app's own idling drives a
//! game's playtime forward while a claim is active - already true today since idling is the only
//! thing keeping the game "running" for Steam's playtime-tracking purposes in the first place.
//!
//! **Earlier stints in the same app session carry over.** The owned-games cache only refreshes when
//! the games list does, so a game stopped and started again (an auto-idle rotation brings each game
//! back every few hours) would otherwise start each stint from the same stale baseline and could
//! idle far past its cap. When a game stops idling, its elapsed time is kept in `carried`; the
//! next stint's baseline adds it back, minus whatever the cache has caught up on since (so a games
//! list refresh in between doesn't count the same minutes twice).
//!
//! **Auto-idle drops a game that reaches its cap from its queue** (`auto_idle::rotation::
//! remove_after_max_playtime`), so no later start or rotation idles it again. A manually idled game
//! is only stopped.

use std::collections::{HashMap, HashSet};
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager};

use crate::auto_idle;
use crate::games;
use crate::idling::claims::{IdleClaimsRegistry, OWNER_AUTO_IDLE, OWNER_MANUAL};
use crate::idling::IdlingManager;
use crate::steam_agent::AgentManager;

use super::settings;

const POLL_INTERVAL: Duration = Duration::from_secs(60);

struct TrackedGame {
    /// Playtime at the start of this stint, in seconds: the cached value plus carried-over time.
    baseline_secs: u64,
    /// The owned-games cache's value when this stint started, in minutes - stored with the carried
    /// time when the stint ends, see [`Carried`].
    cached_minutes: u64,
    started_at: Instant,
}

/// Idle time from this app session's earlier stints of a game that the owned-games cache may not
/// include yet - see this module's doc comment.
struct Carried {
    secs: u64,
    /// The cache's value (minutes) when this carried time was recorded; any growth past it means
    /// the cache has caught up on that much of the carried time.
    cached_minutes: u64,
}

impl Carried {
    /// The carried seconds the cache still doesn't account for, given its current value.
    fn outstanding_secs(&self, cached_minutes_now: u64) -> u64 {
        let caught_up = cached_minutes_now.saturating_sub(self.cached_minutes) * 60;
        self.secs.saturating_sub(caught_up)
    }
}

/// Spawned once, unconditionally, at app startup (`lib.rs`'s `.setup()`) via
/// `tauri::async_runtime::spawn` - runs for the app's whole lifetime, a cheap no-op tick whenever
/// nothing is currently manually/auto idling. Not gated behind a "started" guard like
/// `local_steam::commands::SteamStatusMonitor` since `.setup()` only ever runs once per launch,
/// unlike that monitor's frontend-mount-triggered start.
pub async fn run(app_handle: AppHandle) {
    // Keyed by (steam_id, owner, app_id) - the same game can be claimed by both owners at once
    // (see `idling::claims`'s module doc comment), each on its own independent baseline/timer,
    // exactly the same reasoning `idling::auto_stop::IdleAutoStopRegistry` keys its generations by.
    let mut tracked: HashMap<(String, &'static str, u32), TrackedGame> = HashMap::new();
    // Same key as `tracked`, so each owner's stints carry over only into that owner's next stint.
    let mut carried: HashMap<(String, &'static str, u32), Carried> = HashMap::new();

    loop {
        tokio::time::sleep(POLL_INTERVAL).await;

        let claims = app_handle.state::<IdleClaimsRegistry>();
        let mut still_active: HashSet<(String, &'static str, u32)> = HashSet::new();

        for owner in [OWNER_MANUAL, OWNER_AUTO_IDLE] {
            for (account, steam_id, app_ids) in claims.active_claims_for_owner(owner).await {
                for app_id in app_ids {
                    let key = (steam_id.clone(), owner, app_id);
                    still_active.insert(key.clone());

                    let estimated_minutes = match tracked.get(&key) {
                        Some(game) => {
                            (game.baseline_secs + game.started_at.elapsed().as_secs()) / 60
                        }
                        None => {
                            let cached_minutes =
                                cached_playtime_minutes(&app_handle, &steam_id, app_id);
                            let carried_secs = carried
                                .remove(&key)
                                .map_or(0, |c| c.outstanding_secs(cached_minutes));
                            let baseline_secs = cached_minutes * 60 + carried_secs;
                            tracked.insert(
                                key.clone(),
                                TrackedGame {
                                    baseline_secs,
                                    cached_minutes,
                                    started_at: Instant::now(),
                                },
                            );
                            baseline_secs / 60
                        }
                    };

                    let over_cap = match settings::is_over_cap(
                        &app_handle,
                        &steam_id,
                        app_id,
                        estimated_minutes,
                    )
                    .await
                    {
                        Ok(over_cap) => over_cap,
                        Err(e) => {
                            tracing::warn!(
                                steam_id,
                                owner,
                                app_id,
                                error = %e,
                                "max playtime: failed to check cap during enforcement poll, skipping this game this tick"
                            );
                            continue;
                        }
                    };

                    if !over_cap {
                        continue;
                    }

                    let agent_manager = app_handle.state::<AgentManager>();
                    let idling_manager = app_handle.state::<IdlingManager>();
                    match claims
                        .release_app_id_from_owner(
                            &app_handle,
                            agent_manager,
                            idling_manager,
                            account.clone(),
                            owner,
                            app_id,
                        )
                        .await
                    {
                        Ok(_) => {
                            tracing::info!(
                                steam_id,
                                owner,
                                app_id,
                                estimated_minutes,
                                "max playtime: auto-stopped (max playtime reached)"
                            );
                            if owner == OWNER_AUTO_IDLE {
                                auto_idle::rotation::remove_after_max_playtime(
                                    &app_handle,
                                    &steam_id,
                                    app_id,
                                )
                                .await;
                            }
                        }
                        Err(e) => {
                            tracing::warn!(
                                steam_id,
                                owner,
                                app_id,
                                error = %e,
                                "max playtime: auto-stop failed to release app id"
                            );
                        }
                    }
                    tracked.remove(&key);
                }
            }
        }

        // Drop tracking for any (steam_id, owner, app_id) that stopped idling since the last tick
        // (a normal stop, or an auto-stop from this same loop above) so a later re-claim starts a
        // fresh baseline read instead of resuming a stale elapsed timer.
        //
        // The stint's elapsed time (plus anything it had carried in) moves to `carried` for the
        // next stint - see this module's doc comment. An auto-stopped game was already removed from
        // `tracked` above, so a game over its cap never carries anything.
        let stopped: Vec<_> = tracked
            .keys()
            .filter(|key| !still_active.contains(*key))
            .cloned()
            .collect();
        for key in stopped {
            if let Some(game) = tracked.remove(&key) {
                let secs = (game.baseline_secs + game.started_at.elapsed().as_secs())
                    .saturating_sub(game.cached_minutes * 60);
                carried.insert(
                    key,
                    Carried {
                        secs,
                        cached_minutes: game.cached_minutes,
                    },
                );
            }
        }
    }
}

/// Best-effort cached playtime lookup - falls back to `0` (never seen before) on any read
/// failure, same "don't let a cap-check quirk break the whole poll tick" resilience
/// `card_farming::settings::get_caps`'s `FarmingCaps::default()` fallback already applies.
fn cached_playtime_minutes(app_handle: &AppHandle, steam_id: &str, app_id: u32) -> u64 {
    match games::commands::get_owned_games_cache(app_handle.clone(), steam_id.to_string()) {
        Ok(cached_games) => cached_games
            .into_iter()
            .find(|g| g.app_id == app_id)
            .map(|g| g.playtime_forever_minutes)
            .unwrap_or(0),
        Err(e) => {
            tracing::warn!(
                steam_id,
                app_id,
                error = %e,
                "max playtime: failed to read owned-games cache for baseline playtime, assuming 0"
            );
            0
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn carried_time_counts_in_full_while_the_cache_is_unchanged() {
        let carried = Carried {
            secs: 90 * 60,
            cached_minutes: 600,
        };
        assert_eq!(carried.outstanding_secs(600), 90 * 60);
    }

    #[test]
    fn carried_time_shrinks_by_what_the_cache_caught_up_on() {
        let carried = Carried {
            secs: 90 * 60,
            cached_minutes: 600,
        };
        assert_eq!(carried.outstanding_secs(660), 30 * 60);
        assert_eq!(carried.outstanding_secs(900), 0);
    }
}
