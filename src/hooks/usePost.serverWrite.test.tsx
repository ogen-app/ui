import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Post } from '@/types/posts'
import { postKey, usePost } from './usePost'

/**
 * `serverWrite` (CON-558): an edit made while the server rewrites fields it
 * owns is held, then carried onto the answer — never PUT over it with the
 * fields as they were before.
 */

const api = vi.hoisted(() => ({
  getPost: vi.fn(),
  updatePost: vi.fn(),
}))
vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  getPost: api.getPost,
  updatePost: api.updatePost,
}))

const single = {
  id: 'p1',
  campaign_id: 'c1',
  platform_id: 'th',
  platform_post_type: 'text-post',
  title: 'Spring offer',
  content: 'one long body',
  first_comment: '',
  status: 'draft',
  thread_segments: [],
  media_urls: [],
  used_asset_ids: [],
} as unknown as Post

const thread = {
  ...single,
  platform_post_type: 'thread',
  content: 'one\n\n***\n\nlong body',
} as Post

function deferred<T>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((res) => (resolve = res))
  return { promise, resolve }
}

describe('usePost serverWrite', () => {
  it('holds an edit made during the write and carries it onto the answer', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    client.setQueryData(postKey('p1'), single)
    api.getPost.mockResolvedValue(single)
    api.updatePost.mockImplementation(async (_id: string, payload: Post) => ({
      ...single,
      ...payload,
    }))
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const hook = renderHook(() => usePost('p1'), { wrapper })

    const split = deferred<Post>()
    let written!: Promise<Post | null>
    act(() => {
      written = hook.result.current.serverWrite(
        () => split.promise,
        (p) => p,
        ['content', 'platform_post_type'],
      )
    })
    // The write is out; the author edits another field meanwhile, and the
    // debounce passes without a PUT.
    await waitFor(() => expect(hook.result.current.doc).toBeDefined())
    act(() => {
      hook.result.current.changeDoc((d) => {
        d.first_comment = 'Link in here'
      })
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000)
    })
    expect(api.updatePost).not.toHaveBeenCalled()

    await act(async () => {
      split.resolve(thread)
      await written
    })
    await waitFor(() => expect(api.updatePost).toHaveBeenCalledOnce())
    const [, payload] = api.updatePost.mock.calls[0]
    expect(payload).toMatchObject({
      content: thread.content,
      platform_post_type: 'thread',
      first_comment: 'Link in here',
    })
    vi.useRealTimers()
  })
})
