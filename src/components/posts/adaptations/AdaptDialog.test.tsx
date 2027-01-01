import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { postKey } from '@/hooks/usePost'
import { campaignKey } from '@/hooks/useCampaigns'
import type { Post } from '@/types/posts'
import { AdaptDialog } from './AdaptDialog'
import { adaptOutcomes, spreadRange } from '@/lib/adaptDialog'

/**
 * "Adapt to other platforms" (CON-639): a row per account, the message's
 * own ticked and greyed, and a run that keeps what failed to try again.
 */

const api = vi.hoisted(() => ({ adaptPost: vi.fn(), getPost: vi.fn() }))
vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  adaptPost: api.adaptPost,
  getPost: api.getPost,
}))
vi.mock('@tanstack/react-router', async () => {
  const { forwardRef } = await import('react')
  return {
    Link: forwardRef<HTMLAnchorElement, { children: ReactNode; to: string }>(
      function Link({ children, to, ...props }, ref) {
        return (
          <a ref={ref} href={to} {...props}>
            {children}
          </a>
        )
      },
    ),
  }
})

const ACCOUNTS: Record<string, { id: string; display_name: string }[]> = {
  linkedin: [
    { id: 'li-nw', display_name: 'Northwind' },
    { id: 'li-mk', display_name: 'Marta Kovalenko' },
  ],
  facebook: [{ id: 'fb-nw', display_name: 'Northwind' }],
  twitter: [{ id: 'x-nw', display_name: 'Northwind' }],
}
const NAMES: Record<string, string> = {
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  twitter: 'X',
}
/** Each platform's post types, by slug; none unless a test sets them. */
const types = vi.hoisted(() => ({ of: {} as Record<string, string[]> }))
const LABELS: Record<string, string> = {
  'text-post': 'Text post',
  thread: 'Thread',
  carousel: 'Carousel',
  'image-post': 'Image post',
}
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({
    resolve: (id: string) =>
      NAMES[id] && {
        name: NAMES[id],
        icon: () => null,
        color: 'currentColor',
        postTypes: Object.entries(LABELS).map(([slug, label]) => ({
          slug,
          label,
        })),
      },
    row: (id: string) => ({
      supported_post_types: types.of[id] ?? [],
      post_types: Object.fromEntries(
        (types.of[id] ?? []).map((slug) => [slug, LABELS[slug]]),
      ),
      text_constraints: null,
    }),
    views: Object.keys(ACCOUNTS).map((id) => ({
      platform: { id },
      connectedPublishers: [
        {
          accounts: ACCOUNTS[id].map((a) => ({
            ...a,
            username: a.id,
            avatar_url: '',
          })),
        },
      ],
    })),
  }),
}))

const original = {
  id: 'li',
  campaign_id: 'c1',
  platform_id: 'linkedin',
  platform_post_type: 'text-post',
  social_account_id: 'li-nw',
  title: 'Why we stopped writing briefs',
  content: 'We stopped writing briefs.',
  scheduled_at: '2026-12-15T09:00:00Z',
  piece: {
    id: 'pc1',
    original_post_id: 'li',
    is_original: true,
    size: 2,
    ready: 0,
    members: [
      {
        post_id: 'li',
        platform_id: 'linkedin',
        social_account_id: 'li-nw',
        post_type: 'text-post',
        status: 'draft',
        scheduled_at: null,
      },
      {
        post_id: 'fb',
        platform_id: 'facebook',
        social_account_id: 'fb-nw',
        post_type: 'text-post',
        status: 'draft',
        scheduled_at: null,
      },
    ],
  },
} as unknown as Post

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  qc.setQueryData(postKey('li'), original)
  qc.setQueryData(campaignKey('c1'), {
    id: 'c1',
    name: 'Spring launch',
    target_platforms: [
      { id: 'facebook', post_types: [] },
      { id: 'twitter', post_types: [] },
      { id: 'linkedin', post_types: [] },
    ],
  })
  render(
    <QueryClientProvider client={qc}>
      <AdaptDialog originalPostId="li" campaignId="c1" onClose={() => {}} />
    </QueryClientProvider>,
  )
}

const box = (name: string) => screen.getByRole('checkbox', { name })

