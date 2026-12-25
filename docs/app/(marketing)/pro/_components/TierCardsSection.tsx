import type { ProPriceData } from '@/app/(marketing)/pro/_components/data'
import { FaDiscord } from 'react-icons/fa6'
import {
  TbAd,
  TbAward,
  TbCards,
  TbClock,
  TbCurrencyDollar,
  TbGift,
  TbHammer,
  TbHeadset,
  TbHourglassLow,
  TbKey,
  TbPalette,
  TbPhoto,
  TbRefresh,
  TbTypography,
  TbUserCircle,
  TbUsers,
} from 'react-icons/tb'
import { Planet } from '@/app/(marketing)/pro/_components/NightSky'
import PaymentMethods from '@/app/(marketing)/pro/_components/PaymentMethods'
import SectionHeading from '@/app/(marketing)/pro/_components/SectionHeading'
import TierCard from '@/app/(marketing)/pro/_components/TierCard'
import { StaggerGroup, StaggerItem } from '@/app/lib/animations'

interface TierCardsSectionProps {
  priceData: ProPriceData
}

// Both lists below are hand-maintained to mirror src/shared/components/pro/GoProModal/index.tsx's
// two TierCard `features=` arrays field-for-field (same order - which itself matches that file's
// data.ts's getComparisonRows order) rather than derived from `allFeatures.filter()` - a filter
// inherits `allFeatures`' own feature-card order, which is why this previously drifted out
// of sync with GoProModal (and once silently dropped Custom Steam Status entirely). When
// GoProModal's index.tsx feature lists change, copy the row order here and swap each `t('proMode.
// xxx')` call for the plain English string from src/i18n/locales/en-US.json.
export default function TierCardsSection({ priceData }: TierCardsSectionProps) {
  const casualFeatures = [
    { title: '3 Concurrent Accounts', icon: TbUsers },
    { title: 'Unlock 3 Games At Once', icon: TbAward },
    { title: 'Ad-Free Experience', icon: TbAd },
    { title: 'Automatic Games List Updates', icon: TbRefresh },
    { title: 'Real-Time Live Support', icon: TbHeadset },
    { title: 'Exclusive Themes', icon: TbPalette },
    { title: 'Custom Background Image', icon: TbPhoto },
    { title: 'Custom Fonts', icon: TbTypography },
    { title: 'Discord PRO Role', icon: FaDiscord },
  ]
  const gamerFeatures = [
    { title: '10 Concurrent Accounts', icon: TbUsers },
    { title: 'Unlock 32 Games At Once', icon: TbAward },
    { title: 'Automatic Free Game Redemption', icon: TbGift },
    { title: 'Trading Card Monitor', icon: TbCards },
    { title: 'List Duplicate Inventory Items', icon: TbCurrencyDollar },
    { title: 'Automatic Steam Credentials Retrieval', icon: TbKey },
    { title: 'Rotate Automatic Idler Games', icon: TbHourglassLow },
    { title: 'Import Achievement Unlock Timings', icon: TbClock },
    { title: 'Craft All Badges At Once', icon: TbHammer },
    { title: 'Custom Steam Status', icon: TbUserCircle },
  ]

  return (
    <section id='tiers' className='py-12 sm:py-16 relative scroll-mt-20'>
      <Planet />
      <div className='landing-container'>
        <div className='max-w-4xl mx-auto'>
          <SectionHeading label='Choose Your Tier' />

          {/* Centred, not stretched: Casual's shorter list makes a shorter card, so Gamer stands out
              above and below it. */}
          <StaggerGroup className='grid md:grid-cols-2 gap-6 items-center'>
            <StaggerItem>
              <TierCard
                tier='casual'
                name='Casual'
                tagline='Make SGI your own'
                price={priceData.tierOne.price}
                stripeUrl={priceData.tierOne.url}
                features={casualFeatures}
              />
            </StaggerItem>
            <StaggerItem>
              <TierCard
                tier='gamer'
                name='Gamer'
                tagline='SGI does the work for you'
                price={priceData.tierTwo.price}
                stripeUrl={priceData.tierTwo.url}
                features={gamerFeatures}
                isMostPopular
              />
            </StaggerItem>
          </StaggerGroup>

          <PaymentMethods />

          <p className='text-center text-text-muted text-xs mt-4 max-w-md mx-auto'>
            Prices displayed are in USD and exclude taxes and currency conversion fees which may
            apply depending on your location and payment method.
          </p>
        </div>
      </div>
    </section>
  )
}
