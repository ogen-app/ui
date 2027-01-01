import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowDown01Icon,
  InformationCircleIcon,
} from '@hugeicons/core-free-icons'
import { cn } from '@/lib'
import { capitalize } from '@/lib/intl'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { PlatformMark } from '@/components/campaigns/calendar/marks'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import type { EnvelopeResult } from '@/hooks/useMessageAnalytics'
import type { MessagesGrid, MessagesGridCell } from '@/types/analytics'
import { AgainstUsual } from './AgainstUsual'
import { platformName, windowPeriod } from './format'
import { gapReason, gridSummary, tileTint } from './messageCopy'
import { Basis, NotYet } from './shell'

/**
 * "Where each message worked" (CON-641), on a campaign's dashboard only: each
 * message a row, each platform a column, and in each cell that post's rate
 * against its platform's usual — never the rates themselves, which mean
 * something different on every platform. The columns are the platforms, so
 * the scope bar's platform filter doesn't reach it, and it says so.
 *
 * Drawn as 7.1-C draws it (CON-675): a heat map of tinted tiles, each the
 * link to its post, the marks above the platform names, the window a quiet
 * label at the header's end and the summary under a rule.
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

  // The Performers card's words for the same states (CON-675).
  const rows = data?.rows ?? []
  const withdrawn = isUnavailable ? (
    <NotYet title={t('analytics.performers.unavailableTitle')}>
      {t('analytics.performers.unavailableBody')}
    </NotYet>
  ) : isEmpty || (data && rows.length === 0) ? (
    <NotYet title={t('analytics.grid.nothingTitle')}>
      {t('analytics.grid.nothingBody')}
    </NotYet>
  ) : isError || !data ? (
    <NotYet title={t('analytics.performers.errorTitle')}>
      {t('analytics.performers.errorBody')}
    </NotYet>
  ) : null

  if (withdrawn || !data) return <Card title={title}>{withdrawn}</Card>

  const platforms = data.platforms ?? []
  const nameOf = (id: string) => platformName(catalog.resolve(id), id)
  const summary = gridSummary(t, data, nameOf, i18n.language)
  // A label, not a control: the period is picked in the scope bar.
  const window = (
    <span className="inline-flex items-center gap-1">
      {capitalize(
        windowPeriod(t, data.window, result.dated).label,
        i18n.language,
      )}
      <HugeiconsIcon icon={ArrowDown01Icon} size={16} aria-hidden />
    </span>
  )

  return (
    <Card title={title} aside={window}>
      <p className="text-sm text-secondary-foreground">
        {t('analytics.grid.subtitle')}
      </p>
      {/* Wide grids scroll inside the card, the titles held still. */}
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 text-sm">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="text-xs text-secondary-foreground">
              <th
                scope="col"
                className="sticky left-0 bg-primary py-2 pr-4 text-left align-bottom font-normal"
              >
                {t('analytics.grid.message')}
              </th>
              {platforms.map((id) => (
                <th
                  key={id}
                  scope="col"
                  className="min-w-20 px-1 py-2 text-center align-bottom font-normal whitespace-nowrap"
                >
                  <span className="flex flex-col items-center gap-1.5">
                    <PlatformMark platformId={id} className="size-4" />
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
                // Grey under the pointer, as list rows are.
                className="group hover:bg-secondary"
              >
                <th
                  scope="row"
                  className="sticky left-0 max-w-64 bg-primary py-2.5 pr-4 text-left font-normal group-hover:bg-secondary"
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
                  <td key={id} className="p-0">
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
      {summary && (
        <p className="flex items-start gap-2 border-t border-border pt-3 text-sm text-foreground">
          <HugeiconsIcon
            icon={InformationCircleIcon}
            size={18}
            strokeWidth={1.5}
            className="mt-px shrink-0 text-tertiary-foreground"
            aria-hidden
          />
          {summary}
        </p>
      )}
      {platformsNarrowed && (
        <Basis>{t('analytics.grid.noPlatformFilter')}</Basis>
      )}
    </Card>
  )
}

/** A tile's box: the same size tinted or grey, linked or not. */
const TILE =
  'flex h-10 w-full items-center justify-center tabular-nums outline-none'

/**
 * One message on one platform, as a tile tinted by how it did against its
 * usual (`tileTint`), the whole tile the link to that post; grey with a dot
 * titled by why where there is no comparison, and grey with a dash where the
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
      <span className={cn(TILE, 'bg-secondary')}>
        <AgainstUsual
          multiple={null}
          direction={null}
          reason={t('analytics.grid.notAdapted', { platform })}
        />
      </span>
    )
  const measured = cell.against_typical !== null && !!cell.direction
  return (
    <Link
      to="/campaigns/$campaignId/posts/$postId"
      params={{ campaignId, postId: cell.post_id }}
      className={cn(
        TILE,
        tileTint(measured ? cell.against_typical : null),
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
      )}
    >
      <AgainstUsual
        multiple={cell.against_typical}
        direction={cell.direction}
        reason={gapReason(t, cell, platform)}
        empty="·"
        tone="plain"
      />
    </Link>
  )
}
