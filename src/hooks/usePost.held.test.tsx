import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Post, PostPayload } from '@/types/posts'
import { postKey, usePost } from './usePost'

/**
 * Words typed around a status move. The body editor holds the last half
 * second of typing, and the server takes a moment to answer, so both ends of a
 * move are places an edit can be lost or can undo the move.
 */

const api = vi.hoisted(() => ({
  getPost: vi.fn(),
  updatePost: vi.fn(),
  schedulePost: vi.fn(),
  verifyExternalPost: vi.fn(),
}))
vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  ...api,
}))

const post = {
  id: 'a',
  campaign_id: 'c1',
  platform_id: 'x',
  platform_post_type: 'text-post',
  title: 'a',
  content: 'Before',
  status: 'ready_for_publish',
  scheduled_at: '2099-01-01T09:00:00Z',
  media_urls: [],
  used_asset_ids: [],
} as unknown as Post

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  client.setQueryData(postKey('a'), post)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const hook = renderHook(() => usePost('a'), { wrapper })
  const type = (content: string) =>
    hook.result.current.changeDoc((d) => {
      d.content = content
    })
  /** The body editor, holding `content` in its own debounce. */
  const holdInEditor = (content: string) => {
    hook.result.current.draftRef.current = () => {
      hook.result.current.draftRef.current = null
      type(content)
    }
  }
  const cached = () => client.getQueryData<Post>(postKey('a'))
  return { hook, type, holdInEditor, cached }
}

/** A promise answered by hand, to type while a request is out. */
function answerLater<T>() {
  let answer!: (value: T) => void
  let refuse!: (error: Error) => void
  const promise = new Promise<T>((resolve, reject) => {
    answer = resolve
    refuse = reject
  })
  return { promise, answer, refuse }
}

beforeEach(() => {
  vi.clearAllMocks()
  api.getPost.mockResolvedValue(post)
  api.updatePost.mockImplementation((_id: string, payload: PostPayload) =>
    Promise.resolve({ ...post, ...payload }),
  )
  api.schedulePost.mockResolvedValue({
    post: { ...post, content: 'Typed', status: 'scheduled' },
  })
})

describe('the keystrokes the body editor still holds', () => {
  it('go out before a schedule', async () => {
    const { hook, holdInEditor } = setup()
    holdInEditor('Typed')
    await act(() => hook.result.current.schedule())
    expect(api.updatePost).toHaveBeenCalledTimes(1)
    expect(api.updatePost.mock.calls[0][1].content).toBe('Typed')
    expect(api.updatePost.mock.invocationCallOrder[0]).toBeLessThan(
      api.schedulePost.mock.invocationCallOrder[0],
    )
  })

  it('go out with a status move', async () => {
    const { hook, holdInEditor } = setup()
    holdInEditor('Typed')
    await act(() => hook.result.current.transitionStatus('draft'))
    expect(api.updatePost.mock.calls[0][1]).toMatchObject({
      content: 'Typed',
      status: 'draft',
    })
  })

  it('go out with a save asked for now', async () => {
    const { hook, holdInEditor } = setup()
    holdInEditor('Typed')
    await act(() => hook.result.current.saveNow())
    expect(api.updatePost.mock.calls[0][1].content).toBe('Typed')
  })
})

describe('an edit made while a move is out', () => {
  it('lands on the scheduled post, not the one before it', async () => {
    const out = answerLater<{ post: Post }>()
    api.schedulePost.mockReturnValue(out.promise)
    const { hook, type, cached } = setup()
    let done!: Promise<unknown>
    act(() => {
      done = hook.result.current.schedule()
    })
    act(() => type('Typed meanwhile'))
    // Past the debounce: it waits for the answer instead of sending the old
    // status.
    await act(() => new Promise((r) => setTimeout(r, 700)))
    expect(api.updatePost).not.toHaveBeenCalled()

    await act(async () => {
      out.answer({ post: { ...post, status: 'scheduled' } })
      await done
    })
    await waitFor(() => expect(api.updatePost).toHaveBeenCalledTimes(1))
    expect(api.updatePost.mock.calls[0][1]).toMatchObject({
      content: 'Typed meanwhile',
      status: 'scheduled',
    })
    expect(cached()).toMatchObject({
      content: 'Typed meanwhile',
      status: 'scheduled',
    })
  })

  it('survives a refused schedule, still unscheduled', async () => {
    const out = answerLater<{ post: Post }>()
    api.schedulePost.mockReturnValue(out.promise)
    const { hook, type, cached } = setup()
    let done!: Promise<unknown>
    act(() => {
      done = hook.result.current.schedule()
    })
    act(() => type('Typed meanwhile'))
    await act(async () => {
      out.refuse(new Error('no'))
      await done
    })
    await waitFor(() => expect(api.updatePost).toHaveBeenCalledTimes(1))
    expect(api.updatePost.mock.calls[0][1]).toMatchObject({
      content: 'Typed meanwhile',
      status: 'ready_for_publish',
    })
    expect(cached()?.content).toBe('Typed meanwhile')
  })

  it('does not take back a verified publish', async () => {
    const out = answerLater<{ found: boolean }>()
    api.verifyExternalPost.mockReturnValue(out.promise)
    const { hook, type } = setup()
    let done!: Promise<unknown>
    act(() => {
      done = hook.result.current.verifyExternal('https://x.com/1')
    })
    act(() => type('Typed meanwhile'))
    api.getPost.mockResolvedValue({
      ...post,
      status: 'published',
      published_url: 'https://x.com/1',
    })
    await act(async () => {
      out.answer({ found: true })
      await done
    })
    await waitFor(() => expect(api.updatePost).toHaveBeenCalledTimes(1))
    expect(api.updatePost.mock.calls[0][1]).toMatchObject({
      status: 'published',
      published_url: 'https://x.com/1',
    })
  })
})
