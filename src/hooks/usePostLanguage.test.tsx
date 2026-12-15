import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPendingSave } from '@/lib/pendingSaves'
import { ApiError } from '@/services/api/errors'
import { keepPostLanguage, translatePost } from '@/services/api/languages'
import { useToastStore } from '@/stores/toastStore'
import type { Post } from '@/types/posts'
import { postKey, type ServerWrite } from './usePost'
import { postAssessmentKey } from './usePostAssessment'
import { usePostLanguage } from './usePostLanguage'

/**
 * Translate and Keep (CON-613): translate saves first and lands the server's
 * post; keep folds the language fields into the cached post; refusals are
 * said in the panel's words.
 */

vi.mock('@/services/api/languages', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/languages')>()),
  translatePost: vi.fn(),
  keepPostLanguage: vi.fn(),
}))

const post = (over: Partial<Post> = {}) =>
  ({
    id: 'p1',
    campaign_id: 'c1',
    content: 'Hello',
    status: 'draft',
    language: 'en',
    language_kept: '',
    ...over,
  }) as Post

const saveNow = vi.fn(async () => true)

function harness(status: Post['status'] = 'draft') {
  const qc = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  qc.setQueryData(postKey('p1'), post({ status }))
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
  const hook = renderHook(
    () => usePostLanguage({ post: post({ status }), serverWrite }),
    { wrapper },
  )
  return { qc, hook }
}

const lastToast = () => {
  const { toasts } = useToastStore.getState()
  return toasts[toasts.length - 1]
}

describe('usePostLanguage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useToastStore.setState({ toasts: [] })
  })

  it('translates through the editor and lands the answer', async () => {
    vi.mocked(translatePost).mockResolvedValue(
      post({ content: 'Hallo', language: 'de' }),
    )
    const { qc, hook } = harness()
    const invalidate = vi.spyOn(qc, 'invalidateQueries')
    act(() => hook.result.current.translate('de'))
    await waitFor(() => expect(lastToast()?.title).toContain('German'))
    expect(saveNow).toHaveBeenCalled()
    expect(translatePost).toHaveBeenCalledWith('p1', 'de')
    expect(qc.getQueryData<Post>(postKey('p1'))?.content).toBe('Hallo')
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: postAssessmentKey('p1'),
    })
  })

  it('holds the pre-turn barrier until a running translation settles', async () => {
    let answer!: (p: Post) => void
    vi.mocked(translatePost).mockReturnValue(
      new Promise<Post>((resolve) => (answer = resolve)),
    )
    const { hook } = harness()
    act(() => hook.result.current.translate('de'))
    await waitFor(() => expect(translatePost).toHaveBeenCalled())

    let flushed = false
    void flushPendingSave('p1').then(() => (flushed = true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(flushed).toBe(false)

    await act(async () => answer(post({ content: 'Hallo', language: 'de' })))
    await waitFor(() => expect(flushed).toBe(true))
  })

  it('lets the barrier through when nothing is being translated', async () => {
    harness()
    await expect(flushPendingSave('p1')).resolves.toBeUndefined()
  })

  it('stops when the save before it failed, saying nothing more', async () => {
    saveNow.mockResolvedValueOnce(false)
    const { hook } = harness()
    act(() => hook.result.current.translate('de'))
    await waitFor(() => expect(hook.result.current.busy).toBe(false))
    expect(translatePost).not.toHaveBeenCalled()
    expect(lastToast()).toBeUndefined()
  })

  it('says a submitted post is locked', async () => {
    vi.mocked(translatePost).mockRejectedValue(
      new ApiError(409, 'post has been submitted'),
    )
    const { hook } = harness('scheduled')
    act(() => hook.result.current.translate('de'))
    await waitFor(() =>
      expect(lastToast()?.title).toBe(
        'This post is scheduled. Unschedule it to make changes.',
      ),
    )
  })

  it('says the spend cap stopped it', async () => {
    vi.mocked(translatePost).mockRejectedValue(
      new ApiError(402, 'usage_limit_exceeded: …', 'usage_limit_exceeded'),
    )
    const { hook } = harness()
    act(() => hook.result.current.translate('de'))
    await waitFor(() =>
      expect(lastToast()?.title).toContain('AI spending limit'),
    )
  })

  it('keeps the language, touching only the language fields', async () => {
    vi.mocked(keepPostLanguage).mockResolvedValue(
      post({ content: 'server copy', language_kept: 'en' }),
    )
    const { qc, hook } = harness()
    act(() => hook.result.current.keep())
    await waitFor(() =>
      expect(qc.getQueryData<Post>(postKey('p1'))?.language_kept).toBe('en'),
    )
    expect(keepPostLanguage).toHaveBeenCalledWith('p1', true)
    expect(qc.getQueryData<Post>(postKey('p1'))?.content).toBe('Hello')
  })
})
