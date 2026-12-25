import type { ElementType, ReactNode } from 'react'
import { useId } from 'react'
import { FaChevronDown } from 'react-icons/fa6'
import { cn } from '@heroui/react'

const VARIANTS = {
  // The Go Pro modal's fixed dark look, which stays the same under every theme
  pro: {
    card: 'relative isolate rounded-[22px] bg-[#282058] hover:bg-[#30276a]',
    header: 'gap-3.5 rounded-[22px] py-3.5 pl-3.5 pr-4.5',
    question: 'flex-1 text-[16.5px] font-bold leading-snug text-white',
    chevron: 'text-[#b1abd6]',
    chevronSize: 15,
    // Lines up with the question, past its icon
    answer: 'pb-5 pl-16 pr-14 text-[15px] leading-relaxed text-[#e6dcfa]',
  },
  // Settings > Help: the theme's own card colours and the settings area's smaller type
  settings: {
    card: 'rounded-xl bg-surface hover:bg-surface-hover',
    header: 'gap-3 px-4 py-3',
    question: 'text-sm font-semibold text-foreground',
    chevron: 'text-muted',
    chevronSize: 12,
    answer: 'px-4 pb-4 text-sm leading-relaxed text-muted',
  },
}

// One expandable question. The expand/collapse is a pure-CSS grid-rows transition (`.faq-panel`, see
// globals.css), which needs no JS-measured height. Only the question toggles it, so text in an open
// answer can be selected and its links clicked without closing it.
export function FAQItem({
  q,
  a,
  icon: Icon,
  footer,
  isOpen,
  onToggle,
  variant = 'pro',
}: {
  q: string
  a: string
  // `pro` only: a tile before the question, like the tier cards' lists
  icon?: ElementType
  footer?: ReactNode
  isOpen: boolean
  onToggle: () => void
  variant?: keyof typeof VARIANTS
}) {
  const panelId = useId()
  const styles = VARIANTS[variant]

  return (
    <div className={cn('overflow-hidden duration-150', styles.card)}>
      {/* The open card's fill. Its own layer, since a gradient can fade in but not transition. */}
      {variant === 'pro' && (
        <div
          className={cn(
            'absolute inset-0 -z-10 bg-linear-[120deg,#6b30b0,#40208a] transition-opacity duration-250',
            !isOpen && 'opacity-0',
          )}
        />
      )}
      <button
        aria-controls={panelId}
        aria-expanded={isOpen}
        className={cn(
          'flex w-full cursor-pointer items-center justify-between text-left outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset',
          styles.header,
        )}
        type='button'
        onClick={onToggle}
      >
        {Icon && (
          <span
            aria-hidden
            className={cn(
              'grid size-9 shrink-0 place-items-center rounded-[11px] duration-250',
              isOpen ? 'bg-white text-[#6b30b0]' : 'bg-white/13 text-white',
            )}
          >
            <Icon size={20} />
          </span>
        )}
        <span className={styles.question}>{q}</span>
        <FaChevronDown
          className={cn('faq-chevron shrink-0', styles.chevron, isOpen && 'is-open')}
          size={styles.chevronSize}
        />
      </button>

      {/* `inert` while closed: the panel only collapses visually, so a link inside it could
          otherwise still take keyboard focus. */}
      <div className={cn('faq-panel', isOpen && 'is-open')} id={panelId} inert={!isOpen}>
        <div>
          {/* `pre-line` so an answer's line breaks show, which is how its lists are written */}
          <div className={cn('whitespace-pre-line', styles.answer)}>
            {a}
            {footer}
          </div>
        </div>
      </div>
    </div>
  )
}
