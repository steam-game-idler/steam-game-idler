import { useId } from 'react'
import { FaChevronDown } from 'react-icons/fa6'
import { AnimatePresence, motion } from 'motion/react'

interface FAQItemProps {
  q: string
  a: string
  icon: React.ElementType
  isOpen: boolean
  onToggle: () => void
}

// Same design as the `pro` variant of the app's src/shared/components/FAQItem.tsx
export default function FAQItem({ q, a, icon: Icon, isOpen, onToggle }: FAQItemProps) {
  const panelId = useId()

  return (
    <div className='relative isolate overflow-hidden rounded-[22px] bg-[#282058] transition-colors duration-150 hover:bg-[#30276a]'>
      {/* The open card's fill. Its own layer, since a gradient can fade in but not transition. */}
      <div
        className={`absolute inset-0 -z-10 bg-linear-[120deg,#6b30b0,#40208a] transition-opacity duration-250 ${isOpen ? '' : 'opacity-0'}`}
      />

      <button
        type='button'
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
        className='flex w-full cursor-pointer items-center gap-3.5 rounded-[22px] py-3.5 pl-3.5 pr-4.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60'
      >
        <span
          aria-hidden
          className={`grid size-9 shrink-0 place-items-center rounded-[11px] transition-colors duration-250 ${isOpen ? 'bg-white text-[#6b30b0]' : 'bg-white/13 text-white'}`}
        >
          <Icon size={20} />
        </span>
        <span className='flex-1 text-[15px] font-bold leading-snug text-white sm:text-[16.5px]'>
          {q}
        </span>
        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.25 }}
          className='shrink-0 text-[#b1abd6]'
        >
          <FaChevronDown aria-hidden className='size-3.75' />
        </motion.span>
      </button>

      <div id={panelId}>
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.28, ease: 'easeInOut' }}
              className='overflow-hidden'
            >
              <p className='pb-5 pl-4 pr-4 text-[15px] leading-relaxed text-[#e6dcfa] wrap-anywhere sm:pl-16 sm:pr-14'>
                {a}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
