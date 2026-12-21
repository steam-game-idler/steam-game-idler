//! Reconciles multiple independent "I want these games idling" callers (manual toggles from the
//! Games/Idling pages, auto-idle's startup trigger, achievement-unlocker, card farming) into one
//! announced idle set, instead of each caller full-replacing it with only its own games - the
//! daemon/`IdlingManager::set_games` only ever see "the desired set," never "the desired set *for
//! this owner*," so without this registry, whichever caller announced last would silently wipe out
//! every other owner's games. Each owner registers its own claim by name; the set actually
//! announced is always the union of every live claim.
//!
//! **Fixed slot priority**: the union is cut to 32 games (Steam's per-connection limit), and which
//! games survive that cut is decided by [`OWNER_PRIORITY`] (manual, then card farming, then the
//! achievement unlocker, then auto-idle), with each owner's own games kept in the order it claimed
//! them. Before this was ordered, both levels were `HashMap`s, so once the owners together claimed
//! more than 32 games an arbitrary game was dropped - which could be card farming's own game,
//! leaving it reporting "farming" with nothing idling. Auto-idle comes last because it's the only
//! owner that can fill all 32 slots by itself and the only one with nothing to lose by waiting.
//!
//! **Account-scoped**: claims are nested under the resolved SteamID64 they belong to, not a single
//! flat map shared by the whole app - otherwise one account's achievement-unlocker claim could get
//! unioned into a *different* account's announce, corrupting both accounts' idling state. The
//! account is resolved internally via [`crate::games::commands::resolve_steam_id`] so callers never
//! need to pass a pre-resolved id.
//!
//! **Known gaps, deliberately unfixed for now**: the CLI-mode background poller
//! (`idling::manager::run_poller`) has no way to drop an app id from this registry when its process
//! is killed externally (e.g. via Task Manager), so a later unrelated announce could resurrect it -
//! rare enough not to be worth the added coupling yet. `clear()` and
//! `updater::kill_all_steam_utility_processes` also still wipe every account's claims
//! unconditionally, which is correct for today's single-account frontend but will need a
//! genuinely per-account variant once multiple accounts can be signed in concurrently.

use std::collections::{HashMap, HashSet};

use tauri::{AppHandle, State};
use tokio::sync::Mutex;

use crate::error::AppResult;
use crate::games::commands::{resolve_steam_id, GamesAccount};
use crate::steam_agent::AgentManager;

use super::{cap_targets, commands::apply_idle_targets, IdleSetResult, IdleTarget, IdlingManager};

/// The Games/Idling pages' manual start/stop toggle and Stop All button.
pub const OWNER_MANUAL: &str = "manual";
/// The auto-idle feature's app-startup trigger and manual "Start Now" button.
pub const OWNER_AUTO_IDLE: &str = "auto_idle";
/// The achievement-unlocker automation loop's `idle: true` setting.
pub const OWNER_ACHIEVEMENT_UNLOCKER: &str = "achievement_unlocker";
/// The card-farming automation cycle.
pub const OWNER_CARD_FARMING: &str = "card_farming";

/// Which owner's games win the 32 slots when the owners together claim more than that - see this
/// module's doc comment. Matches the Idling page's own grouping precedence
/// (`src/features/idling/utils/groupIdlingGames.ts`), so a game is always listed under the owner
/// that actually got it a slot. An owner missing from this list sorts after every listed one.
const OWNER_PRIORITY: [&str; 4] = [
    OWNER_MANUAL,
    OWNER_CARD_FARMING,
    OWNER_ACHIEVEMENT_UNLOCKER,
    OWNER_AUTO_IDLE,
];

/// One owner's claimed games, in the order it claimed them (deduped by `app_id`). A `Vec`, not a
/// map, so the 32-game cut in [`union_targets`] is deterministic - see this module's doc comment.
type OwnerTargets = Vec<IdleTarget>;
type OwnerClaims = HashMap<&'static str, OwnerTargets>;

