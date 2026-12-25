import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { FaArrowDown } from 'react-icons/fa6'
import { collapseCards } from './collapseCards'
import { getFeatureCards, INITIAL_FEATURE_CARDS } from './data'
import { FeatureCard } from './FeatureCard'
import { cn } from '@heroui/react'

// Its own component so the expanded state lives inside the modal's content, which unmounts on close,
// and the grid is back to its short form the next time the modal opens.
export function FeatureGrid() {
  const { t } = useTranslation()
  const [phase, setPhase] = useState<'collapsed' | 'expanded' | 'collapsing'>('collapsed')
  const isExpanded = phase === 'expanded'
  const gridRef = useRef<HTMLDivElement>(null)
  const cards = getFeatureCards(t)
  const visibleCards = phase === 'collapsed' ? cards.slice(0, INITIAL_FEATURE_CARDS) : cards

  const handleToggle = async () => {
    if (phase === 'collapsing') return
    if (phase === 'collapsed') {
      setPhase('expanded')
      return
    }

    const grid = gridRef.current
    if (!grid) return
    setPhase('collapsing')
    const columnCount = getComputedStyle(grid).gridTemplateColumns.split(' ').length
    // The last of the initial cards is hidden again at 2 columns, see its class below
    const keepCount = columnCount === 2 ? INITIAL_FEATURE_CARDS - 1 : INITIAL_FEATURE_CARDS
    // Flushed so the cards are gone before collapseCards sets the final scroll position
    await collapseCards(grid, keepCount, () => flushSync(() => setPhase('collapsed')))
  }

  return (
    <>
      {/* Fluid columns inside a `max-w-237` cap (948px, 3x 300px cards plus gaps): 2-up below `lg`,
          3-up at `lg`+. Fixed-width columns overflowed both edges on smaller windows. */}
      <div ref={gridRef} className='mx-auto grid w-full max-w-237 grid-cols-2 gap-6 lg:grid-cols-3'>
        {visibleCards.map((card, i) => (
          <FeatureCard
            card={card}
            // The entrance delay restarts for the cards "Show more" adds
            index={i % INITIAL_FEATURE_CARDS}
            key={card.title}
            // An odd number of cards leaves one alone on the last row at 2-up, so it waits for
            // "Show more" there.
            className={
              phase === 'collapsed' && i === INITIAL_FEATURE_CARDS - 1 ? 'max-lg:hidden' : ''
            }
          />
        ))}
      </div>

      <button
        aria-expanded={isExpanded}
        className='mx-auto mt-8 flex cursor-pointer items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-sm font-bold text-white outline-none duration-150 hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-focus'
        type='button'
        onClick={handleToggle}
      >
        {t(isExpanded ? 'common.showLess' : 'common.showMore')}
        <FaArrowDown className={cn('h-3 w-3 duration-150', isExpanded && 'rotate-180')} />
      </button>
    </>
  )
}
