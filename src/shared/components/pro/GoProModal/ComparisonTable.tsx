import type { ComparisonRowDef, PriceData } from './types'
import { useTranslation } from 'react-i18next'
import { FaArrowRight } from 'react-icons/fa6'
import { TbCheck } from 'react-icons/tb'
import { PRO_DOCS_URL } from './data'
import { openExternalLink } from '@/shared/utils/links'

const HEADER_CLASS =
  'relative flex flex-col items-center justify-center px-2 text-center text-[22px] font-black leading-tight'
const PRICE_CLASS = 'text-xs font-semibold opacity-75'
const CELL_CLASS = 'relative flex items-center justify-center text-lg font-extrabold'

// The mark for a tier's cell: its own amount for a quantity row, otherwise a tick or a dash
function Value({
  value,
  isIncluded,
  tickClass,
}: {
  value?: string
  isIncluded: boolean
  tickClass?: string
}) {
  if (value) return value
  if (!isIncluded) {
    return (
      <span role='img' aria-label='Not included' className='h-0.75 w-3 rounded-full bg-white/16' />
    )
  }
  return (
    <span
      role='img'
      aria-label='Included'
      className={`grid size-6.5 place-items-center rounded-full ${tickClass}`}
    >
      <TbCheck aria-hidden size={15} strokeWidth={3.4} />
    </span>
  )
}

function TierBadge({ level, color }: { level: number; color: string }) {
  return (
    <span
      aria-hidden
      className='mb-0.5 grid h-9.5 w-8.5 place-items-center bg-white text-[15px] font-black [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]'
      style={{ color }}
    >
      {level}
    </span>
  )
}

// Same colours as the tier cards, so each column reads as that card's
export function ComparisonTable({
  rows,
  priceData,
  isMostPopularShown,
}: {
  rows: ComparisonRowDef[]
  priceData: PriceData
  isMostPopularShown: boolean
}) {
  const { t } = useTranslation()

  return (
    <div className='relative mx-auto w-full max-w-214'>
      <div
        role='table'
        className='relative my-4.5 grid text-white grid-cols-[1fr_7rem_9.875rem_9.875rem] gap-x-2.5'
        style={{ gridTemplateRows: `6.5rem repeat(${rows.length}, minmax(2.9375rem, auto))` }}
      >
        {/* The panel and the two tier columns sit behind the cells. Every cell is placed by hand, as
            these already fill the grid and automatic placement would push the cells past them. */}
        <div
          className='col-span-full rounded-4xl bg-[#1d1840]'
          style={{ gridRow: `1 / span ${rows.length + 1}` }}
        />
        <div
          className='rounded-[26px] bg-linear-to-b from-[#2c57c0] to-[#17306f]'
          style={{ gridRow: `1 / span ${rows.length + 1}`, gridColumn: 3 }}
        />
        <div
          className='-my-4.5 rounded-[26px] bg-linear-to-b from-[#8a32b8] to-[#3a1168] shadow-[0_18px_40px_rgb(0_0_0/0.35)]'
          style={{ gridRow: `1 / span ${rows.length + 1}`, gridColumn: 4 }}
        />

        <div role='row' className='contents'>
          <div role='columnheader' aria-label='Feature' style={{ gridArea: '1 / 1' }} />
          <div
            role='columnheader'
            className={`${HEADER_CLASS} text-[#aaa5c8]`}
            style={{ gridArea: '1 / 2' }}
          >
            {t('dashboard.sidebar.tier.free')}
            <span className={PRICE_CLASS}>
              ${0}
              {t('proMode.tier.perMonth')}
            </span>
          </div>
          <div role='columnheader' className={HEADER_CLASS} style={{ gridArea: '1 / 3' }}>
            <TierBadge level={1} color='#2450c4' />
            {t('proMode.tier.casual.name')}
            <span className={PRICE_CLASS}>
              ${priceData.tierOne.price}
              {t('proMode.tier.perMonth')}
            </span>
          </div>
          <div role='columnheader' className={HEADER_CLASS} style={{ gridArea: '1 / 4' }}>
            {isMostPopularShown && (
              <span className='absolute -top-7.5 whitespace-nowrap rounded-full bg-[#ffcf4d] px-2.5 py-1 text-[11px] font-extrabold text-[#3d1a00] shadow-[0_3px_8px_rgb(0_0_0/0.25)]'>
                {t('proMode.tier.mostPopular')}
              </span>
            )}
            <TierBadge level={2} color='#8a2fb8' />
            {t('proMode.tier.gamer.name')}
            <span className={PRICE_CLASS}>
              ${priceData.tierTwo.price}
              {t('proMode.tier.perMonth')}
            </span>
          </div>
        </div>

        {rows.map((row, i) => (
          <div role='row' className='contents' key={row.label}>
            <div
              role='rowheader'
              className='relative ml-5.5 -mr-2.5 flex items-center gap-3 border-t border-white/7 py-2.5 pr-3 text-[14.5px] font-semibold leading-snug text-white'
              style={{ gridArea: `${i + 2} / 1` }}
            >
              <span
                aria-hidden
                className='grid size-7.5 rounded-[9px] shrink-0 place-items-center bg-white/13'
              >
                <row.icon size={18} />
              </span>
              {row.label}
            </div>
            <div
              role='cell'
              className={`${CELL_CLASS} border-t border-white/7 text-[#aaa5c8]`}
              style={{ gridArea: `${i + 2} / 2` }}
            >
              <Value value={row.freeValue} isIncluded={false} />
            </div>
            <div role='cell' className={CELL_CLASS} style={{ gridArea: `${i + 2} / 3` }}>
              <Value
                value={row.casualValue}
                isIncluded={row.tier === 'casual'}
                tickClass='bg-white/16'
              />
            </div>
            <div role='cell' className={CELL_CLASS} style={{ gridArea: `${i + 2} / 4` }}>
              <Value value={row.gamerValue} isIncluded tickClass='bg-white text-[#7a2aa6]' />
            </div>
          </div>
        ))}
      </div>

      <div className='mt-9 flex justify-center'>
        <button
          className='flex cursor-pointer items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-sm font-bold text-white outline-none duration-150 hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-focus'
          type='button'
          onClick={() => openExternalLink(`${PRO_DOCS_URL}#feature-details`)}
        >
          {t('proMode.comparisonTable.learnMoreFeatures')}
          <FaArrowRight className='h-3 w-3' />
        </button>
      </div>
    </div>
  )
}
