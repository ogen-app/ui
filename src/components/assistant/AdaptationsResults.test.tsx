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
  })
})

describe('the adaptations a carry-over updated', () => {
  it('names them on a thread reopened from the list, with no editor open', async () => {
    api.getPost.mockResolvedValue(MESSAGE)
    show(
      { carried: { saved: [{ postId: 'x1', versionNumber: 7 }], skipped: [] } },
      { cached: false },
    )
    expect(
      await screen.findByRole('link', { name: 'X (Twitter)' }),
    ).toBeTruthy()
    expect(api.getPost).toHaveBeenCalledWith('li')
  })

  it('is DONE with a row per post, named by its platform, with its version', () => {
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
    expect(screen.getByRole('link', { name: 'X (Twitter)' })).toHaveAttribute(
      'href',
      '/campaigns/c1/posts/x1',
    )
    expect(screen.getByText('Version 7 saved')).toBeTruthy()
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

  it('sets each platform’s rate against its usual, a fall in amber with its word', () => {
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
    // The status word, and the table's caption for a screen reader.
    expect(screen.getAllByText('Across platforms')).toHaveLength(2)
    expect(screen.getByText('3 posts')).toBeTruthy()
    const rows = screen.getAllByRole('row')
    expect(within(rows[1]).getByText('4.1%')).toBeTruthy()
    expect(within(rows[1]).getByText('+92%').className).toContain(
      'text-secondary-foreground',
    )
    const fall = within(rows[2]).getByText('−35%')
    expect(fall.className).toContain('text-warning-ink')
    expect(within(fall).getByText('below usual')).toBeTruthy()
    // Waiting is a clock; untracked never fills in, and says so.
    expect(
      within(rows[3]).getByText('Waiting for Facebook’s numbers'),
    ).toBeTruthy()
    // Reach is never summed; the line says who counts what.
    expect(
      screen.getByText(
        'No single reach figure: LinkedIn and X (Twitter) count impressions and Facebook counts reach.',
      ),
    ).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Open the comparison' }),
    ).toHaveAttribute('href', '/campaigns/c1/posts/li#across-platforms')
  })

  it('says what isn’t out yet, and why a post shows no numbers', () => {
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
    expect(
      screen.getByText('Facebook shares no numbers for this post'),
    ).toBeTruthy()
    expect(
      screen.getByText(
        'Not out yet: Instagram (Auto-publish) and Pinterest (Draft).',
      ),
    ).toBeTruthy()
  })

  it('offers the comparison only where its card is drawn: another post out', () => {
    // The open post the only one published: the card wouldn't show.
    show(stats([row({})]))
    expect(
      screen.queryByRole('link', { name: 'Open the comparison' }),
    ).toBeNull()
  })

  it('has no comparison to open for a post in no message, and no reach line for one metric', () => {
    show(stats([row({})], null))
    expect(screen.getByText('1 post')).toBeTruthy()
    expect(screen.queryByText(/No single reach figure/)).toBeNull()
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
