import type { CardDef } from './types'
import { LearnMoreButton } from './LearnMoreButton'
import Image from 'next/image'

// Ported from `main` - the staggered mount-in (`motion.div` + `transition={{ delay }}`) is now
// `.pro-fade-in-up` with an inline `animationDelay`, see globals.css's Go Pro modal section.
export function FeatureCard({
  card,
  index,
  className = '',
}: {
  card: CardDef
  index: number
  className?: string
}) {
  return (
    <div
      className={`pro-fade-in-up group relative min-h-87.5 overflow-hidden rounded-4xl bg-[#131313] ${className}`}
      style={{
        gridColumn: card.colSpan === 2 ? 'span 2' : 'span 1',
        animationDelay: `${index * 55}ms`,
      }}
    >
      {/* Drawn for a 300x350 card, with the top kept plain for the text. A wider card crops the
          height, so take more off that plain top than off the artwork below it. The double-width
          artwork keeps its subject on the right, so that side stays in view if it's narrowed. */}
      <Image src={card.imgBg} alt='' fill className='object-cover object-[100%_70%]' />

      <div className='relative z-10 flex h-full flex-col p-4 text-white'>
        <p className='mb-1.5 text-xl font-black'>{card.title}</p>
        <p className='flex-1 text-sm font-semibold leading-relaxed'>{card.description}</p>

        <LearnMoreButton url={card.learnMoreUrl} />
      </div>
    </div>
  )
}
