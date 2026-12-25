import type { AccountKey } from './sessionStore'
import { create } from 'zustand'

interface HiddenGamesViewStore {
  // The account whose hidden games the Games page is showing, or `null` for its normal list. Tied
  // to an account so switching to another one goes back to the library.
  accountKey: AccountKey | null
  open: (key: AccountKey) => void
  close: () => void
}

// Whether the Games page is showing its Hidden games view. A store rather than the page's own state
// because the sidebar's Games link has to close it too: it's the same route, so clicking that link
// wouldn't otherwise do anything. GamesPage closes it on unmount, so it never outlives a visit.
export const useHiddenGamesViewStore = create<HiddenGamesViewStore>(set => ({
  accountKey: null,
  open: key => set({ accountKey: key }),
  close: () => set({ accountKey: null }),
}))
