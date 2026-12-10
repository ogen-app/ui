import { describe, expect, it } from 'vitest'
import { t } from '@/test/i18n'
import {
  buildPostPerformanceView,
  readComparisons,
  readMaturity,
  readMetrics,
  readPace,
  readPublication,
  readSeries,
  readSeriesPoints,
  readTypical,
  type PostFacts,
} from '@/lib/postAnalyticsView'
import type {
  AnalyticsMetrics,
  PostAnalyticsSnapshot,
  PostStats,
  PostStatsCard,
} from '@/types/analytics'

/**
 * What the mapper does with the wire, and — more to the point — what it
 * refuses to invent.
 *
 * Three rules are load-bearing enough to be argued with here rather than read
 * out of a component: a zero from a platform that cannot measure the thing is
 * an absence, `error_message` is the only signal worth branching on, and
 * nothing claims a post has finished earning.
 */

const ZERO: AnalyticsMetrics = {
  impressions: 0,
  reach: 0,
  likes: 0,
  comments: 0,
  shares: 0,
  saves: 0,
  clicks: 0,
  views: 0,
  engagement_rate: 0,
}

const FACTS: PostFacts = {
  title: 'How we cut our render time in half',
  platform: 'linkedin',
  format: 'Text post',
  publishedAt: '2026-08-30T06:00:00Z',
  scheduledAt: null,
  campaign: 'Launch',
  socialAccountId: 'our-account-1',
}

const NOW = new Date('2026-08-30T12:00:00Z')

function snapshot(
  over: Partial<PostAnalyticsSnapshot> = {},
): PostAnalyticsSnapshot {
  return {
    post_id: 'p1',
    publisher: 'zernio',
    publisher_post_id: 'z1',
    sync_status: 'synced',
    metrics_last_updated: '2026-08-30T11:00:00Z',
    last_refreshed_at: '2026-08-30T11:30:00Z',
    analytics: ZERO,
    platform_analytics: [{ platform: 'linkedin', analytics: ZERO }],
    ...over,
  }
}

describe('readMetrics', () => {
  it('drops a zero the platform cannot measure, and keeps one it can', () => {
    // LinkedIn has no saves and does report clicks. Both arrive as `0` — the
    // wire has no way to tell them apart, which is the whole reason the
    // capability table exists.
    const metrics = readMetrics({ ...ZERO, likes: 12 }, 'linkedin')

    expect(metrics.map((m) => m.measure)).toContain('clicks')
    expect(metrics.map((m) => m.measure)).not.toContain('saves')
  })

  it('keeps a non-zero even where the table says the platform never reports it', () => {
    // The table only ever removes zeros. A wrong entry can suppress a genuine
    // zero; it can never hide a number, which is what makes it safe to ship a
    // table built from reading rather than from observation.
    const metrics = readMetrics({ ...ZERO, saves: 9 }, 'linkedin')

    expect(metrics.find((m) => m.measure === 'saves')?.value).toBe(9)
  })

  it('sums interactions from the parts the platform does report', () => {
    const metrics = readMetrics(
      { ...ZERO, likes: 84, comments: 12, shares: 6, saves: 0 },
      'linkedin',
    )

    // Saves are not counted in, because LinkedIn never reported them — and the
    // roll-up survives the missing part rather than withdrawing over it.
    expect(metrics.find((m) => m.measure === 'interactions')?.value).toBe(102)
  })

  it('counts interactions as the server does, without saves', () => {
    // Saves have a measure of their own, and the server's interactions — the
    // history and the typical range drawn against this figure — leave them out.
    const metrics = readMetrics(
      { ...ZERO, likes: 10, comments: 2, shares: 1, saves: 40 },
      'instagram',
    )

    expect(metrics.find((m) => m.measure === 'interactions')?.value).toBe(13)
    expect(metrics.find((m) => m.measure === 'saves')?.value).toBe(40)
  })

  it('divides the rate from reach and interactions, never from the wire', () => {
    // The repro post: Zernio sent 1.229, its percentage of impressions, and the
    // tile read 123.0%. Interactions ÷ reach is the chart's own division.
    const metrics = readMetrics(
      {
        ...ZERO,
        reach: 1817,
        impressions: 2685,
        likes: 30,
        comments: 2,
        shares: 1,
        engagement_rate: 1.229,
      },
      'linkedin',
    )

    expect(
      metrics.find((m) => m.measure === 'engagement_rate')?.value,
    ).toBeCloseTo(33 / 1817)
  })

  it('has no rate with nobody reached, and never falls back to impressions', () => {
    const none = readMetrics(
      { ...ZERO, likes: 5, impressions: 900 },
      'facebook',
    )
    // Twitter reports impressions and no reach at all.
    const twitter = readMetrics(
      { ...ZERO, likes: 5, impressions: 900 },
      'twitter',
    )

    expect(none.map((m) => m.measure)).not.toContain('engagement_rate')
    expect(twitter.map((m) => m.measure)).not.toContain('engagement_rate')
  })

  it('shows views only where a post is judged by them', () => {
    const linkedin = readMetrics({ ...ZERO, views: 400 }, 'linkedin')
    const youtube = readMetrics({ ...ZERO, views: 400 }, 'youtube')

    expect(linkedin.map((m) => m.measure)).not.toContain('views')
    expect(youtube.find((m) => m.measure === 'views')?.value).toBe(400)
  })

  it('carries no comparison of its own — that is CON-250’s', () => {
    const metric = readMetrics({ ...ZERO, reach: 4200 }, 'linkedin').find(
      (m) => m.measure === 'reach',
    )

    expect(metric?.typical).toBeUndefined()
    expect(metric?.expected).toBeUndefined()
  })
})

