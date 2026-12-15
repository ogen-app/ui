import { useQuery } from '@tanstack/react-query'
import { useFeatureFlag } from '@/config/featureFlags'
import {
  getLanguageChangePreview,
  getLanguages,
} from '@/services/api/languages'

/**
 * The language catalog and the workspace's own languages. The catalog never
 * changes while the app is open; `used_in_workspace` does, so the writes that
 * change which campaigns are live (create, save, archive, restore, delete)
 * invalidate this key.
 *
 * Behind `campaign-language`: with the flag off nothing asks for it, so a page
 * that mounts a caller before checking the flag still makes no request to an
 * endpoint the flag says may not exist yet.
 */
export const LANGUAGES_KEY = ['languages'] as const

export function useLanguages() {
  const enabled = useFeatureFlag('campaign-language')
  return useQuery({
    queryKey: LANGUAGES_KEY,
    queryFn: getLanguages,
    staleTime: Infinity,
    enabled,
  })
}

/**
 * What switching the campaign to `language` would redo. Under the campaign's
 * own key, so the save that changes the language invalidates it. Disabled
 * until a different language is picked, and with the flag off.
 */
export function useLanguageChangePreview(
  campaignId: string,
  language: string,
  enabled: boolean,
) {
  const flag = useFeatureFlag('campaign-language')
  return useQuery({
    queryKey: ['campaigns', campaignId, 'language-change', language] as const,
    queryFn: () => getLanguageChangePreview(campaignId, language),
    enabled: flag && enabled && language !== '',
  })
}
