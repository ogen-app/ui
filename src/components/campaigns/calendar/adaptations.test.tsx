import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'

import type { PieceMember, PieceSummary, Post, PostStatus } from '@/types/posts'
import { useCalendarPeekStore } from '@/stores/calendarPeekStore'
import { PostCard } from './PostCard'
import { SlimLine } from './SlimLine'
import { ReadinessRing } from './ReadinessRing'
import { PostHoverCard } from './PostHoverCard'
import { CalendarSelectionContext } from './calendarSelection'

/**
 * An original and its adaptations on the calendar (CON-637): the card that
 * carries the message, its folded lines and footer, the slim lines, and the
 * hover card — as a reader and a screen reader meet them.
 */

vi.mock('@tanstack/react-router', async () => {
  const { forwardRef } = await import('react')
  return {
    // The props a test reads off the link, without the router. An `href`, so
    // it is a link to a screen reader as it is in the app.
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

const PLATFORMS: Record<string, { name: string }> = {
  li: { name: 'LinkedIn' },
  fb: { name: 'Facebook' },
  th: { name: 'Threads' },
  x: { name: 'X' },
  ig: { name: 'Instagram' },
}
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({
    resolve: (id: string) =>
      PLATFORMS[id] && {
        ...PLATFORMS[id],
        icon: () => null,
        color: 'currentColor',
        postTypes: [],
      },
  }),
}))
vi.mock('@/hooks/usePublishingAccount', () => ({
  usePublishingAccount: () => ({
    ambiguous: false,
    mismatched: false,
    name: null,
  }),
}))

afterEach(() => {
  act(() => {
    useCalendarPeekStore.getState().close()
    useCalendarPeekStore.getState().setDragging(false)
  })
})

/** Five posts of one message, the LinkedIn original first. */
function message(
  statuses: PostStatus[] = [
    'scheduled',
    'scheduled',
    'scheduled',
    'draft',
    'draft',
  ],
  ready = 3,
): Post[] {
  const ids = ['li', 'fb', 'th', 'x', 'ig']
  const members: PieceMember[] = ids.map((id, i) => ({
    post_id: id,
    platform_id: id,
    social_account_id: '',
    post_type: 'text-post',
    status: statuses[i],
    scheduled_at: `2026-12-${15 + Math.floor(i / 2)}T09:00:00Z`,
  }))
  const summary = (id: string): PieceSummary => ({
    id: 'pc1',
    original_post_id: 'li',
    is_original: id === 'li',
    size: 5,
    ready,
    members,
  })
  return ids.map(
    (id, i) =>
      ({
        id,
        campaign_id: 'c1',
        platform_id: id,
        platform_post_type: 'text-post',
        title: 'Why we stopped writing briefs',
        content: '',
        media_urls: [],
        thread_segments: [],
        scheduled_at: members[i].scheduled_at,
        published_at: null,
        status: statuses[i],
        piece: summary(id),
      }) as unknown as Post,
  )
}

describe('the card that carries a message', () => {
  it('folds its same-day member in and reads the readiness, not a count', () => {
    const [li, fb] = message()
    render(<PostCard post={li} piece={{ standIn: false }} folded={[fb]} />)

    expect(screen.getByText('3/5')).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Peek all 5 posts, 3 of 5 ready',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('On 5 platforms')).toBeInTheDocument()
    // The folded member is a link of its own, named in full.
    expect(
      screen.getByRole('link', {
        name: /^Facebook, \d\d:\d\d, .+: Why we stopped/,
      }),
    ).toBeInTheDocument()
  })

  it('opens the peek from its footer, on the first row', () => {
    const [li] = message()
    render(<PostCard post={li} piece={{ standIn: false }} />)
    fireEvent.click(screen.getByRole('button', { name: /^Peek all 5/ }))
    expect(useCalendarPeekStore.getState()).toMatchObject({
      pieceId: 'pc1',
      fromPostId: 'li',
      fromRow: false,
    })
  })

  it('draws two lines and "N more on this day" past three, which peeks', () => {
    const [li, ...rest] = message()
    render(<PostCard post={li} piece={{ standIn: false }} folded={rest} />)
    expect(screen.getByRole('link', { name: /^Facebook/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^Threads/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^X,/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '2 more on this day' }))
    expect(useCalendarPeekStore.getState().pieceId).toBe('pc1')
  })

  it('keeps a ticked member on show past the fold', () => {
    // Review on #374: "N more" can't untick, so a tick never hides there.
    const [li, ...rest] = message()
    render(
      <CalendarSelectionContext.Provider
        value={{ ticked: new Set(['ig']), toggle: vi.fn() }}
      >
        <PostCard post={li} piece={{ standIn: false }} folded={rest} />
      </CalendarSelectionContext.Provider>,
    )
    expect(screen.getByRole('link', { name: /^Instagram/ })).toHaveClass(
      'outline-2',
    )
    expect(screen.getByRole('link', { name: /^Facebook/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Threads/ })).toBeNull()
    expect(
      screen.getByRole('button', { name: '2 more on this day' }),
    ).toBeInTheDocument()
  })

  it('says where the original is when it stands in for it', () => {
    const [, , , x] = message()
    render(<PostCard post={x} piece={{ standIn: true }} />)
    expect(screen.getByText(/^Original: LinkedIn, /)).toBeInTheDocument()
  })

  it('draws no footer on a post in no message', () => {
    const [li] = message()
    render(<PostCard post={{ ...li, piece: null }} />)
    expect(screen.queryByText('3/5')).toBeNull()
  })

  it('ticks its folded member on its own, with its own outline', () => {
    const [li, fb] = message()
    const toggle = vi.fn()
    render(
      <CalendarSelectionContext.Provider
        value={{ ticked: new Set(['fb']), toggle }}
      >
        <PostCard post={li} piece={{ standIn: false }} folded={[fb]} />
      </CalendarSelectionContext.Provider>,
    )
    const facebook = screen.getByRole('link', { name: /^Facebook/ })
    expect(facebook).toHaveClass('outline-2')
    expect(screen.getByRole('link', { name: /^\d\d:\d\d/ })).not.toHaveClass(
      'outline-2',
    )
    // Nothing outlines the message.
    expect(facebook.closest('[class*="@container"]')).not.toHaveClass(
      'outline-2',
    )
  })
})

