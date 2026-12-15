import { useTranslation } from 'react-i18next'
import { useFeatureFlag } from '@/config/featureFlags'
import { cn } from '@/lib/styles'
import { languageName } from '@/lib/languages'
import { differsFromCampaign } from '@/lib/postLanguage'

/**
 * The small language tag (CON-613, board 3 C and 4): `EN` on a post, an idea
 * or a plan written in another language than its campaign's — one asked for
 * in a request, or one that slipped. The name of each language is on hover
 * and for a screen reader. Nothing when the languages match, when either is
 * unknown, or while `campaign-language` is off.
 */
export function LanguageTag({
  language,
  campaignLanguage,
  className,
}: {
  language: string | null | undefined
  campaignLanguage: string | null | undefined
  className?: string
}) {
  const { t, i18n } = useTranslation()
  const on = useFeatureFlag('campaign-language')
  if (!on || !differsFromCampaign(language, campaignLanguage)) return null
  const label = t('postLanguage.tag', {
    language: languageName(language ?? '', i18n.language) ?? language,
    campaign:
      languageName(campaignLanguage ?? '', i18n.language) ?? campaignLanguage,
  })
  return (
    <span
      className={cn(
        'inline-flex h-5 shrink-0 items-center rounded-full border border-quaternary px-2 font-mono text-xs text-tertiary-foreground uppercase',
        className,
      )}
      title={label}
      aria-label={label}
      role="img"
    >
      {language}
    </span>
  )
}
