import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react'
import { useFeatureFlag } from '@/config/featureFlags'
import { useAssetList } from '@/hooks/useContent'
import { useLanguages } from '@/hooks/useLanguages'
import {
  clearReread,
  rereadFinished,
  rereadProgress,
  useReread,
} from '@/lib/campaignReread'
import { counted } from '@/lib/intl'
import { findLanguage } from '@/lib/languages'
import { cn } from '@/lib'

/**
 * "Re-reading assets in Français · 4 of 12 done" (CON-613, board 3 C), on the
 * campaign's Assets page and Overview after its language changed in this
 * session, until every campaign lens has landed. Renders nothing otherwise,
 * and reads nothing: the asset list it counts is only asked for while a
 * re-read is on.
 *
 * It counts the whole campaign, not the first page: while a re-read is on it
 * loads every page, and it ends only on rows read after the change was saved
 * (see `rereadFinished`).
 */
export function CampaignRereadStrip({
  campaignId,
  className,
}: {
  campaignId: string
  className?: string
}) {
  const enabled = useFeatureFlag('campaign-language')
  const reread = useReread(campaignId)
  const languages = useLanguages()
  const list = useAssetList(
    { scope_campaign: campaignId, sort: '-created_at' },
    { enabled: enabled && reread !== null },
  )
  const { query } = list
  const { inFlight, total } = rereadProgress(list.rows)
  const hasMore = query.hasNextPage === true
  const loaded = query.data !== undefined

  // Every page, so the oldest asset still being read keeps the strip up.
  useEffect(() => {
    if (reread && hasMore && !query.isFetchingNextPage)
      void query.fetchNextPage()
  }, [reread, hasMore, query])

  const done =
    reread !== null &&
    loaded &&
    !query.isFetching &&
    rereadFinished(reread, {
      updatedAt: query.dataUpdatedAt,
      hasMore,
      inFlight,
    })
  useEffect(() => {
    if (done) clearReread(campaignId)
  }, [campaignId, done])

  const { t } = useTranslation()
  if (!enabled || !reread || !loaded || done) return null
  const name =
    findLanguage(languages.data?.languages, reread.language)?.native_name ??
    reread.language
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
        ...counted(total),
        done: counted(total - inFlight).formatted,
        language: name,
      })}
    </p>
  )
}
