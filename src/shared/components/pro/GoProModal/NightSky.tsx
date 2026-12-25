import { useEffect, useRef } from 'react'
import Image from 'next/image'

// Stars that slowly brighten and fade in place. Spread down the whole page, mostly in the margins, with
// uneven timings so they never pulse together.
const TWINKLES = [
  { left: '7%', top: '2.5%', size: 22, delay: 0, duration: 5 },
  { left: '91%', top: '4%', size: 26, delay: 1.7, duration: 6.5 },
  { left: '16%', top: '8.5%', size: 18, delay: 3.1, duration: 5.5 },
  { left: '82%', top: '10%', size: 20, delay: 0.9, duration: 7 },
  { left: '4%', top: '15%', size: 26, delay: 2.3, duration: 6 },
  { left: '94%', top: '19%', size: 20, delay: 4.2, duration: 5 },
  { left: '9%', top: '25%', size: 20, delay: 1.2, duration: 6.5 },
  { left: '92%', top: '30%', size: 24, delay: 3.6, duration: 5.5 },
  { left: '5%', top: '36%', size: 22, delay: 0.5, duration: 7 },
  { left: '71%', top: '38.5%', size: 18, delay: 2.8, duration: 6 },
  { left: '95%', top: '43%', size: 20, delay: 1.5, duration: 5 },
  { left: '8%', top: '48%', size: 26, delay: 4, duration: 6.5 },
  { left: '91%', top: '55%', size: 22, delay: 0.2, duration: 5.5 },
  { left: '24%', top: '59.5%', size: 18, delay: 2, duration: 7 },
  { left: '93%', top: '65%', size: 26, delay: 3.3, duration: 6 },
  { left: '6%', top: '72%', size: 20, delay: 1, duration: 5 },
  { left: '90%', top: '77%', size: 20, delay: 2.6, duration: 6.5 },
  { left: '10%', top: '82%', size: 24, delay: 3.9, duration: 5.5 },
]

/**
 * The illustrated night behind the whole page: black at the top, getting lighter on the way down to a
 * landscape that fades back to black at the bottom. Goes first inside a `relative isolate` wrapper, which needs bottom padding to leave the
 * landscape in view.
 */
export function NightSky({ hasStars = true }: { hasStars?: boolean }) {
  const skyRef = useRef<HTMLDivElement>(null)

  // The sky can't reach under the scrollbar, so the scroller paints a copy of it there, which needs
  // this one's height (see `.pro-scroller` in globals.css).
  useEffect(() => {
    const sky = skyRef.current
    const scroller = sky?.closest<HTMLElement>('.pro-scroller')
    if (!sky || !scroller) return
    const observer = new ResizeObserver(() =>
      scroller.style.setProperty('--pro-sky-height', `${sky.offsetHeight}px`),
    )
    observer.observe(sky)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={skyRef}
      className='pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[linear-gradient(#000_64px,#0d0b1a_1100px,#110e22_30%,#17123a_75%,#221a52)]'
    >
      {/* Off on older WebKitGTK, which struggles to repaint a full-page pattern while scrolling */}
      {hasStars && (
        <div className='absolute inset-0 bg-[url(/pro-modal/sky-stars.svg)] bg-size-[700px] bg-position-[50%_0]' />
      )}
      {/* A third as tall as it's drawn wide, the artwork's own shape */}
      <div className='absolute inset-x-0 bottom-0 h-[max(33.4vw,500px)] bg-[url(/pro-modal/sky-landscape.svg)] bg-size-[max(100%,1500px)_auto] bg-bottom bg-no-repeat' />
      <div className='absolute inset-x-0 bottom-0 h-40 bg-linear-to-b from-transparent to-black' />
      {TWINKLES.map(({ left, top, size, delay, duration }) => (
        <div
          key={top}
          className='pro-twinkle absolute bg-[url(/pro-modal/sky-twinkle.svg)] bg-contain'
          style={{
            left,
            top,
            width: size,
            height: size,
            animationDelay: `${delay}s`,
            animationDuration: `${duration}s`,
          }}
        />
      ))}
    </div>
  )
}

// Beside a section rather than part of NightSky, so they keep their place next to it as "Show more"
// changes the height above. Only where there's room next to the content.
export const Planet = () => (
  <Image
    alt=''
    className='pointer-events-none absolute left-[calc(50%+29rem)] top-96 -z-10 max-xl:hidden'
    height={139}
    src='/pro-modal/sky-planet.svg'
    width={170}
  />
)

export const Moon = () => (
  <Image
    alt=''
    className='pointer-events-none absolute right-[calc(50%+29.5rem)] top-80 -z-10 max-xl:hidden'
    height={130}
    src='/pro-modal/sky-moon.svg'
    width={130}
  />
)

/** Behind the hero's PRO letters. Not part of their image, whose edges would cut it off. */
export const HeroGlow = () => (
  <div className='pointer-events-none absolute left-1/2 top-0 -z-10 h-160 w-300 max-w-full -translate-x-1/2 -translate-y-24 bg-[radial-gradient(closest-side,rgb(217_107_200/0.26),rgb(217_107_200/0.17)_28%,rgb(190_95_200/0.08)_55%,rgb(170_90_200/0.025)_78%,transparent)]' />
)
