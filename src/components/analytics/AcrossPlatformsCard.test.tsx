import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { getPlatformByZernioId } from '@/lib/platformDictionary'
import type { PieceStats, PieceStatsPost } from '@/types/analytics'
import type { PieceMember, PieceSummary, Post } from '@/types/posts'
import { AcrossPlatformsCard } from './AcrossPlatformsCard'
import { PostPerformanceSection } from './PostPerformanceSection'

/**
 * The post screen's "Across platforms" (CON-641): when it shows, what it adds
 * up and what it only sets side by side, and where it sits.
 */

const location = vi.hoisted(() => ({ hash: '' }))
vi.mock('@tanstack/react-router', async () => {
  const { forwardRef } = await import('react')
  return {
    useLocation: () => location,
    Link: forwardRef<
      HTMLAnchorElement,
      { children: ReactNode; to: string; params: { postId: string } }
    >(function Link({ children, to: _to, params, ...props }, ref) {
      return (
        <a ref={ref} href={`#${params.postId}`} {...props}>
          {children}
        </a>
      )
    }),
  }
})
const ACCOUNTS: Record<string, { display_name: string; username: string }> = {
  a1: { display_name: 'Northwind', username: 'northwind' },
  a2: { display_name: 'Northwind Careers', username: 'nwcareers' },
}
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({
    resolve: (id: string) => getPlatformByZernioId(id),
    account: (id: string) =>
      ACCOUNTS[id] && { id, avatar_url: '', ...ACCOUNTS[id] },
  }),
}))

const read = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
  enabled: [] as boolean[],
}))
vi.mock('@/hooks/useMessageAnalytics', () => ({
  usePieceAnalytics: (_piece: unknown, enabled: boolean) => {
    read.enabled.push(enabled)
    return read.current
  },
}))

const SETTLED = {
  isPending: false,
  isError: false,
  isUnavailable: false,
  isEmpty: false,
  gone: false,
}

const member = (
  post_id: string,
  platform_id: string,
  status: PieceMember['status'] = 'published',
  social_account_id = 'a1',
): PieceMember => ({
  post_id,
  platform_id,
  social_account_id,
  post_type: 'text-post',
  status,
  scheduled_at: null,
})

const piece = (members: PieceMember[]): PieceSummary => ({
  id: 'pc1',
  original_post_id: 'li',
  is_original: false,
  size: members.length,
  ready: 0,
  members,
})

const PIECE = piece([
  member('li', 'linkedin'),
  member('fb', 'facebook'),
  member('x', 'twitter'),
  member('th', 'threads', 'scheduled'),
])

const post = (id: string, p: PieceSummary | null = PIECE) =>
  ({ id, campaign_id: 'c1', piece: p }) as unknown as Post

const row = (over: Partial<PieceStatsPost>): PieceStatsPost => ({
  post_id: 'li',
  platform_id: 'linkedin',
  social_account_id: 'a1',
  is_original: false,
  published_at: '2026-12-15T09:00:00Z',
  seen_by: { metric: 'impressions', value: 20_000 },
  reactions: 700,
  comments: 50,
  shares: 70,
  link_clicks: 100,
  engagements: 820,
  interactions: 920,
  engagement_rate: 0.041,
  against_typical: 1.92,
  direction: 'above',
  baseline: null,
  metrics_state: 'ready',
  ...over,
})

const STATS: PieceStats = {
  piece_id: 'pc1',
  posts: [
    row({ is_original: true }),
    row({
      post_id: 'fb',
      platform_id: 'facebook',
      seen_by: { metric: 'reach', value: 3_000 },
      reactions: 60,
      comments: 10,
      shares: 5,
      link_clicks: 12,
      engagements: 75,
      interactions: 87,
      engagement_rate: 0.025,
      against_typical: 0.7,
      direction: 'below',
    }),
    row({
      post_id: 'x',
      platform_id: 'twitter',
      seen_by: null,
      reactions: 0,
      comments: 0,
      shares: 0,
      link_clicks: 0,
      engagements: null,
      interactions: null,
      engagement_rate: null,
      against_typical: null,
      direction: null,
      metrics_state: 'awaiting_platform',
    }),
  ],
  totals: {
    reactions: 760,
    comments: 60,
    shares: 75,
    link_clicks: 112,
    engagements: 895,
    interactions: 1007,
  },
  best_post_id: 'li',
  updated_at: '2026-12-29T10:00:00Z',
}

/** A sentence whose words are split over elements: the lead, with its bold. */
const sentence = (text: string) => (_: string, el: Element | null) =>
  el?.tagName === 'P' && el.textContent === text

function show(over: Record<string, unknown> = {}, open = post('fb')) {
  read.current = { ...SETTLED, data: STATS, ...over }
  return render(<AcrossPlatformsCard post={open} campaignId="c1" />)
}

