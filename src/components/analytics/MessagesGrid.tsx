import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { PlatformMark } from '@/components/campaigns/calendar/marks'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import type { EnvelopeResult } from '@/hooks/useMessageAnalytics'
import type { MessagesGrid, MessagesGridCell } from '@/types/analytics'
import { AgainstUsual } from './AgainstUsual'
import { windowPhrase } from './format'
import { gapReason, gridSummary } from './messageCopy'
import { Basis, NotYet } from './shell'

/**
 * "Where each message worked" (CON-641), on a campaign's dashboard only: each
 * message a row, each platform a column, and in each cell that post's rate
 * against its platform's usual — never the rates themselves, which mean
 * something different on every platform. The columns are the platforms, so
 * the scope bar's platform filter doesn't reach it, and it says so.
 */
export function MessagesGridView({
  result,
  campaignId,
  platformsNarrowed,
}: {
  result: EnvelopeResult<MessagesGrid>
  campaignId: string
  /** Whether the scope bar narrows the platforms, which this card ignores. */
  platformsNarrowed: boolean
}) {
  const { t, i18n } = useTranslation()
  const catalog = usePlatformCatalog()
  const { data, isPending, isError, isUnavailable, isEmpty } = result
  const title = t('analytics.grid.title')

  if (isPending) return <Skeleton className="h-64 w-full" />

  const rows = data?.rows ?? []
  const withdrawn = isUnavailable ? (
    <NotYet title={t('analytics.now.unavailableTitle')}>
      {t('analytics.now.unavailableBody')}
    </NotYet>
  ) : isEmpty || (data && rows.length === 0) ? (
    <NotYet title={t('analytics.grid.nothingTitle')}>
      {t('analytics.grid.nothingBody')}
    </NotYet>
  ) : isError || !data ? (
    <NotYet title={t('analytics.now.errorTitle')}>
      {t('analytics.now.errorBody')}
    </NotYet>
  ) : null

  if (withdrawn || !data) return <Card title={title}>{withdrawn}</Card>

  const platforms = data.platforms ?? []
  const nameOf = (id: string) => catalog.resolve(id)?.name ?? id
  const summary = gridSummary(t, data, nameOf, i18n.language)

  return (
    <Card title={title} qualifier={windowPhrase(t, data.window, result.dated)}>
      <p className="text-xs text-secondary-foreground">
        {t('analytics.grid.subtitle')}
      </p>
      {/* Wide grids scroll inside the card, the titles held still. */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="border-b border-border text-xs text-secondary-foreground">
              <th
                scope="col"
                className="sticky left-0 bg-primary py-2 pr-4 text-left font-normal"
              >
                {t('analytics.grid.message')}
              </th>
              {platforms.map((id) => (
                <th
                  key={id}
                  scope="col"
                  className="px-3 py-2 text-right font-normal whitespace-nowrap"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <PlatformMark platformId={id} className="size-3.5" />
                    {nameOf(id)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.piece_id ?? row.post_id}
                className="border-b border-border last:border-0"
              >
                <th
                  scope="row"
                  className="sticky left-0 max-w-64 bg-primary py-2.5 pr-4 text-left font-normal"
                >
                  <Link
                    to="/campaigns/$campaignId/posts/$postId"
                    params={{ campaignId, postId: row.post_id }}
                    className="block truncate hover:underline"
                  >
                    {row.title}
                  </Link>
                </th>
                {platforms.map((id) => (
                  <td key={id} className="px-3 py-2.5 text-right">
                    <Cell
                      cell={row.cells[id] ?? null}
                      platform={nameOf(id)}
                      campaignId={campaignId}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(summary || platformsNarrowed) && (
        <Basis>
          {summary}
          {summary && platformsNarrowed && ' '}
          {platformsNarrowed && t('analytics.grid.noPlatformFilter')}
        </Basis>
      )}
    </Card>
  )
}

/**
 * One message on one platform: against its usual, linked to that post; a
 * quiet dot titled by why where there is no comparison, and a dash where the
 * message was never adapted for the platform.
 */
function Cell({
  cell,
  platform,
  campaignId,
}: {
  cell: MessagesGridCell | null
  platform: string
  campaignId: string
}) {
  const { t } = useTranslation()
  if (!cell)
    return (
      <AgainstUsual
        multiple={null}
        direction={null}
        reason={t('analytics.grid.notAdapted', { platform })}
      />
    )
  return (
    <Link
      to="/campaigns/$campaignId/posts/$postId"
      params={{ campaignId, postId: cell.post_id }}
      className="hover:underline"
    >
      <AgainstUsual
        multiple={cell.against_typical}
        direction={cell.direction}
        reason={gapReason(t, cell, platform)}
        empty="·"
      />
    </Link>
  )
}
