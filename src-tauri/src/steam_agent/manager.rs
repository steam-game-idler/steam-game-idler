use std::collections::HashMap;
use std::sync::Arc;
use std::time::Duration;

use base64::Engine;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use tokio::sync::Mutex;

use crate::credential_store;
use crate::error::{AppError, AppResult};
use crate::settings;

use super::ipc::{AchievementChange, IpcRequest, IpcResponse};
use super::process::{AgentProcess, PlayingSession, OWNED_APPS_REQUEST_TIMEOUT};

/// Outcome of a `login` (or `submit_guard_code`) round trip, mirroring the `status` values
/// `AuthFlow.cs` can send back for the `login` command: immediate success, or a prompt that the
/// frontend must resolve via `agent_submit_guard_code` before the account is actually logged on.
#[derive(Debug, Clone, Serialize)]
#[serde(
    rename_all = "camelCase",
    rename_all_fields = "camelCase",
    tag = "status"
)]
pub enum LoginOutcome {
    Success,
    NeedGuardCode {
        guard_type: String,
        detail: Option<String>,
    },
    NeedGuardConfirmation,
}

/// Result of [`AgentManager::begin_qr_login`] - `session_key` is a placeholder identifier (not a
/// normalized username, since none is known yet) that the frontend must use to filter subsequent
/// `steam-agent-event`s for this attempt, exactly like it already filters by normalized username
/// for the credentials flow (see `useAgentSignIn.ts`'s `activeAccountRef`).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QrChallenge {
    pub session_key: String,
    pub challenge_url: String,
}

/// A Steam Community web session derived directly from an agent-mode account's already-
/// authenticated daemon connection, no interactive login/webview needed - see
/// `AgentManager::get_web_session` and `Daemon/Bot/AuthFlow.cs::GetWebSessionAsync`. The daemon's
/// response also carries a `steamId`, deliberately not modeled here - the caller already has one
/// (it's what keys the session it's calling on). `sid` (`sessionid`) is likewise deliberately not
/// part of this - it's an opaque client-generated token Steam Community never actually issues, so
/// `card_farming::session` mints its own rather than expecting one from the daemon.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WebSession {
    pub steam_login_secure: String,
}

/// Account-keyed map of live `SteamUtility.exe agent` processes/sessions - deliberately not a
/// singleton `Option<AgentProcess>`, since multi-account support means more than one entry.
pub struct AgentManager {
    sessions: Mutex<HashMap<String, Arc<AgentProcess>>>,
    /// QR sign-in attempts that haven't resolved a username yet, keyed by the placeholder
    /// `session_key` returned from [`begin_qr_login`](Self::begin_qr_login) - see that method's
    /// doc comment. Promoted into `sessions` under the real, normalized username by
    /// [`promote_pending_qr_session`](Self::promote_pending_qr_session) once the daemon's
    /// `refresh_token` event resolves one; never populated by the credentials flow, which already
    /// knows its real key upfront.
    pending_qr: Mutex<HashMap<String, Arc<AgentProcess>>>,
    /// Per-account-key serialization for [`login_with_token`](Self::login_with_token) - keyed
    /// separately from `sessions` since it must exist (and be lockable) before a session does.
    /// Without this, two overlapping resume attempts for the same account (e.g. a second app
    /// window reload landing while the first reload's resume for that account is still mid-flight)
    /// can both pass the `steam_id().is_some()` no-op check below before either has logged on, and
    /// both go on to send a real `login_with_token` IPC request - two concurrent `LogOnAsync` calls
    /// against the same `SteamBot`, which only keeps one pending-logon/license-list waiter each
    /// (`SteamBot.cs`'s `_pendingLogOnTcs`/`_licenseListTcs`), so the loser's waiter is silently
    /// orphaned and the resulting overlapping logon traffic can disrupt the whole CM connection
    /// (observed as repeated `TaskCanceledException`s out of `OwnershipManager` and an account's
    /// resume failing for that boot cycle). Serializing here means the second caller simply waits
    /// for the first to finish, then re-hits the no-op check and returns immediately instead of
    /// sending a duplicate logon.
    resume_locks: Mutex<HashMap<String, Arc<Mutex<()>>>>,
}

// The code `ExceptionMapper.cs` reports when SteamKit2 gives up waiting for a response from Steam.
const STEAM_REQUEST_TIMEOUT_CODE: &str = "steam_request_timeout";
const OWNED_APPS_RETRY_DELAYS: [Duration; 2] = [Duration::from_secs(5), Duration::from_secs(15)];

async fn retry_steam_timeouts<T, F, Fut>(delays: &[Duration], mut request: F) -> AppResult<T>
where
    F: FnMut() -> Fut,
    Fut: std::future::Future<Output = AppResult<T>>,
{
    let mut remaining_delays = delays.iter();
    loop {
        match request().await {
            Err(AppError::Agent(code)) if code == STEAM_REQUEST_TIMEOUT_CODE => {
                let Some(delay) = remaining_delays.next() else {
                    return Err(AppError::Agent(code));
                };
                tracing::warn!(
                    retry_in_secs = delay.as_secs(),
                    "Steam did not respond in time, retrying"
                );
                tokio::time::sleep(*delay).await;
            }
            result => return result,
        }
    }
}

impl AgentManager {
    pub fn new() -> Self {
        Self {
            sessions: Mutex::new(HashMap::new()),
            pending_qr: Mutex::new(HashMap::new()),
            resume_locks: Mutex::new(HashMap::new()),
        }
    }

    async fn resume_lock(&self, key: &str) -> Arc<Mutex<()>> {
        self.resume_locks
            .lock()
            .await
            .entry(key.to_string())
            .or_insert_with(|| Arc::new(Mutex::new(())))
            .clone()
    }

