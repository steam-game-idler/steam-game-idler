import { useTranslation } from 'react-i18next'
import { FaArrowRight } from 'react-icons/fa6'
import { cn } from '@heroui/react'
import { openExternalLink } from '@/shared/utils/links'

// The "Learn more" badge on every feature card, opening that feature's entry on the website's Pro
// page. The fill comes from the caller, since image cards and plain dark cards need different ones.
export function LearnMoreButton({ url, className }: { url: string; className: string }) {
  const { t } = useTranslation()

  return (
    <button
      className={cn(
        'mt-3 flex cursor-pointer items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-white duration-150',
        className,
      )}
      type='button'
      onClick={() => openExternalLink(url)}
    >
      {t('common.learnMore')}
      <FaArrowRight className='h-2.5 w-2.5' />
    </button>
  )
}
