import type { ComparisonRow } from '@/app/(marketing)/pro/_components/data'
import { TbCheck } from 'react-icons/tb'

interface ComparisonTableProps {
  rows: ComparisonRow[]
  casualPrice: string
  gamerPrice: string
}

const HEADER_CLASS =
  'relative flex flex-col items-center justify-center text-center text-sm font-black leading-tight sm:text-[22px]'
const PRICE_CLASS = 'text-[10px] font-semibold opacity-75 sm:text-xs'
const CELL_CLASS = 'relative flex items-center justify-center text-base font-extrabold sm:text-lg'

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

// Same design as the app's src/shared/components/pro/GoProModal/ComparisonTable.tsx, with narrower
// columns on phones
export default function ComparisonTable({ rows, casualPrice, gamerPrice }: ComparisonTableProps) {
  return (
    <div className='relative w-full'>
      <div
        role='table'
        className='relative my-4.5 grid text-white grid-cols-[1fr_3.25rem_4rem_4rem] gap-x-1 sm:grid-cols-[1fr_6rem_9rem_9rem] sm:gap-x-2.5'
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
            Free
            <span className={PRICE_CLASS}>$0/month</span>
          </div>
          <div role='columnheader' className={HEADER_CLASS} style={{ gridArea: '1 / 3' }}>
            <TierBadge level={1} color='#2450c4' />
            Casual
            <span className={PRICE_CLASS}>
              ${casualPrice}
              /month
            </span>
          </div>
          <div role='columnheader' className={HEADER_CLASS} style={{ gridArea: '1 / 4' }}>
            <span className='absolute -top-7 whitespace-nowrap rounded-full bg-[#ffcf4d] px-1.5 py-0.5 text-[9px] sm:-top-7.5 sm:px-2.5 sm:py-1 sm:text-[11px] font-extrabold text-[#3d1a00] shadow-[0_3px_8px_rgb(0_0_0/0.25)]'>
              Most Popular
            </span>
            <TierBadge level={2} color='#8a2fb8' />
            Gamer
            <span className={PRICE_CLASS}>
              ${gamerPrice}
              /month
            </span>
          </div>
        </div>

        {rows.map((row, i) => (
          <div role='row' className='contents' key={row.label}>
            <div
              role='rowheader'
              className='relative -mr-1 ml-3 flex items-center gap-2 border-t border-white/7 py-2.5 pr-1 text-xs font-semibold leading-snug text-white sm:-mr-2.5 sm:ml-5.5 sm:gap-3 sm:pr-3 sm:text-[14.5px]'
              style={{ gridArea: `${i + 2} / 1` }}
            >
              <span
                aria-hidden
                className='grid size-6 rounded-[7px] sm:size-7.5 sm:rounded-[9px] shrink-0 place-items-center bg-white/13'
              >
                <row.icon className='size-3.5 sm:size-4.5' />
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
    </div>
  )
}