describe('Adapt to other platforms (CON-639)', () => {
  beforeEach(() => {
    types.of = {}
    api.adaptPost.mockReset()
    api.adaptPost.mockImplementation(async (_id, body) =>
      body.dry_run
        ? {
            posts: [],
            drafts: [
              { target: {}, content: '', scheduled_at: '2026-12-15T12:30:00Z' },
              { target: {}, content: '', scheduled_at: '2026-12-17T09:00:00Z' },
            ],
            failed: [],
          }
        : { posts: [], drafts: [], failed: [] },
    )
  })

  it('lists every account, the message’s own ticked and out of reach', () => {
    show()
    expect(box('Facebook · Northwind')).toBeDisabled()
    expect(box('Facebook · Northwind')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText('Already adapted')).toBeInTheDocument()
    // The original's own account is not a target; the other LinkedIn is.
    expect(
      screen.queryByRole('checkbox', { name: 'LinkedIn · Northwind' }),
    ).toBeNull()
    expect(box('LinkedIn · Marta Kovalenko')).not.toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Create 0 drafts' }),
    ).toBeDisabled()
  })

  it('ends every row it can make in the type it becomes, and sends it (CON-674)', async () => {
    types.of = {
      twitter: ['text-post', 'thread'],
      linkedin: ['text-post', 'carousel'],
      facebook: ['text-post', 'image-post'],
    }
    show()
    expect(
      screen.getByRole('combobox', { name: 'Type for X · Northwind' }),
    ).toHaveTextContent('Text post')
    expect(
      screen.getByRole('combobox', {
        name: 'Type for LinkedIn · Marta Kovalenko',
      }),
    ).toHaveTextContent('Text post')
    // The message's own account says so in the dropdown's place.
    expect(
      screen.queryByRole('combobox', { name: 'Type for Facebook · Northwind' }),
    ).toBeNull()
    fireEvent.click(box('X · Northwind'))
    fireEvent.click(screen.getByRole('button', { name: 'Create 1 draft' }))
    await waitFor(() =>
      expect(api.adaptPost).toHaveBeenLastCalledWith('li', {
        targets: [
          {
            platform_id: 'twitter',
            social_account_id: 'x-nw',
            post_type: 'text-post',
          },
        ],
        mode: 'rewrite',
        schedule: 'spread',
      }),
    )
  })

  it('keeps what failed, says why, and tries only that again', async () => {
    show()
    fireEvent.click(box('X · Northwind'))
    fireEvent.click(box('LinkedIn · Marta Kovalenko'))
    api.adaptPost.mockImplementationOnce(async () => ({
      posts: [
        {
          id: 'new-x',
          platform_id: 'twitter',
          social_account_id: 'x-nw',
        },
      ],
      drafts: [],
      failed: [
        {
          target: { platform_id: 'linkedin', social_account_id: 'li-mk' },
          code: 'writer_failed',
        },
      ],
    }))
    fireEvent.click(screen.getByRole('button', { name: 'Create 2 drafts' }))

    expect(
      await screen.findByText('Couldn’t write this one'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try 1 again' }))
    await waitFor(() =>
      expect(api.adaptPost).toHaveBeenLastCalledWith('li', {
        targets: [{ platform_id: 'linkedin', social_account_id: 'li-mk' }],
        mode: 'rewrite',
        schedule: 'spread',
      }),
    )
  })

  it('says how long a thread may be when one is too long (CON-657)', async () => {
    show()
    fireEvent.click(box('X · Northwind'))
    fireEvent.click(box('LinkedIn · Marta Kovalenko'))
    api.adaptPost.mockImplementationOnce(async () => ({
      posts: [
        { id: 'new-li', platform_id: 'linkedin', social_account_id: 'li-mk' },
      ],
      drafts: [],
      failed: [
        {
          target: { platform_id: 'twitter', social_account_id: 'x-nw' },
          code: 'thread_too_long',
          posts: 31,
          max_posts: 25,
        },
      ],
    }))
    fireEvent.click(screen.getByRole('button', { name: 'Create 2 drafts' }))
    expect(
      await screen.findByText(
        "This is more than 25 posts, too long for one thread, so it wasn't copied.",
      ),
    ).toBeInTheDocument()
  })
})

describe('the dialog’s rules', () => {
  it('reads the spread’s first and last dates', () => {
    expect(
      spreadRange([
        {
          target: { platform_id: 'a' },
          content: '',
          scheduled_at: '2026-12-17T09:00:00Z',
        },
        { target: { platform_id: 'b' }, content: '', scheduled_at: null },
        {
          target: { platform_id: 'c' },
          content: '',
          scheduled_at: '2026-12-15T12:30:00Z',
        },
      ]),
    ).toEqual({ first: '2026-12-15T12:30:00Z', last: '2026-12-17T09:00:00Z' })
  })

  it('matches the posts made to the accounts asked for', () => {
    const sent = [
      { platform_id: 'linkedin', social_account_id: 'a' },
      { platform_id: 'linkedin', social_account_id: 'b' },
    ]
    expect(
      adaptOutcomes(sent, {
        posts: [
          { id: 'p2', platform_id: 'linkedin', social_account_id: 'b' } as Post,
        ],
        drafts: [],
        failed: [{ target: sent[0], code: 'timeout' }],
      }),
    ).toEqual({
      'linkedin:a': { state: 'failed', code: 'timeout' },
      'linkedin:b': { state: 'created', postId: 'p2' },
    })
  })

  it('keeps the cap a thread_too_long named', () => {
    const sent = [{ platform_id: 'twitter', social_account_id: 'x' }]
    expect(
      adaptOutcomes(sent, {
        posts: [],
        drafts: [],
        failed: [
          {
            target: sent[0],
            code: 'thread_too_long',
            posts: 31,
            max_posts: 25,
          },
        ],
      }),
    ).toEqual({
      'twitter:x': { state: 'failed', code: 'thread_too_long', maxPosts: 25 },
    })
  })
})
