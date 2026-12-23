import { formatDateRange } from '@/lib/intl'
import type { Campaign } from '@/types/campaigns'

/**
 * A calendar day — `YYYY-MM-DD`, or that day at `T00:00:00Z` as a campaign's
 * dates are stored — as the same day's local midnight, so it reads the same
 * in every timezone. `new Date(value)` would take it for UTC midnight, which
 * is still the day before anywhere west of UTC.
 *
 * Only for days: a real instant, such as a post's `scheduled_at`, is
 * `new Date`'s. A value that isn't a day answers an invalid date.
 */
export function localDay(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** The campaign's window as one span, or null when it isn't fully dated. */
export function campaignWindow(
  campaign: Pick<Campaign, 'start_date' | 'end_date'>,
): string | null {
  if (!campaign.start_date || !campaign.end_date) return null
  const start = localDay(campaign.start_date)
  const end = localDay(campaign.end_date)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null
  return formatDateRange(start, end, { month: 'short', day: 'numeric' })
}
