import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react'
import { useFeatureFlag } from '@/config/featureFlags'
import { useAssetList } from '@/hooks/useContent'
import { useLanguages } from '@/hooks/useLanguages'
import { clearReread, rereadProgress, useReread } from '@/lib/campaignReread'
import { findLanguage } from '@/lib/languages'
import { cn } from '@/lib'

/**
 * "Re-reading assets in Français · 4 of 12 done" (CON-613, board 3 C), on the
 * campaign's Assets page and Overview after its language changed in this
 * session, until every campaign lens has landed. Renders nothing otherwise,
 * and reads nothing: the asset list it counts is only asked for while a
 * re-read is on.
 */
export function CampaignRereadStrip({
  campaignId,
  className,
}: {
  campaignId: string
  className?: string
}) {
  const enabled = useFeatureFlag('campaign-language')
  const language = useReread(campaignId)
  const languages = useLanguages()
  const list = useAssetList(
    { scope_campaign: campaignId, sort: '-created_at' },
    { enabled: enabled && language !== null },
  )
  const { inFlight, total } = rereadProgress(list.rows)
  const loaded = list.query.data !== undefined
  const done = loaded && inFlight === 0
  useEffect(() => {
    if (done) clearReread(campaignId)
  }, [campaignId, done])

  const { t } = useTranslation()
  if (!enabled || !language || !loaded || done) return null
  const name =
    findLanguage(languages.data?.languages, language)?.native_name ?? language
  return (
    <p
      role="status"
      className={cn(
        'flex items-center gap-2 border border-border bg-primary px-4 py-3 text-sm',
        className,
      )}
    >
      <ArrowsClockwiseIcon
        className="size-4 shrink-0 text-accent-ink"
        aria-hidden
      />
      {t('campaigns.language.reread', {
        count: total,
        done: total - inFlight,
        language: name,
      })}
    </p>
  )
}
