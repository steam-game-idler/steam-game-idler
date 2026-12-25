'use client'

import type { Ref } from 'react'
import type { FeatureId } from '../features'

// Real screenshots - shown only if WebGL is unavailable, so the showcase never has a hole. (Not
// shown while three.js loads: flashing a big static UI shot before the live one looked broken.)
// Positioned by Showcase.tsx on the same frame the 3D window would occupy. All 1440x900 from public/,
// smaller copies of the README's, except the Achievement Manager's: it's on the CDN and still shows the
// UI from before the redesign.
const GAMES_SHOT = '/landing/sgi-games.webp'
const ACHIEVEMENT_MANAGER_SHOT = 'https://cdn-steamgameidler.com/achievement-manager.webp'
const SHOTS: Record<FeatureId | 'hero', string> = {
  'hero': GAMES_SHOT,
  'games': GAMES_SHOT,
  'card-farming': '/landing/sgi-card-farming.webp',
  'achievement-unlocker': '/landing/sgi-achievement-unlocker.webp',
  'achievement-manager': ACHIEVEMENT_MANAGER_SHOT,
  'playtime': '/landing/sgi-idling.webp',
  'inventory': '/landing/sgi-inventory-manager.webp',
  'free-games': GAMES_SHOT,
}

// Describes what each screenshot actually shows (several features share one), for image search.
// The wrapper stays aria-hidden: the live 3D window is the same content, so screen readers would
// otherwise hear it twice.
const SHOT_ALT: Record<string, string> = {
  [GAMES_SHOT]: "Steam Game Idler's Games page listing a Steam library of 1,019 games",
  '/landing/sgi-card-farming.webp':
    'Card Farming running in Steam Game Idler, with 177 trading cards still to drop',
  '/landing/sgi-achievement-unlocker.webp':
    'Achievement Unlocker running in Steam Game Idler, counting down to the next achievement',
  [ACHIEVEMENT_MANAGER_SHOT]:
    'Achievement Manager in Steam Game Idler, with an Unlock button for every achievement in a game',
  '/landing/sgi-idling.webp': 'Steam Game Idler boosting playtime hours on 9 games at once',
  '/landing/sgi-inventory-manager.webp':
    'Inventory Manager in Steam Game Idler, with prices to list Steam trading cards on the Community Market',
}

interface FallbackShotProps {
  ref?: Ref<HTMLDivElement>
  visible: boolean
  /** per-feature screenshot once docked without WebGL; null = the hero shot */
  featureId: FeatureId | null
}

export default function FallbackShot({ ref, visible, featureId }: FallbackShotProps) {
  const key = featureId ?? 'hero'
  return (
    <div
      ref={ref}
      className={`fallback-shot absolute pointer-events-none transition-opacity duration-700 ${visible ? 'opacity-100' : 'opacity-0'}`}
      aria-hidden='true'
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={key}
        src={SHOTS[key]}
        alt={SHOT_ALT[SHOTS[key]]}
        width={SHOTS[key] === ACHIEVEMENT_MANAGER_SHOT ? 1600 : 1440}
        height={SHOTS[key] === ACHIEVEMENT_MANAGER_SHOT ? 860 : 900}
        className='w-full h-auto block fallback-shot__img'
        loading='eager'
      />
    </div>
  )
}