describe('a slim line', () => {
  it('leads with its platform and keeps the shared title', () => {
    const [, , th] = message()
    render(<SlimLine post={th} view="week" />)
    const line = screen.getByRole('link', { name: /^Threads, / })
    expect(line).toHaveTextContent('Threads')
    expect(line).toHaveTextContent('Why we stopped writing briefs')
  })

  it("announces a post that can't publish, whose warning icon is hidden", () => {
    const [, , th] = message()
    render(<SlimLine post={{ ...th, status: 'failed' }} view="week" />)
    expect(
      screen.getByRole('link', { name: /This post has a problem/ }),
    ).toBeInTheDocument()
  })

  it('drops the title on the month', () => {
    const [, , th] = message()
    render(<SlimLine post={th} view="month" />)
    expect(screen.getByRole('link')).not.toHaveTextContent('Why we')
  })

  it('drags only while its date may change', () => {
    const [, , th, x] = message()
    render(
      <>
        <SlimLine post={th} view="week" />
        <SlimLine post={x} view="week" />
      </>,
    )
    expect(screen.getByRole('link', { name: /^Threads/ })).toHaveAttribute(
      'draggable',
      'false',
    )
    expect(screen.getByRole('link', { name: /^X,/ })).toHaveAttribute(
      'draggable',
      'true',
    )
  })

  it('greys while the peek is on its post', () => {
    const [, , th] = message()
    render(<SlimLine post={th} view="week" />)
    act(() => useCalendarPeekStore.getState().hover('th'))
    expect(screen.getByRole('link')).toHaveClass('bg-quaternary')
  })
})

describe('the readiness ring', () => {
  it('is an empty track, an arc, or a check', () => {
    const { container, rerender } = render(<ReadinessRing ready={0} size={5} />)
    expect(container.querySelectorAll('circle')).toHaveLength(1)
    rerender(<ReadinessRing ready={3} size={5} />)
    expect(container.querySelectorAll('circle')).toHaveLength(2)
    rerender(<ReadinessRing ready={5} size={5} />)
    expect(container.querySelector('circle')).toBeNull()
  })
})

