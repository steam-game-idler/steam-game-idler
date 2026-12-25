const DURATION_MS = 850

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const clamp = (value: number) => Math.min(1, Math.max(0, value))

function getScroller(element: HTMLElement) {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return node
  }
  return document.documentElement
}

// Everything on screen that comes after the grid, at any level up to the scroller
function getContentBelow(grid: HTMLElement, scroller: HTMLElement) {
  const below: HTMLElement[] = []
  for (let node: HTMLElement | null = grid; node && node !== scroller; node = node.parentElement) {
    for (let next = node.nextElementSibling; next; next = next.nextElementSibling) {
      if (!(next instanceof HTMLElement)) continue
      const { top, bottom } = next.getBoundingClientRect()
      const { position } = getComputedStyle(next)
      if (top < window.innerHeight && bottom > 0 && !/fixed|absolute/.test(position)) {
        below.push(next)
      }
    }
  }
  return below
}

/**
 * Folds away every card after the first `keepCount`, last to first. Whatever is below the grid (the
 * button that was just clicked included) holds still on screen while the cards slide down into it,
 * each fading out as it gets there.
 *
 * Scrolling, clipping and fading all follow one progress value so they can't drift apart, and
 * nothing changes size until `commit` removes the cards at the end, in the frame where that no longer
 * moves anything. Resizing the modal on every frame instead would redraw its whole
 * background each time.
 */
export async function collapseCards(grid: HTMLElement, keepCount: number, commit: () => void) {
  const scroller = getScroller(grid)
  const cards = [...grid.children] as HTMLElement[]
  const leaving = cards.slice(keepCount)
  const gridRect = grid.getBoundingClientRect()
  const distance = gridRect.bottom - cards[keepCount - 1].getBoundingClientRect().bottom
  const startScroll = scroller.scrollTop
  const below = getContentBelow(grid, scroller)
  const boxes = leaving.map(card => {
    const rect = card.getBoundingClientRect()
    return {
      top: rect.top - gridRect.top,
      height: rect.height,
      // 0 at the grid's left edge, up to 1 at its right
      column: (rect.right - gridRect.left) / gridRect.width,
    }
  })
  // `instant` because a page-wide `scroll-behavior: smooth` would lag behind every step
  const scrollBack = (by: number) =>
    scroller.scrollTo({ top: Math.max(0, startScroll - by), behavior: 'instant' })

  const isMotionReduced =
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    Boolean(grid.closest('.force-reduced-motion'))

  // A transition of their own (a hover style, say) would make these trail behind the scroll
  for (const element of below) element.style.transition = 'none'

  if (!isMotionReduced) {
    await new Promise<void>(resolve => {
      const startTime = performance.now()
      const step = (now: number) => {
        const progress = clamp((now - startTime) / DURATION_MS)
        if (progress === 1 || !grid.isConnected) {
          resolve()
          return
        }

        // Whole pixels, like scroll positions, or what holds still would jitter by the difference
        const folded = Math.round(easeInOut(progress) * distance)
        const edge = gridRect.height - folded
        grid.style.clipPath = `inset(0 0 ${folded}px 0)`
        for (const element of below) element.style.translate = `0 ${-folded}px`
        leaving.forEach((card, i) => {
          const { top, height, column } = boxes[i]
          // How much of the card is still above the edge. Cards further right start going first.
          const visible = (edge - top) / height - column * 0.35
          // `important`, or the card's finished entrance animation would win
          card.style.setProperty('opacity', String(clamp(visible / 0.55)), 'important')
        })
        scrollBack(folded)
        requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    })
  }

  if (!grid.isConnected) return
  commit()
  grid.style.clipPath = ''
  for (const element of below) element.style.translate = ''
  for (const card of leaving) card.style.removeProperty('opacity')
  scrollBack(distance)
  // Reading a size applies the reset above first, so it isn't animated once transitions are back
  void grid.offsetHeight
  for (const element of below) element.style.transition = ''
}
