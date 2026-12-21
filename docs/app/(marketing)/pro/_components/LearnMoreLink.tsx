import type { Feature } from '@/app/(marketing)/pro/_components/data'
import { FaArrowRight } from 'react-icons/fa6'

interface LearnMoreLinkProps {
  feature: Feature
  // The fill comes from the caller, since image cards and plain dark cards need different ones
  className: string
}

// Jumps to the feature's entry in FeatureDetailsSection (smooth scroll and highlight in globals.css). Same badge as the app's
// src/shared/components/pro/GoProModal/LearnMoreButton.tsx, which links to that entry too.
export default function LearnMoreLink({ feature: f, className }: LearnMoreLinkProps) {
  return (
    <a
      href={`#${f.id}`}
      aria-label={`Learn more about ${f.title}`}
      className={`mt-3 flex cursor-pointer items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-white duration-150 ${className}`}
    >
      Learn more
      <FaArrowRight className='h-2.5 w-2.5' />
    </a>
  )
}
