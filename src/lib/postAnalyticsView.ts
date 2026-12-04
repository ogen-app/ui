import type { TFunction } from 'i18next'
import type {
  MeasureId,
  PostIdentity,
  PostMaturity,
  PostMetric,
  PostPerformanceView,
  PostSeries,
  PostSeriesPoint,
} from '@/components/analytics/types'
import { isReported, type WireMeasure } from '@/lib/platformMeasures'
import { formatDate, formatRelative } from '@/lib/intl'
import type {
  AnalyticsMetrics,
  PlatformAnalyticsRow,
  PostAnalyticsSnapshot,
  PostStats,
  PostStatsCard,
  PostStatsMetric,
  PostStatsPoint,
} from '@/types/analytics'

/**
 * One post's two answers on the wire — `GET /api/posts/:id/analytics` (CON-93)
 * and `GET /api/analytics/posts/:id` (CON-250) — turned into what the post
 * surface speaks.
 *
 * CON-93 carries the figures and the publication; CON-250 carries how the
 * figures arrived and what a typical post had at the same age. The mapper is
 * where the wire and the design disagree, and the disagreement is the point:
 * the server owns the data, the design owns the questions, and everything the
 * design asks for that has no source is answered *absent* here rather than
 * invented — `percentile`, `sample` and `insight` still have none. See
 * `docs/analytics-contract.md` §5.
 */

/** What the post itself knows about the publication, from its own document. */
export type PostFacts = {
  title: string
  /** A row sqid or the wire slug — `usePlatformCatalog().resolve` takes either. */
  platform: string
  /** Reel, Single image, Carousel — the post type, already labelled. */
  format: string
  /** RFC3339, or `null` for a post that has not gone out. */
  publishedAt: string | null
  /** RFC3339, or `null` when no date is set. Ignored once the post is out. */
  scheduledAt: string | null
  campaign?: string
  /**
   * **Our** `social_account_id`, which is what a reconnect link points at.
   * Never the row's `account_id` — that one is Zernio's, and sending it to our
   * connections screen names an account that screen has never heard of.
   */
  socialAccountId: string | null
}

/**
 * Whether the platform is reporting, or has stopped and said why.
 *
 * Branched on `error_message` being non-empty, which is the one unambiguous
 * signal on the row: `status` and `sync_status` are both opaque strings the
 * publisher owns, and neither has a documented vocabulary we could switch on
 * without guessing.
 */
export type PublicationHealth =
  | { state: 'reporting' }
  | {
      state: 'not_reporting'
      /** The publisher's own prose. Shown as-is; nothing else says why. */
      message: string
      /** Where to send someone to fix it, when the post names an account. */
      reconnectAccountId: string | null
    }

/**
 * The publication facts for a post's one platform — `platform_analytics[0]`.
 *
 * One row, because an Ogen post has one platform and one account
 * (`models/post.go`). The array is a sidecar of facts about that single
 * publication, not a breakdown dimension, and a post fanned out to three
 * platforms is three posts with a row each.
 */
export type PostPublication = {
  platform: string
  /** `account_username`. `null` when the publisher omitted it. */
  account: string | null
  /** `platform_post_url`. `null` when the publisher omitted it. */
  permalink: string | null
  health: PublicationHealth
}

/** The row, or `null` on a snapshot that carries none. */
function publicationRow(
  snapshot: PostAnalyticsSnapshot,
): PlatformAnalyticsRow | null {
  return snapshot.platform_analytics[0] ?? null
}

/**
 * What the post's one platform says about itself.
 *
 * Falls back to the post's own platform when the row is missing entirely — a
 * snapshot with an empty `platform_analytics` still has headline figures, and
 * losing the identity over a missing sidecar would be the wrong trade.
 */
export function readPublication(
  snapshot: PostAnalyticsSnapshot,
  facts: PostFacts,
): PostPublication {
  const row = publicationRow(snapshot)
  if (!row) {
    return {
      platform: facts.platform,
      account: null,
      permalink: null,
      health: { state: 'reporting' },
    }
  }
  return {
    platform: row.platform || facts.platform,
    account: row.account_username || null,
    permalink: row.platform_post_url || null,
    health: row.error_message
      ? {
          state: 'not_reporting',
          message: row.error_message,
          reconnectAccountId: facts.socialAccountId,
        }
      : { state: 'reporting' },
  }
}

/**
 * The wire measures that roll up into one figure on the surface — the server's
 * own sum (`poststats.go`, `performers.go`), so the figure, its history and its
 * typical range are counted alike. Saves are a measure of their own.
 */
const INTERACTION_PARTS: WireMeasure[] = ['likes', 'comments', 'shares']

/** Wire field → the measure it is shown as, for the ones shown one-to-one. */
const DIRECT: [WireMeasure, MeasureId][] = [
  ['reach', 'reach'],
  ['impressions', 'impressions'],
  ['engagement_rate', 'engagement_rate'],
  ['saves', 'saves'],
  ['clicks', 'clicks'],
  ['views', 'views'],
]

