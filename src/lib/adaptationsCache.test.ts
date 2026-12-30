import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { postKey } from '@/hooks/usePost'
import { campaignPostsKey } from '@/lib/queryKeys'
import type { PieceSummary, Post } from '@/types/posts'
import {
  messageMatesOf,
  refreshAdaptations,
  withMessageOf,
} from './adaptationsCache'

const api = vi.hoisted(() => ({ getPost: vi.fn() }))
vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  getPost: api.getPost,
}))

const piece = (members: string[], original = members[0]): PieceSummary => ({
  id: 'pc1',
  original_post_id: original,
  is_original: false,
  size: members.length,
  ready: 0,
  members: members.map((post_id) => ({
    post_id,
    platform_id: 'linkedin',
    social_account_id: '',
    post_type: 'text-post',
    status: 'draft',
    scheduled_at: null,
  })),
})

const post = (id: string, extra: Partial<Post> = {}) =>
  ({ id, campaign_id: 'c1', content: id, ...extra }) as Post

describe('the message fields of a post (CON-639)', () => {
  it('takes only what the server owns about the message', () => {
    const held = post('x', { content: 'typed, not saved' })
    const fresh = post('x', {
      content: 'stored',
      piece: piece(['li', 'x']),
      behind_original: true,
      original_changed_at: '2026-12-12T09:00:00Z',
    })
    expect(withMessageOf(held, fresh)).toMatchObject({
      content: 'typed, not saved',
      piece: fresh.piece,
      behind_original: true,
      original_changed_at: '2026-12-12T09:00:00Z',
    })
  })
})

describe('refreshAdaptations', () => {
  it('re-reads every member, but patches the open post instead', async () => {
    const qc = new QueryClient()
    for (const id of ['li', 'x', 'ig'])
      qc.setQueryData(postKey(id), post(id, { content: `${id} held` }))
    qc.setQueryData(campaignPostsKey('c1'), [])
    api.getPost.mockResolvedValue(
      post('x', { content: 'stored', piece: piece(['li', 'x', 'ig']) }),
    )
    const spy = vi.spyOn(qc, 'invalidateQueries')

    await refreshAdaptations(qc, {
      campaignId: 'c1',
      memberIds: ['li', 'x', 'ig', 'li'],
      openPostId: 'x',
    })

    const keys = spy.mock.calls.map(([f]) => f?.queryKey)
    expect(keys).toContainEqual(campaignPostsKey('c1'))
    // A message's figures name its original and count its members (CON-641).
    expect(keys).toContainEqual(['analytics', 'piece'])
    expect(keys).toContainEqual(postKey('li'))
    expect(keys).toContainEqual(postKey('ig'))
    expect(keys).not.toContainEqual(postKey('x'))
    expect(qc.getQueryData<Post>(postKey('x'))).toMatchObject({
      content: 'x held',
      piece: {
        members: [{ post_id: 'li' }, { post_id: 'x' }, { post_id: 'ig' }],
      },
    })
  })
})

describe('messageMatesOf', () => {
  it('names the posts a delete leaves behind, from the cache', () => {
    const qc = new QueryClient()
    qc.setQueryData(
      postKey('li'),
      post('li', { piece: piece(['li', 'x', 'ig']) }),
    )
    qc.setQueryData(campaignPostsKey('c1'), [
      post('fb', { piece: piece(['fb', 'th']) }),
    ])
    expect(messageMatesOf(qc, ['li', 'x', 'fb']).sort()).toEqual(['ig', 'th'])
    expect(messageMatesOf(qc, ['solo'])).toEqual([])
  })
})
