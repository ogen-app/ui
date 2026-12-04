import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/services/api/errors'
import * as service from '@/services/api/postAnalytics'
import type { PostFacts } from '@/lib/postAnalyticsView'
import type {
  AnalyticsMetrics,
  PostAnalyticsSnapshot,
  PostStats,
} from '@/types/analytics'
import type { PostStatus } from '@/types/posts'
import { usePostPerformance } from './usePostPerformance'

/**
 * Which answer the surface is given, for each of the five things the endpoint
 * can say.
 *
 * The two worth arguing about are the ones that arrive as failures and are not
 * failures: a 409 means analytics is *undefined* for this post until somebody
 * links it, and a 200 `pending` means the post is simply ahead of the sweep.
 * Collapsing either into `error` would put a red state on a screen where
 * nothing has gone wrong.
 *
 * And the gate, which is the one that costs real requests: a draft must never
 * reach the network, because the only answer waiting there is the 409.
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
  title: 'What we learned shipping in the open',
  platform: 'linkedin',
  format: 'Single image',
  publishedAt: '2026-08-20T09:00:00Z',
  scheduledAt: null,
  campaign: 'Autumn launch',
  socialAccountId: 'acc_1',
}

const SNAPSHOT: PostAnalyticsSnapshot = {
  post_id: 'post_1',
  publisher: 'zernio',
  publisher_post_id: 'z_1',
  sync_status: 'synced',
  metrics_last_updated: '2026-08-22T06:00:00Z',
  last_refreshed_at: '2026-08-22T07:00:00Z',
  analytics: { ...ZERO, reach: 4210, impressions: 5900, likes: 96 },
  platform_analytics: [
    {
      platform: 'linkedin',
      account_username: 'ogen',
      platform_post_url: 'https://linkedin.com/feed/update/1',
      analytics: { ...ZERO, reach: 4210, impressions: 5900, likes: 96 },
    },
  ],
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

// `null` rather than `undefined` for "no publisher id": passing `undefined`
// explicitly would trigger the default and quietly test the opposite case.
function run(status: PostStatus, publisherPostId: string | null = 'z_1') {
  return renderHook(
    () =>
      usePostPerformance('post_1', status, publisherPostId ?? undefined, FACTS),
    { wrapper },
  )
}

const STATS: PostStats = {
  updated_at: '2026-08-22T07:00:00Z',
  still_counting: true,
  post: {
    post_id: 'post_1',
    published_at: FACTS.publishedAt ?? '',
    age_hours: 5,
  },
  overview: {
    state: 'ready',
    window_label: 'first 5 hours',
    narrative: [],
    cards: [
      {
        metric: 'reach',
        value: 4210,
        against_typical: 1.4,
        delta_pct: 40,
        band: 'above',
        typical: { p25: 2000, p50: 3000, p75: 4000 },
      },
    ],
  },
  series: {
    reach: [
      { age_hours: 0, value: 0 },
      { age_hours: 2, value: 3000 },
      { age_hours: 5, value: 4210 },
    ],
  },
  typical_series: {},
  lifespan: {
    half_life_hours: null,
    typical_half_life_hours: null,
    typical_settled_hours: null,
    settled_posts: null,
  },
}

beforeEach(() => {
  // The statistics are an addition the surface waits for; answered empty
  // unless a test is about them.
  vi.spyOn(service, 'fetchPostStats').mockResolvedValue(null)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('usePostPerformance', () => {
  it('asks nothing of a post that has not gone out', async () => {
    const fetched = vi.spyOn(service, 'fetchPostAnalytics')
    const { result } = run('draft')

    expect(result.current).toEqual({ state: 'unpublished' })
    // The gate is the point: without it every draft anyone opens spends a
    // request to be told 409, and logs a red line saying so.
    expect(fetched).not.toHaveBeenCalled()
    expect(service.fetchPostStats).not.toHaveBeenCalled()
  })

  it('asks nothing of a scheduled post either', () => {
    const fetched = vi.spyOn(service, 'fetchPostAnalytics')
    const { result } = run('scheduled')

    // Zernio holds a submission; the network holds nothing. This is the case a
    // broader "is it submitted?" gate would have got wrong.
    expect(result.current).toEqual({ state: 'unpublished' })
    expect(fetched).not.toHaveBeenCalled()
  })

  it('knows a published post is unlinked without asking', () => {
    const fetched = vi.spyOn(service, 'fetchPostAnalytics')
    const { result } = run('published', null)

    // No `publisher_post_id` means the plain-PUT fallback was taken — the way
    // out for an account Zernio cannot verify. The 409 is already knowable off
    // the document, so spending a request to be told it is pure waste, and on
    // a screen someone reloads all day.
    expect(result.current).toEqual({ state: 'unlinked' })
    expect(fetched).not.toHaveBeenCalled()
    expect(service.fetchPostStats).not.toHaveBeenCalled()
  })

  it('builds the view from a snapshot', async () => {
    vi.spyOn(service, 'fetchPostAnalytics').mockResolvedValue(SNAPSHOT)
    const { result } = run('published')

    await waitFor(() => expect(result.current.state).toBe('measured'))
    if (result.current.state !== 'measured') throw new Error('not measured')
    expect(result.current.view.post.title).toBe(FACTS.title)
    expect(result.current.view.post.account).toBe('ogen')
    expect(
      result.current.view.metrics.find((m) => m.measure === 'reach')?.value,
    ).toBe(4210)
  })

  it('draws the history and the typical post from the statistics', async () => {
    vi.spyOn(service, 'fetchPostAnalytics').mockResolvedValue(SNAPSHOT)
    vi.mocked(service.fetchPostStats).mockResolvedValue(STATS)
    const { result } = run('published')

    await waitFor(() => expect(result.current.state).toBe('measured'))
    if (result.current.state !== 'measured') throw new Error('not measured')
    const { view } = result.current
    expect(view.metrics.find((m) => m.measure === 'reach')?.typical).toBe(3000)
    const reach = view.series.find((s) => s.measure === 'reach')
    expect(reach?.points.reduce((sum, p) => sum + p.value, 0)).toBe(4210)
  })

  it('keeps the figures when the statistics fail', async () => {
    vi.spyOn(service, 'fetchPostAnalytics').mockResolvedValue(SNAPSHOT)
    vi.mocked(service.fetchPostStats).mockRejectedValue(
      new ApiError(404, 'post not found'),
    )
    const { result } = run('published')

    // Without them the screen is what it was before they existed: figures,
    // and no history under them.
    await waitFor(() => expect(result.current.state).toBe('measured'))
    if (result.current.state !== 'measured') throw new Error('not measured')
    expect(result.current.view.series).toEqual([])
  })

  it('waits rather than failing while the sweep has not reached it', async () => {
    vi.spyOn(service, 'fetchPostAnalytics').mockResolvedValue({
      status: 'pending',
      post_id: 'post_1',
    })
    const { result } = run('published')

    await waitFor(() => expect(result.current.state).toBe('waiting'))
    // Nothing to draw yet, so nothing is asked for it.
    expect(service.fetchPostStats).not.toHaveBeenCalled()
  })

  it('separates a post published by hand and never linked', async () => {
    vi.spyOn(service, 'fetchPostAnalytics').mockRejectedValue(
      new ApiError(409, 'post was not published via a publisher'),
    )
    const { result } = run('published')

    // Not an error: there is an action behind this one — give Ogen the URL.
    await waitFor(() => expect(result.current.state).toBe('unlinked'))
  })

  it('separates a deployment with no analytics database', async () => {
    vi.spyOn(service, 'fetchPostAnalytics').mockRejectedValue(
      new ApiError(503, 'post analytics is not available'),
    )
    const { result } = run('published')

    await waitFor(() => expect(result.current.state).toBe('unavailable'))
  })

  it('reports anything else as an error', async () => {
    vi.spyOn(service, 'fetchPostAnalytics').mockRejectedValue(
      new ApiError(404, 'not found'),
    )
    const { result } = run('published')

    await waitFor(() => expect(result.current.state).toBe('error'))
  })
})