pub struct IdleClaimsRegistry {
    /// resolved SteamID64 -> owner -> {app_id: name}. A missing/empty owner entry means that
    /// owner currently wants nothing idling *for that account*; a missing account entry means no
    /// owner has ever claimed anything for it yet.
    claims: Mutex<HashMap<String, OwnerClaims>>,
    /// resolved SteamID64 -> the `GamesAccount` last seen claiming for it - lets
    /// `max_playtime::enforcement`'s poll loop re-derive the `GamesAccount` a release needs
    /// (agent mode's variant carries a `username`, not just the resolved SteamID64) without a
    /// second, separate account-resolution path of its own. Written alongside every
    /// [`Self::replace_owner_claim`] call, never removed - stale-but-present is harmless (a
    /// release for an account with no live claims is a no-op), and removing it on every claim
    /// clear would just mean re-populating it on the very next start.
    accounts: Mutex<HashMap<String, GamesAccount>>,
}

impl IdleClaimsRegistry {
    pub fn new() -> Self {
        Self {
            claims: Mutex::new(HashMap::new()),
            accounts: Mutex::new(HashMap::new()),
        }
    }

    /// Sets `owner`'s claim to exactly `targets` (empty clears it) for `account`, then announces
    /// the union of every owner's current claim *for that same account only*. Holds the lock
    /// across both the mutation and the actual announce call so two owners changing their claims
    /// at nearly the same time can't interleave and announce a stale union - each call's announce
    /// fully reflects its own mutation before the next one starts.
    pub async fn replace_owner_claim(
        &self,
        app_handle: &AppHandle,
        agent_manager: State<'_, AgentManager>,
        idling_manager: State<'_, IdlingManager>,
        account: GamesAccount,
        owner: &'static str,
        targets: Vec<IdleTarget>,
    ) -> AppResult<IdleSetResult> {
        let steam_id = resolve_steam_id(&account, &agent_manager).await?;
        self.accounts
            .lock()
            .await
            .insert(steam_id.clone(), account.clone());
        let mut claims = self.claims.lock().await;
        let account_claims = claims.entry(steam_id.clone()).or_default();
        if targets.is_empty() {
            account_claims.remove(owner);
        } else {
            account_claims.insert(owner, dedup_targets(targets));
        }
        let union = union_targets(account_claims);
        drop(claims);
        tracing::info!(
            steam_id,
            owner,
            count = union.len(),
            "idling: claim updated"
        );

        apply_idle_targets(
            app_handle.clone(),
            agent_manager,
            idling_manager,
            account,
            union,
        )
        .await
    }

    /// Removes `app_id` from every owner's claim *for `account`*, then announces the resulting
    /// union - backs an explicit single-game "stop" that should win regardless of which owner
    /// started that game, without touching any other account's claims.
    pub async fn release_app_id(
        &self,
        app_handle: &AppHandle,
        agent_manager: State<'_, AgentManager>,
        idling_manager: State<'_, IdlingManager>,
        account: GamesAccount,
        app_id: u32,
    ) -> AppResult<IdleSetResult> {
        let steam_id = resolve_steam_id(&account, &agent_manager).await?;
        let mut claims = self.claims.lock().await;
        let account_claims = claims.entry(steam_id.clone()).or_default();
        for owner_claims in account_claims.values_mut() {
            owner_claims.retain(|t| t.app_id != app_id);
        }
        account_claims.retain(|_, owner_claims| !owner_claims.is_empty());
        let union = union_targets(account_claims);
        drop(claims);
        tracing::info!(steam_id, app_id, "idling: released app id from all owners");

        apply_idle_targets(
            app_handle.clone(),
            agent_manager,
            idling_manager,
            account,
            union,
        )
        .await
    }

    /// Removes `app_id` from only `owner`'s claim *for `account`*, then announces the resulting
    /// union - backs `idling::auto_stop`'s per-owner max-idle-time timer, so a game idling under
    /// more than one owner at once (e.g. manually started while also sitting in the auto-idle
    /// queue) only actually stops once every owner claiming it has either timed out or been
    /// explicitly stopped, rather than one owner's timer prematurely evicting another owner's
    /// still-active claim on the same game (unlike [`Self::release_app_id`], which is an explicit
    /// user "stop" and correctly clears every owner regardless).
    pub async fn release_app_id_from_owner(
        &self,
        app_handle: &AppHandle,
        agent_manager: State<'_, AgentManager>,
        idling_manager: State<'_, IdlingManager>,
        account: GamesAccount,
        owner: &str,
        app_id: u32,
    ) -> AppResult<IdleSetResult> {
        let steam_id = resolve_steam_id(&account, &agent_manager).await?;
        let mut claims = self.claims.lock().await;
        let account_claims = claims.entry(steam_id.clone()).or_default();
        if let Some(owner_claims) = account_claims.get_mut(owner) {
            owner_claims.retain(|t| t.app_id != app_id);
            if owner_claims.is_empty() {
                account_claims.remove(owner);
            }
        }
        let union = union_targets(account_claims);
        drop(claims);
        tracing::info!(
            steam_id,
            owner,
            app_id,
            "idling: released app id from one owner"
        );

        apply_idle_targets(
            app_handle.clone(),
            agent_manager,
            idling_manager,
            account,
            union,
        )
        .await
    }

