import { render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { getPlatformByZernioId } from '@/lib/platformDictionary'
import { postKey } from '@/hooks/usePost'
import type { PieceStatsPost } from '@/types/analytics'
import type { AdaptationsResults as Results } from '@/types/assistant'
import { AdaptationsResults } from './AdaptationsResults'

/**
 * The post pack's results on a post and its adaptations (CON-642): the drafts
 * made, the adaptations updated, and how the post did everywhere.
 */

vi.mock('@tanstack/react-router', async () => {
  const { forwardRef } = await import('react')
  return {
    Link: forwardRef<
      HTMLAnchorElement,
      {
        children: ReactNode
        to: string
        hash?: string
        params: Record<string, string>
      }
    >(function Link({ children, to, hash, params, ...props }, ref) {
      const path = Object.entries(params).reduce(
        (p, [k, v]) => p.replace(`$${k}`, v),
        to,
      )
      return (
        <a ref={ref} href={`${path}${hash ? `#${hash}` : ''}`} {...props}>
          {children}
        </a>
      )
    }),
  }
})
const api = vi.hoisted(() => ({ getPost: vi.fn() }))
vi.mock('@/services/api/posts', () => ({ getPost: api.getPost }))
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({
    resolve: (id: string) => getPlatformByZernioId(id),
    account: (id: string) =>
      ({ 'li-mk': { display_name: 'Marta Kovalenko' } })[id],
  }),
}))

const SUBJECT = { kind: 'post' as const, postId: 'li', campaignId: 'c1' }

const MESSAGE = {
  id: 'li',
  piece: {
    members: [
      { post_id: 'x1', platform_id: 'twitter', social_account_id: 'x-nw' },
      { post_id: 'fb1', platform_id: 'facebook', social_account_id: 'fb' },
    ],
  },
}

function show(results: Results, { cached = true } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  if (cached) qc.setQueryData(postKey('li'), MESSAGE)
  return render(
    <QueryClientProvider client={qc}>
      <AdaptationsResults results={results} subject={SUBJECT} />
    </QueryClientProvider>,
  )
}

const row = (over: Partial<PieceStatsPost>): PieceStatsPost => ({
  post_id: 'li',
  platform_id: 'linkedin',
  social_account_id: 'li-nw',
  is_original: true,
  published_at: '2026-12-15T09:00:00Z',
  seen_by: { metric: 'impressions', value: 18_400 },
  reactions: 600,
  comments: 40,
  shares: 90,
  link_clicks: 120,
  engagements: 730,
  interactions: 800,
  engagement_rate: 0.041,
  against_typical: 1.92,
  direction: 'above',
  baseline: null,
  metrics_state: 'ready',
  ...over,
})

describe('the drafts an adapt made', () => {
  it('is DONE with a row per draft, linked, and the calendar at its week', () => {
    show({
      made: {
        posts: [
          {
            postId: 'p9',
            campaignId: 'c1',
            title: 'Why we stopped writing briefs',
            platformId: 'threads',
            socialAccountId: 'th-nw',
            postType: 'thread',
            status: 'draft',
            scheduledAt: '2026-12-16T10:00:00',
          },
          {
            postId: 'p10',
            campaignId: 'c1',
            title: 'Why we stopped writing briefs',
            platformId: 'instagram',
            socialAccountId: 'ig-nw',
            postType: '',
            status: 'draft',
            scheduledAt: null,
          },
        ],
        failed: [],
      },
    })
    expect(screen.getByText('Made 2 drafts')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Threads · Thread' }),
    ).toHaveAttribute('href', '/campaigns/c1/posts/p9')
    expect(screen.getByText('Not scheduled')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'See them on the calendar' }),
    ).toHaveAttribute('href', '/campaigns/c1/calendar/2026-12-16/week')
    // "Wed 16 Dec", the day first in English (8.1-A).
    expect(screen.getByText('Wed 16 Dec')).toBeTruthy()
  })

  it('leaves a run that missed a draft to PARTLY DONE alone (CON-676)', () => {
    const { container } = show({
      made: {
        posts: [
          {
            postId: 'p9',
            campaignId: 'c1',
            title: 'Why we stopped writing briefs',
            platformId: 'threads',
            socialAccountId: 'th-nw',
            postType: 'thread',
            status: 'draft',
            scheduledAt: null,
          },
        ],
        failed: [
          { platformId: 'twitter', socialAccountId: 'x-nw', code: 'timeout' },
        ],
      },
    })
    expect(container).toBeEmptyDOMElement()
  })
})

