import type { TFunction } from 'i18next'
import type { CardDef, ComparisonRowDef } from './types'
import { FaDiscord } from 'react-icons/fa6'
import {
  TbAd,
  TbAlertTriangle,
  TbArrowsExchange,
  TbAward,
  TbCalendarX,
  TbCards,
  TbClock,
  TbCurrencyDollar,
  TbDevices,
  TbGift,
  TbHammer,
  TbHeadset,
  TbHourglassLow,
  TbKey,
  TbPalette,
  TbPhoto,
  TbReceipt,
  TbReceiptRefund,
  TbRefresh,
  TbTypography,
  TbUserCircle,
  TbUsers,
} from 'react-icons/tb'

export const PRO_DOCS_URL = 'https://steamgameidler.com/pro'

// How many feature cards show before "Show more"
export const INITIAL_FEATURE_CARDS = 9

// Every PRO feature needs a card here, most valuable to a customer first, since only the first
// `INITIAL_FEATURE_CARDS` show until "Show more", with the customization features (themes, background,
// fonts) together on one row at 3 columns. This is separate from the comparison table's order.
// The last card is double width, which is what fills the final row at both 3 and 2 columns with 17
// cards, so adding or removing one means revisiting `colSpan`.
export function getFeatureCards(t: TFunction) {
  return [
    {
      title: t('proMode.cards.multiAccount.title'),
      description: t('proMode.cards.multiAccount.description'),
      colSpan: 1,
      imgBg: '/pro-modal/multi-account.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#multi-account-support`,
    },
    {
      title: t('proMode.cards.multipleUnlockerGames.title'),
      description: t('proMode.cards.multipleUnlockerGames.description'),
      colSpan: 1,
      imgBg: '/pro-modal/achievements.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#unlock-achievements-for-multiple-games`,
    },
    {
      title: t('proMode.cards.freeGames.title'),
      description: t('proMode.cards.freeGames.description'),
      colSpan: 1,
      imgBg: '/pro-modal/free-games.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#free-game-redemption`,
    },
    {
      title: t('proMode.cards.autoFarmCards.title'),
      description: t('proMode.cards.autoFarmCards.description'),
      colSpan: 1,
      imgBg: '/pro-modal/trading-card-monitor.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#automatic-card-farming`,
    },
    {
      title: t('proMode.cards.sellDupes.title'),
      description: t('proMode.cards.sellDupes.description'),
      colSpan: 1,
      imgBg: '/pro-modal/duplicates.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#sell-duplicate-items`,
    },
    {
      title: t('proMode.cards.adFree.title'),
      description: t('proMode.cards.adFree.description'),
      colSpan: 1,
      imgBg: '/pro-modal/ad-free.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#ad-free-experience`,
    },
    {
      title: t('proMode.cards.credentials.title'),
      description: t('proMode.cards.credentials.description'),
      colSpan: 1,
      imgBg: '/pro-modal/steam-credentials.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#automatic-steam-credentials-retrieval`,
    },
    {
      title: t('proMode.tier.gamer.autoIdleRotation'),
      description: t('proMode.cards.autoIdleRotation.description'),
      colSpan: 1,
      imgBg: '/pro-modal/auto-idle-rotation.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#auto-idle-rotation`,
    },
    {
      title: t('proMode.tier.gamer.importTimings'),
      description: t('proMode.cards.importTimings.description'),
      colSpan: 1,
      imgBg: '/pro-modal/import-timings.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#import-achievement-unlock-timings`,
    },
    {
      title: t('proMode.tier.gamer.craftAll'),
      description: t('proMode.cards.craftAll.description'),
      colSpan: 1,
      imgBg: '/pro-modal/craft-all.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#craft-all-badges`,
    },
    {
      title: t('proMode.cards.gamesList.title'),
      description: t('proMode.cards.gamesList.description'),
      colSpan: 1,
      imgBg: '/pro-modal/games-list.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#automatic-games-list-updates`,
    },
    {
      title: t('proMode.cards.liveSupport.title'),
      description: t('proMode.cards.liveSupport.description'),
      colSpan: 1,
      imgBg: '/pro-modal/live-support.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#real-time-live-support`,
    },
    {
      title: t('proMode.cards.themes.title'),
      description: t('proMode.cards.themes.description'),
      colSpan: 1,
      imgBg: '/pro-modal/themes.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#exclusive-themes`,
    },
    {
      title: t('proMode.cards.customBackground.title'),
      description: t('proMode.cards.customBackground.description'),
      colSpan: 1,
      imgBg: '/pro-modal/custom-background.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#custom-background-image`,
    },
    {
      title: t('proMode.cards.customFont.title'),
      description: t('proMode.cards.customFont.description'),
      colSpan: 1,
      imgBg: '/pro-modal/custom-fonts.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#custom-fonts`,
    },
    {
      title: t('proMode.tier.casual.discordRole'),
      description: t('proMode.cards.discordRole.description'),
      colSpan: 1,
      imgBg: '/pro-modal/discord-role.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#unique-discord-chat-role`,
    },
    {
      title: t('proMode.cards.customPresence.title'),
      description: t('dashboard.settings.general.customIdleStatus.description'),
      colSpan: 2,
      imgBg: '/pro-modal/custom-status.svg',
      learnMoreUrl: `${PRO_DOCS_URL}#custom-online-status`,
    },
  ] satisfies CardDef[]
}

