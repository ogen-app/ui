/**
 * The help-centre payload, exactly as the CMS projects it (CON-173).
 *
 * These shapes are the contract with `getogen.com`'s Sanity schema
 * (`studio/schemaTypes/helpArticle.ts`), not an internal convenience: the
 * GROQ in `services/help/sanity.ts` produces them, and the tests' articles
 * (`src/test/helpArticles`) are written in them.
 *
 * Load-bearing projections, stated here rather than left to the query:
 *
 * - A cross-link resolves to the target's **`key`**, never its id or slug. An
 *   article's identity is language-independent; only its slug and prose are
 *   translated. That is what lets a Spanish reader follow a link written in
 *   English and land on the Spanish article.
 * - `related` is likewise a list of keys, for the same reason.
 * - A **`helpEmbed`** block arrives *resolved*: the concept it points at is
 *   projected into the block, in the reader's language, one level deep. That
 *   is what lets one paragraph about post statuses appear on the Posts page,
 *   the calendar and the post editor — and on the website — while being
 *   written once.
 */

/** A Portable Text node. Loosely typed — the renderer narrows by `_type`. */
export type HelpBlock = {
  _type: string
  _key?: string
  [field: string]: unknown
}

/**
 * What an article is for.
 *
 * - **`page`** explains one screen of the app — what it is, what you do there
 *   — and is what the header's help button opens. It claims its screens
 *   through `pages`.
 * - **`concept`** explains one idea that several screens share (post statuses,
 *   the two levels of the app). It is readable on its own, linked from
 *   anywhere, and *embedded* into page articles, which is how the same words
 *   appear in more than one place without being copied.
 */
export type HelpArticleKind = 'page' | 'concept'

/** A concept as it arrives inside a `helpEmbed` block. */
export type HelpEmbeddedArticle = {
  key: string
  title: string
  summary: string
  body: HelpBlock[]
}

/** One article, in one language. */
export type HelpArticle = {
  /** Identity across languages. What `#help/<key>` and topics address. */
  key: string
  kind: HelpArticleKind
  title: string
  summary: string
  /**
   * The language this copy is in. Differs from the reader's when the article
   * has no translation yet and the query fell back to English — which the
   * panel says, rather than silently switching language mid-app.
   */
  language: string
  category: { key: string; title: string }
  body: HelpBlock[]
  /** Keys, not documents — resolved in the reader's language on arrival. */
  related: string[]
  /** Contextual `<HelpTrigger>` topics this article answers. */
  topics: string[]
  /** Screens this article explains (`kind: 'page'` only). */
  pages: string[]
}

/**
 * Which article answers each trigger and each screen.
 *
 * Fetched once and kept, because every `<HelpTrigger>` and every page header
 * consults it to decide whether to render a "?" at all — a trigger with nothing
 * behind it is worse than no trigger.
 */
export type HelpIndex = {
  topics: Record<string, string>
  pages: Record<string, string>
}

/** One row of the index read: just enough to build `HelpIndex`. */
export type HelpIndexRow = Pick<
  HelpArticle,
  'key' | 'kind' | 'topics' | 'pages'
>

/**
 * A picture or a short video from a release (`media()` in getogen.com's
 * `studio/schemaTypes/release.ts`): null in the payload unless it holds one.
 * The Studio requires `alt` whenever there is media.
 */
export type HelpReleaseMedia = {
  alt: string
  image: { url: string; width: number; height: number } | null
  video: { url: string; poster: { url: string } | null } | null
}

/** Who a highlight has reached; `everyone` says nothing in the panel. */
export type HelpReleaseAvailability = 'everyone' | 'rolling-out' | 'beta'

/** One change worth a picture, most important first. */
export type HelpReleaseHighlight = {
  _key: string
  title: string
  availability: HelpReleaseAvailability | null
  body: HelpBlock[]
  media: HelpReleaseMedia | null
  /** The help articles that describe it, as keys — opened in the panel. */
  articles: string[]
}

/**
 * "Ogen N" as the Help menu names it (CON-652): enough to label the row and
 * to tell whether the reader has seen it, and nothing more.
 */
export type HelpReleaseHeadline = {
  /** Identity across languages: the N of "Ogen N". */
  number: number
  /** `YYYY-MM-DD`, the day it reached everyone. */
  date: string
  title: string
  /** The menu's line; the title when empty. */
  shortTitle: string | null
}

/**
 * One release, in one language, as the help panel shows it (CON-652) — the
 * `release` documents getogen.com's changelog is built from. The fix list is
 * left out on purpose: it stays on the site, which the panel links to.
 */
export type HelpRelease = Omit<HelpReleaseHeadline, 'shortTitle'> & {
  summary: string
  /** Differs from the reader's when the release fell back to English. */
  language: string
  cover: HelpReleaseMedia | null
  highlights: HelpReleaseHighlight[]
}
