import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { campaignPostsKey } from '@/lib/queryKeys'
import { ApiError } from '@/services/api/errors'
import { useCalendarPeekStore } from '@/stores/calendarPeekStore'
import type { PieceDetail, PieceMember, Post } from '@/types/posts'
import { PiecePeek } from './PiecePeek'

vi.mock('@tanstack/react-router', async () => {
  const { forwardRef } = await import('react')
  return {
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
    useParams: () => ({ view: 'week' }),
    useRouterState: () => '/campaigns/c1/calendar/2026-12-15/week',
  }
})
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({
    resolve: (id: string) => ({
      name: { li: 'LinkedIn', fb: 'Facebook', x: 'X' }[id] ?? id,
      icon: () => null,
      color: 'currentColor',
      postTypes: [],
    }),
  }),
}))
vi.mock('@/hooks/useCampaigns', () => ({
  useCampaign: () => ({ data: { name: 'Spring launch' } }),
}))
vi.mock('@/hooks/useCalendarSettings', () => ({
  useCalendarSettings: () => ({
    card: { week: { image: false }, month: { image: false } },
  }),
}))
const getPostPiece = vi.hoisted(() => vi.fn())
vi.mock('@/services/api/posts', async (original) => ({
  ...(await original<typeof import('@/services/api/posts')>()),
  getPostPiece,
}))

const IDS = ['li', 'fb', 'x']
const members: PieceMember[] = IDS.map((id, i) => ({
  post_id: id,
  platform_id: id,
  social_account_id: '',
  post_type: 'text-post',
  status: i === 0 ? 'scheduled' : 'draft',
  scheduled_at: `2026-12-${15 + i}T09:00:00Z`,
}))
const row = (id: string): Post =>
  ({
    id,
    campaign_id: 'c1',
    platform_id: id,
    platform_post_type: 'text-post',
    thread_segments: [],
    title: 'Why we stopped writing briefs',
    status: members.find((m) => m.post_id === id)!.status,
    scheduled_at: members.find((m) => m.post_id === id)!.scheduled_at,
    piece: {
      id: 'pc1',
      original_post_id: 'li',
      is_original: id === 'li',
      size: 3,
      ready: 1,
      members,
    },
  }) as unknown as Post

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  // The calendar already holds the rows.
  qc.setQueryData(campaignPostsKey('c1'), IDS.map(row))
  render(
    <QueryClientProvider client={qc}>
      <button>opener</button>
      <div className="relative">
        <PiecePeek />
      </div>
    </QueryClientProvider>,
  )
  return qc
}

const openFrom = (postId: string, fromRow = true) =>
  act(() => {
    screen.getByText('opener').focus()
    useCalendarPeekStore.getState().open('pc1', postId, fromRow)
  })

afterEach(() => {
  act(() => useCalendarPeekStore.getState().close())
  getPostPiece.mockReset()
})

describe('the peek (CON-637)', () => {
  it('draws every post at once from what the calendar holds', () => {
    getPostPiece.mockReturnValue(new Promise(() => {}))
    setup()
    openFrom('fb')
    const dialog = screen.getByRole('dialog', {
      name: 'Why we stopped writing briefs',
    })
    expect(dialog).toHaveTextContent('Spring launch')
    expect(dialog).toHaveTextContent('1 of 3 ready')
    expect(
      screen.getAllByRole('link', { name: /Text post|text-post/ }),
    ).toHaveLength(3)
    // On the row it was opened from.
    expect(document.activeElement).toHaveAttribute('data-peek-row', 'fb')
  })

  it('starts on the first row when opened from the footer', () => {
    getPostPiece.mockReturnValue(new Promise(() => {}))
    setup()
    openFrom('fb', false)
    expect(document.activeElement).toHaveAttribute('data-peek-row', 'li')
  })

  it('moves its cursor with the arrows, and the week greys that post', () => {
    getPostPiece.mockReturnValue(new Promise(() => {}))
    setup()
    openFrom('li')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(document.activeElement).toHaveAttribute('data-peek-row', 'fb')
    expect(useCalendarPeekStore.getState().hoveredPostId).toBe('fb')
  })

  it('closes on Esc and gives focus back to where it was opened from', () => {
    getPostPiece.mockReturnValue(new Promise(() => {}))
    setup()
    openFrom('li')
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(useCalendarPeekStore.getState().pieceId).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByText('opener'))
  })

  it('hints its keys as the mockup does: one ↑↓ cap, ↵ and Esc (CON-671)', () => {
    getPostPiece.mockReturnValue(new Promise(() => {}))
    setup()
    openFrom('li')
    const caps = Array.from(
      screen.getByRole('dialog').querySelectorAll('kbd'),
      (k) => k.textContent,
    )
    expect(caps).toEqual(expect.arrayContaining(['↑↓', '↵', 'Esc']))
    expect(caps).not.toContain('↑')
    expect(caps).not.toContain('Enter')
  })

  it('takes the full posts when they answer', async () => {
    const detail: PieceDetail = {
      piece: {
        id: 'pc1',
        campaign_id: 'c1',
        original_post_id: 'li',
        created_at: '2026-12-01T00:00:00Z',
      },
      posts: [...IDS.map(row), { ...row('x'), id: 'ig', platform_id: 'ig' }],
    }
    getPostPiece.mockResolvedValue(detail)
    setup()
    openFrom('li')
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(4))
    expect(getPostPiece).toHaveBeenCalledWith('li')
  })

  it('closes when the post has left its message', async () => {
    getPostPiece.mockRejectedValue(
      new ApiError(404, 'the post is not in a set', 'not_in_piece'),
    )
    setup()
    openFrom('li')
    await waitFor(() =>
      expect(useCalendarPeekStore.getState().pieceId).toBeNull(),
    )
  })

  it('keeps the posts it has when a refresh fails behind them', async () => {
    getPostPiece.mockResolvedValueOnce({
      piece: {
        id: 'pc1',
        campaign_id: 'c1',
        original_post_id: 'li',
        created_at: '2026-12-01T00:00:00Z',
      },
      posts: IDS.map(row),
    } satisfies PieceDetail)
    const qc = setup()
    openFrom('li')
    await waitFor(() => expect(getPostPiece).toHaveBeenCalledTimes(1))
    getPostPiece.mockRejectedValue(new ApiError(503, 'down'))
    await act(() => qc.refetchQueries({ queryKey: ['posts', 'piece', 'pc1'] }))
    expect(screen.queryByText("Couldn't load these posts.")).toBeNull()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('offers to try again on any other failure', async () => {
    getPostPiece.mockRejectedValue(new ApiError(503, 'down'))
    setup()
    openFrom('li')
    expect(
      await screen.findByText("Couldn't load these posts."),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Try again' }),
    ).toBeInTheDocument()
  })
})