    /// Empties one owner's claim *for `account`* only (leaving every other owner's claim intact)
    /// and announces the resulting union - backs a per-section "stop" on the Idling page for
    /// owners with no automation loop of their own to reuse a stop command from (`"manual"`,
    /// `"auto_idle"`). Card-farming/achievement-unlocker's per-section stop instead reuses their
    /// existing `stop_farming`/`stop_achievement_unlocker` commands, which already release their
    /// claim as part of stopping their session loop - see this module's doc comment.
    pub async fn clear_owner(
        &self,
        app_handle: &AppHandle,
        agent_manager: State<'_, AgentManager>,
        idling_manager: State<'_, IdlingManager>,
        account: GamesAccount,
        owner: &str,
    ) -> AppResult<IdleSetResult> {
        let steam_id = resolve_steam_id(&account, &agent_manager).await?;
        let mut claims = self.claims.lock().await;
        let account_claims = claims.entry(steam_id.clone()).or_default();
        account_claims.remove(owner);
        let union = union_targets(account_claims);
        drop(claims);
        tracing::info!(steam_id, owner, "idling: cleared one owner's claim");

        apply_idle_targets(
            app_handle.clone(),
            agent_manager,
            idling_manager,
            account,
            union,
        )
        .await
    }

    /// Empties every owner's claim *for `account` only* and announces an empty set - backs "Stop
    /// All" for the currently-viewed account. Other accounts' claims are untouched.
    pub async fn clear_all(
        &self,
        app_handle: &AppHandle,
        agent_manager: State<'_, AgentManager>,
        idling_manager: State<'_, IdlingManager>,
        account: GamesAccount,
    ) -> AppResult<IdleSetResult> {
        let steam_id = resolve_steam_id(&account, &agent_manager).await?;
        self.claims.lock().await.remove(&steam_id);
        tracing::info!(steam_id, "idling: cleared all claims");
        apply_idle_targets(
            app_handle.clone(),
            agent_manager,
            idling_manager,
            account,
            Vec::new(),
        )
        .await
    }

    /// Empties every owner's claim for one already-resolved `steam_id` without announcing anything -
    /// for when that account's connection is already gone and there's nothing to announce to
    /// (`steam_agent::process`'s `handle_session_lost`, where Steam already dropped the session's
    /// games). Takes the SteamID64 directly rather than a `GamesAccount`, because by then
    /// `resolve_steam_id` can no longer resolve the account - that path nulls the cached id.
    pub async fn clear_account(&self, steam_id: &str) {
        self.claims.lock().await.remove(steam_id);
        tracing::info!(
            steam_id,
            "idling: cleared all claims (connection gone, nothing announced)"
        );
    }

    /// Wipes every account's claims without announcing anything - used when the processes those
    /// claims refer to are already being torn down some other way for the whole app (pre-update
    /// cleanup). Deliberately still whole-app, not per-account - see this module's doc comment.
    pub async fn clear(&self) {
        self.claims.lock().await.clear();
    }

    /// The current full membership of one owner's claim *for `account`*, in claim order - used by
    /// `toggle_manual_idle` to preserve the names of every other game already in the `"manual"`
    /// claim when adding one more, and by auto-idle to tell which games a rotation adds/removes.
    pub async fn owner_claim(
        &self,
        agent_manager: &AgentManager,
        account: &GamesAccount,
        owner: &str,
    ) -> AppResult<Vec<IdleTarget>> {
        let steam_id = resolve_steam_id(account, agent_manager).await?;
        Ok(self
            .claims
            .lock()
            .await
            .get(&steam_id)
            .and_then(|account_claims| account_claims.get(owner))
            .cloned()
            .unwrap_or_default())
    }

