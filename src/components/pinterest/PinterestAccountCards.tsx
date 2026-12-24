import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { GridCell } from '@/components/page-primitives/PageGrid'
import { usePinterestInsights } from '@/hooks/usePinterest'
import { usePlatformViews } from '@/hooks/usePlatforms'
import { localDay } from '@/lib/calendarDay'
import { formatDateRange, formatNumber } from '@/lib/intl'
import { connectedAccounts } from '@/lib/platformDictionary'
import { PINTEREST } from '@/lib/pinterest'
import { accountLabel } from '@/lib/publishingAccount'
import type { AnalyticsWindow, PinterestInsightMetric } from '@/types/analytics'
import type { PublisherAccount } from '@/types/campaigns'

/**
 * A card per Pinterest account on the Analytics page (CON-591 board 6 B): the
 * account's own outbound clicks, pin clicks and followers over the page's
 * period. Pinterest counts outbound clicks — the number a pin is usually for —
 * only for the whole account, so they can't be on a pin's own card.
 *
 * Needs Zernio's Analytics add-on; without it the server says so and the card
 * isn't drawn at all, rather than standing empty.
 */
export function PinterestAccountCards({
  range,
}: {
  /**
   * The period to count: the page's own dates, or the window its overview
   * resolved. The cards wait while there is neither.
   */
  range?: Pick<AnalyticsWindow, 'from' | 'to'>
}) {
  const view = usePlatformViews().find((v) => v.info.zernioId === PINTEREST)
  if (!view || !range) return null
  const accounts = connectedAccounts(view).filter((a) => a.is_active)
  if (accounts.length === 0) return null
  return (
    <>
      {accounts.map((a) => (
        <AccountCard key={a.id} account={a} range={range} />
      ))}
    </>
  )
}

function AccountCard({
  account,
  range,
}: {
  account: PublisherAccount
  range: Pick<AnalyticsWindow, 'from' | 'to'>
}) {
  const { t } = useTranslation()
  const insights = usePinterestInsights(account.id, {
    from: range.from,
    to: range.to,
  })
  const envelope = insights.data
  // No add-on, no profile: nothing to show, and nothing to say on this page.
  if (envelope && (!envelope.available || !envelope.data)) return null
  const data = envelope?.data
  const total = (m: PinterestInsightMetric) => data?.metrics[m]?.total
  const span =
    data?.dateRange.since && data.dateRange.until
      ? formatDateRange(
          localDay(data.dateRange.since),
          localDay(data.dateRange.until),
          { month: 'short', day: 'numeric' },
        )
      : ''
  const gained = total('followers_gained')
  const lost = total('followers_lost')
  // Only with both halves: a gain with no loss reported isn't the net.
  const net =
    gained !== undefined && lost !== undefined ? gained - lost : undefined

  return (
    <GridCell span="half">
      <Card
        title={
          account.username
            ? t('pinterest.analytics.card', { handle: account.username })
            : t('pinterest.analytics.cardNoHandle', {
                name: accountLabel(account),
              })
        }
        aside={t('pinterest.analytics.addon')}
      >
        {insights.isError ? (
          <p className="text-sm text-tertiary-foreground">
            {t('pinterest.analytics.failed')}
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Figure
                label={t('pinterest.analytics.outboundClicks')}
                value={total('outbound_clicks')}
                sub={
                  span
                    ? t('pinterest.analytics.outboundClicksSub', {
                        range: span,
                      })
                    : undefined
                }
                loading={insights.isPending}
              />
              <Figure
                label={t('pinterest.analytics.pinClicks')}
                value={total('pin_clicks')}
                sub={t('pinterest.analytics.pinClicksSub')}
                loading={insights.isPending}
              />
              <Figure
                label={t('pinterest.analytics.followers')}
                value={total('follower_count')}
                sub={
                  net === undefined
                    ? undefined
                    : net >= 0
                      ? t('pinterest.analytics.followersGained', {
                          count: formatNumber(net),
                        })
                      : t('pinterest.analytics.followersLost', {
                          count: formatNumber(-net),
                        })
                }
                loading={insights.isPending}
              />
            </div>
            <p className="text-xs text-tertiary-foreground">
              {t('pinterest.analytics.footnote')}
            </p>
          </div>
        )}
      </Card>
    </GridCell>
  )
}

/** One figure: its name, the number, and what it counts. */
function Figure({
  label,
  value,
  sub,
  loading,
}: {
  label: string
  value: number | undefined
  sub?: string
  loading: boolean
}) {
  return (
    <div className="flex flex-col gap-1 bg-secondary px-4 py-3">
      <span className="text-xs text-tertiary-foreground">{label}</span>
      {loading ? (
        <Skeleton className="h-7 w-20" />
      ) : (
        <span className="font-display text-2xl font-medium leading-none tabular-nums text-foreground">
          {value === undefined ? '—' : formatNumber(value)}
        </span>
      )}
      {sub && <span className="text-xs text-tertiary-foreground">{sub}</span>}
    </div>
  )
}
