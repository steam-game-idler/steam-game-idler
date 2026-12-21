'use client'

import { useEffect } from 'react'

// Phones only: Tailwind's `md` breakpoint, below which the docs show their phone navbar.
const PHONE_QUERY = '(max-width: 767px)'
// How far the reader has to scroll against the bar's current state before it flips, so a jittery
// thumb or a small bounce doesn't flicker it.
const FLIP_DISTANCE = 12
// Near the top of the page the bar always shows.
const ALWAYS_SHOWN_BELOW = 64
// The attribute globals.css keys the slide off (see "Phone nav hide-on-scroll" there).
const HIDDEN_ATTR = 'data-docs-nav-hidden'

/**
 * Hides the site's nav bar on docs pages while the reader scrolls down, and brings it back as
 * soon as they scroll up - phones only. Sets an attribute on <html> that globals.css turns into a
 * slide; removed again when the docs unmount or the window grows past the phone breakpoint.
 */
export function useHideNavOnScroll() {
  useEffect(() => {
    const root = document.documentElement
    const phone = window.matchMedia(PHONE_QUERY)
    let hidden = false
    // The scroll position where the reader last turned around (or the bar last flipped). Flips
    // happen once they've moved FLIP_DISTANCE away from it against the bar's current state.
    let anchor = window.scrollY
    let frame = 0

    const setHidden = (next: boolean) => {
      if (next === hidden) return
      hidden = next
      root.toggleAttribute(HIDDEN_ATTR, next)
    }

    const update = () => {
      frame = 0
      const y = window.scrollY
      if (y <= ALWAYS_SHOWN_BELOW) {
        setHidden(false)
        anchor = y
        return
      }
      if (hidden) {
        // still going down: keep the anchor at the lowest point; coming back up: show once far enough
        if (y > anchor) anchor = y
        else if (anchor - y > FLIP_DISTANCE) {
          setHidden(false)
          anchor = y
        }
      } else if (y < anchor) {
        anchor = y
      } else if (y - anchor > FLIP_DISTANCE) {
        setHidden(true)
        anchor = y
      }
    }

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }

    const attach = () => {
      if (phone.matches) {
        anchor = window.scrollY
        window.addEventListener('scroll', onScroll, { passive: true })
      } else {
        window.removeEventListener('scroll', onScroll)
        setHidden(false)
      }
    }

    attach()
    phone.addEventListener('change', attach)
    return () => {
      phone.removeEventListener('change', attach)
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
      root.removeAttribute(HIDDEN_ATTR)
    }
  }, [])
}
