import type { Feature } from '@/app/(marketing)/pro/_components/data'
import { allFeatures, featureDetails } from '@/app/(marketing)/pro/_components/data'
import FeatureCard from '@/app/(marketing)/pro/_components/FeatureCard'
import LearnMoreLink from '@/app/(marketing)/pro/_components/LearnMoreLink'
import SectionHeading from '@/app/(marketing)/pro/_components/SectionHeading'
import { StaggerGroup, StaggerItem } from '@/app/lib/animations'

const bentoFeatures = allFeatures.filter(f => f.imgBg)
const lastBentoFeature = bentoFeatures[bentoFeatures.length - 1]
// Taken from `featureDetails` for its comparison-table order, which the app's modal uses here too
const otherFeatures = featureDetails.filter(f => !f.imgBg)

function BasicFeatureCard({ feature }: { feature: Feature }) {
  return (
    <div className='flex h-full flex-col rounded-3xl bg-[#131313] p-4 text-white'>
      <p className='font-black mb-1.5'>{feature.title}</p>
      <p className='flex-1 text-sm leading-relaxed text-white/60'>{feature.description}</p>
      <LearnMoreLink feature={feature} className='bg-white/10 hover:bg-white/20' />
    </div>
  )
}

export default function FeaturesSection() {
  return (
    <section className='py-12 sm:py-16 relative'>
      <div className='landing-container'>
        <div className='max-w-5xl mx-auto'>
          <SectionHeading label='Features' />

          <StaggerGroup className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch'>
            {bentoFeatures.map(f => (
              <StaggerItem
                key={f.title}
                // 9 cards is even at 3-up (`lg`+) and at 1-up (below `sm`), but odd at 2-up
                // (`sm` to `lg`), leaving a single dangling card on its own row - drop the last
                // card in that range so the 2-up grid always fills full rows. Mirrors
                // src/shared/components/pro/GoProModal/index.tsx's identical fix.
                className={`h-full ${f === lastBentoFeature ? 'sm:max-lg:hidden' : ''}`}
              >
                <FeatureCard feature={f} />
              </StaggerItem>
            ))}
          </StaggerGroup>

          <StaggerGroup className='mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6'>
            {/* The image card the 2-up grid above drops, listed here at that width instead */}
            <StaggerItem className='hidden sm:max-lg:block sm:col-span-2'>
              <BasicFeatureCard feature={lastBentoFeature} />
            </StaggerItem>
            {otherFeatures.map(f => (
              <StaggerItem key={f.id}>
                <BasicFeatureCard feature={f} />
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </div>
    </section>
  )
}
