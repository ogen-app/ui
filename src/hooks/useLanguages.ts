import { useQuery } from '@tanstack/react-query'
import {
  getLanguageChangePreview,
  getLanguages,
} from '@/services/api/languages'

/**
 * The language catalog and the workspace's own languages. The catalog never
 * changes while the app is open; `used_in_workspace` does, so the writes that
 * change which campaigns are live (create, save, archive, restore, delete)
 * invalidate this key.
 */
export const LANGUAGES_KEY = ['languages'] as const

export function useLanguages() {
  return useQuery({
    queryKey: LANGUAGES_KEY,
    queryFn: getLanguages,
    staleTime: Infinity,
  })
}

/**
 * What switching the campaign to `language` would redo. Under the campaign's
 * own key, so the save that changes the language invalidates it. Disabled
 * until a different language is picked.
 */
export function useLanguageChangePreview(
  campaignId: string,
  language: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['campaigns', campaignId, 'language-change', language] as const,
    queryFn: () => getLanguageChangePreview(campaignId, language),
    enabled: enabled && language !== '',
  })
}
