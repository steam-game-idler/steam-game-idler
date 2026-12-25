import type { ProPriceData } from '@/app/(marketing)/pro/_components/data'
import ComparisonTable from '@/app/(marketing)/pro/_components/ComparisonTable'
import { comparisonRows } from '@/app/(marketing)/pro/_components/data'
import { Moon } from '@/app/(marketing)/pro/_components/NightSky'
import SectionHeading from '@/app/(marketing)/pro/_components/SectionHeading'
import { FadeIn } from '@/app/lib/animations'

interface ComparisonSectionProps {
  priceData: ProPriceData
}

export default function ComparisonSection({ priceData }: ComparisonSectionProps) {
  return (
    <section id='compare' className='py-12 sm:py-16 relative scroll-mt-20'>
      <Moon />
      <div className='landing-container'>
        <div className='max-w-3xl mx-auto'>
          <SectionHeading label='Compare Tiers' />

          <FadeIn delay={0.1}>
            <ComparisonTable
              rows={comparisonRows}
              casualPrice={priceData.tierOne.price}
              gamerPrice={priceData.tierTwo.price}
            />
          </FadeIn>
        </div>
      </div>
    </section>
  )
}
