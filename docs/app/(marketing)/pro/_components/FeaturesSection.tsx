'use client'

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { FaArrowDown } from 'react-icons/fa6'
import { collapseCards } from '@/app/(marketing)/pro/_components/collapseCards'
import { allFeatures, INITIAL_FEATURE_CARDS } from '@/app/(marketing)/pro/_components/data'
import FeatureCard from '@/app/(marketing)/pro/_components/FeatureCard'
import SectionHeading from '@/app/(marketing)/pro/_components/SectionHeading'
import { StaggerGroup, StaggerItem } from '@/app/lib/animations'

const initialFeatures = allFeatures.slice(0, INITIAL_FEATURE_CARDS)

// Mirrors the app's src/shared/components/pro/GoProModal/FeatureGrid.tsx
export default function FeaturesSection() {
  const [phase, setPhase] = useState<'collapsed' | 'expanded' | 'collapsing'>('collapsed')
  const isExpanded = phase === 'expanded'
  // Wraps StaggerGroup, which renders the grid itself
  const gridRef = useRef<HTMLDivElement>(null)

  const handleToggle = async () => {
    if (phase === 'collapsing') return
    if (phase === 'collapsed') {
      setPhase('expanded')
      return
    }

    const grid = gridRef.current?.firstElementChild as HTMLElement | null | undefined
    if (!grid) return
    setPhase('collapsing')
    const columnCount = getComputedStyle(grid).gridTemplateColumns.split(' ').length
    // The last of the initial cards is hidden again at 2 columns, see its class below
    const keepCount = columnCount === 2 ? INITIAL_FEATURE_CARDS - 1 : INITIAL_FEATURE_CARDS
    // Flushed so the cards are gone before collapseCards sets the final scroll position
    await collapseCards(grid, keepCount, () => flushSync(() => setPhase('collapsed')))
  }

  return (
    <section className='py-12 sm:py-16 relative'>
      <div className='landing-container'>
        <div className='max-w-5xl mx-auto'>
          <SectionHeading label='Features' />

          <div ref={gridRef}>
            <StaggerGroup className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch'>
              {(phase === 'collapsed' ? initialFeatures : allFeatures).map((f, i) => (
                <StaggerItem
                  key={f.id}
                  className={`h-full ${
                    // Double width fills the last row at 2 and 3 columns
                    i === allFeatures.length - 1
                      ? 'sm:col-span-2'
                      : // 9 cards leave one alone on the last row at 2 columns, so it waits for
                        // "Show more" there
                        phase === 'collapsed' && i === INITIAL_FEATURE_CARDS - 1
                        ? 'sm:max-lg:hidden'
                        : ''
                  }`}
                >
                  <FeatureCard feature={f} />
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>

          <button
            aria-expanded={isExpanded}
            type='button'
            className='mx-auto mt-8 flex cursor-pointer items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-sm font-bold text-white duration-150 hover:bg-white/20'
            onClick={handleToggle}
          >
            {isExpanded ? 'Show less' : 'Show more'}
            <FaArrowDown className={`h-3 w-3 duration-150 ${isExpanded ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>
    </section>
  )
}
