//! Turns an account's auto-idle queue into the batch of games actually claimed, and rotates that
//! batch when the queue holds more eligible games than there are free idle slots.
//!
//! **Batches.** Steam idles at most 32 games per account, shared with every other feature
//! (`idling::claims`' slot priority puts auto-idle last). A batch is the next run of eligible
//! queue entries, starting from a cursor and wrapping around the end of the queue, that fits in
//! the slots the other features leave free. With 36 eligible games and 32 free slots the batches
//! are 1-32, then 33-36 + 1-28, then 29-36 + 1-24, and so on: every slot stays busy and every game
//! gets the same share. A game that's in two batches in a row keeps idling straight through,
//! since `IdlingManager::set_games` and the daemon's `idle_set` only apply what changed.
//!
//! **When it rotates.** Only when the account's `rotation_interval_minutes` is set (Gamer tier,
//! gated in the frontend) - a per-account loop spawned by [`AutoIdleRuntime::start`] moves the
//! cursor on each interval. With rotation off, or when every eligible game already fits, a start
//! claims the first batch from the top of the queue and nothing moves,
//! exactly as auto-idle behaved before rotation existed.
//!
//! **Which games are eligible.** Enabled entries only, minus two kinds of games that reached a cap:
//! - Max playtime: removed from the queue for good ([`drop_over_cap_games`] on every start and
//!   rotation, [`remove_after_max_playtime`] when `max_playtime::enforcement` stops one mid-run).
//!   Playtime only goes up, so such a game would stay over its cap anyway.
//! - Max idle time: skipped for the rest of this run only ([`AutoIdleRuntime::mark_finished`],
//!   called by `idling::auto_stop`), and its slot stays empty until the next rotation. Max idle
//!   time keeps its "per start" meaning: the next start (app launch, "Start Now", or another
//!   feature's next-task chain) clears the list, the same as it restarted those games before.
//!
//! **Run state** lives in memory per account ([`AccountRun`]). A run only becomes `active` when a
//! start finds something to idle, so rotation never starts auto-idle by itself - it only changes
//! the games of a run the user (or the launch trigger) actually started. `active` - not the
//! auto-idle claim being non-empty - is what keeps the rotation loop going, because a claim can
//! empty out on its own: every game of a batch hitting its max idle time together is the normal
//! case when they all started together. Every path that stops auto-idle calls [`AutoIdleRuntime::deactivate`] (or
//! `deactivate_all`): Stop All and the Idling page's auto-idle Stop (`idling::commands`), sign-out
//! (`steam_agent::commands::agent_logout`), a lost session (`steam_agent::process`), and the
//! pre-update cleanup (`updater`). A stopped run also bumps `generation`, which is how an already
//! sleeping rotation loop finds out it's stale when it wakes.

use std::collections::{HashMap, HashSet};
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::Mutex;

use crate::error::AppResult;
use crate::games::{
    self,
    commands::{resolve_steam_id, GamesAccount},
};
use crate::idling::auto_stop::IdleAutoStopRegistry;
use crate::idling::claims::{IdleClaimsRegistry, OWNER_AUTO_IDLE};
use crate::idling::{IdleSetResult, IdleTarget, IdlingManager, MAX_CONCURRENT_GAMES};
use crate::local_steam::commands::require_steam_running;
use crate::max_playtime;
use crate::steam_agent::AgentManager;

use super::{cache, settings, AutoIdleEntry};

/// Emitted when the backend changes an account's queue on its own (games removed for reaching
/// their max playtime), so an open Auto Idle page can re-read it. Payload: `{"steamId": "..."}`.
pub const AUTO_IDLE_LIST_CHANGED_EVENT: &str = "auto-idle-list-changed";

#[derive(Debug, Default)]
struct AccountRun {
    /// Whether auto-idle is running for this account - see this module's doc comment.
    active: bool,
    /// Bumped on every start and stop; a rotation loop only acts while its own generation is still
    /// current, so a restart or stop retires the old loop without having to cancel it.
    generation: u64,
    /// Games that reached their max idle time during this run - skipped until the next start.
    finished: HashSet<u32>,
    /// Where the next rotation's batch starts. `None` when every eligible game fit in one batch.
    next_start: Option<u32>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Trigger {
    /// A fresh start: app launch, "Start Now", or another feature's next-task chain.
    Start,
    /// The rotation loop's interval elapsed.
    Rotate,
}

impl Trigger {
    fn as_str(self) -> &'static str {
        match self {
            Trigger::Start => "start",
            Trigger::Rotate => "rotate",
        }
    }
}