describe('the hover card', () => {
  const hover = (el: HTMLElement) => {
    vi.useFakeTimers()
    fireEvent.pointerEnter(el, { pointerType: 'mouse' })
    act(() => vi.advanceTimersByTime(450))
    vi.useRealTimers()
  }

  it('names the original and the readiness after a pause', () => {
    const [, , , x] = message()
    render(
      <PostHoverCard post={x}>
        <a href="#x">X line</a>
      </PostHoverCard>,
    )
    hover(screen.getByText('X line'))
    expect(screen.getByText('3 of 5 ready')).toBeInTheDocument()
    expect(screen.getByText(/LinkedIn/)).toBeInTheDocument()
  })

  it('reads "All 5 published" once every post has gone out', () => {
    const [li] = message(Array(5).fill('published'), 5)
    render(
      <PostHoverCard post={li}>
        <a href="#li">LinkedIn card</a>
      </PostHoverCard>,
    )
    hover(screen.getByText('LinkedIn card'))
    expect(screen.getByText('All 5 published')).toBeInTheDocument()
    expect(screen.getByText('Original')).toBeInTheDocument()
  })

  it('stays shut during a drag', () => {
    const [, , , x] = message()
    act(() => useCalendarPeekStore.getState().setDragging(true))
    render(
      <PostHoverCard post={x}>
        <a href="#x">X line</a>
      </PostHoverCard>,
    )
    hover(screen.getByText('X line'))
    expect(screen.queryByText('3 of 5 ready')).toBeNull()
  })

  it('ends in the same keys on every member: Space and ↵ (CON-671)', () => {
    const [, , , x] = message()
    render(
      <PostHoverCard post={x}>
        <a href="#x">X row</a>
      </PostHoverCard>,
    )
    hover(screen.getByText('X row'))
    expect(screen.getByText('Space')).toBeInTheDocument()
    expect(screen.getByText('Peek all 5')).toBeInTheDocument()
    expect(screen.getByText('↵')).toBeInTheDocument()
    expect(screen.queryByText('Enter')).toBeNull()
  })

  it('follows keyboard focus after the same pause, and shuts as it moves on', () => {
    const [, , , x] = message()
    render(
      <>
        <PostHoverCard post={x}>
          <a href="#x">X line</a>
        </PostHoverCard>
        <a href="#next">next</a>
      </>,
    )
    vi.useFakeTimers()
    act(() => screen.getByText('X line').focus())
    act(() => vi.advanceTimersByTime(300))
    expect(screen.queryByText('3 of 5 ready')).toBeNull()
    act(() => vi.advanceTimersByTime(150))
    expect(screen.getByText('3 of 5 ready')).toBeInTheDocument()
    // The card takes nothing: focus stays on the member.
    expect(document.activeElement).toBe(screen.getByText('X line'))
    act(() => screen.getByText('next').focus())
    act(() => vi.advanceTimersByTime(500))
    vi.useRealTimers()
    expect(screen.queryByText('3 of 5 ready')).toBeNull()
  })

  it('follows the list cursor onto the row around the link where the calendar ticks', () => {
    const [, , , x] = message()
    render(
      <CalendarSelectionContext.Provider
        value={{ ticked: new Set(), toggle: () => {} }}
      >
        <SlimLine post={x} view="week" />
      </CalendarSelectionContext.Provider>,
    )
    const row = document.querySelector<HTMLElement>('[data-list-row]')!
    expect(row.tagName).toBe('DIV')
    vi.useFakeTimers()
    act(() => row.focus())
    act(() => vi.advanceTimersByTime(450))
    expect(screen.getByText('3 of 5 ready')).toBeInTheDocument()
    act(() => row.blur())
    act(() => vi.advanceTimersByTime(500))
    vi.useRealTimers()
    expect(screen.queryByText('3 of 5 ready')).toBeNull()
  })

  it('shows nothing once a drag that began on the link is over', () => {
    const [, , , x] = message()
    render(
      <PostHoverCard post={x}>
        <a href="#x">X line</a>
      </PostHoverCard>,
    )
    vi.useFakeTimers()
    // The press focuses the link; the drag starts before the card would.
    act(() => screen.getByText('X line').focus())
    act(() => vi.advanceTimersByTime(100))
    act(() => useCalendarPeekStore.getState().setDragging(true))
    act(() => vi.advanceTimersByTime(400))
    act(() => useCalendarPeekStore.getState().setDragging(false))
    act(() => vi.advanceTimersByTime(100))
    vi.useRealTimers()
    expect(screen.queryByText('3 of 5 ready')).toBeNull()
  })

  it('drops a card already open when a drag starts', () => {
    const [, , , x] = message()
    render(
      <PostHoverCard post={x}>
        <a href="#x">X line</a>
      </PostHoverCard>,
    )
    hover(screen.getByText('X line'))
    expect(screen.getByText('3 of 5 ready')).toBeInTheDocument()
    act(() => useCalendarPeekStore.getState().setDragging(true))
    act(() => useCalendarPeekStore.getState().setDragging(false))
    expect(screen.queryByText('3 of 5 ready')).toBeNull()
  })

  it('stays shut on focus during a drag', () => {
    const [, , , x] = message()
    act(() => useCalendarPeekStore.getState().setDragging(true))
    render(
      <PostHoverCard post={x}>
        <a href="#x">X line</a>
      </PostHoverCard>,
    )
    vi.useFakeTimers()
    act(() => screen.getByText('X line').focus())
    act(() => vi.advanceTimersByTime(450))
    vi.useRealTimers()
    expect(screen.queryByText('3 of 5 ready')).toBeNull()
  })

  it('is not there for a post in no message', () => {
    const [, , , x] = message()
    const { container } = render(
      <PostHoverCard post={{ ...x, piece: null }}>
        <a href="#x">X line</a>
      </PostHoverCard>,
    )
    expect(container.innerHTML).toBe('<a href="#x">X line</a>')
  })
})
