import type { Feature } from '@/app/(marketing)/pro/_components/data'
import { FaArrowRight } from 'react-icons/fa6'
import Link from 'next/link'
import { featureDetails } from '@/app/(marketing)/pro/_components/data'
import SectionHeading from '@/app/(marketing)/pro/_components/SectionHeading'
import { StaggerGroup, StaggerItem } from '@/app/lib/animations'

const tierGroups = [
  {
    tier: 'casual',
    name: 'Casual',
    summary: 'Included with both tiers.',
    color: '#3b82f6',
    iconColor: '#3b82f6',
    iconBackground: 'rgba(59, 130, 246, 0.12)',
  },
  {
    tier: 'gamer',
    name: 'Gamer',
    summary: 'Everything in Casual, plus these.',
    color: '#a78bfa',
    iconColor: '#d6a8ff',
    iconBackground: 'linear-gradient(135deg, rgba(138,96,255,0.20), rgba(171,38,211,0.14))',
  },
].map(group => ({ ...group, features: featureDetails.filter(f => f.tier === group.tier) }))

type TierGroup = (typeof tierGroups)[number]

function FeatureDetail({ feature: f, group }: { feature: Feature; group: TierGroup }) {
  return (
    // The id is what every "Learn more" badge links to, here and in the app. `feature-detail`
    // briefly lights up the one that was jumped to (globals.css).
    <div
      id={f.id}
      className='feature-detail flex h-full flex-col rounded-3xl border border-white/5 bg-[#101013] p-5 scroll-mt-28'
    >
      <div className='mb-3 flex items-center gap-3'>
        <div
          className='flex h-9 w-9 shrink-0 items-center justify-center rounded-xl'
          style={{ background: group.iconBackground }}
        >
          <f.icon size={18} style={{ color: group.iconColor }} />
        </div>
        <h4 className='font-black leading-snug text-white'>{f.title}</h4>
      </div>

      <p className='text-sm leading-relaxed text-white/60'>{f.detail}</p>

      {f.cta && (
        <Link
          prefetch={false}
          href={f.cta.url}
          target='_blank'
          className='mt-3 inline-flex items-center gap-1.5 self-start text-sm font-bold duration-150 hover:gap-2'
          style={{ color: group.iconColor }}
        >
          {f.cta.label}
          <FaArrowRight className='h-3 w-3' />
        </Link>
      )}
    </div>
  )
}

export default function FeatureDetailsSection() {
  return (
    <section id='feature-details' className='py-12 sm:py-16 relative scroll-mt-20'>
      <div className='landing-container'>
        <div className='max-w-5xl mx-auto'>
          <SectionHeading label='Every Feature, Explained' />

          <div className='space-y-14'>
            {tierGroups.map(group => (
              <div key={group.tier} className='grid gap-6 lg:grid-cols-[11rem_1fr] lg:gap-10'>
                {/* Stays beside its features while they scroll past */}
                <div className='lg:sticky lg:top-28 lg:self-start'>
                  <h3 className='text-2xl font-black uppercase' style={{ color: group.color }}>
                    {group.name}
                  </h3>
                  <p className='mt-1 text-sm leading-relaxed text-white/60'>{group.summary}</p>
                </div>

                <StaggerGroup className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                  {group.features.map((f, i) => (
                    <StaggerItem
                      key={f.id}
                      // With an odd count the first one takes a full row, so the last isn't left
                      // alone on its own
                      className={
                        i === 0 && group.features.length % 2 === 1 ? 'sm:col-span-2' : undefined
                      }
                    >
                      <FeatureDetail feature={f} group={group} />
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