    /// Whether *any* owner currently claims `app_id` *for `account`* - used by
    /// `toggle_manual_idle` to decide whether a click on a game's idle toggle means "start it" or
    /// "stop it regardless of who started it," rather than only checking the `"manual"` claim.
    pub async fn is_claimed(
        &self,
        agent_manager: &AgentManager,
        account: &GamesAccount,
        app_id: u32,
    ) -> AppResult<bool> {
        let steam_id = resolve_steam_id(account, agent_manager).await?;
        Ok(self
            .claims
            .lock()
            .await
            .get(&steam_id)
            .is_some_and(|account_claims| {
                account_claims
                    .values()
                    .any(|owner_claims| owner_claims.iter().any(|t| t.app_id == app_id))
            }))
    }

    /// Every account with a currently-claimed app id under `owner`, as `(account, steam_id,
    /// app_ids)` - the one sweep `max_playtime::enforcement`'s poll loop needs each tick, without
    /// needing to already know which accounts are live. **Scoped to one `owner` at a time**
    /// (rather than the full cross-owner union `claims_by_owner`/`union_targets` compute) because
    /// only `OWNER_MANUAL`/`OWNER_AUTO_IDLE` have no bookkeeping of their own outside this
    /// registry - achievement-unlocker/card-farming each track their own active-game state
    /// (`idling_apps`/`active`) and would silently re-add a game this registry released on their
    /// very next claim update if a release bypassed that state, so those two owners run their own
    /// native max-playtime check inside their own loops instead (see
    /// `achievement_unlocker::manager`'s scan phase; card farming currently has none) - see
    /// `max_playtime::enforcement`'s module doc comment for the full reasoning. An account whose
    /// last-known [`GamesAccount`] was never recorded (a claim replace has never happened) is
    /// skipped rather than panicking - can't happen in practice since a nonempty claim only ever
    /// exists after [`Self::replace_owner_claim`] already recorded it, but the poll loop still
    /// shouldn't crash the whole app on that invariant if it's ever wrong.
    ///
    /// **Only returns games that made the 32-game cut** (see [`union_targets`]), not every game the
    /// owner claimed. A claimed game that lost its slot to a higher-priority owner isn't idling, so
    /// the poll loop must not count playtime for it - otherwise it could judge a game that never ran
    /// as over its cap and stop it (or, for auto-idle, drop it from the queue).
    pub async fn active_claims_for_owner(
        &self,
        owner: &str,
    ) -> Vec<(GamesAccount, String, Vec<u32>)> {
        let claims = self.claims.lock().await;
        let accounts = self.accounts.lock().await;
        claims
            .iter()
            .filter_map(|(steam_id, account_claims)| {
                let owner_claims = account_claims.get(owner)?;
                if owner_claims.is_empty() {
                    return None;
                }
                let account = accounts.get(steam_id)?.clone();
                let announced: HashSet<u32> = union_targets(account_claims)
                    .into_iter()
                    .map(|t| t.app_id)
                    .collect();
                let app_ids: Vec<u32> = owner_claims
                    .iter()
                    .map(|t| t.app_id)
                    .filter(|app_id| announced.contains(app_id))
                    .collect();
                if app_ids.is_empty() {
                    return None;
                }
                Some((account, steam_id.clone(), app_ids))
            })
            .collect()
    }

    /// Every game the owners *other than* `owner` currently claim for an already-resolved
    /// `steam_id` - the slots already spoken for before `owner` gets any. Auto-idle (the
    /// lowest-priority owner, see [`OWNER_PRIORITY`]) is the only caller: it fills only the slots
    /// left over instead of claiming games that would just be cut, so its rotation knows exactly
    /// which games actually got to run. A game in this set that's also in auto-idle's batch costs
    /// no extra slot, which is why this returns the ids rather than just a count.
    pub async fn app_ids_claimed_by_others(&self, steam_id: &str, owner: &str) -> HashSet<u32> {
        self.claims
            .lock()
            .await
            .get(steam_id)
            .map(|account_claims| {
                account_claims
                    .iter()
                    .filter(|(other, _)| **other != owner)
                    .flat_map(|(_, targets)| targets.iter().map(|t| t.app_id))
                    .collect()
            })
            .unwrap_or_default()
    }

