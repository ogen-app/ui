import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { adaptationStarters } from '@/lib/adaptationStarters'
import { postKey } from '@/hooks/usePost'
import { useViewContextStore } from '@/stores/viewContextStore'
import type { PieceMember, PieceSummary, Post } from '@/types/posts'
import { ContextChip } from './ContextChip'

/**
 * A post's thread on a post and its adaptations (CON-642): the starters that
 * apply, and the chip that names the message.
 */

vi.mock('@/hooks/useContent', () => ({ useAsset: () => ({ data: undefined }) }))
vi.mock('./useWindowWords', () => ({
  useWindowWords: () => ({ line: () => '' }),
}))

const member = (
  post_id: string,
  platform_id: string,
  over: Partial<PieceMember> = {},
): PieceMember => ({
  post_id,
  platform_id,
  social_account_id: `${platform_id}-nw`,
  post_type: 'text-post',
  status: 'draft',
  scheduled_at: null,
  ...over,
})

const piece = (members: PieceMember[]): PieceSummary => ({
  id: 'pc1',
  original_post_id: 'li',
  is_original: true,
  size: members.length,
  ready: 0,
  members,
})

describe('adaptationStarters', () => {
  const accounts: Record<string, string[]> = {
    linkedin: ['linkedin-nw', 'li-mk'],
    facebook: ['facebook-nw'],
  }
  const starters = (post: Pick<Post, 'id' | 'piece'>) =>
    adaptationStarters({
      post,
      campaignPlatformIds: ['linkedin', 'facebook'],
      accountsOf: (id) => accounts[id] ?? [],
    })

  it('offers to adapt while an account on the campaign’s platforms has no post', () => {
    expect(starters({ id: 'li', piece: null })).toEqual(['adaptAll'])
    expect(
      starters({
        id: 'li',
        piece: piece([member('li', 'linkedin'), member('fb', 'facebook')]),
      }),
    ).toEqual(['adaptAll'])
    expect(
      starters({
        id: 'li',
        piece: piece([
          member('li', 'linkedin'),
          member('mk', 'linkedin', { social_account_id: 'li-mk' }),
          member('fb', 'facebook'),
        ]),
      }),
    ).toEqual([])
  })

  it('asks how it did everywhere once a post is out, and offers a carry-over on the original', () => {
    const covered = [
      member('li', 'linkedin', { status: 'published' }),
      member('mk', 'linkedin', {
        social_account_id: 'li-mk',
        behind_original: true,
      }),
      member('fb', 'facebook'),
    ]
    expect(starters({ id: 'li', piece: piece(covered) })).toEqual([
      'everywhere',
      'carryOver',
    ])
    // Only the original carries its edit over.
    expect(starters({ id: 'fb', piece: piece(covered) })).toEqual([
      'everywhere',
    ])
  })
})

describe('the chip on a post of a message', () => {
  function show(post: Partial<Post>) {
    const qc = new QueryClient()
    qc.setQueryData(postKey(post.id ?? 'li'), post)
    qc.setQueryData(
      ['campaigns', 'c1', 'posts'],
      [{ id: 'li', title: 'Why we stopped writing briefs' }],
    )
    useViewContextStore.setState({
      location: {
        screen: 'post',
        focus: { kind: 'post', id: post.id ?? 'li' },
      },
      page: null,
      dismissed: false,
    })
    return render(
      <QueryClientProvider client={qc}>
        <ContextChip
          subject={{ kind: 'post', postId: post.id ?? 'li', campaignId: 'c1' }}
          firstRun={false}
        />
      </QueryClientProvider>,
    )
  }

  it('names the message by its original’s title and how many posts it has', () => {
    show({
      id: 'fb',
      title: 'Briefs, for Facebook',
      piece: piece([
        member('li', 'linkedin'),
        member('fb', 'facebook'),
        member('th', 'threads'),
      ]),
    })
    expect(
      screen.getByText('Why we stopped writing briefs · 3 posts'),
    ).toBeTruthy()
    // The server reads the message off the post: nothing to leave out.
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('says nothing on a post in no message', () => {
    const { container } = show({ id: 'li', title: 'Alone', piece: null })
    expect(container).toBeEmptyDOMElement()
  })
})