describe('readPublication', () => {
  it('takes the account and the permalink off the row — they are nowhere else', () => {
    const publication = readPublication(
      snapshot({
        platform_analytics: [
          {
            platform: 'linkedin',
            account_username: 'ogen',
            platform_post_url: 'https://linkedin.com/x',
            analytics: ZERO,
          },
        ],
      }),
      FACTS,
    )

    expect(publication.account).toBe('ogen')
    expect(publication.permalink).toBe('https://linkedin.com/x')
    expect(publication.health.state).toBe('reporting')
  })

  it('branches on error_message and reconnects our account, never Zernio’s', () => {
    const publication = readPublication(
      snapshot({
        platform_analytics: [
          {
            platform: 'linkedin',
            account_id: 'zernio-acct-1',
            sync_status: 'error',
            error_message: 'analytics scope missing',
            reauthorize_url: 'https://zernio.example/reauth',
            analytics: ZERO,
          },
        ],
      }),
      FACTS,
    )

    expect(publication.health).toEqual({
      state: 'not_reporting',
      message: 'analytics scope missing',
      // Ours. `account_id` is the publisher's, and our connections screen has
      // never heard of it.
      reconnectAccountId: 'our-account-1',
    })
  })

  it('keeps the identity when the row is missing entirely', () => {
    const publication = readPublication(
      snapshot({ platform_analytics: [] }),
      FACTS,
    )

    expect(publication.platform).toBe('linkedin')
    expect(publication.account).toBeNull()
    expect(publication.health.state).toBe('reporting')
  })
})

function card(
  metric: PostStatsCard['metric'],
  over: Partial<PostStatsCard> = {},
): PostStatsCard {
  return {
    metric,
    value: 0,
    against_typical: 1,
    delta_pct: 0,
    band: 'typical',
    ...over,
  }
}

function stats(
  over: {
    cards?: PostStatsCard[]
    series?: PostStats['series']
    typical_series?: PostStats['typical_series']
    lifespan?: PostStats['lifespan']
    narrative?: PostStats['overview']['narrative']
    still_counting?: boolean
  } = {},
): PostStats {
  return {
    updated_at: '2026-08-30T11:30:00Z',
    still_counting: over.still_counting ?? true,
    post: {
      post_id: 'p1',
      published_at: '2026-08-30T06:00:00Z',
      age_hours: 6,
    },
    overview: {
      state: 'ready',
      window_label: 'first 6 hours',
      cards: over.cards ?? [],
      narrative: over.narrative ?? [],
    },
    series: over.series ?? {},
    typical_series: over.typical_series ?? {},
    lifespan: over.lifespan ?? {
      half_life_hours: null,
      typical_half_life_hours: null,
      typical_settled_hours: null,
      settled_posts: null,
    },
  }
}