    fn key_for(username: &str) -> String {
        username.trim().to_lowercase()
    }

    /// Opaque placeholder session key for a QR attempt - not a normalized username (none is known
    /// yet), just random bytes in the same shape `steam_community::session::generate_session_id`
    /// already uses elsewhere in this codebase for a similar "opaque client-side token" need.
    /// Prefixed so it can never collide with a real normalized username key in `sessions`.
    fn generate_qr_session_key() -> String {
        use rand::RngCore;
        let mut bytes = [0u8; 12];
        rand::thread_rng().fill_bytes(&mut bytes);
        let hex: String = bytes.iter().map(|b| format!("{b:02x}")).collect();
        format!("qr-{hex}")
    }

    /// Kills any existing process for this account and spawns a fresh one. Used for `login`
    /// (credential flow) so a retried login never reuses a process that's mid-auth-flow (or
    /// mid-guard-code-prompt) from an earlier, possibly-abandoned attempt.
    async fn respawn(&self, app_handle: &AppHandle, key: &str) -> AppResult<Arc<AgentProcess>> {
        let mut sessions = self.sessions.lock().await;
        if let Some(old) = sessions.remove(key) {
            old.kill().await;
        }
        let process = Arc::new(AgentProcess::spawn(app_handle.clone(), key.to_string())?);
        sessions.insert(key.to_string(), process.clone());
        Ok(process)
    }

    async fn get_or_spawn(
        &self,
        app_handle: &AppHandle,
        key: &str,
    ) -> AppResult<Arc<AgentProcess>> {
        let mut sessions = self.sessions.lock().await;
        if let Some(existing) = sessions.get(key) {
            return Ok(existing.clone());
        }
        let process = Arc::new(AgentProcess::spawn(app_handle.clone(), key.to_string())?);
        sessions.insert(key.to_string(), process.clone());
        Ok(process)
    }

    async fn existing(&self, key: &str) -> AppResult<Arc<AgentProcess>> {
        self.sessions
            .lock()
            .await
            .get(key)
            .cloned()
            .ok_or(AppError::SessionNotFound)
    }

    pub async fn login(
        &self,
        app_handle: &AppHandle,
        username: String,
        password: String,
    ) -> AppResult<LoginOutcome> {
        let key = Self::key_for(&username);
        let process = self.respawn(app_handle, &key).await?;
        let initial_persona_state = self.cached_persona_state(app_handle, &key).await;

        let pass_b64 = base64::engine::general_purpose::STANDARD.encode(password.as_bytes());
        let outcome = process
            .send_request(move |id| {
                IpcRequest::login(id, username, pass_b64, initial_persona_state)
            })
            .await
            .and_then(parse_login_response);
        match &outcome {
            Ok(o) => tracing::info!(account = %key, outcome = ?o, "agent login"),
            Err(e) => {
                tracing::warn!(account = %key, error = %e, "agent login failed");
                // Rejected before any guard prompt (e.g. a wrong password) - this attempt is over,
                // and the frontend just shows the form again without ever cleaning up. A failure
                // *after* a guard prompt arrives as a `login_failed` event instead, handled by
                // `discard_failed_sign_in`.
                self.discard_session(&key, &process, "failed sign-in").await;
            }
        }
        if matches!(outcome, Ok(LoginOutcome::Success)) {
            self.apply_saved_persona_state(app_handle, &key).await;
        }
        outcome
    }

    /// Starts a QR sign-in attempt: spawns a fresh `AgentProcess` tagged with a placeholder
    /// [`generate_qr_session_key`](Self::generate_qr_session_key) (no real username exists yet -
    /// unlike [`login`](Self::login), which already knows its real key upfront) and returns the
    /// challenge URL to render as a QR code. Only one QR attempt is tracked per call - a repeat
    /// call doesn't kill prior *unrelated* pending attempts, since a future multi-account "add
    /// account" flow could reasonably have more than one in flight; each gets its own key.
    pub async fn begin_qr_login(&self, app_handle: &AppHandle) -> AppResult<QrChallenge> {
        let session_key = Self::generate_qr_session_key();
        let process = Arc::new(AgentProcess::spawn(
            app_handle.clone(),
            session_key.clone(),
        )?);

        let response = process.send_request(IpcRequest::begin_qr_login).await;
        let response = match response {
            Ok(r) => r,
            Err(e) => {
                tracing::warn!(session_key = %session_key, error = %e, "agent QR login failed to start");
                process.kill().await;
                return Err(e);
            }
        };

        if !response.ok {
            let error = response
                .error
                .unwrap_or_else(|| "qr_login_failed".to_string());
            tracing::warn!(session_key = %session_key, error = %error, "agent QR login failed to start");
            process.kill().await;
            return Err(AppError::Agent(error));
        }

        let challenge_url = response
            .result
            .as_ref()
            .and_then(|r| r.get("challengeUrl"))
            .and_then(|v| v.as_str())
            .map(|s| s.to_string())
            .ok_or_else(|| AppError::Agent("qr_login_missing_challenge_url".to_string()))?;

        self.pending_qr
            .lock()
            .await
            .insert(session_key.clone(), process);

        tracing::info!(session_key = %session_key, "agent QR login started");

        Ok(QrChallenge {
            session_key,
            challenge_url,
        })
    }

    /// Abandons a pending QR attempt (user hit back/cancel, or the UI unmounted before a scan) -
    /// kills the process outright rather than a clean `logout`, since it was never logged on.
    /// A no-op if `session_key` already resolved (moved into `sessions`) or never existed.
    pub async fn cancel_qr_login(&self, session_key: &str) {
        if let Some(process) = self.pending_qr.lock().await.remove(session_key) {
            process.kill().await;
        }
    }

