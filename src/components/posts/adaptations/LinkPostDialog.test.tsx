import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { campaignKey } from '@/hooks/useCampaigns'
import { campaignPostsKey } from '@/lib/queryKeys'
import { ApiError } from '@/services/api/errors'
import type { PieceSummary, Post } from '@/types/posts'
import { LinkPostDialog } from './LinkPostDialog'

/**
 * "Link a post" (CON-639): the suggestions first, with why; posts already
 * in a message out of reach, saying so; one request, and the post that
 * stopped it named.
 */

const api = vi.hoisted(() => ({
  linkToPiece: vi.fn(),
  pieceSuggestions: vi.fn(),
  getPost: vi.fn(),
}))
vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  linkToPiece: api.linkToPiece,
  pieceSuggestions: api.pieceSuggestions,
  getPost: api.getPost,
}))
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({
    resolve: () => ({ name: 'LinkedIn', icon: () => null, postTypes: [] }),
  }),
}))
vi.mock('@/hooks/usePublishingAccount', () => ({
  usePublishingAccount: () => ({ name: 'Northwind', avatarUrl: null }),
}))

const post = (
  id: string,
  title: string,
  piece: Partial<PieceSummary> | null = null,
) =>
  ({
    id,
    campaign_id: 'c1',
    platform_id: 'linkedin',
    social_account_id: '',
    title,
    content: `${title}\nmore`,
    status: 'draft',
    scheduled_at: null,
    piece,
  }) as unknown as Post

const self = post('me', 'Why we stopped writing briefs')
const POSTS = [
  self,
  post('p1', 'Briefs nobody reads'),
  post('p2', 'Customer story: Oakline'),
  post('p3', 'Spring launch teaser', { is_original: false }),
]

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  qc.setQueryData(campaignKey('c1'), { id: 'c1', name: 'Spring launch' })
  qc.setQueryData(campaignPostsKey('c1'), POSTS)
  render(
    <QueryClientProvider client={qc}>
      <LinkPostDialog post={self} campaignId="c1" onClose={() => {}} />
    </QueryClientProvider>,
  )
}

describe('Link a post (CON-639)', () => {
  beforeEach(() => {
    api.pieceSuggestions.mockResolvedValue([
      {
        post: POSTS[1],
        reasons: ['same_idea', 'similar_opening'],
        in_other_piece: false,
      },
    ])
    api.linkToPiece.mockReset()
    api.getPost.mockResolvedValue(self)
  })

  it('leads with what looks like the same message, saying why', async () => {
    show()
    expect(
      await screen.findByText('Same idea · Similar opening'),
    ).toBeInTheDocument()
    const groups = screen
      .getAllByRole('group')
      .map((g) => g.getAttribute('aria-label'))
    expect(groups).toEqual(['Looks like the same message', 'Other posts'])
    // This post is never offered; an adaptation elsewhere is, out of reach.
    expect(screen.queryByText('Why we stopped writing briefs')).toBeNull()
    expect(
      screen.getByText(
        'Already an adaptation of another post. Unlink it there first.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('checkbox', { name: 'Spring launch teaser' }),
    ).toBeNull()
  })

  it('links what is ticked in one call, and names the post that stopped it', async () => {
    show()
    await screen.findByText('Same idea · Similar opening')
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Briefs nobody reads' }),
    )
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Customer story: Oakline' }),
    )
    api.linkToPiece.mockRejectedValueOnce(
      new ApiError(409, 'in another set', 'in_another_piece', {
        post_id: 'p2',
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Link 2 posts' }))
    await waitFor(() =>
      expect(api.linkToPiece).toHaveBeenCalledWith('me', ['p1', 'p2']),
    )
    expect(
      await screen.findByText(
        'That post is already an adaptation of another post. Unlink it there first.',
      ),
    ).toBeInTheDocument()
  })

  it('narrows to the search, and says when nothing matches', async () => {
    show()
    await screen.findByText('Same idea · Similar opening')
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'oakline' },
    })
    expect(screen.queryByText('Briefs nobody reads')).toBeNull()
    expect(screen.getByText('Customer story: Oakline')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'zzz' } })
    expect(screen.getByText('No posts match “zzz”.')).toBeInTheDocument()
  })
})