export function getComparisonRows(t: TFunction) {
  return [
    {
      label: t('proMode.cards.multiAccount.title'),
      icon: TbUsers,
      tier: 'casual',
      freeValue: '1',
      casualValue: '3',
      gamerValue: '10',
    },
    {
      label: t('proMode.cards.multipleUnlockerGames.title'),
      icon: TbAward,
      tier: 'casual',
      freeValue: '1',
      casualValue: '3',
      gamerValue: '32',
    },
    { label: t('proMode.cards.adFree.title'), icon: TbAd, tier: 'casual' },
    {
      label: t('proMode.cards.gamesList.title'),
      icon: TbRefresh,
      tier: 'casual',
    },
    {
      label: t('proMode.cards.liveSupport.title'),
      icon: TbHeadset,
      tier: 'casual',
    },
    { label: t('proMode.cards.themes.title'), icon: TbPalette, tier: 'casual' },
    {
      label: t('proMode.cards.customBackground.title'),
      icon: TbPhoto,
      tier: 'casual',
    },
    {
      label: t('proMode.cards.customFont.title'),
      icon: TbTypography,
      tier: 'casual',
    },
    {
      label: t('proMode.tier.casual.discordRole'),
      icon: FaDiscord,
      tier: 'casual',
    },
    { label: t('proMode.tier.gamer.freeGames'), icon: TbGift, tier: 'gamer' },
    {
      label: t('proMode.cards.autoFarmCards.title'),
      icon: TbCards,
      tier: 'gamer',
    },
    {
      label: t('proMode.tier.gamer.sellDupes'),
      icon: TbCurrencyDollar,
      tier: 'gamer',
    },
    { label: t('proMode.cards.credentials.title'), icon: TbKey, tier: 'gamer' },
    {
      label: t('proMode.tier.gamer.autoIdleRotation'),
      icon: TbHourglassLow,
      tier: 'gamer',
    },
    {
      label: t('proMode.tier.gamer.importTimings'),
      icon: TbClock,
      tier: 'gamer',
    },
    { label: t('proMode.tier.gamer.craftAll'), icon: TbHammer, tier: 'gamer' },
    {
      label: t('proMode.cards.customPresence.title'),
      icon: TbUserCircle,
      tier: 'gamer',
    },
  ] satisfies ComparisonRowDef[]
}

export function getFaqItems(t: TFunction) {
  return [
    {
      q: t('proMode.faq.subscriptionNotActivated.q'),
      a: t('proMode.faq.subscriptionNotActivated.a'),
      icon: TbKey,
    },
    { q: t('proMode.faq.transferDevice.q'), a: t('proMode.faq.transferDevice.a'), icon: TbDevices },
    { q: t('proMode.faq.cancel.q'), a: t('proMode.faq.cancel.a'), icon: TbCalendarX },
    { q: t('proMode.faq.switchTier.q'), a: t('proMode.faq.switchTier.a'), icon: TbArrowsExchange },
    { q: t('proMode.faq.invoices.q'), a: t('proMode.faq.invoices.a'), icon: TbReceipt },
    { q: t('proMode.faq.refund.q'), a: t('proMode.faq.refund.a'), icon: TbReceiptRefund },
    { q: t('proMode.faq.chargeback.q'), a: t('proMode.faq.chargeback.a'), icon: TbAlertTriangle },
  ]
}
