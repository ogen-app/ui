import { useMemo } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  envelopeUnavailable,
  fetchAnalyticsOverview,
  type AnalyticsWindowQuery,
} from '@/services/api/analytics'
import { buildNowView } from '@/lib/analyticsOverviewView'
import { canonicalPlatforms, platformsKey } from '@/lib/analyticsPlatformScope'
import type { NowView } from '@/components/analytics/types'
import type { AnalyticsWindow } from '@/types/analytics'

/**
 * The workspace's cumulative overview (CON-237): one call, five cards, a series
 * per metric and the deterministic callouts.
 *
 * Tenant-scoped, and narrowed by the scope bar's platforms like the other two
 * reads (CON-289) — so the set is part of the key.
 */
export const ANALYTICS_OVERVIEW_KEY = ['analytics', 'overview'] as const

export function analyticsOverviewKey(
  period: AnalyticsWindowQuery,
  platforms: readonly string[] = [],
  campaignId = '',
) {
  return [
    ...ANALYTICS_OVERVIEW_KEY,
    periodKey(period),
    platformsKey(platforms),
    campaignId,
  ] as const
}

/** A period as one key segment: its span, or its two days. */
export function periodKey(period: AnalyticsWindowQuery): string {
  return period.from && period.to
    ? `${period.from}..${period.to}`
    : (period.window ?? DEFAULT_OVERVIEW_WINDOW)
}

/**
 * The windows the surface offers.
 *
 * All three stay inside the server's 90-day day-bucketing threshold, so the
 * chart is drawn in days whichever is picked and its shape never changes
 * meaning under the reader. Anything past that adapts to weekly buckets on the
 * server, which is a different picture and wants its own design pass before it
 * is offered.
 *
 * The `label` is what the card's heading reads — `periodPhrase` turns a label
 * beginning "last" into "over last 28 days".
 */
export const OVERVIEW_WINDOWS = [
  { window: '7d', label: 'last 7 days' },
  { window: '28d', label: 'last 28 days' },
  { window: '90d', label: 'last 90 days' },
] as const

export const DEFAULT_OVERVIEW_WINDOW = '28d'

export type AnalyticsOverviewResult = {
  view?: NowView
  isPending: boolean
  isError: boolean
  /**
   * Nothing is being measured: no analytics database, no Zernio profile, no
   * Analytics add-on — or a reason this client has never heard of. A setup
   * state, not a fault, and distinct from {@link isEmpty}, which is a workspace
   * that is wired up and simply hasn't published anything yet.
   *
   * Deliberately the fall-through of the two rather than a list of known
   * reasons: `reason` is a plain string the server is free to add to, and an
   * unrecognised one has to be explained rather than crash or read as data.
   */
  isUnavailable: boolean
  /** Wired up, nothing to report: no posts, no followers, no snapshots. */
  isEmpty: boolean
  /**
   * The platforms the answer on screen was fetched for — Zernio slugs, empty
   * for every platform. Not the selection: while a new one is in flight the
   * previous answer stays up (`keepPreviousData`), and a card naming the
   * pending platforms over it would say "nothing on LinkedIn" about a read
   * that counted everything.
   */
  platforms: readonly string[]
  /**
   * The window the answer on screen covers, as the server resolved it — what
   * the assistant is told the reader is looking at, never one worked out here
   * from the shorthand.
   */
  range?: AnalyticsWindow
  /**
   * The campaign the answer on screen was fetched for, like `platforms`: not
   * the picker's, which runs ahead of it while the next answer is in flight.
   */
  campaignId?: string
  /**
   * The relative span the answer on screen was fetched for (`28d`), absent
   * for a range — like `platforms`, the answer's and not the picker's, so the
   * assistant never hears a new preset beside the old one's dates.
   */
  preset?: string
}

export function useAnalyticsOverview(
  period: AnalyticsWindowQuery = { window: DEFAULT_OVERVIEW_WINDOW },
  /** Zernio slugs to narrow to; empty for every platform. */
  platforms: readonly string[] = [],
  /** The campaign to narrow to; absent for the whole workspace. */
  campaignId?: string,
): AnalyticsOverviewResult {
  const { t } = useTranslation()
  const scope = canonicalPlatforms(platforms)
  const query = useQuery({
    queryKey: analyticsOverviewKey(period, scope, campaignId),
    // The set travels with the answer, so the card can name what it counted.
    queryFn: async () => ({
      platforms: scope,
      campaignId,
      preset: period.from && period.to ? undefined : period.window,
      envelope: await fetchAnalyticsOverview({
        ...period,
        platforms: scope,
        campaignId,
      }),
    }),
    // The figures move when the refresh sweep writes, not when the user does
    // anything here, so re-reading on every mount buys nothing.
    staleTime: 5 * 60_000,
    // A workspace that isn't set up answers 200 with `available: false` rather
    // than failing, so there is no unavailable-shaped error to skip retries
    // for — the ordinary policy is right.
    retry: 2,
    // A multi-select is clicked several times in a row, and a card that drops
    // to a skeleton on every mark reads as a page reload. The board and the
    // lessons card already hold their last answer the same way.
    placeholderData: keepPreviousData,
  })

  const envelope = query.data?.envelope
  const withheld = envelope ? envelopeUnavailable(envelope) : false
  const overview = envelope && !withheld ? envelope.data : null

  // `t` alone, and it is enough: react-i18next rebuilds `t` when the language
  // changes (its snapshot is cached on `lng`), so a switch invalidates this
  // memo and every phrase built below is rebuilt in the new language.
  // Asked for by date when the answer came with no preset: its heading then
  // names the dates, not "last N days".
  const dated = !!query.data && !query.data.preset
  const view = useMemo(
    () => (overview ? buildNowView(t, overview, dated) : undefined),
    [overview, t, dated],
  )

  return {
    view,
    isPending: query.isPending,
    isError: query.isError,
    isUnavailable: withheld && envelope?.reason !== 'no_data',
    isEmpty: withheld && envelope?.reason === 'no_data',
    platforms: query.data?.platforms ?? scope,
    campaignId: query.data ? query.data.campaignId : campaignId,
    preset: query.data?.preset,
    range: overview?.window,
  }
}
