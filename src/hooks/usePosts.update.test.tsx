import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { campaignPostsKey } from '@/lib/queryKeys'
import { postToPayload } from '@/services/api/posts'
import type { Post, PostPayload } from '@/types/posts'
import { postKey, usePost } from './usePost'
import { useBulkPostActions } from './useBulkPostActions'
import { useUpdatePost } from './usePosts'

const api = vi.hoisted(() => ({ updatePost: vi.fn(), deletePost: vi.fn() }))
vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  ...api,
}))

const row = (id: string) =>
  ({
    id,
    campaign_id: 'c1',
    title: id,
    status: 'draft',
    scheduled_at: '2099-01-01T09:00:00Z',
  }) as Post

const MOVED = '2099-02-02T09:00:00Z'
const move = (post: Post) => ({
  id: post.id,
  payload: { ...postToPayload(post), scheduled_at: MOVED },
})

function setup() {
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const refreshed = vi.spyOn(client, 'invalidateQueries')
  /** How often the campaign's posts were marked stale. */
  const listRefreshes = () =>
    refreshed.mock.calls.filter(
      ([f]) =>
        JSON.stringify(f?.queryKey) === JSON.stringify(campaignPostsKey('c1')),
    ).length
  return { client, wrapper, listRefreshes }
}

beforeEach(() => {
  vi.clearAllMocks()
  api.updatePost.mockImplementation((id: string, payload: PostPayload) =>
    Promise.resolve({ ...row(id), ...payload }),
  )
  api.deletePost.mockResolvedValue(undefined)
})

describe('useUpdatePost', () => {
  it("moves the editor's copy too, so its autosave can't undo the move", async () => {
    const { client, wrapper } = setup()
    client.setQueryData(postKey('a'), row('a'))
    const { result } = renderHook(() => useUpdatePost('c1'), { wrapper })
    await act(() => result.current.mutateAsync(move(row('a'))))
    expect(client.getQueryData<Post>(postKey('a'))?.scheduled_at).toBe(MOVED)
  })

  /** The editor on `a`, opened while a move of it is on its way. */
  async function openMidMove() {
    const { client, wrapper } = setup()
    client.setDefaultOptions({ queries: { staleTime: Infinity } })
    client.setQueryData(campaignPostsKey('c1'), [row('a')])
    client.setQueryData(postKey('a'), row('a'))
    let answer: { land: () => void; refuse: () => void }
    api.updatePost.mockImplementationOnce(
      (id: string, payload: PostPayload) =>
        new Promise((resolve, reject) => {
          answer = {
            land: () => resolve({ ...row(id), ...payload }),
            refuse: () => reject(new Error('no')),
          }
        }),
    )
    const list = renderHook(() => useUpdatePost('c1'), { wrapper })
    act(() => list.result.current.mutate(move(row('a'))))
    await waitFor(() => expect(api.updatePost).toHaveBeenCalledTimes(1))
    const editor = renderHook(() => usePost('a'), { wrapper })
    act(() =>
      editor.result.current.changeDoc((d) => {
        d.title = 'Typed'
      }),
    )
    return { client, editor, answer: answer! }
  }

  it('keeps the move and the words when the post is typed in meanwhile', async () => {
    const { client, editor, answer } = await openMidMove()
    await act(async () => answer.land())
    expect(client.getQueryData<Post>(postKey('a'))).toMatchObject({
      title: 'Typed',
      scheduled_at: MOVED,
    })
    await act(() => editor.result.current.saveNow())
    expect(api.updatePost).toHaveBeenLastCalledWith(
      'a',
      expect.objectContaining({ title: 'Typed', scheduled_at: MOVED }),
    )
  })

  it('takes the move back out of the edit when it is refused', async () => {
    const { client, answer } = await openMidMove()
    await act(async () => answer.refuse())
    await waitFor(() =>
      expect(client.getQueryData<Post>(postKey('a'))).toMatchObject({
        title: 'Typed',
        scheduled_at: row('a').scheduled_at,
      }),
    )
  })

  it('leaves a post the editor never opened uncached', async () => {
    const { client, wrapper } = setup()
    const { result } = renderHook(() => useUpdatePost('c1'), { wrapper })
    await act(() => result.current.mutateAsync(move(row('a'))))
    expect(client.getQueryData(postKey('a'))).toBeUndefined()
  })

  it('refreshes the lists when it settles', async () => {
    const { wrapper, listRefreshes } = setup()
    const { result } = renderHook(() => useUpdatePost('c1'), { wrapper })
    await act(() => result.current.mutateAsync(move(row('a'))))
    expect(listRefreshes()).toBe(1)
  })
})

describe('a bulk action', () => {
  const rows = ['a', 'b', 'c'].map(row)

  it('refreshes the lists once for the whole move', async () => {
    const { wrapper, listRefreshes } = setup()
    const { result } = renderHook(() => useBulkPostActions('c1', vi.fn()), {
      wrapper,
    })
    const changes = rows.map((post) => ({ post, scheduled_at: MOVED }))
    await act(() => result.current.applyPlan({ changes, skipped: [] }))
    expect(api.updatePost).toHaveBeenCalledTimes(3)
    expect(listRefreshes()).toBe(1)
  })

  it('refreshes them once for a delete, one post refused', async () => {
    api.deletePost.mockImplementation((id: string) =>
      id === 'c' ? Promise.reject(new Error('no')) : Promise.resolve(),
    )
    const { wrapper, listRefreshes } = setup()
    const { result } = renderHook(() => useBulkPostActions('c1', vi.fn()), {
      wrapper,
    })
    const failed = await act(() => result.current.deletePosts(rows))
    expect(failed).toBe(1)
    expect(listRefreshes()).toBe(1)
  })
})