describe('readComparisons', () => {
  it('reads the typical post off the median and the range off the quartiles', () => {
    const [reach] = readComparisons(
      [{ measure: 'reach', value: 1369 }],
      [card('reach', { typical: { p25: 700, p50: 980, p75: 1300 } })],
    )

    expect(reach.typical).toBe(980)
    expect(reach.expected).toEqual({ low: 700, high: 1300 })
  })

  it('carries the server’s multiple and side of usual as they come', () => {
    // The chip and the sentence under the chart read these; re-deriving the
    // side from the quartiles could put them on different sides of the server.
    const [reach] = readComparisons(
      [{ measure: 'reach', value: 1369 }],
      [card('reach', { against_typical: 1.4, band: 'above' })],
    )

    expect(reach.againstTypical).toBe(1.4)
    expect(reach.band).toBe('above')
  })

  it('compares nothing on a thin baseline', () => {
    // "no typical yet" is then exactly what it says, and only on this card.
    const [reach, impressions] = readComparisons(
      [
        { measure: 'reach', value: 1369 },
        { measure: 'impressions', value: 2062 },
      ],
      [
        card('reach', {
          against_typical: null,
          delta_pct: null,
          band: undefined,
          baseline: 'insufficient_history',
        }),
        card('impressions', { typical: { p25: 1, p50: 2, p75: 3 } }),
      ],
    )

    expect(reach).toEqual({ measure: 'reach', value: 1369 })
    expect(impressions.typical).toBe(2)
  })

  it('leaves a figure with no card as it was', () => {
    const views = { measure: 'views' as const, value: 50 }

    expect(readComparisons([views], [card('reach')])).toEqual([views])
  })
})

describe('readSeriesPoints', () => {
  const PUBLISHED = '2026-08-30T06:00:00Z'

  it('turns a running total into what arrived in each hour', () => {
    const points = readSeriesPoints(
      [
        { age_hours: 0, value: 0 },
        { age_hours: 0, value: 120 },
        { age_hours: 1, value: 410 },
        { age_hours: 2, value: 500 },
      ],
      PUBLISHED,
      true,
    )

    // A reading at age 0 was taken inside the first hour, so it lands in the
    // bucket that ends at hour 1.
    expect(points).toEqual([
      { at: '2026-08-30T07:00:00.000Z', hour: 1, value: 120 },
      { at: '2026-08-30T08:00:00.000Z', hour: 2, value: 290 },
      { at: '2026-08-30T09:00:00.000Z', hour: 3, value: 90 },
    ])
  })

  it('fills the hours between readings, so the axis stays elapsed time', () => {
    const points = readSeriesPoints(
      [
        { age_hours: 0, value: 0 },
        { age_hours: 1, value: 100 },
        { age_hours: 4, value: 160 },
      ],
      PUBLISHED,
      true,
    )

    expect(points.map((p) => [p.hour, p.value])).toEqual([
      [1, 0],
      [2, 100],
      [3, 0],
      [4, 0],
      [5, 60],
    ])
  })

  it('sums two readings in the same hour into one bucket', () => {
    const points = readSeriesPoints(
      [
        { age_hours: 2, value: 50 },
        { age_hours: 2, value: 80 },
        { age_hours: 0, value: 20 },
      ],
      PUBLISHED,
      false,
    )

    // Out of order on purpose: the wire is sorted, the mapper does not rely on it.
    expect(points.map((p) => [p.hour, p.value])).toEqual([
      [1, 20],
      [2, 0],
      [3, 60],
    ])
  })

  it('keeps a total revised down, so the running total ends on the figure', () => {
    const points = readSeriesPoints(
      [
        { age_hours: 0, value: 0 },
        { age_hours: 1, value: 300 },
        { age_hours: 2, value: 280 },
      ],
      PUBLISHED,
      true,
    )

    expect(points.map((p) => p.value)).toEqual([0, 300, -20])
    expect(points.reduce((sum, p) => sum + p.value, 0)).toBe(280)
  })

  it('is no history with a single reading behind the opening point', () => {
    // The (0, 0) is the server's, not a reading: counted, one total would be
    // drawn as a line from nothing — the shape nobody recorded.
    expect(
      readSeriesPoints(
        [
          { age_hours: 0, value: 0 },
          { age_hours: 40, value: 1369 },
        ],
        PUBLISHED,
        true,
      ),
    ).toEqual([])
    expect(
      readSeriesPoints([{ age_hours: 0, value: 0 }], PUBLISHED, true),
    ).toEqual([])
    expect(readSeriesPoints([], PUBLISHED, false)).toEqual([])
  })
})

