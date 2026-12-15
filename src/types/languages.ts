/**
 * The languages a campaign can be written in (CON-612): `GET /api/languages`.
 * The API owns the list and validates against it, so the picker shows exactly
 * what a save will accept.
 */
export interface Language {
  /** ISO 639-1, what a campaign stores. */
  code: string
  /** The English name, e.g. "German". */
  name: string
  /** The language's own name for itself, e.g. "Deutsch". */
  native_name: string
}

export interface LanguagesResponse {
  /** The whole catalog, ordered by English name. */
  languages: Language[]
  /**
   * The languages the workspace's live campaigns use, most used first; the
   * first is a new campaign's default.
   */
  used_in_workspace: string[]
}

/**
 * What switching a campaign to another language redoes and what it leaves
 * (`GET /api/campaigns/:id/language-change?language=xx`).
 */
export interface LanguageChangePreview {
  language: string
  /** Asset summaries re-read in the new language. */
  assets_to_reread: number
  /** Ideas nobody decided on, replaced by new ones in the new language. */
  ideas_to_replace: number
  /** Ideas marked yes or later; they stay as written. */
  ideas_kept: number
  /** Posts not yet scheduled; they stay as written. */
  drafts: number
  scheduled_or_published: number
  /** Asset analyses left this month; null when the plan sets no cap. */
  analyses_left_this_month: number | null
}