/// Managed state - one per app, holding every account's [`AccountRun`].
#[derive(Default)]
pub struct AutoIdleRuntime {
    runs: Mutex<HashMap<String, AccountRun>>,
    /// Serializes building and claiming a batch, so a rotation tick and a "Start Now" for the same
    /// account can't interleave and claim from a stale cursor. Held across the claim call itself.
    apply_lock: Mutex<()>,
}

impl AutoIdleRuntime {
    pub fn new() -> Self {
        Self::default()
    }

    /// Starts (or restarts) auto-idle for `account`: claims the first batch and, when rotation is
    /// on, (re)starts the rotation loop. Backs `commands::start_auto_idle_games`.
    pub async fn start(
        &self,
        app_handle: &AppHandle,
        account: &GamesAccount,
    ) -> AppResult<IdleSetResult> {
        match self.apply(app_handle, account, Trigger::Start).await {
            Ok(result) => Ok(result.unwrap_or_default()),
            Err(e) => {
                // `apply` marks the run active before claiming, so a start that failed after that
                // has to be undone or auto-idle would report itself as running.
                let agent_manager = app_handle.state::<AgentManager>();
                if let Ok(steam_id) = resolve_steam_id(account, &agent_manager).await {
                    self.deactivate(&steam_id).await;
                }
                Err(e)
            }
        }
    }

    /// Stops auto-idle's run state for one account: retires its rotation loop and forgets which
    /// games reached their max idle time. Doesn't touch the idle claim itself - every caller is
    /// already clearing that (or the connection is gone).
    pub async fn deactivate(&self, steam_id: &str) {
        let mut runs = self.runs.lock().await;
        if let Some(run) = runs.get_mut(steam_id) {
            if run.active {
                tracing::info!(steam_id, "auto-idle: stopped");
            }
            run.active = false;
            run.generation += 1;
            run.finished.clear();
            run.next_start = None;
        }
    }

    /// [`Self::deactivate`] for every account - the pre-update cleanup, which tears down every
    /// account's idling at once.
    pub async fn deactivate_all(&self) {
        let mut runs = self.runs.lock().await;
        for run in runs.values_mut() {
            run.active = false;
            run.generation += 1;
            run.finished.clear();
            run.next_start = None;
        }
    }

    /// Records that `app_id` reached its max idle time, so rotations skip it for the rest of this
    /// run. Called by `idling::auto_stop` right after it releases the game.
    pub async fn mark_finished(&self, steam_id: &str, app_id: u32) {
        let mut runs = self.runs.lock().await;
        if let Some(run) = runs.get_mut(steam_id).filter(|run| run.active) {
            run.finished.insert(app_id);
        }
    }

    /// Applies a settings change to a running account: restarts the rotation loop so a new
    /// interval counts from now, or retires it when rotation was turned off.
    /// needs nothing here - the next batch reads it.
    pub async fn settings_changed(
        &self,
        app_handle: &AppHandle,
        steam_id: &str,
        account: &GamesAccount,
        rotation_interval: Option<u32>,
    ) {
        let generation = {
            let mut runs = self.runs.lock().await;
            let Some(run) = runs.get_mut(steam_id).filter(|run| run.active) else {
                return;
            };
            run.generation += 1;
            run.generation
        };
        if let Some(minutes) = rotation_interval {
            spawn_rotation_loop(app_handle, steam_id, account.clone(), generation, minutes);
        }
    }

