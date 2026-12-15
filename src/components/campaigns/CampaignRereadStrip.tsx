import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowsClockwiseIcon, WarningIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { useFeatureFlag } from '@/config/featureFlags'
import { useAssetsState } from '@/hooks/useContent'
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
 * and reads nothing: the counts are only asked for while a re-read is on.
 *
 * The counts are the server's, for the whole campaign — the assets state the
 * assistant reads — never a tally of loaded asset rows. The strip reads them
 * afresh when the re-read starts (cached counts describe the old language),
 * polls while lenses are pending or running, and ends only on counts read
 * after the change was saved (see `rereadFinished`).
 */
export function CampaignRereadStrip({
  campaignId,
  className,
}: {
  campaignId: string
  className?: string
}) {
  const { t } = useTranslation()
  const enabled = useFeatureFlag('campaign-language')
  const reread = useReread(campaignId)
  const languages = useLanguages()
  const active = enabled && reread !== null
  const state = useAssetsState(
    campaignId,
    active,
    (data) => active && (!data || rereadProgress(data).inFlight > 0),
  )
  const { refetch } = state

  // A fresh read for this change, even when cached counts look current — an
  // empty campaign's would otherwise never be fetched again.
  const since = reread?.since
  useEffect(() => {
    if (active && since !== undefined) void refetch()
  }, [active, since, refetch])

  const progress = state.data ? rereadProgress(state.data) : null
  const done =
    reread !== null &&
    progress !== null &&
    !state.isFetching &&
    rereadFinished(reread, {
      updatedAt: state.dataUpdatedAt,
      inFlight: progress.inFlight,
    })
  useEffect(() => {
    if (done) clearReread(campaignId)
  }, [campaignId, done])

  if (!active || done) return null
  const name =
    findLanguage(languages.data?.languages, reread.language)?.native_name ??
    reread.language
  // The read for this change failed and its retries are spent: polling has
  // stopped (see `useAssetsState`), so say so and let the reader ask again.
  // A successful read resumes the strip and its poll.
  if (state.isError && !state.isFetching) {
    return (
      <p
        role="status"
        className={cn(
          'flex flex-wrap items-center gap-x-3 gap-y-1 border border-border bg-primary px-4 py-3 text-sm',
          className,
        )}
      >
        <WarningIcon className="size-4 shrink-0 text-warning-ink" aria-hidden />
        <span>{t('campaigns.language.rereadFailed', { language: name })}</span>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0"
          onClick={() => void refetch()}
        >
          {t('campaigns.language.rereadRetry')}
        </Button>
      </p>
    )
  }
  if (!progress) return null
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
        ...counted(progress.total),
        done: counted(progress.total - progress.inFlight).formatted,
        language: name,
      })}
    </p>
  )
}
