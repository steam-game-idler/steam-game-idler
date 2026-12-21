import type { InferPageType } from 'fumadocs-core/source'
import { tablerIconsPlugin } from './docsIcons'
import { loader } from 'fumadocs-core/source'
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema'
import { defineCollections, defineDocs } from 'fumadocs-mdx/macro'
import { z } from 'zod'

// Content collections. `fumadocs-mdx/macro` compiles each `define*` call at build time, so these
// have limits ordinary code doesn't: each call is assigned to its own top-level `const`, its
// options are written inline, and `dir`, `files` and `async` must be literals. Processed Markdown
// (`page.data.getText('processed')`, used for llms-full.txt and the search index) is on by
// default.

// The docs. Not async: the docs page and the search index read `body`/`toc`/`structuredData`
// straight off `page.data`.
const docs = defineDocs({
  dir: 'app/(marketing)/docs/_content',
  docs: {
    async: false,
    schema: pageSchema.extend({
      keywords: z.array(z.string()).optional(),
      // Search-results title, used as-is (no " | Steam Game Idler" template suffix) for <title>,
      // OG and Twitter. Optional: `title` alone also drives the sidebar/breadcrumb label, so this
      // lets a page target a search query ("Steam Achievement Unlocker...") without renaming its
      // nav entry. Keep it under 60 characters. See docs/[[...slug]]/page.tsx's generateMetadata.
      seoTitle: z.string().optional(),
    }),
  },
  meta: {
    schema: metaSchema,
  },
})

// Release notes (`changelogs/{version}.mdx`). Named `changelog`, not `blog`: the real blog is the
// `posts` collection below. Async: every entry is built, but each page only loads its own.
const changelogEntries = defineCollections({
  type: 'doc',
  dir: 'changelogs',
  async: true,
  schema: pageSchema.extend({
    date: z.iso.date().or(z.date()),
    tags: z.array(z.string()).optional(),
  }),
})

// Blog posts (`blog/{slug}.mdx`, served at `/blog/{slug}`). Not async: there are few posts, and
// the listing page needs every post's text up front for reading time.
const posts = defineCollections({
  type: 'doc',
  dir: 'blog',
  async: false,
  schema: pageSchema.extend({
    // Required: the listing card, meta description and RSS summary all use it.
    description: z.string(),
    date: z.iso.date(),
    // Set only on a substantive revision, never on a typo fix: it drives `dateModified` and the
    // sitemap's `lastmod`, and Google stops trusting dates that change without real edits.
    updated: z.iso.date().optional(),
    // Search-results title, used as-is for <title>/OG/Twitter (no template suffix). `title` stays
    // the on-page H1. Keep it under 60 characters.
    seoTitle: z.string().optional(),
    category: z.enum(['Steam News', 'Guides', 'Explainers', 'Updates']),
    tags: z.array(z.string()).default([]),
    keywords: z.array(z.string()).optional(),
    // Cover image, root-relative (`/blog/{slug}/cover.webp`) or absolute. 1200x630 so it doubles
    // as the OG image; without one the site-wide OG image is used and the card shows a gradient.
    image: z.string().optional(),
    imageAlt: z.string().optional(),
    author: z.string().default('zevnda'),
    // Drafts render in `next dev` but are left out of production builds, the RSS feed and the
    // sitemap entirely.
    draft: z.boolean().default(false),
  }),
})

// See https://fumadocs.dev/docs/headless/source-api for more info
export const source = loader(docs.toFumadocsSource(), {
  baseUrl: '/docs',
  // the app's own Tabler icons for the sidebar - see lib/docsIcons.ts
  plugins: [tablerIconsPlugin()],
})

export const changelog = loader(changelogEntries.toFumadocsSource(), {
  baseUrl: '/changelog',
})

// Every post, drafts included - use `getPublishedPosts()` from `lib/blog.ts` for anything public.
export const blog = loader(posts.toFumadocsSource(), {
  baseUrl: '/blog',
})

export function getPageImage(page: InferPageType<typeof source>) {
  const segments = [...page.slugs, 'image.png']

  return {
    segments,
    url: `/og/docs/${segments.join('/')}`,
  }
}

export async function getLLMText(page: InferPageType<typeof source>) {
  const processed = await page.data.getText('processed')

  return `${processed}`
}
