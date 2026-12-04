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

function harness() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  client.setQueryData(postKey('p1'), single)
  api.getPost.mockResolvedValue(single)
  api.updatePost.mockImplementation(async (id: string, payload: Post) => ({
    ...single,
    ...payload,
    id,
  }))
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const hook = renderHook(({ id }: { id: string }) => usePost(id), {
    wrapper,
    initialProps: { id: 'p1' },
  })
  return { client, hook }
}

describe('usePost serverWrite', () => {
  it('holds an edit made during the write and carries it onto the answer', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { hook } = harness()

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

  it('keeps the type chosen with a platform the author moved the post to', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { hook } = harness()
    api.updatePost.mockClear()

    const split = deferred<Post>()
    let written!: Promise<Post | null>
    act(() => {
      written = hook.result.current.serverWrite(
        () => split.promise,
        (p) => p,
        ['content', 'platform_post_type'],
      )
    })
    await waitFor(() => expect(hook.result.current.doc).toBeDefined())
    act(() => {
      hook.result.current.changeDoc((d) => {
        d.platform_id = 'li'
        d.platform_post_type = 'text-post'
      })
    })
    await act(async () => {
      split.resolve(thread)
      await written
    })
    await waitFor(() => expect(api.updatePost).toHaveBeenCalledOnce())
    expect(api.updatePost.mock.calls[0][1]).toMatchObject({
      platform_id: 'li',
      platform_post_type: 'text-post',
      content: thread.content,
    })
    vi.useRealTimers()
  })

  it('leaves another post’s pending edit alone when written to from behind', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { client, hook } = harness()
    client.setQueryData(postKey('p2'), { ...single, id: 'p2' })
    api.getPost.mockImplementation(async (id: string) => ({ ...single, id }))
    api.updatePost.mockClear()

    // The write as the toast's Undo holds it: bound to p1.
    const undoOnP1 = hook.result.current.serverWrite
    // The author moves to p2 and starts typing there.
    hook.rerender({ id: 'p2' })
    await waitFor(() => expect(hook.result.current.doc?.id).toBe('p2'))
    act(() => {
      hook.result.current.changeDoc((d) => {
        d.title = 'Edited on p2'
      })
    })

    await act(async () => {
      await undoOnP1(
        async () => single,
        (p) => p,
        ['content', 'platform_post_type'],
      )
    })
    expect(client.getQueryData<Post>(postKey('p1'))?.title).toBe(single.title)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000)
    })
    // p2's edit goes to p2, and nothing was sent to p1.
    expect(api.updatePost.mock.calls.map((c) => c[0])).toEqual(['p2'])
    expect(api.updatePost.mock.calls[0][1]).toMatchObject({
      title: 'Edited on p2',
    })
    vi.useRealTimers()
  })
})