describe('the adaptations a carry-over updated', () => {
  it('names them on a thread reopened from the list, with no editor open', async () => {
    api.getPost.mockResolvedValue(MESSAGE)
    show(
      { carried: { saved: [{ postId: 'x1', versionNumber: 7 }], skipped: [] } },
      { cached: false },
    )
    expect(await screen.findByRole('link', { name: 'X' })).toBeTruthy()
    expect(api.getPost).toHaveBeenCalledWith('li')
  })

  it('is DONE with a row per post, named by its platform, "version saved"', () => {
    show({
      carried: {
        saved: [
          { postId: 'x1', versionNumber: 7 },
          { postId: 'fb1', versionNumber: 3 },
        ],
        skipped: [],
      },
    })
    expect(screen.getByText('Updated 2 posts')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'X' })).toHaveAttribute(
      'href',
      '/campaigns/c1/posts/x1',
    )
    expect(screen.getAllByText('version saved')).toHaveLength(2)
  })
})

describe('how the post did everywhere', () => {
  const stats = (posts: PieceStatsPost[], pieceId: string | null = 'pc1') =>
    ({
      stats: {
        pieceId,
        data: {
          piece_id: pieceId,
          posts,
          totals: {
            reactions: 0,
            comments: 0,
            shares: 0,
            link_clicks: 0,
            engagements: 0,
            interactions: 0,
          },
          best_post_id: null,
          updated_at: '',
        },
        notOut: [],
      },
    }) as Results

  it('sets each platform’s rate against its usual, green up and red down, with its word', () => {
    show(
      stats([
        row({}),
        row({
          post_id: 'x1',
          platform_id: 'twitter',
          seen_by: { metric: 'impressions', value: 4_000 },
          engagement_rate: 0.015,
          against_typical: 0.65,
          direction: 'below',
        }),
        row({
          post_id: 'fb1',
          platform_id: 'facebook',
          seen_by: { metric: 'reach', value: 2_000 },
          engagement_rate: null,
          against_typical: null,
          direction: null,
          metrics_state: 'awaiting_platform',
        }),
      ]),
    )
    // No status word and no title (8.1-B); the caption is a reader's.
    expect(screen.getByText('Across platforms')).toHaveClass('sr-only')
    expect(screen.queryByText('3 posts')).toBeNull()
    const rows = screen.getAllByRole('row')
    expect(
      within(rows[0])
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Engagement rate', 'Rate', 'vs usual'])
    expect(within(rows[1]).getByText('4.1%')).toBeTruthy()
    expect(within(rows[1]).getByText('+92%')).toHaveClass('text-positive')
    const fall = within(rows[2]).getByText('−35%')
    expect(fall).toHaveClass('text-negative')
    expect(within(fall).getByText('below usual')).toBeTruthy()
    expect(within(rows[2]).getByText('X')).toBeTruthy()
    expect(within(rows[3]).getByText('Waiting for numbers')).toBeTruthy()
    // Reach is never summed; a sentence says who counts what.
    expect(
      screen.getByText(
        'I can’t give you one reach figure: LinkedIn and X count impressions and Facebook counts reach.',
      ),
    ).toHaveClass('text-sm')
    expect(
      screen.getByRole('link', { name: 'Open the comparison' }),
    ).toHaveAttribute('href', '/campaigns/c1/posts/li#across-platforms')
  })

  it('says nothing about posts not out yet, and waits for numbers it lacks', () => {
    show({
      stats: {
        ...stats([
          row({}),
          row({
            post_id: 'fb1',
            platform_id: 'facebook',
            seen_by: null,
            engagement_rate: null,
            against_typical: null,
            direction: null,
            metrics_state: 'not_tracked',
          }),
        ]).stats!,
        notOut: [
          { postId: 'ig', platformId: 'instagram', status: 'scheduled' },
          { postId: 'pi', platformId: 'pinterest', status: 'draft' },
        ],
      },
    })
    expect(screen.getByText('Waiting for numbers')).toBeTruthy()
    expect(screen.queryByText(/Not out yet/)).toBeNull()
    expect(screen.queryByText(/Instagram/)).toBeNull()
  })

  it('offers the comparison whenever the post is in a set (CON-676)', () => {
    // The open post the only one published: still in a set.
    show(stats([row({})]))
    expect(
      screen.getByRole('link', { name: 'Open the comparison' }),
    ).toBeTruthy()
  })

  it('has no comparison to open for a post in no message, and no reach line for one metric', () => {
    show(stats([row({})], null))
    expect(screen.queryByText(/one reach figure/)).toBeNull()
    expect(
      screen.queryByRole('link', { name: 'Open the comparison' }),
    ).toBeNull()
  })

  it('draws nothing when there are no numbers to draw', () => {
    const { container } = show({
      stats: { pieceId: 'pc1', reason: 'no_data', notOut: [] },
    })
    expect(container).toBeEmptyDOMElement()
  })
})
