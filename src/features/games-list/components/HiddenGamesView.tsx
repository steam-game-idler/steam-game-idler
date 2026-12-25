import type { SignedInAccount } from '@/shared/stores/sessionStore'
import type { HiddenGame, OwnedGame } from '../types'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbArrowLeft, TbEye } from 'react-icons/tb'
import { Button } from '@heroui/react'
import { PageBody } from '@/shared/components/dashboard/PageBody'
import { PageTitle, PageToolbar } from '@/shared/components/dashboard/PageToolbar'
import { GamePosterAction, GamePosterCard } from '@/shared/components/GamePosterCard'
import { VirtualizedGameGrid } from '@/shared/components/VirtualizedGameGrid'
import { useSearchStore } from '@/shared/stores/searchStore'
import { unhideAllGames, unhideGame } from '@/shared/utils/hiddenGames'

interface HiddenGamesViewProps {
  account: SignedInAccount
  hiddenGames: HiddenGame[]
  onBack: () => void
}

// The one place hidden games still show up, opened from the Games page's toolbar. Built from the
// hidden list itself rather than by filtering the library, so a hidden game that isn't in the
// current library (one added by app id, say) can still be unhidden.
export const HiddenGamesView = ({ account, hiddenGames, onBack }: HiddenGamesViewProps) => {
  const { t } = useTranslation()
  const [isUnhidingAll, setIsUnhidingAll] = useState(false)
  const setActiveTabSearchable = useSearchStore(state => state.setActiveTabSearchable)

  // Most recently hidden first, so undoing a recent one doesn't mean searching for it. The grid
  // takes library entries, but the cards here only use the id and name.
  const games = useMemo<OwnedGame[]>(
    () =>
      [...hiddenGames].reverse().map(game => ({
        ...game,
        playtimeForeverMinutes: 0,
        rtimeLastPlayed: 0,
        achievementsUnlocked: null,
        achievementsTotal: null,
      })),
    [hiddenGames],
  )

  // Search only covers the library, so don't offer it here - same as the other pages' list tabs
  useEffect(() => {
    setActiveTabSearchable(false)
    return () => setActiveTabSearchable(true)
  }, [setActiveTabSearchable])

  const handleUnhideAll = async () => {
    setIsUnhidingAll(true)
    await unhideAllGames(account, t)
    setIsUnhidingAll(false)
  }

  return (
    <div className='flex h-full flex-col'>
      <PageBody>
        <PageToolbar
          start={
            <div className='flex items-center gap-3'>
              <Button
                isIconOnly
                aria-label='Back to all games'
                variant='secondary'
                onPress={onBack}
              >
                <TbArrowLeft fontSize={18} />
              </Button>
              <PageTitle count={games.length} title={t('dashboard.games.hidden.title')} />
            </div>
          }
        >
          <Button isPending={isUnhidingAll} variant='secondary' onPress={handleUnhideAll}>
            <TbEye fontSize={18} />
            {t('dashboard.games.hidden.unhideAll')}
          </Button>
        </PageToolbar>
        {/* The same 8px the tabbed pages get below their toolbar from HeroUI's tabs gap. Without it a
            hovered top-row card lifts up behind the toolbar and gets cut off. */}
        <div className='mt-2 min-h-0 flex-1'>
          <VirtualizedGameGrid
            games={games}
            renderCard={game => {
              const name = game.name ?? String(game.appId)
              return (
                <GamePosterCard
                  isAlwaysRevealed
                  actions={
                    <GamePosterAction
                      aria-label={`Unhide ${name}`}
                      onPress={() => unhideGame(game.appId, account, t)}
                    >
                      <TbEye fontSize={16} />
                    </GamePosterAction>
                  }
                  appId={game.appId}
                  name={name}
                />
              )
            }}
          />
        </div>
      </PageBody>
    </div>
  )
}