    /// Moves a resolved QR session from `pending_qr` into `sessions` under its real, normalized
    /// key, once `process.rs`'s `refresh_token` handling has learned the account's username.
    /// Called unconditionally on every `refresh_token` event regardless of which flow produced it
    /// (see that call site) - a no-op here whenever `event_account_key` isn't a pending QR key,
    /// which covers the credentials flow (whose `event_account_key` already equals `real_key`).
    pub async fn promote_pending_qr_session(&self, event_account_key: &str, real_key: &str) {
        let Some(process) = self.pending_qr.lock().await.remove(event_account_key) else {
            return;
        };
        // The other half of re-keying: this process's own reader tasks tag every event they emit
        // with whatever `process.rekey` last set, independent of which map key it lives under
        // here - see `AgentProcess::account_key`'s doc comment for why both halves are needed.
        process.rekey(real_key);

        let mut sessions = self.sessions.lock().await;
        // Mirrors `respawn`'s safety: an existing session at the real key (e.g. re-scanning an
        // account that's already signed in elsewhere in this app) must be killed, not leaked.
        if let Some(old) = sessions.remove(real_key) {
            old.kill().await;
        }
        sessions.insert(real_key.to_string(), process);
    }

    pub async fn submit_guard_code(&self, username: &str, code: String) -> AppResult<()> {
        let key = Self::key_for(username);
        let process = self.existing(&key).await?;
        let response = process
            .send_request(move |id| IpcRequest::submit_guard_code(id, code))
            .await?;
        let result = ok_or_agent_error(response);
        match &result {
            Ok(()) => tracing::info!(account = %key, "agent guard code accepted"),
            Err(e) => tracing::warn!(account = %key, error = %e, "agent guard code rejected"),
        }
        result
    }

    /// Resumes a session using the refresh token saved for `username` (from a prior successful
    /// [`login`](Self::login)) - the token never crosses back out to the frontend, since Rust is
    /// the only side that ever needs it.
    pub async fn login_with_token(
        &self,
        app_handle: &AppHandle,
        username: String,
    ) -> AppResult<bool> {
        let key = Self::key_for(&username);

        // Serializes concurrent resume attempts for this same key - see `resume_locks`'s doc
        // comment. Held for the whole function body so a waiting second caller only proceeds once
        // the first has either logged on (making its own no-op check below true) or genuinely
        // failed (in which case retrying for real is correct).
        let lock = self.resume_lock(&key).await;
        let _resume_guard = lock.lock().await;

        // A session for this account can already be live and logged on here - the frontend calls
        // this on every app boot to resume a persisted session, but a live `AgentProcess` survives
        // a frontend-only reload (e.g. devtools refresh) even though the Rust process backing it
        // never restarted. Re-sending `login_with_token` to a bot that's already authenticated
        // doesn't no-op on the daemon side - `AuthFlow.LoginWithRefreshTokenAsync` calls
        // `SteamUser.LogOn` again regardless, which can fail/disconnect an otherwise-healthy
        // session for no reason. `steam_id()` is only ever `Some` while `status_changed` last
        // reported `loggedOn: true` (see `AgentProcess`/`handle_line`), so it's already an accurate
        // "currently logged on" signal - treat that as trivially already-resumed instead.
        if let Ok(existing) = self.existing(&key).await {
            if existing.steam_id().is_some() {
                return Ok(true);
            }
        }

        let settings = settings::load(app_handle).map_err(AppError::Agent)?;
        let saved_username = settings
            .agent_accounts
            .get(&key)
            .cloned()
            .ok_or(AppError::NoSavedAccount)?;

        let token_b64 =
            credential_store::load_refresh_token(&key)?.ok_or(AppError::NoSavedAccount)?;
        let initial_persona_state = self.cached_persona_state(app_handle, &key).await;

        let process = self.get_or_spawn(app_handle, &key).await?;
        let response = process
            .send_request(move |id| {
                IpcRequest::login_with_token(id, saved_username, token_b64, initial_persona_state)
            })
            .await;

        // A resume that didn't succeed must not leave its daemon running. The frontend already
        // treats the account as not signed in (`useSessionBootstrap` never hydrates it), so a
        // process left behind here is invisible to the user - yet it stays connected to Steam, and
        // before `SteamBot.cs` stopped replaying rejected logons it re-sent the same rejected token
        // every ~2s until the app exited, enough for Steam to throttle the account's real client
        // too. Discarding it keeps a failed resume inert no matter what the daemon would do on its
        // own; the next attempt (app restart, `ReauthModal`, a fresh sign-in) spawns a clean one.
        match response {
            Ok(response) if response.ok => {
                tracing::info!(account = %key, "agent session resumed via saved token");
                self.apply_saved_persona_state(app_handle, &key).await;
                Ok(true)
            }
            Ok(response) => {
                tracing::warn!(
                    account = %key,
                    error = response.error.as_deref().unwrap_or("unknown_error"),
                    "agent session resume via saved token failed"
                );
                self.discard_session(&key, &process, "failed session resume")
                    .await;
                Ok(false)
            }
            Err(e) => {
                tracing::warn!(account = %key, error = %e, "agent session resume via saved token failed");
                self.discard_session(&key, &process, "failed session resume")
                    .await;
                Err(e)
            }
        }
    }

    /// Kills `process` and drops it from `sessions` - but only while it's still the process
    /// registered under `key`, so a concurrent [`respawn`](Self::respawn) that already replaced
    /// (and killed) it never has its fresh replacement torn down by this. `reason` only labels the
    /// log line.
    async fn discard_session(&self, key: &str, process: &Arc<AgentProcess>, reason: &'static str) {
        let removed = {
            let mut sessions = self.sessions.lock().await;
            let is_current = sessions
                .get(key)
                .is_some_and(|current| Arc::ptr_eq(current, process));
            if is_current {
                sessions.remove(key);
            }
            is_current
        };
        if removed {
            process.kill().await;
            tracing::info!(account = %key, reason, "discarded agent process");
        }
    }

