import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PieceMember, PieceSummary, Post, PostStatus } from '@/types/posts'
import { AdaptationsSection } from './AdaptationsSection'
import { UnlinkDialog } from './UnlinkDialog'
import { heirOf } from './messageRules'
import type { MessageActions } from './useMessageActions'

/**
 * Overview's "On N platforms" and the Unlink question (CON-639).
 */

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
        postTypes: [
          { slug: 'text-post', label: 'Text post' },
          { slug: 'thread', label: 'Thread' },
        ],
      },
  }),
}))
vi.mock('@/hooks/usePublishingAccount', () => ({
  usePublishingAccount: () => ({ name: 'Northwind', avatarUrl: null }),
}))

const member = (
  post_id: string,
  platform_id: string,
  status: PostStatus,
): PieceMember => ({
  post_id,
  platform_id,
  social_account_id: '',
  post_type: 'text-post',
  status,
  scheduled_at: null,
})

const PIECE: PieceSummary = {
  id: 'pc1',
  original_post_id: 'li',
  is_original: false,
  size: 3,
  ready: 1,
  members: [
    member('li', 'linkedin', 'scheduled'),
    member('x', 'twitter', 'draft'),
    member('ig', 'instagram', 'draft'),
  ],
}

const post = (id: string, piece: PieceSummary | null = PIECE) =>
  ({
    id,
    campaign_id: 'c1',
    platform_id: 'twitter',
    platform_post_type: 'text-post',
    social_account_id: '',
    status: 'draft',
    scheduled_at: null,
    thread_segments: [],
    piece,
  }) as unknown as Post

const actions = (): MessageActions => ({
  makeOriginal: vi.fn(),
  unlink: vi.fn(),
  adaptMany: vi.fn(),
  linkPosts: vi.fn(),
  busy: false,
  dialogs: <></>,
})

function show(p: Post, a = actions(), more: { onAdapt?: () => void } = {}) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdaptationsSection post={p} campaignId="c1" actions={a} {...more} />
    </QueryClientProvider>,
  )
  return a
}

describe('On N platforms (CON-639)', () => {
  it('lists the message, tagging the original and this post', () => {
    show(post('x'))
    expect(screen.getByText('On 3 platforms')).toBeInTheDocument()
    expect(screen.getByText('1 of 3 ready')).toBeInTheDocument()
    // Every other post is a way to it; this one is not.
    expect(
      screen.getByRole('link', {
        name: /^LinkedIn, .*, Auto-publish, original$/,
      }),
    ).toHaveAttribute('href', '#li')
    expect(screen.queryByRole('link', { name: /^X, / })).toBeNull()
    expect(screen.getByText('This post')).toBeInTheDocument()
    expect(screen.getByText('Original')).toBeInTheDocument()
  })

  it('says a thread’s length in posts, as 4.1-A does (CON-674)', () => {
    const piece: PieceSummary = {
      ...PIECE,
      members: PIECE.members.map((m) =>
        m.post_id === 'x' ? { ...m, post_type: 'thread' } : m,
      ),
    }
    show({
      ...post('x', piece),
      platform_post_type: 'thread',
      thread_segments: [{}, {}, {}, {}],
    } as unknown as Post)
    expect(screen.getByText('X · Thread · 4 posts')).toBeInTheDocument()
    expect(screen.getByText('LinkedIn · Text post')).toBeInTheDocument()
  })

  it('reads On 1 platform for a post in no message, with Adapt to hand', () => {
    const onAdapt = vi.fn()
    show(post('x', null), actions(), { onAdapt })
    expect(screen.getByText('On 1 platform')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^More for/ })).toBeNull()
    fireEvent.click(
      screen.getByRole('button', { name: 'Adapt to another platform' }),
    )
    expect(onAdapt).toHaveBeenCalled()
  })

  it('offers a row’s place in the message from its ⋮', () => {
    const a = show(post('x'))
    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'More for the Instagram post' }),
      { button: 0, ctrlKey: false },
    )
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Make this the original' }),
    )
    expect(a.makeOriginal).toHaveBeenCalledWith('ig')
  })
})

describe('Unlink', () => {
  it('names the post that takes over from an original of two or more', () => {
    expect(heirOf(PIECE, 'li')?.post_id).toBe('x')
    expect(heirOf(PIECE, 'x')).toBeUndefined()
    // Two posts: unlinking either leaves one, which is then in none.
    const pair = { ...PIECE, members: PIECE.members.slice(0, 2) }
    expect(heirOf(pair, 'li')).toBeUndefined()
  })

  it('says so in the question', () => {
    render(
      <UnlinkDialog
        piece={PIECE}
        postId="li"
        busy={false}
        onConfirm={() => {}}
        onClose={() => {}}
      />,
    )
    expect(screen.getByText('Unlink this post?')).toBeInTheDocument()
    expect(
      screen.getByText('It stays as a post on its own; nothing in it changes.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('The X post becomes the original.'),
    ).toBeInTheDocument()
  })
})