    /// Whether auto-idle is running for an account, for the Auto Idle page's Start/Stop button.
    /// With rotation on, an active run counts even while nothing idles (every game of the batch
    /// reached its max idle time), since the next rotation brings in more games. With rotation off
    /// nothing would follow, so a run whose games have all stopped no longer counts.
    pub async fn is_running(
        &self,
        app_handle: &AppHandle,
        steam_id: &str,
        account: &GamesAccount,
    ) -> AppResult<bool> {
        let active = self
            .runs
            .lock()
            .await
            .get(steam_id)
            .is_some_and(|run| run.active);
        if !active {
            return Ok(false);
        }
        if settings::get(app_handle, steam_id)
            .await?
            .rotation_interval()
            .is_some()
        {
            return Ok(true);
        }
        let claimed = app_handle
            .state::<IdleClaimsRegistry>()
            .owner_claim(
                &app_handle.state::<AgentManager>(),
                account,
                OWNER_AUTO_IDLE,
            )
            .await?;
        Ok(!claimed.is_empty())
    }

    async fn is_current(&self, steam_id: &str, generation: u64) -> bool {
        self.runs
            .lock()
            .await
            .get(steam_id)
            .is_some_and(|run| run.active && run.generation == generation)
    }

    /// Builds the next batch and claims it. Returns `None` for a rotation that had nothing to do
    /// (auto-idle was stopped meanwhile, or the batch didn't change).
    async fn apply(
        &self,
        app_handle: &AppHandle,
        account: &GamesAccount,
        trigger: Trigger,
    ) -> AppResult<Option<IdleSetResult>> {
        let _apply = self.apply_lock.lock().await;
        let agent_manager = app_handle.state::<AgentManager>();
        let claims = app_handle.state::<IdleClaimsRegistry>();
        let auto_stop = app_handle.state::<IdleAutoStopRegistry>();
        let steam_id = resolve_steam_id(account, &agent_manager).await?;

        let settings = settings::get(app_handle, &steam_id).await?;
        let rotation_interval = settings.rotation_interval();
        let entries = drop_over_cap_games(app_handle, &steam_id).await?;
        let persisted_start = if rotation_interval.is_some() {
            settings::rotation_cursor(app_handle, &steam_id).await?
        } else {
            None
        };

        let others = claims
            .app_ids_claimed_by_others(&steam_id, OWNER_AUTO_IDLE)
            .await;

        let (plan, start, generation, has_eligible) = {
            let mut runs = self.runs.lock().await;
            let run = runs.entry(steam_id.clone()).or_default();
            let generation = match trigger {
                Trigger::Start => {
                    run.active = true;
                    run.generation += 1;
                    run.finished.clear();
                    run.generation
                }
                Trigger::Rotate if !run.active => return Ok(None),
                Trigger::Rotate => run.generation,
            };

            let start = match (trigger, rotation_interval) {
                (_, None) => None,
                (Trigger::Start, Some(_)) => persisted_start,
                // Nothing left to rotate to (everything fit last time): rebuild from the same
                // start, which picks up any games added to the queue since.
                (Trigger::Rotate, Some(_)) => run.next_start.or(persisted_start),
            };

            let candidates: Vec<Candidate> = entries
                .iter()
                .cloned()
                .map(|entry| Candidate {
                    eligible: entry.enabled && !run.finished.contains(&entry.app_id),
                    target: IdleTarget {
                        app_id: entry.app_id,
                        name: entry.name,
                    },
                })
                .collect();
            let plan = plan_batch(&candidates, start, &others);

            run.next_start = plan.next_start;
            // A start with nothing eligible to idle (an empty queue, every game switched off)
            // doesn't leave auto-idle running. Otherwise the launch-time start, which runs even
            // for an empty queue, would leave a run behind that a rotation later fills with
            // games the user added but never started. A start that only found no free slots
            // (`next_start` is set) does count: the user started it, and it fills slots as the
            // other features free them up at its next rotation.
            let has_eligible = !plan.batch.is_empty() || plan.next_start.is_some();
            if trigger == Trigger::Start && !has_eligible {
                run.active = false;
            }
            (plan, start, generation, has_eligible)
        };

        if rotation_interval.is_some() {
            // Persist where the batch now running started, not where the next one will: a restart
            // resumes this batch instead of skipping games that barely got to idle.
            settings::set_rotation_cursor(app_handle, &steam_id, start).await?;
        }

        let previous: HashSet<u32> = claims
            .owner_claim(&agent_manager, account, OWNER_AUTO_IDLE)
            .await?
            .into_iter()
            .map(|t| t.app_id)
            .collect();
        let next: HashSet<u32> = plan.batch.iter().map(|t| t.app_id).collect();
        if trigger == Trigger::Rotate && previous == next {
            return Ok(None);
        }

        tracing::info!(
            steam_id,
            trigger = trigger.as_str(),
            claimed = plan.batch.len(),
            queued = entries.len(),
            free_slots = MAX_CONCURRENT_GAMES.saturating_sub(others.len()),
            rotating = rotation_interval.is_some() && plan.next_start.is_some(),
            "auto-idle: batch claimed"
        );

        let result = claims
            .replace_owner_claim(
                app_handle,
                agent_manager,
                app_handle.state::<IdlingManager>(),
                account.clone(),
                OWNER_AUTO_IDLE,
                plan.batch,
            )
            .await?;

        // Max idle time timers per game stint: a game leaving the batch loses its timer, a game
        // joining gets a fresh one, and a game staying keeps the one it has (re-arming it would
        // restart its countdown on every rotation, so max idle time could never be reached).
        for app_id in previous.difference(&next) {
            auto_stop.bump(&steam_id, *app_id, OWNER_AUTO_IDLE).await;
        }
        for app_id in next.difference(&previous) {
            // Not worth failing the start over: the game is already idling by now, it just won't
            // stop at its max idle time.
            if let Err(e) = auto_stop
                .schedule_if_capped(
                    app_handle,
                    &steam_id,
                    *app_id,
                    OWNER_AUTO_IDLE,
                    account.clone(),
                )
                .await
            {
                tracing::warn!(steam_id, app_id, error = %e.code(), "auto-idle: failed to schedule max idle time timer");
            }
        }

        if trigger == Trigger::Start {
            match rotation_interval {
                Some(minutes) if has_eligible => {
                    spawn_rotation_loop(
                        app_handle,
                        &steam_id,
                        account.clone(),
                        generation,
                        minutes,
                    );
                }
                _ if !has_eligible => {
                    tracing::info!(steam_id, "auto-idle: nothing to idle, not running");
                }
                _ => {}
            }
        }

        Ok(Some(result))
    }
}