    /// Kills the process behind a sign-in attempt the daemon reported as failed (`login_failed`,
    /// see `process.rs`'s `handle_line`), whichever flow it belongs to: a QR attempt still in
    /// `pending_qr`, or a credentials attempt in `sessions` that never logged on. Matched by
    /// `instance` as well as `key`, so a late event from a process that a retry already replaced
    /// (`respawn` reuses the key) can't tear down the retry. A no-op when the page already
    /// cleaned up itself (`cancel_qr_login`) or the process is gone for any other reason.
    pub async fn discard_failed_sign_in(&self, key: &str, instance: u64) {
        let pending = {
            let mut pending_qr = self.pending_qr.lock().await;
            if pending_qr
                .get(key)
                .is_some_and(|process| process.instance() == instance)
            {
                pending_qr.remove(key)
            } else {
                None
            }
        };
        let process = match pending {
            Some(process) => Some(process),
            None => {
                let mut sessions = self.sessions.lock().await;
                // `steam_id` is only `Some` once logged on, so a signed-in account is never touched
                // even if a stray event ever matched it.
                if sessions.get(key).is_some_and(|process| {
                    process.instance() == instance && process.steam_id().is_none()
                }) {
                    sessions.remove(key)
                } else {
                    None
                }
            }
        };
        if let Some(process) = process {
            process.kill().await;
            tracing::info!(account = %key, "discarded agent process after failed sign-in");
        }
    }

