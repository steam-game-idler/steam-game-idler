import type { TierFeature } from '@/app/(marketing)/pro/_components/data'
import Image from 'next/image'
import PaymentButtons from '@/app/(marketing)/pro/_components/PaymentButtons'

// Same design as the app's src/shared/components/pro/GoProModal/TierCard.tsx
// Each card is its artwork's colour, with a pale tint of it on the name plate
export const TIER_STYLES = {
  casual: {
    level: 1,
    art: '/pro-modal/tier-casual.svg',
    card: 'linear-gradient(170deg, #24479f, #101f4d 75%)',
    plate: 'linear-gradient(120deg, #f1f6ff, #b4cbff)',
    plateText: '#12235a',
    badge: 'linear-gradient(160deg, #5f92ff, #2450c4)',
  },
  gamer: {
    level: 2,
    art: '/pro-modal/tier-gamer.svg',
    card: 'linear-gradient(170deg, #7a2aa6, #2a0c4c 75%)',
    plate: 'linear-gradient(120deg, #fff0fb, #dcb8ff)',
    plateText: '#3a0f63',
    badge: 'linear-gradient(160deg, #d650c4, #6a28b8)',
  },
}

interface TierCardProps {
  tier: 'casual' | 'gamer'
  name: string
  tagline: string
  price: string
  stripeUrl: string
  features: TierFeature[]
  isMostPopular?: boolean
}

export default function TierCard({
  tier,
  name,
  tagline,
  price,
  stripeUrl,
  features,
  isMostPopular,
}: TierCardProps) {
  const style = TIER_STYLES[tier]

  return (
    <div
      className='relative flex flex-col overflow-hidden rounded-3xl text-white'
      style={{ background: style.card }}
    >
      {/* Fades into the card's own colour just above the plate */}
      <div className='relative h-50 mask-[linear-gradient(black_84%,transparent)]'>
        <Image src={style.art} alt='' fill className='object-cover object-top' />
      </div>

      <div className='relative flex flex-1 flex-col px-6 pb-6'>
        <div
          className='relative -mx-2 -mt-2.5 mb-5 flex min-h-20.5 items-center gap-3.5 rounded-[22px] py-3 pl-4 pr-5 shadow-[0_10px_24px_rgb(0_0_0/0.22)]'
          style={{ background: style.plate, color: style.plateText }}
        >
          {isMostPopular && (
            <span className='absolute -top-3 right-4.5 rounded-full bg-[#ffcf4d] px-2.5 py-1 text-[11px] font-extrabold text-[#3d1a00] shadow-[0_3px_8px_rgb(0_0_0/0.25)]'>
              Most Popular
            </span>
          )}

          {/* Shaped like a Steam badge, numbered in tier order */}
          <span
            aria-hidden
            className='grid h-12.75 w-11.5 shrink-0 place-items-center text-xl font-black text-white [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]'
            style={{ background: style.badge }}
          >
            {style.level}
          </span>

          <div className='min-w-0 flex-1'>
            <p className='text-2xl font-black leading-tight tracking-tight'>{name}</p>
            <p className='text-[13px] font-semibold leading-snug opacity-80'>{tagline}</p>
          </div>

          <p className='flex shrink-0 items-baseline gap-1'>
            <span className='text-4xl font-black leading-none tracking-tighter'>${price}</span>
            <span className='text-[13px] font-medium opacity-65'>/month</span>
          </p>
        </div>

        {tier === 'gamer' && (
          <p className='mb-2 text-sm font-extrabold text-[#ffc9f3]'>Everything in casual, plus</p>
        )}

        <ul className='mb-5.5 flex-1'>
          {features.map(f => (
            <li key={f.title} className='flex items-center gap-3 py-1.25'>
              <span className='grid size-7 shrink-0 place-items-center rounded-[9px] bg-white/13'>
                <f.icon aria-hidden size={17} />
              </span>
              <span className='text-[15px] font-semibold leading-snug'>{f.title}</span>
            </li>
          ))}
        </ul>

        <PaymentButtons tier={tier} stripeUrl={stripeUrl} />

        <p className='mt-3 text-center text-xs font-medium text-white/65'>Cancel Anytime</p>
      </div>
    </div>
  )
}
