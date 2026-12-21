import { FaApple, FaLinux, FaWindows } from 'react-icons/fa6'
import { TbDeviceDesktop } from 'react-icons/tb'

const LABELS = {
  windows: { label: 'Windows only', icon: <FaWindows /> },
  linux: { label: 'Linux only', icon: <FaLinux /> },
  macos: { label: 'macOS only', icon: <FaApple /> },
  // Local Sign-in only exists on Windows, so it implies Windows and needs no second tag.
  local: { label: 'Local Sign-in only', icon: <TbDeviceDesktop /> },
} as const

interface OnlyProps {
  for: keyof typeof LABELS
}

/**
 * A small tag marking a note that only applies to one OS or to Local Sign-in, so readers it
 * doesn't apply to can skip it. It labels rather than hides: hidden text would break `#anchor`
 * and `:~:text=` links into it, and a block that differs for every OS belongs in `<OsTabs>`.
 */
export default function Only({ for: target }: OnlyProps) {
  const { label, icon } = LABELS[target]
  return (
    <span className='not-prose me-1.5 inline-flex items-center gap-1 rounded-full border border-fd-border bg-fd-muted px-2 py-0.5 align-middle text-xs font-medium whitespace-nowrap text-fd-muted-foreground [&_svg]:size-3'>
      {icon}
      {label}
    </span>
  )
}
