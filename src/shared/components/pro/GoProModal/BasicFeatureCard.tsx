import type { FeatureInfoDef } from './types'
import { LearnMoreButton } from './LearnMoreButton'
import { cn } from '@heroui/react'

// Plain counterpart to FeatureCard, for the features without an image
export function BasicFeatureCard({
  card,
  className,
}: {
  card: FeatureInfoDef
  className?: string
}) {
  return (
    <div className={cn('flex flex-col rounded-3xl bg-[#131313] p-4 text-white', className)}>
      <p className='mb-1.5 font-black'>{card.title}</p>
      <p className='flex-1 text-sm leading-relaxed text-white/60'>{card.description}</p>
      <LearnMoreButton className='bg-white/10 hover:bg-white/20' url={card.learnMoreUrl} />
    </div>
  )
}
