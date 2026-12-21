import type { ReactNode } from 'react'
import type { DocTabItem } from './DocTabs'
import { FaKeyboard, FaWandMagicSparkles } from 'react-icons/fa6'
import { DocTab, DocTabs } from './DocTabs'

type CredentialMethod = 'automated' | 'manual'

const CREDENTIAL_GROUP = 'sgi-docs-credentials'

// Manual first, the reverse of the app's own Settings → Steam Credentials tabs: it's the default
// here and the method most readers use (see CredentialTabs).
const CREDENTIAL_TABS: DocTabItem[] = [
  { value: 'manual', label: 'Manual', icon: <FaKeyboard /> },
  { value: 'automated', label: 'Automated (Gamer)', icon: <FaWandMagicSparkles /> },
]

interface CredentialTabsProps {
  children: ReactNode
}

/**
 * Manual / Automated tabs for the two ways to set Steam Credentials (steam-credentials.mdx). Opens
 * on Manual, unlike the app (which opens on Automatic for Gamer subscribers): most readers aren't
 * on Gamer, and search visitors land here looking for the manual `steamLoginSecure` steps. Wrap
 * one `<CredentialTab>` per method.
 */
export function CredentialTabs({ children }: CredentialTabsProps) {
  return (
    <DocTabs group={CREDENTIAL_GROUP} items={CREDENTIAL_TABS} defaultValue='manual'>
      {children}
    </DocTabs>
  )
}

interface CredentialTabProps {
  method: CredentialMethod
  children: ReactNode
}

export function CredentialTab({ method, children }: CredentialTabProps) {
  return <DocTab value={method}>{children}</DocTab>
}