/// Removes a game `max_playtime::enforcement` just stopped for reaching its max playtime from the
/// account's queue, so no later start or rotation idles it again. Best-effort: a failure is logged
/// and the game is caught again by [`drop_over_cap_games`] on the next start or rotation.
pub async fn remove_after_max_playtime(app_handle: &AppHandle, steam_id: &str, app_id: u32) {
    match cache::remove(app_handle, steam_id, app_id).await {
        Ok(_) => {
            tracing::info!(
                steam_id,
                app_id,
                "auto-idle: removed game from the queue (max playtime reached)"
            );
            emit_list_changed(app_handle, steam_id);
        }
        Err(e) => {
            tracing::warn!(
                steam_id,
                app_id,
                error = %e.code(),
                "auto-idle: failed to remove game that reached its max playtime from the queue"
            );
        }
    }
}

/// Reads the queue and removes every enabled game already at or over its max playtime - see this
/// module's doc comment. Playtime comes from the owned-games cache (a read failure counts as "no
/// known playtime", so it never blocks a start); it can lag behind, which is why
/// `max_playtime::enforcement` also checks games while they idle.
async fn drop_over_cap_games(
    app_handle: &AppHandle,
    steam_id: &str,
) -> AppResult<Vec<AutoIdleEntry>> {
    let entries = cache::read(app_handle, steam_id).await?;
    let caps = max_playtime::settings::snapshot(app_handle, steam_id).await?;
    let playtime = owned_playtime(app_handle, steam_id);
    let over_cap: HashSet<u32> = entries
        .iter()
        .filter(|entry| {
            entry.enabled
                && caps.is_over_cap(
                    entry.app_id,
                    playtime.get(&entry.app_id).copied().unwrap_or(0),
                )
        })
        .map(|entry| entry.app_id)
        .collect();
    if over_cap.is_empty() {
        return Ok(entries);
    }

    let remaining = cache::remove_many(app_handle, steam_id, &over_cap).await?;
    tracing::info!(
        steam_id,
        removed = over_cap.len(),
        app_ids = ?over_cap,
        "auto-idle: removed games from the queue (max playtime reached)"
    );
    emit_list_changed(app_handle, steam_id);
    Ok(remaining)
}

