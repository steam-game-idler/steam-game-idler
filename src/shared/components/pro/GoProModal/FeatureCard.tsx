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
      <Image src={card.imgBg} alt='' fill className='object-cover opacity-80' />

      <div
        className={`relative z-10 flex h-full flex-col p-4 ${card.darkText ? 'text-black' : 'text-white'}`}
      >
        <p className='mb-1.5 text-xl font-black'>{card.title}</p>
        <p className='flex-1 text-sm font-semibold leading-relaxed'>{card.description}</p>

        <LearnMoreButton
          className='pro-card-button bg-black/30 backdrop-blur-sm hover:bg-black/50'
          url={card.learnMoreUrl}
        />
      </div>
    </div>
  )
}
