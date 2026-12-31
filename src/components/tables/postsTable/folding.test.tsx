import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import type { PieceMember, PieceSummary, Post, PostStatus } from '@/types/posts'
import { PostsTable } from '.'

/**
 * The posts list folding an original and its adaptations into one row
 * (CON-640), as a reader and a screen reader meet it.
 */

// jsdom lays nothing out, so the table's virtualiser would draw no rows: draw
// them all, as a tall enough viewport would.
vi.mock('@tanstack/react-virtual', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-virtual')>()),
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        index,
        key: index,
        start: index * 34,
        size: 34,
        end: (index + 1) * 34,
        lane: 0,
      })),
    getTotalSize: () => count * 34,
    measureElement: () => {},
    scrollToIndex: () => {},
  }),
}))

vi.mock('@tanstack/react-router', async () => {
  const { forwardRef } = await import('react')
  return {
    Link: forwardRef<
      HTMLAnchorElement,
      { children: ReactNode; to: string; params: { postId?: string } }
    >(function Link({ children, to: _to, params, ...props }, ref) {
      return (
        <a ref={ref} href={`#${params.postId ?? ''}`} {...props}>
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
/** Whether the platforms have been read: a test flips it to load them late. */
const catalogLoad = vi.hoisted(() => ({
  loaded: true,
  listeners: new Set<() => void>(),
  set(loaded: boolean) {
    this.loaded = loaded
    for (const listener of this.listeners) listener()
  },
}))
vi.mock('@/hooks/usePlatforms', async () => {
  const { useMemo, useSyncExternalStore } = await import('react')
  return {
    usePlatformCatalog: () => {
      const loaded = useSyncExternalStore(
        (listener) => {
          catalogLoad.listeners.add(listener)
          return () => catalogLoad.listeners.delete(listener)
        },
        () => catalogLoad.loaded,
      )
      return useMemo(
        () => ({
          resolve: (id: string) =>
            loaded &&
            PLATFORMS[id] && {
              ...PLATFORMS[id],
              icon: () => null,
              color: 'currentColor',
              postTypes: [
                { slug: 'text-post', label: 'Text post' },
                { slug: 'thread', label: 'Thread' },
                { slug: 'carousel', label: 'Carousel' },
              ],
            },
        }),
        [loaded],
      )
    },
  }
})
vi.mock('@/hooks/usePublishingAccount', () => ({
  usePublishingAccount: () => ({
    ambiguous: false,
    mismatched: false,
    name: null,
  }),
}))
vi.mock('@/hooks/useCampaigns', () => ({
  useCampaign: () => ({ data: undefined }),
}))
// Threads' post can't go out: the only warning in the message.
vi.mock('@/hooks/usePostWarnings', () => ({
  usePostWarnings: () => (post: Post) =>
    post.id === 'th' ? [{ kind: 'noAccount', level: 'error' }] : [],
}))

const TITLE = 'Why we stopped writing briefs'

/** Five posts of one message, the LinkedIn original first. */
function message(): Post[] {
  const ids = ['li', 'fb', 'th', 'x', 'ig']
  const statuses: PostStatus[] = [
    'scheduled',
    'scheduled',
    'scheduled',
    'draft',
    'draft',
  ]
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
    ready: 3,
    members,
  })
  return ids.map((id, i) => post(id, statuses[i], summary(id)))
}

function post(
  id: string,
  status: PostStatus,
  piece: PieceSummary | null = null,
): Post {
  return {
    id,
    campaign_id: 'c1',
    platform_id: piece ? id : 'li',
    platform_post_type: 'text-post',
    title: piece ? TITLE : `Post ${id}`,
    content: '',
    media_urls: [],
    thread_segments: [],
    scheduled_at: piece?.members.find((m) => m.post_id === id)?.scheduled_at,
    published_at: null,
    status,
    piece,
  } as unknown as Post
}

function show(
  posts: Post[],
  props: Partial<Parameters<typeof PostsTable>[0]> = {},
) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <PostsTable
        posts={posts}
        campaignId="c1"
        onDelete={() => {}}
        onShowWarnings={() => {}}
        folding
        {...props}
      />
    </QueryClientProvider>,
  )
}

const caret = () =>
  screen.getByRole('button', {
    name: `Show the 4 adaptations of “${TITLE}”`,
  })

describe('a folded row (CON-640)', () => {
  it('stands for its posts: count, statuses added up, one link naming it all', () => {
    show([...message(), post('p1', 'draft')])

    expect(
      screen.getByRole('link', {
        name: `“${TITLE}”, original and 4 adaptations, 2 draft, 3 auto-publish`,
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('2 draft · 3 auto-publish')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    // The plain post is its own row, as before.
    expect(screen.getByRole('link', { name: 'Post p1' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /the original/ })).toBeNull()
  })

  it('opens to its posts, the original first and tagged', () => {
    show(message())
    fireEvent.click(caret())

    expect(
      screen.getByRole('button', {
        name: `Hide the adaptations of “${TITLE}”`,
      }),
    ).toHaveAttribute('aria-expanded', 'true')
    const links = screen
      .getAllByRole('link')
      .map((a) => a.getAttribute('aria-label'))
    expect(links).toEqual([
      `“${TITLE}”, original and 4 adaptations, 2 draft, 3 auto-publish`,
      'LinkedIn, the original',
      `Facebook, adaptation of “${TITLE}”`,
      `Threads, adaptation of “${TITLE}”`,
      `X, adaptation of “${TITLE}”`,
      `Instagram, adaptation of “${TITLE}”`,
    ])
    expect(screen.getByText('Original')).toBeInTheDocument()
  })

  it('says what the filter leaves out, without fetching it', () => {
    show(message().slice(0, 3))
    expect(screen.getByText('3 of 5')).toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', { name: /^Show the 2 adaptations/ }),
    )
    expect(
      screen.getByText('2 more not shown by this filter'),
    ).toBeInTheDocument()
  })

  it('leads with the earliest post the filter keeps when it hides the original', () => {
    show(message().slice(1, 3))
    expect(
      screen.getByRole('link', {
        name: `“${TITLE}”, 2 adaptations, 2 auto-publish`,
      }),
    ).toHaveAttribute('href', '#fb')
  })

  it('opens itself from its warning mark, counting the posts with one', () => {
    show(message())
    fireEvent.click(
      screen.getByRole('button', { name: '1 post here has warnings' }),
    )
    expect(
      screen.getByRole('link', { name: `Threads, adaptation of “${TITLE}”` }),
    ).toBeInTheDocument()
  })
})

describe('the Format column (CON-673)', () => {
  /** 6.1-A's message: two text posts, two threads and a carousel. */
  const typed = () =>
    message().map((p) => ({
      ...p,
      platform_post_type:
        p.id === 'th' || p.id === 'x'
          ? 'thread'
          : p.id === 'ig'
            ? 'carousel'
            : 'text-post',
    }))

  it('shows each post’s type, and a dash on a folded row whose posts differ', () => {
    show(typed())
    expect(screen.getByText('Format')).toBeInTheDocument()
    expect(screen.getByText('—')).toBeInTheDocument()
    fireEvent.click(caret())
    expect(
      screen
        .getAllByText(/^(Text post|Thread|Carousel)$/)
        .map((el) => el.textContent),
    ).toEqual(['Text post', 'Text post', 'Thread', 'Thread', 'Carousel'])
  })

  it('names the type a folded row’s posts share', () => {
    show(message())
    expect(screen.getByText('Text post')).toBeInTheDocument()
  })

  it('shows a dash for a post with no type yet', () => {
    show([{ ...post('p1', 'draft'), platform_post_type: '' }])
    expect(screen.getByText('—')).toBeInTheDocument()
  })
})

describe('the Format column’s order (CON-673)', () => {
  afterEach(() => catalogLoad.set(true))

  it('sorts by the labels once the platforms arrive after the posts', () => {
    catalogLoad.set(false)
    const typed = (id: string, type: string) => ({
      ...post(id, 'draft'),
      platform_post_type: type,
    })
    show(
      [typed('a', 'thread'), typed('b', 'text-post'), typed('c', 'carousel')],
      {
        folding: false,
        sorting: [{ id: 'format', desc: false }],
        onSortingChange: () => {},
      },
    )
    act(() => catalogLoad.set(true))
    expect(
      screen
        .getAllByText(/^(Text post|Thread|Carousel)$/)
        .map((el) => el.textContent),
    ).toEqual(['Carousel', 'Text post', 'Thread'])
  })
})

describe('a folded row’s box', () => {
  const box = () =>
    screen.getByRole('checkbox', {
      name: `Select “${TITLE}” and its adaptations`,
    })
  const selection = (selectedIds: Set<string>) => ({
    selectedIds,
    onToggleRow: vi.fn(),
    onToggleRows: vi.fn(),
    onToggleAll: vi.fn(),
  })

  it('is partly ticked while some of its posts are, and ticks the rest', () => {
    const props = selection(new Set(['li', 'x']))
    show(message(), props)
    expect(box()).toHaveAttribute('aria-checked', 'mixed')
    fireEvent.click(box())
    expect(props.onToggleRows).toHaveBeenCalledWith(
      ['li', 'fb', 'th', 'x', 'ig'],
      true,
    )
  })

  it('clears its posts once all are ticked', () => {
    const props = selection(new Set(['li', 'fb', 'th', 'x', 'ig']))
    show(message(), props)
    expect(box()).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(box())
    expect(props.onToggleRows).toHaveBeenCalledWith(
      ['li', 'fb', 'th', 'x', 'ig'],
      false,
    )
  })
})

describe('folding off', () => {
  it('gives every post its own row, marked with where the message goes out', () => {
    show(message(), { folding: false })
    expect(screen.queryByRole('button', { name: /^Show the/ })).toBeNull()
    expect(screen.getAllByText('On 5 platforms')).toHaveLength(5)
  })
})

describe('the keys on a folded row', () => {
  beforeAll(() => {
    // jsdom lays nothing out, so it has no `scrollIntoView` to call.
    Element.prototype.scrollIntoView = vi.fn()
  })
  const press = (key: string) =>
    act(() => {
      fireEvent.keyDown(document.activeElement ?? document.body, { key })
    })
  const rowOf = (el: HTMLElement) => el.closest<HTMLElement>('[data-list-row]')!

  it('opens and closes with → and ←, staying put; ← from a post goes up to it', () => {
    show(message())
    const row = rowOf(caret())
    act(() => row.focus())
    press('ArrowRight')
    expect(
      screen.getByRole('button', {
        name: `Hide the adaptations of “${TITLE}”`,
      }),
    ).toHaveAttribute('aria-expanded', 'true')
    expect(document.activeElement).toBe(row)

    const member = rowOf(
      screen.getByRole('link', { name: `X, adaptation of “${TITLE}”` }),
    )
    act(() => member.focus())
    press('ArrowLeft')
    expect(document.activeElement).toBe(row)
    press('ArrowLeft')
    expect(caret()).toHaveAttribute('aria-expanded', 'false')
  })
})