describe('readSeries', () => {
  it('keeps a real reading at hour 0 that is zero on one measure only', () => {
    // Two snapshots, the first inside the first hour: reach 100 → 200 and
    // interactions 0 → 10. The server added no opening, so interactions' zero
    // is a reading, and dropping it would leave one reading and no history.
    const series = readSeries(
      {
        reach: [
          { age_hours: 0, value: 100 },
          { age_hours: 2, value: 200 },
        ],
        interactions: [
          { age_hours: 0, value: 0 },
          { age_hours: 2, value: 10 },
        ],
      },
      '2026-08-30T06:00:00Z',
    )

    expect(series.map((s) => s.measure)).toEqual(['reach', 'interactions'])
    expect(
      series
        .find((s) => s.measure === 'interactions')
        ?.points.map((p) => p.value),
    ).toEqual([0, 0, 10])
  })

  it('drops the server’s opening from every line at once', () => {
    const series = readSeries(
      {
        reach: [
          { age_hours: 0, value: 0 },
          { age_hours: 5, value: 300 },
        ],
        interactions: [
          { age_hours: 0, value: 0 },
          { age_hours: 5, value: 4 },
        ],
      },
      '2026-08-30T06:00:00Z',
    )

    // One snapshot behind the opening on each: no history anywhere.
    expect(series).toEqual([])
  })

  it('keeps the flows and drops the server’s rate', () => {
    const line = [
      { age_hours: 0, value: 0 },
      { age_hours: 1, value: 10 },
      { age_hours: 2, value: 20 },
    ]
    const series = readSeries(
      {
        reach: line,
        interactions: line,
        engagement_rate: [
          { age_hours: 0, value: 0 },
          { age_hours: 1, value: 0.04 },
          { age_hours: 2, value: 0.05 },
        ],
        saves: [{ age_hours: 0, value: 0 }],
      },
      '2026-08-30T06:00:00Z',
    )

    // The rate is divided fresh from interactions and reach on screen, and a
    // measure with too few readings is left out for its card to say so.
    expect(series.map((s) => s.measure)).toEqual(['reach', 'interactions'])
  })
})

describe('readTypical', () => {
  it('reads the usual range at each age, in order, as low, mid and high', () => {
    const [reach] = readTypical({
      reach: [
        { age_hours: 24, p25: 520, p50: 730, p75: 990 },
        { age_hours: 0, p25: 0, p50: 0, p75: 0 },
      ],
    })

    expect(reach.measure).toBe('reach')
    expect(reach.points).toEqual([
      { hour: 0, low: 0, mid: 0, high: 0 },
      { hour: 24, low: 520, mid: 730, high: 990 },
    ])
  })

  it('draws no band from a single point', () => {
    expect(
      readTypical({ saves: [{ age_hours: 5, p25: 1, p50: 2, p75: 3 }] }),
    ).toEqual([])
  })

  it('keeps the rate’s range, which does not open on zero', () => {
    const curves = readTypical({
      engagement_rate: [
        { age_hours: 24, p25: 0.017, p50: 0.025, p75: 0.034 },
        { age_hours: 48, p25: 0.018, p50: 0.026, p75: 0.035 },
      ],
    })

    expect(curves.map((c) => c.measure)).toEqual(['engagement_rate'])
  })
})

describe('readPace', () => {
  it('reads the half-lives and the settling time, nulls and all', () => {
    expect(
      readPace({
        half_life_hours: 9,
        typical_half_life_hours: null,
        typical_settled_hours: 96,
        settled_posts: 42,
      }),
    ).toEqual({ halfLife: 9, typicalHalfLife: null, settledBy: 96 })
  })

  it('is nothing without the statistics', () => {
    expect(readPace(undefined)).toBeNull()
  })
})

describe('readMaturity', () => {
  it('is unpublished with no date', () => {
    expect(readMaturity(null, NOW)).toBe('unpublished')
  })

  it('counts while the post is inside the accrual window', () => {
    expect(readMaturity('2026-08-30T06:00:00Z', NOW)).toBe('counting')
  })

  it('never claims a post has finished earning', () => {
    // `final` would need the workspace's maturation curve, which lives on
    // `/analytics/learnings` and not here. `settling` stays true at any age.
    expect(readMaturity('2026-01-01T00:00:00Z', NOW)).toBe('settling')
  })

  it('takes the server’s still counting over the age rule', () => {
    // Six hours old, but this workspace's posts settle fast.
    expect(readMaturity('2026-08-30T06:00:00Z', NOW, false)).toBe('settling')
    // A month old, and still moving.
    expect(readMaturity('2026-07-30T06:00:00Z', NOW, true)).toBe('counting')
  })
})

