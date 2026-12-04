import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Post } from '@/types/posts'
import { postKey, usePost } from './usePost'

/**
 * `saveNow` (CON-557): what an action that needs the server to hold an edit
 * waits on — including a save already in flight, and only its own post's.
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

const post = (id: string) =>
  ({
    id,
    campaign_id: 'c1',
    platform_id: 'x',
    platform_post_type: '',
    title: id,
    content: '',
    status: 'draft',
    thread_segments: [],
    media_urls: [],
    used_asset_ids: [],
  }) as unknown as Post

function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('usePost saveNow', () => {
  it('waits on a save in flight, but only its own post’s', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    client.setQueryData(postKey('a'), post('a'))
    client.setQueryData(postKey('b'), post('b'))
    api.getPost.mockImplementation(async (id: string) => post(id))

    const saveA = deferred<Post>()
    api.updatePost.mockImplementation((id: string) =>
      id === 'a' ? saveA.promise : Promise.resolve(post('b')),
    )

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const hook = renderHook(({ id }: { id: string }) => usePost(id), {
      wrapper,
      initialProps: { id: 'a' },
    })

    // Post A's save goes out and hangs.
    let savedA!: Promise<boolean>
    act(() => {
      hook.result.current.changeDoc((d) => {
        d.platform_post_type = 'thread'
      })
      savedA = hook.result.current.saveNow()
    })
    // Nothing pending on A any more, but its save is not done: a second
    // `saveNow` waits on it rather than answering "saved".
    let againA!: Promise<boolean>
    act(() => {
      againA = hook.result.current.saveNow()
    })

    // The author moves to post B (arrow keys keep the hook mounted).
    hook.rerender({ id: 'b' })
    await waitFor(() => expect(hook.result.current.doc?.id).toBe('b'))
    let savedB!: Promise<boolean>
    act(() => {
      hook.result.current.changeDoc((d) => {
        d.platform_post_type = 'thread'
      })
      savedB = hook.result.current.saveNow()
    })
    // B's save lands on its own; A's failure is not B's.
    await expect(savedB).resolves.toBe(true)

    await act(async () => {
      saveA.reject(new Error('down'))
      await Promise.allSettled([savedA, againA])
    })
    await expect(savedA).resolves.toBe(false)
    await expect(againA).resolves.toBe(false)
  })
})
