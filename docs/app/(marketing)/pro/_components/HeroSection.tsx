'use client'

import type { ProPriceData } from '@/app/(marketing)/pro/_components/data'
import { FaArrowDown } from 'react-icons/fa6'
import Image from 'next/image'
import { HeroGlow } from '@/app/(marketing)/pro/_components/NightSky'

interface HeroSectionProps {
  priceData: ProPriceData
}

export default function HeroSection({ priceData }: HeroSectionProps) {
  return (
    <section className='relative pb-16 pt-24 sm:pb-20 sm:pt-28'>
      <div className='landing-container relative'>
        <div className='page-enter relative mx-auto text-center'>
          <HeroGlow />
          {/* "PRO" with each letter a window into a game, same as the app's GoProModal */}
          <Image
            src='/pro-modal/pro-letters.svg'
            alt='Steam Game Idler PRO'
            width={1070}
            height={470}
            priority
            className='mx-auto mb-3 h-auto w-full max-w-200'
          />

          <h1 className='mb-4 text-4xl font-black leading-none tracking-tighter text-text-primary sm:text-5xl md:text-6xl'>
            Unlock more features
          </h1>

          <p className='text-text-muted max-w-xl mx-auto leading-relaxed mb-8'>
            SGI&apos;s core features are <span className='font-black text-text-primary'>free</span>,
            and <span className='font-black text-text-primary'>always will be</span>. PRO exists
            purely for users who wish to support the ongoing development of SGI — the extra features
            are our way of saying <span className='font-black text-text-primary'>thank you</span>{' '}
            for your support.
          </p>

          <a
            href='#tiers'
            onClick={e => {
              e.preventDefault()
              document.getElementById('tiers')?.scrollIntoView({ behavior: 'smooth' })
            }}
            className='inline-flex items-center gap-2.5 px-7 py-3 rounded-full bg-white text-black font-extrabold cursor-pointer transition-transform duration-150 hover:scale-105'
          >
            View PRO Tiers
            <FaArrowDown className='w-3 h-3' />
          </a>

          <p className='text-xs text-text-muted mt-4'>
            Starting at ${priceData.tierOne.price}/month &middot; Cancel anytime
          </p>
        </div>
      </div>
    </section>
  )
}
