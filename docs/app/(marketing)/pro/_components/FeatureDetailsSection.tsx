import type { Feature } from '@/app/(marketing)/pro/_components/data'
import { FaArrowRight } from 'react-icons/fa6'
import Link from 'next/link'
import { featureDetails } from '@/app/(marketing)/pro/_components/data'
import SectionHeading from '@/app/(marketing)/pro/_components/SectionHeading'
import { TIER_STYLES } from '@/app/(marketing)/pro/_components/TierCard'
import { StaggerGroup, StaggerItem } from '@/app/lib/animations'

const tierGroups = [
  { tier: 'casual' as const, name: 'Casual', summary: 'Included with both tiers.' },
  { tier: 'gamer' as const, name: 'Gamer', summary: 'Everything in Casual, plus these.' },
].map(group => ({ ...group, features: featureDetails.filter(f => f.tier === group.tier) }))

type TierGroup = (typeof tierGroups)[number]

// The name plate from the tier's own card (TierCard.tsx)
function TierPlate({ tier, name, summary }: TierGroup) {
  const style = TIER_STYLES[tier]

  return (
    <div
      className='mb-3.5 flex items-center gap-3.5 rounded-[20px] py-3 pl-3.5 pr-5'
      style={{ background: style.plate, color: style.plateText }}
    >
      <span
        aria-hidden
        className='grid h-11.5 w-10.5 shrink-0 place-items-center text-lg font-black text-white [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]'
        style={{ background: style.badge }}
      >
        {style.level}
      </span>
      <div>
        <h3 className='text-[22px] font-black leading-tight tracking-tight'>{name}</h3>
        <p className='text-[13px] font-semibold leading-snug opacity-80'>{summary}</p>
      </div>
    </div>
  )
}

function FeatureDetail({ feature: f }: { feature: Feature }) {
  return (
    // The id is what every "Learn more" badge links to, here and in the app. `feature-detail`
    // briefly lights up the one that was jumped to (globals.css).
    <div
      id={f.id}
      className='feature-detail relative isolate h-full scroll-mt-28 overflow-hidden rounded-[22px] bg-[#282058] pb-4.5 pl-3.5 pr-4.5 pt-3.5'
    >
      <div className='mb-2 flex items-center gap-3.5'>
        <span
          aria-hidden
          className='feature-detail__icon grid size-9 shrink-0 place-items-center rounded-[11px] bg-white/13 text-white'
        >
          <f.icon size={20} />
        </span>
        <h4 className='text-[16.5px] font-bold leading-snug text-white'>{f.title}</h4>
      </div>

      {/* Lines up with the title, past the icon, where there's room to */}
      <div className='pl-1 text-[14.5px] leading-relaxed text-[#cfcae8] sm:pl-12.5'>
        <p>{f.detail}</p>

        {f.cta && (
          <Link
            prefetch={false}
            href={f.cta.url}
            target='_blank'
            className='mt-2.5 inline-flex items-center gap-1.5 text-sm font-bold text-white duration-150 hover:gap-2'
          >
            {f.cta.label}
            <FaArrowRight className='h-3 w-3' />
          </Link>
        )}
      </div>
    </div>
  )
}

export default function FeatureDetailsSection() {
  return (
    <section id='feature-details' className='py-12 sm:py-16 relative scroll-mt-20'>
      <div className='landing-container'>
        <div className='max-w-5xl mx-auto'>
          <SectionHeading label='Every Feature, Explained' />

          <div className='space-y-11'>
            {tierGroups.map(group => (
              <div key={group.tier}>
                <TierPlate {...group} />

                <StaggerGroup className='grid grid-cols-1 gap-3.5 md:grid-cols-2'>
                  {group.features.map((f, i) => (
                    <StaggerItem
                      key={f.id}
                      // With an odd count the first one takes a full row, so the last isn't left
                      // alone on its own
                      className={
                        i === 0 && group.features.length % 2 === 1 ? 'md:col-span-2' : undefined
                      }
                    >
                      <FeatureDetail feature={f} />
                    </StaggerItem>
                  ))}
                </StaggerGroup>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