describe('AcrossPlatformsCard', () => {
  it('stays away, and asks nothing, while no other post is out', () => {
    read.enabled = []
    const alone = piece([
      member('fb', 'facebook'),
      member('li', 'linkedin', 'scheduled'),
    ])
    const { container } = show({}, post('fb', alone))
    expect(container).toBeEmptyDOMElement()
    expect(read.enabled).toEqual([false])

    const none = show({}, post('fb', null))
    expect(none.container).toBeEmptyDOMElement()
  })

  it('leads with where the message did best, and adds up only what adds up', () => {
    show()
    expect(
      screen.getByText(
        sentence(
          'This message did best on LinkedIn: 4.1% engagement, about twice what LinkedIn posts usually get.',
        ),
      ),
    ).toHaveClass('text-xl')
    // The platform in bold (7.1-A, CON-675).
    expect(screen.getByText('LinkedIn', { selector: 'b' })).toBeInTheDocument()
    // Two of three reported: the waiting one is not counted in.
    expect(screen.getByText('All 2 posts added up')).toHaveClass('uppercase')
    // Interactions count link clicks, and the column adds up to the tile.
    expect(screen.getByText('1,007')).toBeInTheDocument()
    expect(
      screen.getByText('reactions, comments, shares, clicks'),
    ).toBeInTheDocument()
    expect(screen.getByText('920')).toBeInTheDocument()
    expect(screen.getByText('87')).toBeInTheDocument()
    expect(screen.getByText('112')).toBeInTheDocument()
    // Who saw them is set side by side, never summed (20,000 + 3,000).
    expect(screen.queryByText('23,000')).not.toBeInTheDocument()
    expect(
      screen.getByText('1 more isn’t out yet.', { exact: false }),
    ).toBeInTheDocument()
  })

  it('sets each post beside the others, this one unlinked', () => {
    show()
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(rows).toHaveLength(4)

    const [, li, fb, x] = rows
    expect(within(li).getByRole('link')).toHaveAttribute('href', '#li')
    expect(within(li).getByText('LinkedIn · Text post')).toBeInTheDocument()
    expect(within(li).getByText('Original')).toBeInTheDocument()
    expect(within(li).getByText('20,000')).toBeInTheDocument()
    expect(within(li).getByText('+92%')).toBeInTheDocument()
    expect(within(li).getByText('above usual')).toBeInTheDocument()

    expect(within(fb).queryByRole('link')).not.toBeInTheDocument()
    // Tinted, and named for a reader (7.1-A, CON-675).
    expect(fb).toHaveClass('bg-accent/10')
    expect(li).not.toHaveClass('bg-accent/10')
    expect(within(fb).getByText('This post')).toHaveClass('sr-only')
    expect(within(fb).getByText('−30%')).toHaveClass('text-negative')

    // Waiting: one quiet cell where the four figures would be, never zeros.
    const cells = within(x).getAllByRole('cell')
    expect(cells).toHaveLength(1)
    expect(cells[0]).toHaveTextContent('Waiting for X’s numbers')
  })

  it('puts "since each was published" at the header’s end, as a label', () => {
    show()
    expect(screen.getByText('2 posts', { exact: false })).toBeInTheDocument()
    expect(screen.getByText('Since each was published')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Since/ })).toBeNull()
  })

  it('names the account where two of the message’s posts share a platform', () => {
    const twoPages: PieceStats = {
      ...STATS,
      posts: [
        row({ is_original: true }),
        row({
          post_id: 'li2',
          social_account_id: 'a2',
          direction: 'typical',
          against_typical: 1,
        }),
      ],
    }
    show(
      { data: twoPages },
      post(
        'li2',
        piece([
          member('li', 'linkedin'),
          member('li2', 'linkedin', 'published', 'a2'),
        ]),
      ),
    )
    expect(
      screen.getByText(
        sentence(
          'This message did best on LinkedIn (Northwind): 4.1% engagement, about twice what LinkedIn posts usually get.',
        ),
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText('LinkedIn (Northwind Careers) · Text post'),
    ).toBeInTheDocument()
  })

  it('says the others are waiting while none has reported', () => {
    show({
      data: {
        ...STATS,
        posts: STATS.posts!.map((p) => ({
          ...p,
          metrics_state: 'awaiting_platform' as const,
        })),
      },
    })
    expect(
      screen.getByText(
        'The other platforms haven’t reported yet. This usually takes a few hours.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('says a failure as one, and shows nothing for the other answers', () => {
    show({ isError: true, data: undefined })
    expect(
      screen.getByText('Couldn’t load the other platforms’ numbers'),
    ).toBeInTheDocument()

    for (const state of ['isPending', 'isUnavailable', 'isEmpty', 'gone']) {
      const { container } = show({ [state]: true, data: undefined })
      expect(container).toBeEmptyDOMElement()
    }
  })
})

describe('Open the comparison (CON-642)', () => {
  it('scrolls the card into view once it has numbers, when the address points at it', () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    location.hash = 'across-platforms'
    show()
    expect(scroll).toHaveBeenCalledWith({ block: 'start' })
    location.hash = ''
  })

  it('says no other post is out yet when the link lands on a message with none (CON-676)', () => {
    Element.prototype.scrollIntoView = vi.fn()
    location.hash = 'across-platforms'
    const alone = piece([
      member('fb', 'facebook'),
      member('li', 'linkedin', 'scheduled'),
    ])
    show({}, post('fb', alone))
    expect(
      screen.getByText(
        'Only this post is out so far. The message’s other posts are set beside it here once they go out.',
      ),
    ).toBeInTheDocument()
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    location.hash = ''
  })

  it('stays where it is otherwise', () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    show()
    expect(scroll).not.toHaveBeenCalled()
  })
})

describe('where it sits on the post screen', () => {
  const across = <section aria-label="across" />

  it('above the post’s own note before this post is measured', () => {
    render(
      <PostPerformanceSection
        result={{ state: 'waiting' }}
        onAddPostLink={vi.fn()}
        across={across}
      />,
    )
    const across_ = screen.getByRole('region', { name: 'across' })
    const note = screen.getByText(/numbers/i, { selector: 'p' })
    expect(
      across_.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('still there for a post its platform shares no numbers for', () => {
    render(
      <PostPerformanceSection
        result={{ state: 'waiting' }}
        onAddPostLink={vi.fn()}
        noStats={{}}
        across={across}
      />,
    )
    expect(screen.getByRole('region', { name: 'across' })).toBeInTheDocument()
  })
})
