import type { PriceData } from './types'
import { useEffect, useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { FaArrowDown, FaDiscord } from 'react-icons/fa6'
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
import { ComparisonTable } from './ComparisonTable'
import { getComparisonRows, getFaqItems } from './data'
import { FeatureGrid } from './FeatureGrid'
import { HeroGlow, Moon, NightSky, Planet } from './NightSky'
import { PaymentMethods } from './PaymentMethods'
import { SectionHeading } from './SectionHeading'
import { TierCard } from './TierCard'
import { Modal } from '@heroui/react'
import Image from 'next/image'
import { FAQItem } from '@/shared/components/FAQItem'
import { ModalDragRegion } from '@/shared/components/ModalDragRegion'
import { usePlatformStore } from '@/shared/stores/platformStore'
import { useProModalStore } from '@/shared/stores/proModalStore'
import { useSubscriptionStore } from '@/shared/stores/subscriptionStore'
import { hasCasualAccess, hasGamerAccess } from '@/shared/utils/subscriptionAccess'

// Mounted once at root (`_app.tsx`), opened by the titlebar GoPro button (GoPro.tsx). Full
// purchase-flow content ported from `main`'s 9-file `GoProModal/`, bridged onto HeroUI v3's
// compound Modal API with no framer-motion and nested i18n keys. Structural deviations from
// `main`, both deliberate:
//
// - No `Modal.Header`/`Modal.Heading` bar - `main` renders this as a fully immersive, edge-to-edge
//   night sky with only a floating dismiss button (no visible title chrome), so a standard header
//   bar would actually break visual parity here rather than preserve it. `Modal.CloseTrigger` is
//   rendered directly inside `Modal.Dialog`, repositioned to float top-left like `main`'s.
// - `requiredTier` (see proModalStore.ts) drives the same auto-scroll+highlight behavior as
//   `main`'s `proModalRequiredTier`: once a gated feature's upsell opens this modal with a tier,
//   `tierRef`'s section scrolls into view after a short delay and that tier's `TierCard` gets
//   `isRequired`. The Gamer card's `isMostPopular` is only shown when no specific tier was
//   required, matching `main`.
export const GoProModal = () => {
  const { t } = useTranslation()
  const isOpen = useProModalStore(state => state.isOpen)
  const requiredTier = useProModalStore(state => state.requiredTier)
  const close = useProModalStore(state => state.close)
  const subscriptionTier = useSubscriptionStore(state => state.subscriptionTier)
  // Older WebKitGTK builds can't keep up with this modal's ambient motion - see the
  // `.force-reduced-motion` comment in globals.css.
  const forceReducedMotion = usePlatformStore(state => state.forceReducedMotion) === true

  const tierRef = useRef<HTMLDivElement>(null)
  const hasFetchedPriceData = useRef(false)
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null)
  const [priceData, setPriceData] = useState<PriceData>({
    tierOne: { url: '', price: '0' },
    tierTwo: { url: '', price: '0' },
  })

  const faqItems = getFaqItems(t)
  const comparisonRows = getComparisonRows(t)

  // `main` fetches this unconditionally as soon as GoProModal mounts (i.e. at every app launch,
  // since it's mounted once at root) - deferred here until the modal is actually opened for the
  // first time instead, since most sessions never open it. `hasFetchedPriceData` (rather than a
  // dependency-array gate) keeps it a one-shot fetch across the component's lifetime, matching
  // `main`'s single-fetch intent once it does run.
  useEffect(() => {
    if (!isOpen || hasFetchedPriceData.current) return
    hasFetchedPriceData.current = true

    let cancelled = false
    async function getPaymentLinks() {
      try {
        const res = await fetch('https://api.steamgameidler.com/api/pro-data')
        const data = await res.json()
        if (data && !cancelled) setPriceData(data)
      } catch (error) {
        console.error('Error in (getPaymentLinks - GoProModal):', error)
      }
    }
    getPaymentLinks()
    return () => {
      cancelled = true
    }
  }, [isOpen])

  // Auto-scrolls to the tier section once a gated feature's upsell opens this modal with a
  // specific tier required - the short delay lets the modal's own open transition/layout settle
  // first, matching `main`'s identical timing.
  useEffect(() => {
    if (!isOpen || !requiredTier) return
    const timer = setTimeout(() => {
      tierRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 400)
    return () => clearTimeout(timer)
  }, [isOpen, requiredTier])

  const scrollToTiers = () => {
    tierRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <Modal isOpen={isOpen} onOpenChange={open => !open && close()}>
      <Modal.Backdrop>
        <Modal.Container size='full'>
          <Modal.Dialog
            className='overflow-hidden p-0 text-foreground'
            style={{ background: '#000' }}
          >
            {/* No visible `Modal.Header` - `main`'s look is a fully immersive, edge-to-edge
                night sky with no header chrome (see this file's top doc comment). `Modal.Heading`
                still renders (visually hidden) so the dialog keeps a real accessible name for
                screen readers/automation instead of none at all. */}
            <ModalDragRegion fullWindow />
            <Modal.CloseTrigger className='absolute left-5 top-5 z-50 h-8 w-8 bg-field text-muted duration-150 hover:bg-field-hover rounded-full' />

            <Modal.Body className='pro-scroller select-none overflow-x-hidden overflow-y-auto p-0'>
              <div
                className={`relative isolate pb-72 ${forceReducedMotion ? 'force-reduced-motion' : ''}`}
              >
                <NightSky hasStars={!forceReducedMotion} />

                <div className='relative'>
                  <div className='relative flex flex-col items-center px-8 pb-24 pt-10 text-center'>
                    <HeroGlow />
                    {/* "PRO" with each letter a window into a game. Sized off the window's height
                          too, so the button below stays in view in a short window. */}
                    <Image
                      alt='Steam Game Idler PRO'
                      className='pro-fade-in-up mb-2 h-[clamp(11rem,40vh,22rem)] w-auto max-w-full object-contain'
                      height={470}
                      src='/pro-modal/pro-letters.svg'
                      width={1070}
                    />

                    <h1 className='pro-fade-in-up mb-4 text-[3.25rem] font-black leading-none tracking-tighter text-white'>
                      {t('proMode.hero.headline')}
                    </h1>

                    <p className='pro-fade-in-up mb-6 max-w-140 leading-relaxed text-foreground'>
                      <Trans
                        i18nKey='proMode.hero.subtext'
                        components={{
                          1: <span className='font-black' />,
                          3: <span className='font-black' />,
                          5: <span className='font-black' />,
                        }}
                      />
                    </p>

                    <button
                      className='pro-fade-in flex cursor-pointer items-center gap-2.5 rounded-full bg-white px-7 py-3 font-extrabold text-black duration-150 hover:scale-[1.02]'
                      style={{ animationDelay: '150ms' }}
                      type='button'
                      onClick={scrollToTiers}
                    >
                      {t('proMode.hero.viewTiers')}
                      <FaArrowDown className='h-3 w-3' />
                    </button>

                    <p
                      className='pro-fade-in mt-3.5 text-xs text-white/60'
                      style={{ animationDelay: '450ms' }}
                    >
                      {t('proMode.hero.startingAt', { price: priceData.tierOne.price })}
                    </p>
                  </div>

                  <div className='relative z-10 px-4 pb-8'>
                    <SectionHeading label={t('proMode.section.features')} />

                    <FeatureGrid />
                  </div>
                </div>

                <div className='relative px-4 pb-8' ref={tierRef}>
                  <Planet />
                  <SectionHeading label={t('proMode.section.chooseTier')} />

                  {/* Same fluid-up-to-a-cap layout as FeatureGrid above - `max-w-214` (856px)
                      matches the original fixed 2x26rem+1.5rem-gap width, `mx-auto` keeps it
                      centered instead of left-anchored once the window is narrower than that. */}
                  {/* Centred, not stretched: Casual's shorter list makes a shorter card, so Gamer stands
                      out above and below it. */}
                  <div className='relative mx-auto grid w-full max-w-214 grid-cols-1 items-center gap-6 sm:grid-cols-2'>
                    <TierCard
                      isOwned={hasCasualAccess(subscriptionTier)}
                      isRequired={requiredTier === 'casual'}
                      name={t('proMode.tier.casual.name')}
                      price={priceData.tierOne.price}
                      tier='casual'
                      url={priceData.tierOne.url}
                      features={[
                        { label: t('proMode.tier.casual.multiAccount'), icon: TbUsers },
                        { label: t('proMode.tier.casual.multipleUnlockerGames'), icon: TbAward },
                        { label: t('proMode.cards.adFree.title'), icon: TbAd },
                        { label: t('proMode.cards.gamesList.title'), icon: TbRefresh },
                        { label: t('proMode.cards.liveSupport.title'), icon: TbHeadset },
                        { label: t('proMode.cards.themes.title'), icon: TbPalette },
                        { label: t('proMode.cards.customBackground.title'), icon: TbPhoto },
                        { label: t('proMode.cards.customFont.title'), icon: TbTypography },
                        { label: t('proMode.tier.casual.discordRole'), icon: FaDiscord },
                      ]}
                    />
                    <TierCard
                      isMostPopular={!requiredTier}
                      isOwned={hasGamerAccess(subscriptionTier)}
                      isRequired={requiredTier === 'gamer'}
                      name={t('proMode.tier.gamer.name')}
                      price={priceData.tierTwo.price}
                      tier='gamer'
                      url={priceData.tierTwo.url}
                      features={[
                        { label: t('proMode.tier.gamer.multiAccount'), icon: TbUsers },
                        { label: t('proMode.tier.gamer.multipleUnlockerGames'), icon: TbAward },
                        { label: t('proMode.tier.gamer.freeGames'), icon: TbGift },
                        { label: t('proMode.cards.autoFarmCards.title'), icon: TbCards },
                        { label: t('proMode.tier.gamer.sellDupes'), icon: TbCurrencyDollar },
                        { label: t('proMode.cards.credentials.title'), icon: TbKey },
                        { label: t('proMode.tier.gamer.autoIdleRotation'), icon: TbHourglassLow },
                        { label: t('proMode.tier.gamer.importTimings'), icon: TbClock },
                        { label: t('proMode.tier.gamer.craftAll'), icon: TbHammer },
                        { label: t('proMode.cards.customPresence.title'), icon: TbUserCircle },
                      ]}
                    />
                  </div>

                  <PaymentMethods />

                  <div className='flex w-full justify-center'>
                    <p className='mt-4 w-94 text-center text-[11px] text-white/60'>
                      {t('proMode.modal.footer')}
                    </p>
                  </div>
                </div>

                <div className='relative px-4 pb-8'>
                  <Moon />
                  <SectionHeading label={t('proMode.section.comparePlans')} />
                  <ComparisonTable
                    isMostPopularShown={!requiredTier}
                    priceData={priceData}
                    rows={comparisonRows}
                  />
                </div>

                <div className='px-4 pb-8'>
                  <SectionHeading label={t('proMode.section.faq')} />

                  <div className='mx-auto w-full max-w-214 space-y-3'>
                    {faqItems.map((item, i) => (
                      <FAQItem
                        a={item.a}
                        icon={item.icon}
                        isOpen={openFaqIndex === i}
                        key={item.q}
                        q={item.q}
                        onToggle={() => setOpenFaqIndex(openFaqIndex === i ? null : i)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  )
}