    /// Best-effort pre-login lookup of this account's saved persona state (Online/Invisible/...),
    /// keyed by the SteamID64 that `apply_saved_persona_state` last cached in
    /// `Settings::agent_account_steam_ids` for `key`. Passing the result into `IpcRequest::login`/
    /// `login_with_token` lets the daemon apply the correct state on its very first broadcast after
    /// logon, instead of `PresenceManager` defaulting to `Online` and this manager correcting it in
    /// a second round trip afterward.
    ///
    /// That correction is why the fix matters: `Daemon/Bot/SteamBot.cs`'s `OnLoggedOn` invokes
    /// `LogOnStatusChanged` (which triggers `PresenceManager.Apply()`, broadcasting whatever state
    /// it currently holds) *before* resolving the pending `LogOnAsync` task that the `login`/
    /// `login_with_token` IPC response depends on - so the daemon's default broadcast is guaranteed
    /// to reach Steam strictly before this manager's own post-login correction ever gets a chance
    /// to send a different one. A user who wants to appear Invisible/Offline would otherwise see a
    /// real, if brief, "online" transition on every single launch.
    ///
    /// Returns `None` whenever nothing is cached yet (this account's first login on this machine,
    /// or right after a settings reset) or any lookup step fails - `apply_saved_persona_state`
    /// still runs unconditionally after every login regardless, so a lookup miss here only costs
    /// the one-time flash this whole mechanism exists to avoid, never correctness.
    async fn cached_persona_state(
        &self,
        app_handle: &AppHandle,
        key: &str,
    ) -> Option<&'static str> {
        let settings = settings::load(app_handle).ok()?;
        let steam_id = settings.agent_account_steam_ids.get(key)?.clone();
        let presence = super::presence_settings::get(app_handle, &steam_id)
            .await
            .ok()?;
        Some(presence.persona_state.as_wire_str())
    }

    /// Re-applies this account's saved persona state (see `presence_settings`) after a fresh
    /// (re)login. `PresenceManager` on the daemon side always defaults a freshly spawned process to
    /// `Online` (see `Daemon/Bot/PresenceManager.cs`) and only learns otherwise from an explicit
    /// `set_persona_state` call - without this, a user who set themselves to e.g. Offline would show
    /// as Online again after every app restart, since `login_with_token` spawns a brand new
    /// `SteamUtility.exe` process with no memory of the prior session's live-applied state.
    ///
    /// This still runs unconditionally after every login/resume, even though `login`/
    /// `login_with_token` now also pre-seed the daemon's initial state (see
    /// `cached_persona_state`) whenever a cache hit lets them - this function is the fallback for
    /// a cache miss (this account's first login on this machine, or right after a settings reset)
    /// and the source of truth that populates the cache in the first place. Best-effort: a
    /// lookup/apply failure here shouldn't fail the login itself, since the account is still
    /// usably logged on with whatever persona state the daemon settled on (correct, if pre-seeded;
    /// the Online default otherwise).
    async fn apply_saved_persona_state(&self, app_handle: &AppHandle, key: &str) {
        let Ok(process) = self.existing(key).await else {
            return;
        };
        let Some(steam_id) = process.steam_id() else {
            tracing::warn!(account = %key, "skipping persona state re-apply: steam id not resolved after login");
            return;
        };

        // Cache this account's SteamID64 against its key so the *next* login/resume can look up
        // its saved persona state before ever logging on - see `cached_persona_state`'s doc
        // comment for why that matters (it's what lets that next login skip the brief "Online"
        // broadcast this function exists to correct).
        if let Err(e) = settings::record_agent_account_steam_id(app_handle, key, &steam_id) {
            tracing::warn!(account = %key, error = %e, "failed to cache steam id for future persona state pre-seeding");
        }

        let settings = match super::presence_settings::get(app_handle, &steam_id).await {
            Ok(settings) => settings,
            Err(e) => {
                tracing::warn!(account = %key, error = %e, "failed to read saved presence settings after login");
                return;
            }
        };

        let response = process
            .send_request(move |id| {
                IpcRequest::set_persona_state(id, settings.persona_state.as_wire_str())
            })
            .await;
        match response.and_then(ok_or_agent_error) {
            Ok(()) => {
                tracing::info!(account = %key, "agent persona state re-applied after login")
            }
            Err(e) => {
                tracing::warn!(account = %key, error = %e, "failed to re-apply persona state after login")
            }
        }
    }

    pub async fn logout(&self, username: &str) -> AppResult<()> {
        let key = Self::key_for(username);
        let process = {
            let mut sessions = self.sessions.lock().await;
            sessions.remove(&key).ok_or(AppError::SessionNotFound)?
        };

        let response = process.send_request(IpcRequest::logout).await;
        process.kill().await;

        let result = match response {
            Ok(r) => ok_or_agent_error(r),
            // The process is already gone by the time we tried to ask it to log out - that's the
            // end state we wanted anyway.
            Err(AppError::ProcessExited) => Ok(()),
            Err(e) => Err(e),
        };
        match &result {
            Ok(()) => tracing::info!(account = %key, "agent logged out"),
            Err(e) => tracing::warn!(account = %key, error = %e, "agent logout failed"),
        }
        result
    }

    /// The account's resolved SteamID64, learned from the daemon's `status_changed` event (see
    /// `AgentProcess::steam_id`) - fails with `AppError::AgentSteamIdUnknown` if the session exists
    /// but hasn't resolved one yet (e.g. still mid-login). `games::commands::get_owned_games` uses
    /// this to key the owned-games cache the same way CLI mode's already-known `steam_id` does.
    pub async fn steam_id(&self, username: &str) -> AppResult<String> {
        let key = Self::key_for(username);
        let process = self.existing(&key).await?;
        process.steam_id().ok_or(AppError::AgentSteamIdUnknown)
    }

    /// Asks this account's live session for its full owned-games list via the daemon's
    /// `get_owned_apps` IPC command (PICS-based, no local Steam client needed - see
    /// `Daemon/Bot/OwnershipManager.cs`). No playtime here - that's `games::web_api`'s job, the
    /// same Steam Web API enrichment step CLI mode's ownership check also funnels through.
    ///
    /// `games_only` asks the daemon to keep only apps whose PICS `common.type` is `"Game"` (games
    /// + family-shared, no DLC/soundtracks/videos/tools) - not CLI mode's curated whitelist, which
    /// agent mode doesn't depend on for this; see `steam_agent::ownership_settings` (defaults to
    /// `true`; `false` opts into the unfiltered "all content" scope some users specifically want).
    ///
    /// `language` is a Steam schema language key (`"english"`, `"schinese"`, ...) - see
    /// `achievements::steam_language::steam_language_for_locale`. Resolves each game's name from
    /// PICS `common.name_localized` when the publisher has one for that language, falling back to
    /// the flat `common.name` otherwise - see `Daemon/Bot/OwnershipManager.cs::ResolveLocalizedName`.
    ///
    /// Uses `OWNED_APPS_REQUEST_TIMEOUT` rather than the default `send_request` timeout - unlike
    /// every other command sent through this manager, PICS-based ownership resolution scales with
    /// the account's library size (thousands of individual PICS requests for a 5,000-10,000+ game
    /// library), so the standard fixed-cost timeout was firing on large libraries while the daemon
    /// was still legitimately working, not stuck.
    ///
    /// Retries when Steam doesn't respond in time, since those stalls usually clear by themselves
    /// and this is what the Games page waits on behind its loading skeleton.
    pub async fn get_owned_apps(
        &self,
        username: &str,
        games_only: bool,
        language: &'static str,
    ) -> AppResult<Vec<crate::games::RawOwnedGame>> {
        retry_steam_timeouts(&OWNED_APPS_RETRY_DELAYS, || {
            self.request_owned_apps(username, games_only, language)
        })
        .await
    }

    async fn request_owned_apps(
        &self,
        username: &str,
        games_only: bool,
        language: &'static str,
    ) -> AppResult<Vec<crate::games::RawOwnedGame>> {
        let key = Self::key_for(username);
        let process = self.existing(&key).await?;
        let response = process
            .send_request_with_timeout(
                |id| IpcRequest::get_owned_apps(id, games_only, language),
                OWNED_APPS_REQUEST_TIMEOUT,
            )
            .await?;

        if !response.ok {
            return Err(AppError::Agent(
                response
                    .error
                    .unwrap_or_else(|| "unknown_error".to_string()),
            ));
        }

        let games = response
            .result
            .as_ref()
            .and_then(|r| r.get("games"))
            .cloned()
            .unwrap_or(serde_json::Value::Array(Vec::new()));

        serde_json::from_value(games).map_err(AppError::from)
    }

    /// Replaces this account's currently-idling set via the daemon's `idle_set` command (fully
    /// replaces, not additive - see `Daemon/Bot/IdlingManager.cs`'s `SetGames`). `app_ids` should
    /// already be deduped/capped to 32 by the caller (`idling::cap_app_ids`) - the daemon does the
    /// identical dedup+cap itself, so this returns the same `app_ids` it was given straight back
    /// rather than waiting on the async `idle_state` event that follows the ack: that event isn't
    /// correlated to this request by id (see `AgentProcess::handle_line`), and since the daemon's
    /// computation is deterministic, waiting for it would only add latency, not correctness. The
    /// event still updates `AgentProcess::idle_app_ids` moments later for any subsequent
    /// `idle_state` call to read.
    ///
    /// `game_extra_info` is the account's saved custom idle-status text (see
    /// `presence_settings`) - only takes visible effect when `app_ids` is non-empty and contains a
    /// real, owned app id; the daemon silently ignores it otherwise.
    pub async fn set_idle_games(
        &self,
        username: &str,
        app_ids: Vec<u32>,
        game_extra_info: Option<String>,
    ) -> AppResult<Vec<u32>> {
        let key = Self::key_for(username);
        let process = self.existing(&key).await?;
        let response = process
            .send_request({
                let app_ids = app_ids.clone();
                move |id| IpcRequest::idle_set(id, app_ids, game_extra_info)
            })
            .await?;
        ok_or_agent_error(response)?;
        Ok(app_ids)
    }

    /// Sets this account's persona state (Online/Away/Busy/...) via the daemon's
    /// `set_persona_state` command - see `Daemon/Bot/PresenceManager.cs`. A no-op from the daemon's
    /// perspective if the account isn't logged on yet; `PresenceManager` re-applies the
    /// last-commanded state on every subsequent (re)login within this process's lifetime, so a
    /// call made while mid-login still takes effect once login completes.
    pub async fn set_persona_state(
        &self,
        username: &str,
        persona_state: crate::steam_agent::presence_settings::PersonaState,
    ) -> AppResult<()> {
        let key = Self::key_for(username);
        let process = self.existing(&key).await?;
        let response = process
            .send_request(move |id| IpcRequest::set_persona_state(id, persona_state.as_wire_str()))
            .await?;
        ok_or_agent_error(response)
    }

    /// This account's last-known idling set, as reported by the daemon's most recent `idle_state`
    /// event (see `AgentProcess::idle_app_ids`) - empty if `set_idle_games` has never been called
    /// for this session.
    pub async fn idle_state(&self, username: &str) -> AppResult<Vec<u32>> {
        let key = Self::key_for(username);
        Ok(self.existing(&key).await?.idle_app_ids())
    }

    /// The idled games Steam Families is holding back on this account because someone else in the
    /// family is playing them (see `AgentProcess::family_locked_app_ids`).
    pub async fn family_locked_games(&self, username: &str) -> AppResult<Vec<u32>> {
        let key = Self::key_for(username);
        Ok(self.existing(&key).await?.family_locked_app_ids())
    }

    /// This account's last-reported playing-session state (see [`PlayingSession`]) - the default
    /// (not blocked) when no session exists for it, since a missing session has nothing to pause.
    pub async fn playing_session(&self, username: &str) -> PlayingSession {
        let key = Self::key_for(username);
        self.existing(&key)
            .await
            .map(|process| process.playing_session())
            .unwrap_or_default()
    }

    /// Every live session's playing-session state, keyed by normalized username - one snapshot
    /// the frontend reads on mount, so a block that started before it began listening for
    /// `playing_session` events (e.g. the user was already mid-game when SGI launched) still shows.
    pub async fn playing_sessions(&self) -> HashMap<String, PlayingSession> {
        self.sessions
            .lock()
            .await
            .iter()
            .map(|(key, process)| (key.clone(), process.playing_session()))
            .collect()
    }

    /// Claims a free game via `free_games::store_claim`'s direct authenticated POST to Steam's own
    /// store checkout endpoint - no webview needed at all for agent mode, since [`get_web_session`]
    /// already mints fresh cookies on demand from the live SteamKit2 connection.
    ///
    /// **Deliberately never attempts SteamKit2's `RequestFreeLicense` opcode
    /// (`libs/SteamUtility/Daemon/Bot/FreeLicenseManager.cs`).** That opcode only grants genuine
    /// "Free on Demand" packages - and `free_games::discovery`'s scrape (see that module's doc
    /// comment) only ever surfaces ordinary paid games temporarily discounted to 100% off, never
    /// an evergreen Free-on-Demand title. So for every app id this feature can ever pass in here,
    /// `RequestFreeLicense` is a guaranteed no-op, confirmed against a real captured claim
    /// (`Result: OK`, both grant lists empty, in well under a second) - attempting it first would
    /// only add a wasted round trip to every claim and every hourly auto-redeem retry, never a real
    /// chance of success. The daemon's `request_free_license` IPC command itself is left in place
    /// (unused by this path) in case a genuinely distinct future feature needs real Free-on-Demand
    /// redemption.
    ///
    /// [`get_web_session`]: Self::get_web_session
    pub async fn claim_free_game(
        &self,
        app_handle: &AppHandle,
        username: &str,
        app_id: u32,
    ) -> AppResult<crate::free_games::FreeGameClaimOutcome> {
        use crate::free_games::{store_claim, FreeGameClaimCorrection};

        let app_handle_for_check = app_handle.clone();
        let username_for_check = username.to_string();
        // Always unfiltered (games_only: false) here regardless of the user's display-scope
        // setting - this is a real-ownership correctness check for an arbitrary promo app id
        // (which may not be a curated "real game"), not the owned-games list shown to the user.
        // Re-derives `AgentManager` from `app_handle` rather than capturing `self` directly so this
        // closure stays `'static` - it's reused for the pre-check, the post-claim confirmation, and
        // a potential detached background recheck (see `store_claim::claim_via_direct_post`).
        let check_owned: store_claim::OwnershipCheck = Arc::new(move || {
            let app_handle = app_handle_for_check.clone();
            let username = username_for_check.clone();
            Box::pin(async move {
                app_handle
                    .state::<AgentManager>()
                    // "english": this is a real-ownership existence check, not a display list -
                    // the resolved name is never read below.
                    .get_owned_apps(&username, false, "english")
                    .await
                    .map(|games| games.iter().any(|game| game.app_id == app_id))
            })
        });

        let web_session = self.get_web_session(username).await?;
        let cookies = crate::steam_community::SteamCookies {
            sid: crate::steam_community::session::generate_session_id(),
            sls: web_session.steam_login_secure,
            sma: None,
        };
        let cookie_header = crate::steam_community::cookie_header("", &cookies);

        let correction = FreeGameClaimCorrection::Agent {
            username: username.to_string(),
            app_id,
        };

        store_claim::claim_via_direct_post(
            app_handle,
            username,
            app_id,
            &cookie_header,
            &cookies.sid,
            correction,
            check_owned,
        )
        .await
    }

    /// Fetches this account's achievement/stat data for `app_id` via the daemon's
    /// `achievements_get` command - see `Daemon/Bot/AchievementHandler.cs`. Fails with
    /// `unsupported_game_coordinator` for GC titles (440/570/730/550/620), a daemon-only
    /// restriction the CLI/local-client path doesn't share.
    ///
    /// `language` is a Steam schema language key (`"english"`, `"schinese"`, ...) - see
    /// `achievements::steam_language::steam_language_for_locale`.
    pub async fn achievements_get(
        &self,
        username: &str,
        app_id: u32,
        language: &'static str,
    ) -> AppResult<crate::achievements::AchievementData> {
        let key = Self::key_for(username);
        let process = self.existing(&key).await?;
        let response = process
            .send_request(move |id| IpcRequest::achievements_get(id, app_id, language))
            .await?;

        let result = ok_or_agent_error_with_result(response)?;
        serde_json::from_value(result).map_err(AppError::from)
    }

    /// Per-game achievement completion counts for `app_ids` via the daemon's batched
    /// `achievements_progress` command. Uses the long owned-apps timeout since its cost scales
    /// with library size the same way (a few hundred app ids per Steam round trip). Games Steam
    /// returned nothing for are simply absent from the result.
    pub async fn achievements_progress(
        &self,
        username: &str,
        app_ids: Vec<u32>,
    ) -> AppResult<Vec<crate::games::AchievementProgress>> {
        let key = Self::key_for(username);
        let process = self.existing(&key).await?;
        let response = process
            .send_request_with_timeout(
                move |id| IpcRequest::achievements_progress(id, app_ids),
                OWNED_APPS_REQUEST_TIMEOUT,
            )
            .await?;

        let result = ok_or_agent_error_with_result(response)?;
        let progress = result
            .get("progress")
            .cloned()
            .unwrap_or(serde_json::Value::Array(Vec::new()));
        serde_json::from_value(progress).map_err(AppError::from)
    }

    /// Unlocks or locks a single achievement via the daemon's `achievement_set` command.
    pub async fn set_achievement(
        &self,
        username: &str,
        app_id: u32,
        achievement_id: String,
        unlock: bool,
    ) -> AppResult<()> {
        let key = Self::key_for(username);
        let process = self.existing(&key).await?;
        let response = process
            .send_request(move |id| IpcRequest::achievement_set(id, app_id, achievement_id, unlock))
            .await?;
        ok_or_agent_error(response)
    }

    /// Unlocks or locks every eligible achievement for `app_id` via the daemon's
    /// `achievement_set_bulk` command - one GetStats+StoreStats round trip for the whole batch
    /// (see `AchievementHandler.SetAchievementsBulkAsync`), matching CLI mode's equally-batched
    /// `SteamworksLocalBackend.SetAchievementsAsync`. Previously composed `achievement_set` per
    /// achievement in a loop, which made a ~50-achievement "unlock all" take 10-15s of real
    /// network round trips - `achievement_set_bulk` exists specifically so this call is O(1) IPC
    /// round trips instead of O(achievement count).
    pub async fn bulk_set_achievements(
        &self,
        username: &str,
        app_id: u32,
        unlock: bool,
    ) -> AppResult<crate::achievements::BulkAchievementResult> {
        use crate::achievements::BulkAchievementResult;

        // Only `id`/`achieved`/`protected_achievement` matter here, never display text, so the
        // schema language is irrelevant - always "english".
        let data = self.achievements_get(username, app_id, "english").await?;

        // Unlocking only - an unowned DLC or archived achievement in the one batched
        // `achievement_set_bulk` write would make Steam reject every other unlock in it too (see
        // `AchievementDto::is_unlock_blocked`). Locking an earned one stays allowed.
        let unowned_dlc = data.unowned_dlc_group_ids();

        let mut skipped = Vec::new();
        let mut changes = Vec::new();
        for achievement in data.achievements {
            if achievement.achieved == unlock
                || achievement.protected_achievement
                || (unlock && achievement.is_unlock_blocked(&unowned_dlc))
            {
                skipped.push(achievement.id);
            } else {
                changes.push(AchievementChange {
                    id: achievement.id,
                    unlock,
                });
            }
        }

        if changes.is_empty() {
            return Ok(BulkAchievementResult {
                succeeded: Vec::new(),
                skipped,
                failed: Vec::new(),
            });
        }

        let parsed = self
            .send_achievement_set_bulk(username, app_id, changes)
            .await?;
        Ok(BulkAchievementResult {
            succeeded: parsed.succeeded,
            skipped,
            failed: parsed.failed,
        })
    }

    /// Applies an arbitrary unlock+lock mix in one `achievement_set_bulk` round trip (one
    /// GetStats+StoreStats) - the Achievement Manager's staged "Save changes". Unlike
    /// `bulk_set_achievements`, nothing is filtered: the caller chose every change explicitly.
    pub async fn set_achievements(
        &self,
        username: &str,
        app_id: u32,
        changes: Vec<crate::achievements::AchievementChangeInput>,
    ) -> AppResult<crate::achievements::SetAchievementsResult> {
        let changes = changes
            .into_iter()
            .map(|change| AchievementChange {
                id: change.id,
                unlock: change.unlock,
            })
            .collect();
        self.send_achievement_set_bulk(username, app_id, changes)
            .await
    }

    async fn send_achievement_set_bulk(
        &self,
        username: &str,
        app_id: u32,
        changes: Vec<AchievementChange>,
    ) -> AppResult<crate::achievements::SetAchievementsResult> {
        let key = Self::key_for(username);
        let process = self.existing(&key).await?;
        let response = process
            .send_request(move |id| IpcRequest::achievement_set_bulk(id, app_id, changes))
            .await?;
        let result = ok_or_agent_error_with_result(response)?;
        Ok(serde_json::from_value(result)?)
    }

    /// Writes one or more plain numeric stats via the daemon's `stats_update` command.
    pub async fn update_stats(
        &self,
        username: &str,
        app_id: u32,
        stats: Vec<crate::achievements::StatUpdate>,
    ) -> AppResult<()> {
        let key = Self::key_for(username);
        let process = self.existing(&key).await?;
        let response = process
            .send_request(move |id| IpcRequest::stats_update(id, app_id, stats))
            .await?;
        ok_or_agent_error(response)
    }

    /// Resets every stat/achievement-group for `app_id` to its schema default via the daemon's
    /// `stats_reset_all` command.
    pub async fn reset_all_stats(&self, username: &str, app_id: u32) -> AppResult<()> {
        let key = Self::key_for(username);
        let process = self.existing(&key).await?;
        let response = process
            .send_request(move |id| IpcRequest::stats_reset_all(id, app_id))
            .await?;
        ok_or_agent_error(response)
    }

    /// Derives this account's Steam Community web session via the daemon's `get_web_session`
    /// command - see `Daemon/Bot/AuthFlow.cs::GetWebSessionAsync`. `card_farming::session`'s only
    /// caller: this is what lets a gamer-tier agent-mode account farm cards without ever showing a
    /// login prompt, unlike CLI mode's webview-based `session::acquire`.
    pub async fn get_web_session(&self, username: &str) -> AppResult<WebSession> {
        let key = Self::key_for(username);
        let process = self.existing(&key).await?;
        let response = process.send_request(IpcRequest::get_web_session).await?;
        let result = ok_or_agent_error_with_result(response)?;
        serde_json::from_value(result).map_err(AppError::from)
    }

    /// Kills every tracked agent session's process and forgets about all of them. Used by the
    /// pre-install update cleanup (see `updater::kill_all_steam_utility_processes`) - unlike
    /// `logout`, this doesn't ask SteamUtility to log off cleanly first, since an update install
    /// is about to replace the binary out from under it regardless.
    pub async fn kill_all(&self) {
        let mut sessions = self.sessions.lock().await;
        for (_, process) in sessions.drain() {
            process.kill().await;
        }
    }
}

