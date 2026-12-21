'use client'

import { useMemo } from 'react'
import DocsSheetTree from './DocsSheetTree'
import { toSheetGroups } from './sheetTree'
import { useHideNavOnScroll } from './useHideNavOnScroll'
import { useTreeContext } from 'fumadocs-ui/contexts/tree'
import { useSpaciousLayout } from 'fumadocs-ui/layouts/spacious'
import LandingNav from '@/app/(marketing)/(home)/_components/landing/LandingNav'

/**
 * The docs layout's `header` slot: the site's own LandingNav bar (fixed, so it takes no room in
 * the layout's grid) above the docs' phone navbar.
 *
 * The phone navbar is a copy of Spacious' own (`fumadocs-ui/layouts/spacious/slots/header`), minus
 * its sidebar button. That button opened a second page-tree drawer next to LandingNav's menu sheet,
 * which already lists the docs' sections (DocsSheetTree) the same way the bar does on every other
 * page. The navbar itself has to stay: it's the only thing in the grid's header row on phones, and
 * the page panel's sticky offsets and rounded frame are all measured from it (its id and height
 * included) - without it the page renders as an empty panel. It also carries the docs' search, so
 * LandingNav gets no search button of its own here. On phones both bars slide away while the reader
 * scrolls down (useHideNavOnScroll).
 *
 * A client component reading the tree from the layout's context, because the Spacious layout is a
 * client component: a slot has to be a component reference, not JSX built on the server, and the
 * page tree can't be imported here (`lib/source` is server-only).
 */
export default function DocsHeader() {
  const { full } = useTreeContext()
  const { slots } = useSpaciousLayout()
  const groups = useMemo(() => toSheetGroups(full), [full])
  useHideNavOnScroll()

  return (
    <>
      <LandingNav sheetLead={<DocsSheetTree groups={groups} />} />
      <header
        id='nd-subnav'
        className='sticky top-(--fd-banner-height,0px) z-30 [grid-area:header] flex items-center h-(--fd-header-height) ps-4 pe-2.5 bg-fd-card md:hidden'
      >
        <slots.navTitle className='inline-flex items-center gap-2.5 me-auto font-semibold' />
        {slots.searchTrigger && <slots.searchTrigger.sm hideIfDisabled className='p-2' />}
      </header>
    </>
  )
}
