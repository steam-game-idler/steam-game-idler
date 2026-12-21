import type { MDXComponents } from 'mdx/types'
import { ImageZoom } from 'fumadocs-ui/components/image-zoom'
import defaultMdxComponents from 'fumadocs-ui/mdx'
import { CredentialTab, CredentialTabs } from '@/app/(marketing)/docs/_components/CredentialTabs'
import Only from '@/app/(marketing)/docs/_components/Only'
import { OsTab, OsTabs } from '@/app/(marketing)/docs/_components/OsTabs'
import { SignInTab, SignInTabs } from '@/app/(marketing)/docs/_components/SignInTabs'

// eslint-disable-next-line no-restricted-syntax
export function getMDXComponents(components?: MDXComponents): MDXComponents {
  return {
    ...defaultMdxComponents,
    // Per-OS content: synced tabs for blocks that differ per OS, a tag for one-off notes
    OsTabs,
    OsTab,
    Only,
    // The two sign-in procedures (how-to-sign-in.mdx) and Steam Credentials methods
    SignInTabs,
    SignInTab,
    CredentialTabs,
    CredentialTab,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    img: props => <ImageZoom className='rounded-md' {...(props as any)} />,
    ...components,
  }
}
