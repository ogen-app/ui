import { DEFAULT_LANGUAGE, findLanguage } from '@/lib/languages'
import type { Language } from '@/types/languages'

/**
 * A language's own name ("Deutsch") for the copy around the campaign language
 * field. A code the catalog doesn't know, or none, reads as the default the
 * server writes in.
 */
export function nativeLanguageName(
  all: Language[] | undefined,
  code: string,
): string {
  return (
    findLanguage(all, code)?.native_name ??
    findLanguage(all, DEFAULT_LANGUAGE)?.native_name ??
    'English'
  )
}
