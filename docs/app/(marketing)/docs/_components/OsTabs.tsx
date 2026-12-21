'use client'

import type { ReactNode } from 'react'
import type { DocTabItem } from './DocTabs'
import { FaApple, FaLinux, FaWindows } from 'react-icons/fa6'
import { DocTab, DocTabs } from './DocTabs'
import { detectOS } from '@/app/lib/detectOS'

type Os = 'windows' | 'linux' | 'macos'

const OS_GROUP = 'sgi-docs-os'

const OS_TABS: DocTabItem[] = [
  { value: 'windows', label: 'Windows', icon: <FaWindows /> },
  { value: 'linux', label: 'Linux', icon: <FaLinux /> },
  { value: 'macos', label: 'macOS', icon: <FaApple /> },
]

// A first-time reader gets their own OS's tab instead of Windows. This has to run before the
// Fumadocs Tabs' layout effect reads the stored value, which happens before any effect of ours
// could, so it runs once at module load. Only sessionStorage is seeded: a guess shouldn't
// outlive the visit the way a reader's own pick (localStorage) does.
if (typeof window !== 'undefined') {
  try {
    if (!sessionStorage.getItem(OS_GROUP) && !localStorage.getItem(OS_GROUP)) {
      const detected = detectOS()
      if (detected) sessionStorage.setItem(OS_GROUP, detected)
    }
  } catch {
    // Storage can be blocked (privacy modes, sandboxed iframes); the Windows default still works.
  }
}

interface OsTabsProps {
  children: ReactNode
}

/**
 * Windows/Linux/macOS tabs for content that differs per OS. Wrap one `<OsTab os='...'>` per OS;
 * all three triggers always render, so a block missing an OS shows an empty panel there - give
 * every block all three, or use `<Only>` for a one-off note instead.
 */
export function OsTabs({ children }: OsTabsProps) {
  return (
    <DocTabs group={OS_GROUP} items={OS_TABS} defaultValue='windows'>
      {children}
    </DocTabs>
  )
}

interface OsTabProps {
  os: Os
  children: ReactNode
}

export function OsTab({ os, children }: OsTabProps) {
  return <DocTab value={os}>{children}</DocTab>
}
