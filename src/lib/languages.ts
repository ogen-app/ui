import type { Language } from '@/types/languages'

/**
 * Helpers for the campaign language (CON-612/613): naming a language, finding
 * one by what someone typed, and ordering the picker.
 *
 * Names come from the API's catalog — the English name and the language's own
 * — so the picker and the server's validation can never disagree about what
 * exists. `Intl.DisplayNames` only re-labels the English column for a reader
 * whose interface is in another language.
 */

/** The default the server writes in when a campaign has no language. */
export const DEFAULT_LANGUAGE = 'en'

/** "English" for `en`, in the reader's language; null when unknown. */
export function languageName(
  code: string | undefined,
  locale: string,
): string | null {
  if (!code) return null
  try {
    return (
      new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? null
    )
  } catch {
    return null
  }
}

/**
 * The second line under a language's own name: its name in the reader's
 * language ("German", or "Німецька" for a Ukrainian interface), or nothing
 * when that is the same word ("English" for an English reader).
 */
export function languageSubName(lang: Language, locale: string): string | null {
  const local = locale.startsWith('en')
    ? lang.name
    : (languageName(lang.code, locale) ?? lang.name)
  return foldText(local) === foldText(lang.native_name) ? null : local
}

/**
 * Lower-cases and strips accents, so "espanol" finds "Español" and "cestina"
 * finds "Čeština".
 */
export function foldText(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

/** Where a query matched inside one of a language's names. */
export interface LanguageMatch {
  field: 'native' | 'name' | 'code'
  start: number
  end: number
}

/**
 * Whether `query` finds the language — in its own name, its English name or
 * its code, ignoring case and accents — and where, for highlighting. An empty
 * query matches everything with no span.
 */
export function matchLanguage(
  lang: Language,
  query: string,
): LanguageMatch | null | 'all' {
  const q = foldText(query)
  if (!q) return 'all'
  const fields: [LanguageMatch['field'], string][] = [
    ['native', lang.native_name],
    ['name', lang.name],
    ['code', lang.code],
  ]
  for (const [field, text] of fields) {
    const at = foldText(text).indexOf(q)
    // NFD folding keeps one character per base letter for every name in the
    // catalog, so the index maps back onto the original text.
    if (at >= 0) return { field, start: at, end: at + q.length }
  }
  return null
}

/**
 * The picker's rows: the workspace's own languages first (as the API orders
 * them), then everything, by English name. While filtering, one flat list of
 * matches.
 */
export function orderForPicker(
  all: Language[],
  usedInWorkspace: string[],
  query: string,
): {
  used: Language[]
  rest: Language[]
  matches: { lang: Language; match: LanguageMatch | null }[]
} {
  if (foldText(query)) {
    const matches = all.flatMap((lang) => {
      const match = matchLanguage(lang, query)
      return match && match !== 'all' ? [{ lang, match }] : []
    })
    return { used: [], rest: [], matches }
  }
  const byCode = new Map(all.map((l) => [l.code, l]))
  const used = usedInWorkspace.flatMap((code) => {
    const lang = byCode.get(code)
    return lang ? [lang] : []
  })
  const rest = [...all].sort((a, b) => a.name.localeCompare(b.name))
  return { used, rest, matches: [] }
}

/** The catalog entry for a stored code, or undefined for "" or an unknown one. */
export function findLanguage(
  all: Language[] | undefined,
  code: string | undefined,
): Language | undefined {
  if (!code || !all) return undefined
  return all.find((l) => l.code === code)
}

/**
 * The language a new campaign starts in: the one most of the workspace's
 * campaigns use, else the reader's interface language when Ogen writes in it,
 * else English. Also says where it came from, for the hint under the field.
 */
export function defaultCampaignLanguage(
  all: Language[],
  usedInWorkspace: string[],
  locale: string,
): { code: string; source: 'workspace' | 'mixed' | 'interface' | 'default' } {
  const first = usedInWorkspace[0]
  if (first) {
    return {
      code: first,
      source: usedInWorkspace.length === 1 ? 'workspace' : 'mixed',
    }
  }
  const ui = locale.split('-')[0]
  if (all.some((l) => l.code === ui)) return { code: ui, source: 'interface' }
  return { code: DEFAULT_LANGUAGE, source: 'default' }
}