describe('buildPostPerformanceView', () => {
  it('says whether the comparison answer came at all', () => {
    expect(
      buildPostPerformanceView(t, snapshot(), FACTS, NOW, stats()).compared,
    ).toBe(true)
    // A failed or withheld read: nothing to compare with, but not because the
    // workspace is young.
    expect(buildPostPerformanceView(t, snapshot(), FACTS, NOW).compared).toBe(
      false,
    )
  })

  it('says how long the figures cover, and when we last looked', () => {
    const view = buildPostPerformanceView(
      t,
      snapshot({ analytics: { ...ZERO, reach: 4200 } }),
      FACTS,
      NOW,
    )

    expect(view.measuredOver).toBe('6 hours')
    expect(view.lastRefreshedAt).toBe('1 hour ago')
    expect(view.maturity).toBe('counting')
  })

  it('leaves the comparisons with no source absent', () => {
    const view = buildPostPerformanceView(t, snapshot(), FACTS, NOW, stats())

    expect(view.percentile).toBeNull()
    expect(view.sample).toBeUndefined()
    expect(view.insights).toEqual([])
  })

  it('stands on its figures alone when there are no statistics', () => {
    const view = buildPostPerformanceView(
      t,
      snapshot({ analytics: { ...ZERO, reach: 4200 } }),
      FACTS,
      NOW,
    )

    expect(view.metrics.find((m) => m.measure === 'reach')).toEqual({
      measure: 'reach',
      value: 4200,
    })
    expect(view.series).toEqual([])
  })

  it('draws the history and the typical range from the statistics', () => {
    const view = buildPostPerformanceView(
      t,
      snapshot({ analytics: { ...ZERO, reach: 900 } }),
      FACTS,
      NOW,
      stats({
        cards: [card('reach', { typical: { p25: 400, p50: 600, p75: 800 } })],
        series: {
          reach: [
            { age_hours: 0, value: 0 },
            { age_hours: 1, value: 500 },
            { age_hours: 3, value: 900 },
          ],
        },
      }),
    )

    expect(view.metrics.find((m) => m.measure === 'reach')).toEqual({
      measure: 'reach',
      value: 900,
      typical: 600,
      expected: { low: 400, high: 800 },
      againstTypical: 1,
      band: 'typical',
    })
    expect(view.series.map((s) => s.measure)).toEqual(['reach'])
  })

  it('carries the band, the pace and the findings from the statistics', () => {
    const view = buildPostPerformanceView(
      t,
      snapshot({ analytics: { ...ZERO, reach: 900 } }),
      FACTS,
      NOW,
      stats({
        still_counting: false,
        typical_series: {
          reach: [
            { age_hours: 0, p25: 0, p50: 0, p75: 0 },
            { age_hours: 6, p25: 400, p50: 600, p75: 800 },
          ],
        },
        lifespan: {
          half_life_hours: 2,
          typical_half_life_hours: 4,
          typical_settled_hours: 96,
          settled_posts: 42,
        },
        narrative: [
          {
            id: 'half_life',
            severity: 'note',
            text: 'Half-life measured across 42 finished posts.',
          },
        ],
      }),
    )

    expect(view.ageHours).toBe(6)
    expect(view.maturity).toBe('settling')
    expect(view.typical.map((c) => c.measure)).toEqual(['reach'])
    expect(view.pace).toEqual({
      halfLife: 2,
      typicalHalfLife: 4,
      settledBy: 96,
    })
    expect(view.insights).toEqual([
      {
        id: 'half_life',
        text: 'Half-life measured across 42 finished posts.',
        tone: 'neutral',
        basis: undefined,
      },
    ])
  })

  it('measures nothing on a post that has not gone out', () => {
    const view = buildPostPerformanceView(
      t,
      snapshot({ analytics: { ...ZERO, reach: 4200 } }),
      { ...FACTS, publishedAt: null },
      NOW,
    )

    expect(view.maturity).toBe('unpublished')
    expect(view.metrics).toEqual([])
    expect(view.measuredOver).toBeUndefined()
  })
})
