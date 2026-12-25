import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BsStripe } from 'react-icons/bs'
import { FaPaypal } from 'react-icons/fa6'
import { Button, toast } from '@heroui/react'
import Image from 'next/image'
import { openExternalLink } from '@/shared/utils/links'

// Each card is its artwork's colour, with a pale tint of it on the name plate
const TIER_STYLES = {
  casual: {
    level: 1,
    art: '/pro-modal/tier-casual.svg',
    card: 'linear-gradient(170deg, #24479f, #101f4d 75%)',
    plate: 'linear-gradient(120deg, #f1f6ff, #b4cbff)',
    plateText: '#12235a',
    badge: 'linear-gradient(160deg, #5f92ff, #2450c4)',
    accent: '#5f92ff',
    glow: 'rgba(59, 131, 246, 0.35)',
  },
  gamer: {
    level: 2,
    art: '/pro-modal/tier-gamer.svg',
    card: 'linear-gradient(170deg, #7a2aa6, #2a0c4c 75%)',
    plate: 'linear-gradient(120deg, #fff0fb, #dcb8ff)',
    plateText: '#3a0f63',
    badge: 'linear-gradient(160deg, #d650c4, #6a28b8)',
    accent: '#d08bff',
    glow: 'rgba(176, 80, 240, 0.4)',
  },
}

interface TierCardProps {
  name: string
  price: string
  url: string
  tier: 'casual' | 'gamer'
  features: { label: string; icon: React.ElementType }[]
  isOwned?: boolean
  isMostPopular?: boolean
  // Set when a gated feature's upsell opened the modal requiring exactly this tier - outlines the
  // card and adds a colored glow so the user immediately sees which plan they need, matching
  // `main`'s `proModalRequiredTier` highlight.
  isRequired?: boolean
}

// Ported from `main`. Real payment flow, unchanged: Stripe opens `url` directly, PayPal POSTs to
// the same live external endpoint `main` uses to create a subscription then opens the returned
// checkout URL - this must not actually be completed during testing. `main`'s `logEvent`/
// `showDangerToast` map to this codebase's plain `console.error`/`toast.danger`.
export function TierCard({
  name,
  price,
  url,
  tier,
  features,
  isOwned,
  isMostPopular,
  isRequired,
}: TierCardProps) {
  const { t } = useTranslation()
  const [isPaypalLoading, setIsPaypalLoading] = useState(false)
  const style = TIER_STYLES[tier]

  const handlePaypalSelect = async () => {
    setIsPaypalLoading(true)
    try {
      const res = await fetch('https://api.steamgameidler.com/api/paypal-create-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      })
      const data = await res.json()
      if (data?.url) {
        openExternalLink(data.url)
      } else {
        toast.danger(t('toast.paypalCheckout.error'))
      }
    } catch (error) {
      console.error('Error in (handlePaypalSelect - TierCard):', error)
      toast.danger(t('toast.paypalCheckout.error'))
    } finally {
      setIsPaypalLoading(false)
    }
  }

  return (
    <div
      className='relative flex flex-col overflow-hidden rounded-4xl text-white'
      style={{
        background: style.card,
        ...(isRequired && {
          outline: `2px solid ${style.accent}`,
          boxShadow: `0 0 20px 8px ${style.glow}`,
        }),
      }}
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
              {t('proMode.tier.mostPopular')}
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
            <p className='text-[13px] font-semibold leading-snug opacity-80'>
              {t(`proMode.tier.${tier}.tagline`)}
            </p>
          </div>

          <p className='flex shrink-0 items-baseline gap-1'>
            <span className='text-4xl font-black leading-none tracking-tighter'>${price}</span>
            <span className='text-[13px] font-medium opacity-65'>{t('proMode.tier.perMonth')}</span>
          </p>
        </div>

        {tier === 'gamer' && (
          <p className='mb-2 text-sm font-extrabold text-[#ffc9f3]'>
            {t('proMode.tier.everythingInCasualPlus')}
          </p>
        )}

        <ul className='mb-5.5 flex-1'>
          {features.map(f => (
            <li key={f.label} className='flex items-center gap-3 py-1.25'>
              <span className='grid size-7 shrink-0 place-items-center rounded-[9px] bg-white/13'>
                <f.icon aria-hidden size={17} />
              </span>
              <span className='text-[15px] font-semibold leading-snug'>{f.label}</span>
            </li>
          ))}
        </ul>

        {isOwned ? (
          <div className='flex h-12 w-full items-center justify-center rounded-full bg-white/15 py-3 text-center font-extrabold'>
            {t('proMode.tier.currentPlan')}
          </div>
        ) : (
          <div className='flex gap-2.5'>
            <Button
              className='flex-1 cursor-pointer rounded-full bg-white font-extrabold text-[#1b1330] transition-transform duration-150 hover:scale-[1.02] hover:bg-white/90'
              size='lg'
              onPress={() => url && openExternalLink(url)}
            >
              <span className='flex items-center gap-2'>
                <BsStripe className='h-3.5 w-3.5' />
                {t('proMode.tier.continueWithStripe')}
              </span>
            </Button>
            <Button
              className='flex-1 cursor-pointer rounded-full bg-white/15 font-extrabold text-white transition-transform duration-150 hover:scale-[1.02] hover:bg-white/25'
              isPending={isPaypalLoading}
              size='lg'
              onPress={handlePaypalSelect}
            >
              <span className='flex items-center gap-2'>
                <FaPaypal className='h-3.5 w-3.5' />
                {t(isPaypalLoading ? 'proMode.tier.processing' : 'proMode.tier.continueWithPaypal')}
              </span>
            </Button>
          </div>
        )}

        <p className='mt-3 text-center text-xs font-medium text-white/65'>
          {t('proMode.tier.cancelAnytime')}
        </p>
      </div>
    </div>
  )
}
