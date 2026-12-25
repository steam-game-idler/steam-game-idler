import type { HiddenGame } from '@/features/games-list/types'
import type { SignedInAccount } from '@/shared/stores/sessionStore'
import type { GameListName } from '@/shared/utils/gameListsBus'
import type { TFunction } from 'i18next'
import { toast } from '@heroui/react'
import { errorMessageKey } from '@/features/games-list/utils/errorMessageKey'
import { useGamesListStore } from '@/shared/stores/gamesListStore'
import { getAccountKey, useSessionStore } from '@/shared/stores/sessionStore'
import { emitGameListChange, GAME_LIST_GETTERS } from '@/shared/utils/gameListsBus'
import { invoke } from '@/shared/utils/invoke'

// Hiding a game takes it out of the whole app for that account (see src-tauri/src/hidden_games).
// The backend leaves hidden games out of every stored list it returns, so after a change each list
// is read again and pushed to whichever page is mounted (see gameListsBus.ts).
async function refreshGameLists(account: SignedInAccount) {
  await Promise.all(
    Object.entries(GAME_LIST_GETTERS).map(async ([name, command]) => {
      try {
        const entries = await invoke<unknown[]>(command, { account })
        // The mounted page shows the active account, which may have changed meanwhile
        const active = useSessionStore.getState().account
        if (!active || getAccountKey(active) !== getAccountKey(account)) return
        emitGameListChange(name as GameListName, entries)
      } catch (error) {
        console.error(`Error in (${command}) [hidden games]:`, error)
      }
    }),
  )
}

async function changeHiddenGames(
  command: 'hide_game' | 'unhide_game' | 'unhide_all_games',
  args: Record<string, unknown>,
  account: SignedInAccount,
  t: TFunction,
) {
  try {
    const hiddenGames = await invoke<HiddenGame[]>(command, { account, ...args })
    useGamesListStore.getState().updateEntry(getAccountKey(account), { hiddenGames })
  } catch (error) {
    console.error(`Error in (${command}):`, error)
    const code = String(error)
    toast.danger(t(errorMessageKey(code), { code }))
    return false
  }
  await refreshGameLists(account)
  return true
}

export const unhideGame = (appId: number, account: SignedInAccount, t: TFunction) =>
  changeHiddenGames('unhide_game', { appId }, account, t)

export const unhideAllGames = (account: SignedInAccount, t: TFunction) =>
  changeHiddenGames('unhide_all_games', {}, account, t)

export async function hideGame(game: HiddenGame, account: SignedInAccount, t: TFunction) {
  if (!(await changeHiddenGames('hide_game', { game }, account, t))) return
  // The card just vanishes, so confirm it and offer a way back from a misclick
  const toastId = toast.success(t('dashboard.games.hidden.toastTitle', { name: game.name }), {
    // Longer than the default, to leave time to reach Undo
    timeout: 8000,
    actionProps: {
      children: t('dashboard.games.hidden.undo'),
      size: 'sm',
      onPress: () => {
        toast.close(toastId)
        unhideGame(game.appId, account, t)
      },
    },
  })
}
