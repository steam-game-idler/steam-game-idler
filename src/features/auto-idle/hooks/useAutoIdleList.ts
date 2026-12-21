import type { IdleSetResult } from '@/features/idling/types'
import type { AutoIdleEntry } from '../types'
import { listen } from '@tauri-apps/api/event'
import { useCallback, useEffect, useState } from 'react'
import { readCachedList, useCachedListState } from '@/shared/hooks/useCachedListState'
import { useIdlingStore } from '@/shared/stores/idlingStore'
import { getAccountKey, useSessionStore } from '@/shared/stores/sessionStore'
import { useSettingsModalStore } from '@/shared/stores/settingsModalStore'
import { logFrontendInfo } from '@/shared/utils/frontendLogging'
import { onGameListChange } from '@/shared/utils/gameListsBus'
import { invoke } from '@/shared/utils/invoke'

// Matches src-tauri/src/auto_idle/rotation.rs's AUTO_IDLE_LIST_CHANGED_EVENT constant.
const AUTO_IDLE_LIST_CHANGED_EVENT = 'auto-idle-list-changed'

// Mirrors src/features/favorites/hooks/useFavorites.ts almost exactly - a page-scoped
// fetch-on-mount, no `DashboardShell` sync hook. Unlike favorites, the backend can also change this
// list on its own (auto-idle drops a game once it reaches its max playtime), so this also re-reads
// the list on AUTO_IDLE_LIST_CHANGED_EVENT while the page is open. The one addition
// is `setEnabled` (a per-entry flag this list has that favorites doesn't) and `startNow` (the
// manual "Start Now" trigger - the startup-on-launch trigger itself is a separate hook,
// `useAutoIdleStartup`, mounted in `DashboardShell` instead of here).
export const useAutoIdleList = () => {
  const account = useSessionStore(state => state.account)
  const [games, setGames] = useCachedListState<AutoIdleEntry>('autoIdleList', account)
  // Only "loading" when there's no earlier copy to show - see useCachedListState.ts
  const [isLoading, setIsLoading] = useState(
    () => readCachedList('autoIdleList', account) === undefined,
  )
  const [errorCode, setErrorCode] = useState<string | null>(null)
  const [pendingAppIds, setPendingAppIds] = useState<Set<number>>(new Set())
  const [isStarting, setIsStarting] = useState(false)
  const [isStopping, setIsStopping] = useState(false)
  // Stored with its account so an account switch never shows the previous account's state
  const [runState, setRunState] = useState<{ key: string; isRunning: boolean } | null>(null)
  const accountKey = account ? getAccountKey(account) : null
  const autoIdleClaim = useIdlingStore(state => state.claimsByOwner.auto_idle)
  const isSettingsOpen = useSettingsModalStore(state => state.isOpen)
  const isRunning =
    runState !== null && runState.key === accountKey
      ? runState.isRunning
      : (autoIdleClaim?.length ?? 0) > 0

  useEffect(() => {
    if (!account) {
      setGames([])
      setIsLoading(false)
      return
    }

    let cancelled = false
    // Show this account's last-known list straight away (if any) while the fetch refreshes it
    const cached = readCachedList<AutoIdleEntry>('autoIdleList', account)
    setGames(cached ?? [])
    setIsLoading(cached === undefined)
    setErrorCode(null)

    invoke<AutoIdleEntry[]>('get_auto_idle_list', { account })
      .then(result => {
        if (!cancelled) setGames(result)
      })
      .catch(error => {
        if (!cancelled) {
          console.error('Error in (get_auto_idle_list):', error)
          setErrorCode(String(error))
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [account, setGames])

  // The game-card context menu (useContextMenu.ts) can add to this list from outside this page's
  // own UI, bypassing addGame below - subscribe so this instance's list stays correct without
  // needing a remount. See gameListsBus.ts's own doc comment.
  useEffect(() => onGameListChange('autoIdleList', setGames), [setGames])

  // Re-read on any account's event rather than matching its `steamId` payload - the frontend
  // account doesn't carry a resolved SteamID64, and a re-read is cheap.
  useEffect(() => {
    if (!account) return
    let cancelled = false
    const unlisten = listen(AUTO_IDLE_LIST_CHANGED_EVENT, () => {
      invoke<AutoIdleEntry[]>('get_auto_idle_list', { account })
        .then(result => {
          if (!cancelled) setGames(result)
        })
        .catch(error => {
          console.error('Error in (get_auto_idle_list):', error)
        })
    })
    return () => {
      cancelled = true
      unlisten.then(fn => fn())
    }
  }, [account, setGames])

  const addGame = useCallback(
    async (game: AutoIdleEntry) => {
      if (!account) return
      try {
        setGames(await invoke<AutoIdleEntry[]>('add_to_auto_idle_list', { account, game }))
      } catch (error) {
        console.error('Error in (add_to_auto_idle_list):', error)
        setErrorCode(String(error))
      }
    },
    [account, setGames],
  )

  // Backs the "Add all" button - one backend call for the whole batch, which also leaves out games
  // already past their max playtime (see add_many_to_auto_idle_list).
  const addGames = useCallback(
    async (newGames: AutoIdleEntry[]) => {
      if (!account || newGames.length === 0) return
      try {
        setGames(
          await invoke<AutoIdleEntry[]>('add_many_to_auto_idle_list', { account, games: newGames }),
        )
        logFrontendInfo('useAutoIdleList', 'added games to the auto-idle queue', {
          requested: newGames.length,
        })
      } catch (error) {
        console.error('Error in (add_many_to_auto_idle_list):', error)
        setErrorCode(String(error))
      }
    },
    [account, setGames],
  )

  const removeGame = useCallback(
    async (appId: number) => {
      if (!account) return
      setPendingAppIds(prev => new Set(prev).add(appId))
      try {
        setGames(await invoke<AutoIdleEntry[]>('remove_from_auto_idle_list', { account, appId }))
      } catch (error) {
        console.error('Error in (remove_from_auto_idle_list):', error)
        setErrorCode(String(error))
      } finally {
        setPendingAppIds(prev => {
          const next = new Set(prev)
          next.delete(appId)
          return next
        })
      }
    },
    [account, setGames],
  )

  const reorder = useCallback(
    async (newOrder: AutoIdleEntry[]) => {
      if (!account) return
      // Optimistic, same reasoning useFavorites.ts's `reorder` documents - a reorder has no
      // "correct" previous state worth restoring on failure.
      setGames(newOrder)
      try {
        await invoke<AutoIdleEntry[]>('set_auto_idle_list_order', { account, games: newOrder })
      } catch (error) {
        console.error('Error in (set_auto_idle_list_order):', error)
        setErrorCode(String(error))
      }
    },
    [account, setGames],
  )

  const setEnabled = useCallback(
    async (appId: number, enabled: boolean) => {
      if (!account) return
      setPendingAppIds(prev => new Set(prev).add(appId))
      try {
        setGames(
          await invoke<AutoIdleEntry[]>('set_auto_idle_enabled', { account, appId, enabled }),
        )
      } catch (error) {
        console.error('Error in (set_auto_idle_enabled):', error)
        setErrorCode(String(error))
      } finally {
        setPendingAppIds(prev => {
          const next = new Set(prev)
          next.delete(appId)
          return next
        })
      }
    },
    [account, setGames],
  )

  // Convenience wrapper for the "All Games" tab's single toggle button - add/remove queue
  // membership, mirroring useFavorites.ts's `toggleFavorite`. Newly-added games default to
  // `enabled: true`, matching `main`'s "newly added games are on by default" behavior.
  const toggleQueued = useCallback(
    async (appId: number, name: string) => {
      setPendingAppIds(prev => new Set(prev).add(appId))
      try {
        const isQueued = games.some(g => g.appId === appId)
        if (isQueued) {
          await removeGame(appId)
        } else {
          await addGame({ appId, name, enabled: true })
        }
      } finally {
        setPendingAppIds(prev => {
          const next = new Set(prev)
          next.delete(appId)
          return next
        })
      }
    },
    [games, addGame, removeGame],
  )

  // The backend decides whether auto-idle is running, not the claimed games alone: while rotating
  // it can be running with nothing idling (see AutoIdleRuntime::is_running).
  const refreshRunning = useCallback(async () => {
    if (!account) return
    try {
      const running = await invoke<boolean>('get_auto_idle_running', { account })
      setRunState({ key: getAccountKey(account), isRunning: running })
    } catch (error) {
      console.error('Error in (get_auto_idle_running):', error)
    }
  }, [account])

  // Re-read whenever auto-idle's games change (a start, stop or rotation from anywhere in the app)
  // or the Settings modal opens/closes, since turning rotation on or off can change the answer.
  useEffect(() => {
    refreshRunning()
  }, [refreshRunning, autoIdleClaim, isSettingsOpen])

  const startNow = useCallback(async () => {
    if (!account) return null
    setIsStarting(true)
    setErrorCode(null)
    try {
      return await invoke<IdleSetResult>('start_auto_idle_games', { account })
    } catch (error) {
      console.error('Error in (start_auto_idle_games):', error)
      setErrorCode(String(error))
      return null
    } finally {
      await refreshRunning()
      setIsStarting(false)
    }
  }, [account, refreshRunning])

  // Same command as the Idling page's per-section Stop - only auto-idle's own games are released.
  const stop = useCallback(async () => {
    if (!account) return
    setIsStopping(true)
    setErrorCode(null)
    try {
      await invoke<IdleSetResult>('stop_owner_idling', { account, owner: 'auto_idle' })
      logFrontendInfo('useAutoIdleList', 'user stopped auto-idle')
    } catch (error) {
      console.error('Error in (stop_owner_idling):', error)
      setErrorCode(String(error))
    } finally {
      await refreshRunning()
      setIsStopping(false)
    }
  }, [account, refreshRunning])

  return {
    games,
    isLoading,
    errorCode,
    pendingAppIds,
    isRunning,
    isStarting,
    isStopping,
    addGame,
    addGames,
    removeGame,
    reorder,
    setEnabled,
    toggleQueued,
    startNow,
    stop,
  }
}
