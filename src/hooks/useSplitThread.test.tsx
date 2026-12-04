import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/services/api/errors'
import { restorePost, splitThread } from '@/services/api/posts'
import { useToastStore } from '@/stores/toastStore'
import type { Post } from '@/types/posts'
import { postKey, type ServerWrite } from './usePost'
import { useSplitThread } from './useSplitThread'

/**
 * "Split into a thread" (CON-558): saves first, lands the server's post, and
 * undoes by restoring the version from before; a cap refusal turns the offer
 * to the rewrite instead of toasting.
 */

vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  splitThread: vi.fn(),
  restorePost: vi.fn(),
}))

const post = (over: Partial<Post> = {}) =>
  ({
    id: 'p1',
    campaign_id: 'c1',
    content: 'long body',
    platform_id: 'th',
    platform_post_type: 'text-post',
    ...over,
  }) as Post

const saveNow = vi.fn(async () => true)

function harness() {
  const qc = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
  // `usePost`'s contract, without the autosave: save, write, land.
  const serverWrite: ServerWrite = async (write, postOf) => {
    if (!(await saveNow())) return null
    const result = await write()
    qc.setQueryData(postKey('p1'), postOf(result))
    return result
  }
  const hook = renderHook(() => useSplitThread({ post: post(), serverWrite }), {
    wrapper,
  })
  return { qc, hook }
}

const lastToast = () => {
  const { toasts } = useToastStore.getState()
  return toasts[toasts.length - 1]
}

beforeEach(() => {
  vi.mocked(splitThread).mockReset()
  vi.mocked(restorePost).mockReset()
  saveNow.mockReset()
  saveNow.mockResolvedValue(true)
  useToastStore.setState({ toasts: [] })
})

describe('useSplitThread', () => {
  it('saves first, lands the thread, and offers Undo with focus on it', async () => {
    const thread = post({
      platform_post_type: 'thread',
      content: 'a\n\n***\n\nb',
    })
    vi.mocked(splitThread).mockResolvedValue({
      post: thread,
      posts: 3,
      previous_version_number: 4,
      version_number: 5,
      media_on_first_post: 1,
    })
    const { qc, hook } = harness()

    act(() => hook.result.current.split())
    await waitFor(() => expect(lastToast()?.variant).toBe('success'))

    expect(saveNow.mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(splitThread).mock.invocationCallOrder[0],
    )
    expect(qc.getQueryData(postKey('p1'))).toBe(thread)
    expect(lastToast()).toMatchObject({
      title: 'Split into 3 posts at paragraphs and sentences.',
      description: 'The image stays on post 1.',
      action: { label: 'Undo', focus: true },
    })

    const single = post()
    vi.mocked(restorePost).mockResolvedValue(single)
    act(() => lastToast()!.action!.onClick())
    await waitFor(() => expect(qc.getQueryData(postKey('p1'))).toEqual(single))
    expect(restorePost).toHaveBeenCalledWith('p1', 4)
  })

  it('turns a cap refusal into the rewrite-only offer, without a toast', async () => {
    vi.mocked(splitThread).mockRejectedValue(
      new ApiError(422, 'too long', 'thread_too_long', {
        posts: 30,
        max_posts: 25,
      }),
    )
    const { hook } = harness()

    act(() => hook.result.current.split())
    await waitFor(() => expect(hook.result.current.refusedMax).toBe(25))
    expect(useToastStore.getState().toasts).toHaveLength(0)
  })

  it('says so when the post changed under the split', async () => {
    vi.mocked(splitThread).mockRejectedValue(
      new ApiError(409, 'changed', 'post_changed'),
    )
    const { hook } = harness()

    act(() => hook.result.current.split())
    await waitFor(() =>
      expect(lastToast()?.title).toBe(
        'The post changed while it was being split. Try again.',
      ),
    )
  })

  it('splits nothing when the save before it failed', async () => {
    saveNow.mockResolvedValue(false)
    const { hook } = harness()

    act(() => hook.result.current.split())
    await waitFor(() => expect(hook.result.current.busy).toBe(false))
    expect(saveNow).toHaveBeenCalledOnce()
    expect(splitThread).not.toHaveBeenCalled()
    // The autosave has already said why; nothing more is toasted here.
    expect(useToastStore.getState().toasts).toHaveLength(0)
  })

  it('splits once however often it is pressed', async () => {
    vi.mocked(splitThread).mockReturnValue(new Promise(() => {}))
    const { hook } = harness()

    act(() => {
      hook.result.current.split()
      hook.result.current.split()
    })
    await waitFor(() => expect(splitThread).toHaveBeenCalledOnce())
    expect(hook.result.current.busy).toBe(true)
  })
})