fn parse_login_response(response: IpcResponse) -> AppResult<LoginOutcome> {
    if !response.ok {
        return Err(AppError::Agent(
            response.error.unwrap_or_else(|| "login_failed".to_string()),
        ));
    }

    let result = response.result.unwrap_or(serde_json::Value::Null);
    let status = result
        .get("status")
        .and_then(|v| v.as_str())
        .unwrap_or("success");

    match status {
        "need_guard_code" => Ok(LoginOutcome::NeedGuardCode {
            guard_type: result
                .get("guardType")
                .and_then(|v| v.as_str())
                .unwrap_or("unknown")
                .to_string(),
            detail: result
                .get("detail")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string()),
        }),
        "need_guard_confirmation" => Ok(LoginOutcome::NeedGuardConfirmation),
        _ => Ok(LoginOutcome::Success),
    }
}

fn ok_or_agent_error(response: IpcResponse) -> AppResult<()> {
    if response.ok {
        Ok(())
    } else {
        Err(AppError::Agent(
            response
                .error
                .unwrap_or_else(|| "unknown_error".to_string()),
        ))
    }
}

fn ok_or_agent_error_with_result(response: IpcResponse) -> AppResult<serde_json::Value> {
    if response.ok {
        Ok(response.result.unwrap_or(serde_json::Value::Null))
    } else {
        Err(AppError::Agent(
            response
                .error
                .unwrap_or_else(|| "unknown_error".to_string()),
        ))
    }
}