/// `app_id -> playtime_forever_minutes` from the owned-games cache, empty if it can't be read.
pub(super) fn owned_playtime(app_handle: &AppHandle, steam_id: &str) -> HashMap<u32, u64> {
    games::commands::get_owned_games_cache(app_handle.clone(), steam_id.to_string())
        .unwrap_or_default()
        .into_iter()
        .map(|g| (g.app_id, g.playtime_forever_minutes))
        .collect()
}

fn emit_list_changed(app_handle: &AppHandle, steam_id: &str) {
    if let Err(e) = app_handle.emit(
        AUTO_IDLE_LIST_CHANGED_EVENT,
        serde_json::json!({ "steamId": steam_id }),
    ) {
        tracing::warn!(steam_id, error = %e, "auto-idle: failed to emit list-changed event");
    }
}

/// Spawns the rotation loop for one run. Uses `tauri::async_runtime::spawn`, not `tokio::spawn`,
/// so it also works when started from a plain (non-async) caller. The loop re-reads the interval
/// after every sleep, so a downgrade that resets it to "never" stops rotating at the next pass.
fn spawn_rotation_loop(
    app_handle: &AppHandle,
    steam_id: &str,
    account: GamesAccount,
    generation: u64,
    first_interval_minutes: u32,
) {
    let app_handle = app_handle.clone();
    let steam_id = steam_id.to_string();
    tracing::info!(
        steam_id,
        interval_minutes = first_interval_minutes,
        "auto-idle: rotation scheduled"
    );
    tauri::async_runtime::spawn(async move {
        let mut interval_minutes = first_interval_minutes;
        loop {
            tokio::time::sleep(Duration::from_secs(u64::from(interval_minutes) * 60)).await;

            let runtime = app_handle.state::<AutoIdleRuntime>();
            if !runtime.is_current(&steam_id, generation).await {
                return;
            }

            match settings::get(&app_handle, &steam_id).await {
                Ok(settings) => match settings.rotation_interval() {
                    Some(minutes) => interval_minutes = minutes,
                    None => {
                        tracing::info!(steam_id, "auto-idle: rotation turned off, not rotating");
                        return;
                    }
                },
                Err(e) => {
                    tracing::warn!(steam_id, error = %e.code(), "auto-idle: failed to read settings for rotation, trying again next interval");
                    continue;
                }
            }

            // The account may have signed out without going through a stop path (the frontend's
            // sign-out stops auto-idle first, but this keeps the loop from outliving it anyway).
            if resolve_steam_id(&account, &app_handle.state::<AgentManager>())
                .await
                .is_err()
            {
                tracing::info!(
                    steam_id,
                    "auto-idle: account no longer signed in, stopping rotation"
                );
                runtime.deactivate(&steam_id).await;
                return;
            }
            // CLI mode can only idle while the local Steam client runs; skip this pass rather than
            // claim a batch whose processes would all fail to start.
            if matches!(account, GamesAccount::Local { .. }) {
                if let Err(e) = require_steam_running() {
                    tracing::warn!(steam_id, error = %e.code(), "auto-idle: Steam isn't running, skipping this rotation");
                    continue;
                }
            }

            if let Err(e) = runtime.apply(&app_handle, &account, Trigger::Rotate).await {
                tracing::warn!(steam_id, error = %e.code(), "auto-idle: rotation failed, trying again next interval");
            }
        }
    });
}

/// One queue entry as the batch planner sees it.
#[derive(Debug, Clone)]
struct Candidate {
    target: IdleTarget,
    /// Enabled and not finished for this run (over-cap games are already gone from the queue).
    eligible: bool,
}

#[derive(Debug)]
struct BatchPlan {
    batch: Vec<IdleTarget>,
    /// The app id the next batch starts from, or `None` when every eligible game fit.
    next_start: Option<u32>,
}