    /// Every owner's current set of claimed app ids *for `account`*, owners with an empty claim
    /// omitted - lets the frontend group the Idling page by originating feature.
    /// `union_targets` already discards this info when building the announced set; this is the
    /// one place it survives to be read back out.
    pub async fn claims_by_owner(
        &self,
        agent_manager: &AgentManager,
        account: &GamesAccount,
    ) -> AppResult<HashMap<String, Vec<u32>>> {
        let steam_id = resolve_steam_id(account, agent_manager).await?;
        Ok(self
            .claims
            .lock()
            .await
            .get(&steam_id)
            .map(|account_claims| {
                account_claims
                    .iter()
                    .filter(|(_, apps)| !apps.is_empty())
                    .map(|(owner, apps)| {
                        (owner.to_string(), apps.iter().map(|t| t.app_id).collect())
                    })
                    .collect()
            })
            .unwrap_or_default())
    }
}

/// Dedups `targets` by `app_id`, keeping the first occurrence and the original order.
fn dedup_targets(targets: Vec<IdleTarget>) -> OwnerTargets {
    let mut seen = HashSet::new();
    targets
        .into_iter()
        .filter(|t| seen.insert(t.app_id))
        .collect()
}

/// Where `owner` sorts in [`OWNER_PRIORITY`] - unknown owners sort last.
fn owner_rank(owner: &str) -> usize {
    OWNER_PRIORITY
        .iter()
        .position(|o| *o == owner)
        .unwrap_or(OWNER_PRIORITY.len())
}

/// Merges one account's owner claims in [`OWNER_PRIORITY`] order (each owner's games in claim
/// order), dedups by `app_id` (the higher-priority owner keeps the name) and caps at
/// [`super::MAX_CONCURRENT_GAMES`] via [`cap_targets`] - so the games that lose out when the
/// owners together claim more than 32 are always the lowest-priority owner's last ones. Operates
/// on one account's own claims only, never the whole registry.
fn union_targets(account_claims: &OwnerClaims) -> Vec<IdleTarget> {
    let mut owners: Vec<(&&'static str, &OwnerTargets)> = account_claims.iter().collect();
    owners.sort_by_key(|(owner, _)| owner_rank(owner));
    let merged = owners
        .into_iter()
        .flat_map(|(_, targets)| targets.iter().cloned());
    cap_targets(merged.collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn targets(app_ids: impl IntoIterator<Item = u32>) -> OwnerTargets {
        app_ids
            .into_iter()
            .map(|app_id| IdleTarget {
                app_id,
                name: app_id.to_string(),
            })
            .collect()
    }

    fn ids(union: &[IdleTarget]) -> Vec<u32> {
        union.iter().map(|t| t.app_id).collect()
    }

    #[test]
    fn auto_idle_gives_up_slots_to_card_farming() {
        let mut account_claims = OwnerClaims::new();
        account_claims.insert(OWNER_AUTO_IDLE, targets(1..=32));
        account_claims.insert(OWNER_CARD_FARMING, targets([500]));
        let union = union_targets(&account_claims);
        assert_eq!(union.len(), 32);
        assert_eq!(union[0].app_id, 500);
        // Auto-idle's last game is the one cut, not card farming's.
        assert_eq!(ids(&union[1..]), (1..=31).collect::<Vec<_>>());
    }

    #[test]
    fn owners_merge_in_priority_order() {
        let mut account_claims = OwnerClaims::new();
        account_claims.insert(OWNER_AUTO_IDLE, targets([4]));
        account_claims.insert(OWNER_ACHIEVEMENT_UNLOCKER, targets([3]));
        account_claims.insert(OWNER_CARD_FARMING, targets([2]));
        account_claims.insert(OWNER_MANUAL, targets([1]));
        assert_eq!(ids(&union_targets(&account_claims)), vec![1, 2, 3, 4]);
    }

    #[test]
    fn a_game_claimed_twice_counts_once() {
        let mut account_claims = OwnerClaims::new();
        account_claims.insert(OWNER_MANUAL, targets([7]));
        account_claims.insert(OWNER_AUTO_IDLE, targets([7, 8]));
        assert_eq!(ids(&union_targets(&account_claims)), vec![7, 8]);
    }

    #[test]
    fn dedup_keeps_first_occurrence_and_order() {
        assert_eq!(ids(&dedup_targets(targets([3, 1, 3, 2, 1]))), vec![3, 1, 2]);
    }
}
