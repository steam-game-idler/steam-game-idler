import type { Feature } from '@/app/(marketing)/pro/_components/data'
import Image from 'next/image'
import LearnMoreLink from '@/app/(marketing)/pro/_components/LearnMoreLink'

interface FeatureCardProps {
  feature: Feature
  className?: string
}

export default function FeatureCard({ feature: f, className = '' }: FeatureCardProps) {
  return (
    <div
      className={`relative rounded-3xl overflow-hidden h-full min-h-95 ${className}`}
      style={{ background: '#131313' }}
    >
      {f.imgBg && <Image src={f.imgBg} alt='' fill className='object-cover opacity-80' />}

      {/* Both colours explicit: inheriting the page colour made light-text cards near-black when
          the visitor's OS is in light mode (Fumadocs follows the system theme). */}
      <div
        className={`relative z-10 p-4 flex flex-col h-full ${f.darkText ? 'text-black' : 'text-white'}`}
      >
        <p className='text-xl font-black mb-1.5'>{f.title}</p>
        <p className='text-sm font-semibold leading-relaxed flex-1'>{f.description}</p>

        <LearnMoreLink feature={f} className='bg-black/30 backdrop-blur-sm hover:bg-black/50' />
      </div>
    </div>
  )
}