/// Picks the next batch - see this module's doc comment. Walks `candidates` from `start` (or from
/// the top when `start` is `None` or no longer queued), wrapping around once, and takes eligible
/// games until the free slots are used up. A game another feature already claims is included
/// without costing a slot (it's idling either way), so a batch never comes up short because of
/// overlap.
fn plan_batch(candidates: &[Candidate], start: Option<u32>, others: &HashSet<u32>) -> BatchPlan {
    let free_slots = MAX_CONCURRENT_GAMES.saturating_sub(others.len());
    let len = candidates.len();
    let start_index = start
        .and_then(|app_id| candidates.iter().position(|c| c.target.app_id == app_id))
        .unwrap_or(0);

    let mut batch = Vec::new();
    let mut used_slots = 0;
    let mut next_start = None;
    for offset in 0..len {
        let candidate = &candidates[(start_index + offset) % len];
        if !candidate.eligible {
            continue;
        }
        if others.contains(&candidate.target.app_id) {
            batch.push(candidate.target.clone());
            continue;
        }
        if used_slots == free_slots {
            next_start = Some(candidate.target.app_id);
            break;
        }
        batch.push(candidate.target.clone());
        used_slots += 1;
    }
    BatchPlan { batch, next_start }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn candidates(count: u32) -> Vec<Candidate> {
        (1..=count)
            .map(|app_id| Candidate {
                target: IdleTarget {
                    app_id,
                    name: app_id.to_string(),
                },
                eligible: true,
            })
            .collect()
    }

    fn ids(plan: &BatchPlan) -> Vec<u32> {
        plan.batch.iter().map(|t| t.app_id).collect()
    }

    #[test]
    fn small_queue_fits_in_one_batch_with_nothing_to_rotate() {
        let plan = plan_batch(&candidates(10), None, &HashSet::new());
        assert_eq!(ids(&plan), (1..=10).collect::<Vec<_>>());
        assert_eq!(plan.next_start, None);
    }

    #[test]
    fn large_queue_fills_all_slots_and_points_at_the_next_game() {
        let plan = plan_batch(&candidates(100), None, &HashSet::new());
        assert_eq!(ids(&plan), (1..=32).collect::<Vec<_>>());
        assert_eq!(plan.next_start, Some(33));
    }

    #[test]
    fn short_last_batch_wraps_around_to_the_top() {
        let all = candidates(36);
        let first = plan_batch(&all, None, &HashSet::new());
        let second = plan_batch(&all, first.next_start, &HashSet::new());
        let expected: Vec<u32> = (33..=36).chain(1..=28).collect();
        assert_eq!(ids(&second), expected);
        assert_eq!(second.next_start, Some(29));
    }

    #[test]
    fn other_features_slots_shrink_the_batch() {
        let others: HashSet<u32> = [900, 901].into();
        let plan = plan_batch(&candidates(100), None, &others);
        assert_eq!(plan.batch.len(), 30);
        assert_eq!(plan.next_start, Some(31));
    }

    #[test]
    fn game_already_claimed_by_another_feature_costs_no_slot() {
        let others: HashSet<u32> = [5].into();
        let plan = plan_batch(&candidates(100), None, &others);
        // 31 free slots, plus game 5 riding along for free.
        assert_eq!(plan.batch.len(), 32);
        assert_eq!(plan.next_start, Some(33));
    }

    #[test]
    fn ineligible_games_are_skipped() {
        let mut all = candidates(40);
        for candidate in all.iter_mut().take(10) {
            candidate.eligible = false;
        }
        let plan = plan_batch(&all, None, &HashSet::new());
        assert_eq!(ids(&plan), (11..=40).collect::<Vec<_>>());
        assert_eq!(plan.next_start, None);
    }

    #[test]
    fn unknown_start_falls_back_to_the_top() {
        let plan = plan_batch(&candidates(40), Some(12345), &HashSet::new());
        assert_eq!(plan.batch.first().map(|t| t.app_id), Some(1));
    }

    #[test]
    fn no_free_slots_claims_nothing_but_remembers_the_start() {
        let others: HashSet<u32> = (1000..1032).collect();
        let plan = plan_batch(&candidates(5), None, &others);
        assert!(plan.batch.is_empty());
        assert_eq!(plan.next_start, Some(1));
    }

    #[test]
    fn empty_queue_plans_nothing() {
        let plan = plan_batch(&[], Some(1), &HashSet::new());
        assert!(plan.batch.is_empty());
        assert_eq!(plan.next_start, None);
    }
}