/**
 * The figures this post actually reported, as tiles.
 *
 * A measure is here because the platform reported it — `isReported` is what
 * separates *nobody saved this* from *this platform has no idea what a save
 * is*, which the wire cannot say for itself. What a tile compares against comes
 * from CON-250 — see {@link readComparisons}.
 */
export function readMetrics(
  metrics: AnalyticsMetrics,
  platform: string,
): PostMetric[] {
  const out: PostMetric[] = []
  for (const [wire, measure] of DIRECT) {
    if (isReported(platform, wire, metrics[wire])) {
      out.push({ measure, value: metrics[wire] })
    }
  }
  // Interactions is a sum, so it is reported when *any* of its parts is — a
  // platform with no saves still has likes, and dropping the roll-up because
  // one part is missing would lose the figure the card leads with.
  const parts = INTERACTION_PARTS.filter((part) =>
    isReported(platform, part, metrics[part]),
  )
  if (parts.length > 0) {
    out.push({
      measure: 'interactions',
      value: parts.reduce((sum, part) => sum + metrics[part], 0),
    })
  }
  return out
}

/**
 * The usual range at the post's age, laid onto the figures it describes.
 *
 * The median is the typical post and the quartiles its range — both already
 * age-corrected by the server, which scores the post against what the
 * workspace's posts on the same platform had **at the same age**. A card on a
 * thin baseline carries `insufficient_history` and no range, and its figure
 * keeps no comparison: "no typical yet" is then exactly what it says.
 */
export function readComparisons(
  metrics: PostMetric[],
  cards: PostStatsCard[],
): PostMetric[] {
  return metrics.map((metric) => {
    const card = cards.find((c) => c.metric === metric.measure)
    if (!card?.typical || card.baseline === 'insufficient_history') {
      return metric
    }
    const { p25, p50, p75 } = card.typical
    return { ...metric, typical: p50, expected: { low: p25, high: p75 } }
  })
}

/** The flows a series is kept for. The rate is derived, never carried. */
const SERIES_MEASURES: PostStatsMetric[] = [
  'reach',
  'impressions',
  'interactions',
  'saves',
  'clicks',
]

const HOUR_MS = 3_600_000

/**
 * A running total since publishing, as what arrived in each hour.
 *
 * The wire is a total at each reading; the view holds what arrived in a bucket,
 * because buckets sum into days and accumulate back into the total and a total
 * cannot be taken apart again (`PostSeriesPoint.value`). So each reading
 * contributes its difference from the one before, into the hour it was taken
 * in: `age_hours` is rounded down, so a reading at `h` lands in the bucket
 * ending at `h + 1`.
 *
 * - **A total revised down is kept as a negative hour.** Clamping it would
 *   leave the running total above the figure the card leads with, for good.
 * - **Hours between readings are zeros.** A snapshot is written only when a
 *   figure changes, so a gap is an hour nothing moved — or one nobody checked,
 *   in which case what arrived lands on the next reading. Either way the chart
 *   spaces its points by index, and an hour left out would pull the ones after
 *   it closer to publication than they were.
 * - **Under two readings is no history.** The server opens every line on
 *   (0, 0) when its first snapshot is later, and that point is not a reading:
 *   counted, it would turn one total into a line from nothing, which is exactly
 *   the shape nobody recorded. Asked of the readings rather than of the
 *   buckets, because the buckets of one reading at hour 40 are forty.
 *
 * Whether the first point is that opening is `opened`, decided across every
 * line by {@link readSeries}: a real reading at hour 0 can be zero on one
 * measure and not on another, and only the opening is zero on all of them.
 */
export function readSeriesPoints(
  points: PostStatsPoint[],
  publishedAt: string,
  opened: boolean,
): PostSeriesPoint[] {
  const readings = [...points].sort((a, b) => a.age_hours - b.age_hours)
  if (opened) readings.shift()
  if (readings.length < 2) return []

  const arrived = new Map<number, number>()
  let previous = 0
  for (const { age_hours, value } of readings) {
    const hour = age_hours + 1
    arrived.set(hour, (arrived.get(hour) ?? 0) + value - previous)
    previous = value
  }

  const start = Date.parse(publishedAt)
  const last = readings[readings.length - 1].age_hours + 1
  return Array.from({ length: last }, (_, i) => ({
    at: new Date(start + (i + 1) * HOUR_MS).toISOString(),
    hour: i + 1,
    value: arrived.get(i + 1) ?? 0,
  }))
}

/**
 * Every flow's history. A measure with too few readings is left out, which is
 * what the card reads as "no history recorded".
 *
 * The server's `engagement_rate` line is ignored on purpose: the rate is
 * divided fresh from interactions and reach at whatever bucketing is on screen,
 * so it can never disagree with the two cards it is made from.
 */
export function readSeries(
  series: PostStats['series'],
  publishedAt: string,
): PostSeries[] {
  // The server opens every line or none — one rule over the same snapshots — so
  // the opening is the hour-0 point that is zero on every line at once.
  const lines = Object.values(series).filter((line) => line.length > 0)
  const opened =
    lines.length > 0 &&
    lines.every((line) =>
      line.some((point) => point.age_hours === 0 && point.value === 0),
    )
  return SERIES_MEASURES.flatMap((measure) => {
    const points = readSeriesPoints(series[measure] ?? [], publishedAt, opened)
    return points.length > 0 ? [{ measure, points }] : []
  })
}

