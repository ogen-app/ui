import { beforeAll, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PieceMember, Post, PostStatus } from '@/types/posts'
import { AdaptationStrip } from './AdaptationStrip'

/**
 * The strip above a post's editor (CON-639): one link per post of the
 * message, the current one marked, and `n` / `p` through them.
 */

const nav = vi.hoisted(() => ({ navigate: vi.fn() }))
vi.mock('@tanstack/react-router', async () => {
  const { forwardRef } = await import('react')
  return {
    useNavigate: () => nav.navigate,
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

const PLATFORMS: Record<string, string> = {
  linkedin: 'LinkedIn',
  twitter: 'X',
  instagram: 'Instagram',
}
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({
    resolve: (id: string) =>
      PLATFORMS[id] && {
        name: PLATFORMS[id],
        icon: () => null,
        color: 'currentColor',
        postTypes: [],
      },
  }),
}))
// Two LinkedIn accounts: the strip names them.
vi.mock('@/hooks/usePublishingAccount', () => ({
  usePublishingAccount: (_platform: string, account: string) => ({
    name: account ? `Account ${account}` : null,
  }),
}))

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver
})

const member = (
  post_id: string,
  platform_id: string,
  status: PostStatus,
  social_account_id = '',
): PieceMember => ({
  post_id,
  platform_id,
  social_account_id,
  post_type: 'text-post',
  status,
  scheduled_at: null,
})

const MEMBERS = [
  member('li', 'linkedin', 'scheduled', 'a1'),
  member('li2', 'linkedin', 'draft', 'a2'),
  member('x', 'twitter', 'draft'),
]

const post = (id: string) =>
  ({
    id,
    campaign_id: 'c1',
    piece: {
      id: 'pc1',
      original_post_id: 'li',
      is_original: id === 'li',
      size: 3,
      ready: 1,
      members: MEMBERS,
    },
  }) as unknown as Post

function show(id: string) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AdaptationStrip post={post(id)} campaignId="c1" />
    </QueryClientProvider>,
  )
}

const press = (key: string) =>
  act(() => {
    fireEvent.keyDown(document.body, { key })
  })

describe('the adaptation strip (CON-639)', () => {
  it('links every post of the message, in member order, the current one marked', () => {
    show('li2')
    const nav = screen.getByRole('navigation', {
      name: 'Platforms for this post',
    })
    const links = Array.from(nav.querySelectorAll('a')).map((a) => [
      a.getAttribute('href'),
      a.getAttribute('aria-current'),
    ])
    expect(links).toEqual([
      ['#li', null],
      ['#li2', 'page'],
      ['#x', null],
    ])
    expect(
      screen.getByRole('link', {
        name: /^LinkedIn · Account a1, .*, Auto-publish, original$/,
      }),
    ).toBeInTheDocument()
    // Readiness for a reader, not only the "1/3".
    expect(screen.getAllByText('1 of 3 ready').length).toBeGreaterThan(0)
  })

  it('dots a post behind its original, on every post of the message (CON-674)', () => {
    const behind = MEMBERS.map((m) =>
      m.post_id === 'x' ? { ...m, behind_original: true } : m,
    )
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AdaptationStrip
          post={
            {
              ...post('li'),
              piece: { ...post('li').piece, members: behind },
            } as Post
          }
          campaignId="c1"
        />
      </QueryClientProvider>,
    )
    const x = screen.getByRole('link', {
      name: /^X, .*, Draft, behind the original$/,
    })
    expect(x.querySelector('.bg-warning')).not.toBeNull()
    expect(
      screen
        .getByRole('link', { name: /^LinkedIn · Account a1, / })
        .querySelector('.bg-warning'),
    ).toBeNull()
  })

  it('names a folded row as its tab, behind the original included', () => {
    // Too narrow for the tabs: the measured row is wider than its room.
    const scroll = vi
      .spyOn(HTMLElement.prototype, 'scrollWidth', 'get')
      .mockReturnValue(500)
    const client = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(100)
    try {
      const behind = MEMBERS.map((m) =>
        m.post_id === 'x' ? { ...m, behind_original: true } : m,
      )
      render(
        <QueryClientProvider client={new QueryClient()}>
          <AdaptationStrip
            post={
              {
                ...post('li'),
                piece: { ...post('li').piece, members: behind },
              } as Post
            }
            campaignId="c1"
          />
        </QueryClientProvider>,
      )
      fireEvent.pointerDown(screen.getByRole('button', { name: /platforms/ }), {
        button: 0,
        ctrlKey: false,
      })
      expect(
        screen.getByRole('menuitem', {
          name: /^X, .*, Draft, behind the original$/,
        }),
      ).toBeInTheDocument()
    } finally {
      scroll.mockRestore()
      client.mockRestore()
    }
  })

  it('underlines the open post’s tab rather than filling it', () => {
    show('li2')
    const open = screen.getByRole('link', { name: /^LinkedIn · Account a2, / })
    expect(open.classList).toContain('border-b-foreground')
    // Hover keeps its fill; the open tab has none of its own.
    expect(open.classList).not.toContain('bg-secondary')
  })

  it('steps through the message with n and p, stopping at the ends', () => {
    const first = show('li2')
    press('n')
    expect(nav.navigate).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { campaignId: 'c1', postId: 'x' } }),
    )
    first.unmount()
    nav.navigate.mockClear()
    show('x')
    press('n')
    expect(nav.navigate).not.toHaveBeenCalled()
  })
})