#[cfg(test)]
mod owned_apps_retry_tests {
    use std::cell::Cell;

    use super::*;

    fn timeout() -> AppError {
        AppError::Agent(STEAM_REQUEST_TIMEOUT_CODE.to_string())
    }

    #[tokio::test]
    async fn recovers_once_steam_responds_again() {
        let calls = Cell::new(0);
        let result = retry_steam_timeouts(&[Duration::ZERO, Duration::ZERO], || {
            calls.set(calls.get() + 1);
            let attempt = calls.get();
            async move {
                if attempt < 3 {
                    Err(timeout())
                } else {
                    Ok(attempt)
                }
            }
        })
        .await;
        assert_eq!(result.unwrap(), 3);
    }

    #[tokio::test]
    async fn gives_up_with_the_timeout_once_out_of_retries() {
        let calls = Cell::new(0);
        let result: AppResult<()> = retry_steam_timeouts(&[Duration::ZERO], || {
            calls.set(calls.get() + 1);
            async { Err(timeout()) }
        })
        .await;
        assert_eq!(calls.get(), 2);
        assert_eq!(result.unwrap_err().code(), STEAM_REQUEST_TIMEOUT_CODE);
    }

    #[tokio::test]
    async fn never_retries_any_other_failure() {
        let calls = Cell::new(0);
        let result: AppResult<()> = retry_steam_timeouts(&[Duration::ZERO, Duration::ZERO], || {
            calls.set(calls.get() + 1);
            async { Err(AppError::Agent("not_logged_on".to_string())) }
        })
        .await;
        assert_eq!(calls.get(), 1);
        assert!(result.is_err());
    }
}