/**
 * The server's own boundary for "this post is still earning": `/performers`
 * marks a row `reach_still_accruing` under three days. Reused rather than
 * invented so the two surfaces never disagree about the same post.
 */
const STILL_COUNTING_HOURS = 72

/**
 * How far along a post's numbers are.
 *
 * **`final` is never returned.** Saying a post has stopped earning takes the
 * workspace's own maturation curve — `/analytics/learnings` has one, this
 * endpoint does not — and claiming it from age alone would put "these numbers
 * are final" on a post that is still moving. `settling` is the honest ceiling:
 * past its peak, still adding a little, which stays true however old the post
 * is.
 */
export function readMaturity(
  publishedAt: string | null,
  now: Date,
): PostMaturity {
  if (!publishedAt) return 'unpublished'
  return hoursSince(publishedAt, now) < STILL_COUNTING_HOURS
    ? 'counting'
    : 'settling'
}

function hoursSince(iso: string, now: Date): number {
  return (now.getTime() - new Date(iso).getTime()) / 3_600_000
}

/**
 * How long the figures cover — `26 hours`, `12 days`.
 *
 * A bare span rather than a relative phrase: the card reads "over its first 26
 * hours", and `formatRelative` would put "26 hours ago" inside it. Which also
 * means it cannot borrow `Intl.RelativeTimeFormat`'s plural rules the way `ago`
 * below does, so the two forms are spelled out in the catalogue instead.
 */
function span(t: TFunction, hours: number): string {
  const h = Math.max(0, Math.round(hours))
  if (h < 48) return t('analytics.units.spanHours', { count: h })
  return t('analytics.units.spanDays', { count: Math.round(h / 24) })
}

/** `12 days ago` — through `lib/intl`, so it follows the app's language. */
function ago(hours: number): string {
  return hours < 48
    ? formatRelative(-Math.round(hours), 'hour')
    : formatRelative(-Math.round(hours / 24), 'day')
}

/**
 * One post's snapshot as the surface's view, with its statistics when there
 * are any.
 *
 * `stats` is optional because it is an addition, not the subject: without it
 * the figures still stand, with no history and no comparison under them.
 *
 * `now` is passed rather than read so the age arithmetic is testable — every
 * span and maturity below hangs off it.
 */
export function buildPostPerformanceView(
  t: TFunction,
  snapshot: PostAnalyticsSnapshot,
  facts: PostFacts,
  now: Date,
  stats: PostStats | null = null,
): PostPerformanceView {
  const publication = readPublication(snapshot, facts)
  const maturity = readMaturity(facts.publishedAt, now)
  const hours = facts.publishedAt ? hoursSince(facts.publishedAt, now) : 0

  const post: PostIdentity = {
    title: facts.title,
    platform: publication.platform,
    // The handle it went out as, when the publisher named it. Falling back to
    // the platform would print "Instagram" in a slot whose whole point is that
    // a platform is not an account.
    account: publication.account ?? '',
    socialAccountId: facts.socialAccountId ?? undefined,
    format: facts.format,
    // The card leads with the absolute date and trails the relative one — the
    // date survives a screenshot, the age says how much of the post's life is
    // still ahead. `scheduledFor` only speaks for a post that has not gone
    // out; once it has, the schedule is history the publication supersedes.
    publishedOn: facts.publishedAt
      ? (formatDate(facts.publishedAt, {
          dateStyle: 'medium',
          timeStyle: 'short',
        }) ?? undefined)
      : undefined,
    publishedAgo: facts.publishedAt ? ago(hours) : undefined,
    scheduledFor:
      !facts.publishedAt && facts.scheduledAt
        ? (formatDate(facts.scheduledAt, {
            dateStyle: 'medium',
            timeStyle: 'short',
          }) ?? undefined)
        : undefined,
    campaign: facts.campaign,
    permalink: publication.permalink ?? undefined,
  }

  return {
    maturity,
    post,
    measuredOver: facts.publishedAt ? span(t, hours) : undefined,
    // Nothing ranks one post against the workspace. `/performers` ranks the
    // posts inside a window and returns only its two ends, so a post in the
    // middle of the distribution is absent from every answer it gives.
    percentile: null,
    metrics:
      maturity === 'unpublished'
        ? []
        : readComparisons(
            readMetrics(snapshot.analytics, publication.platform),
            stats?.overview.cards ?? [],
          ),
    series:
      stats && maturity !== 'unpublished'
        ? readSeries(stats.series, facts.publishedAt ?? stats.post.published_at)
        : [],
    insight: null,
    // Display-ready, like every other field on the view: the card renders it
    // straight into "Updated …", so an ISO string would land there verbatim.
    // When Ogen last *looked*, which is the honest reading of a figure that is
    // bumped on every check whether or not the numbers moved.
    lastRefreshedAt: ago(hoursSince(snapshot.last_refreshed_at, now)),
  }
}
