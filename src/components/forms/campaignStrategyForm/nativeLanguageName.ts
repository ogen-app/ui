import { DEFAULT_LANGUAGE, findLanguage } from '@/lib/languages'
import type { Language } from '@/types/languages'

/**
 * A language's own name ("Deutsch") for the copy around the campaign language
 * field. A stored code the catalog doesn't know reads as itself, so a
 * campaign the migration couldn't map isn't passed off as English; only an
 * empty one reads as the default the server writes in.
 */
export function nativeLanguageName(
  all: Language[] | undefined,
  code: string,
): string {
  const known = findLanguage(all, code)?.native_name
  if (known) return known
  if (code) return code
  return findLanguage(all, DEFAULT_LANGUAGE)?.native_name ?? 'English'
}
