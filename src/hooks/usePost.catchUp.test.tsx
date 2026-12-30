import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/services/api/errors'
import type { Post } from '@/types/posts'
import { postKey, usePost } from './usePost'

/**
 * `catchUpOnNextSave` (CON-639): the version a carried-over text catches up
 * to rides on the one save that takes the text, never on the next.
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

const post = {
  id: 'x1',
  campaign_id: 'c1',
  platform_id: 'twitter',
  platform_post_type: '',
  title: 'Briefs',
  content: 'old',
  status: 'draft',
  thread_segments: [],
  media_urls: [],
  used_asset_ids: [],
} as unknown as Post

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  client.setQueryData(postKey('x1'), post)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(() => usePost('x1'), { wrapper })
}

const sentCatchUps = () =>
  api.updatePost.mock.calls.map(
    ([, payload]) =>
      (payload as { caught_up_to_version_id?: string }).caught_up_to_version_id,
  )

describe('catching up on the next save', () => {
  beforeEach(() => {
    api.getPost.mockResolvedValue(post)
    api.updatePost.mockReset()
  })

  it('sends the version on the save that takes the carried text, once', async () => {
    api.updatePost.mockImplementation(async (_id, payload) => ({
      ...post,
      ...payload,
    }))
    const hook = mount()
    await act(async () => {
      hook.result.current.changeDoc((d) => {
        d.content = 'carried'
      })
      hook.result.current.catchUpOnNextSave('v9')
      await hook.result.current.saveNow()
    })
    await act(async () => {
      hook.result.current.changeDoc((d) => {
        d.content = 'carried, then typed'
      })
      await hook.result.current.saveNow()
    })
    expect(sentCatchUps()).toEqual(['v9', undefined])
  })

  it('drops it when Undo takes it back before the save', async () => {
    api.updatePost.mockImplementation(async (_id, payload) => ({
      ...post,
      ...payload,
    }))
    const hook = mount()
    await act(async () => {
      hook.result.current.changeDoc((d) => {
        d.content = 'old'
      })
      hook.result.current.catchUpOnNextSave('v9')
      hook.result.current.catchUpOnNextSave(null)
      await hook.result.current.saveNow()
    })
    expect(sentCatchUps()).toEqual([undefined])
  })

  it('saves the words without it when the original moved on again', async () => {
    api.updatePost
      .mockRejectedValueOnce(
        new ApiError(422, 'stale', 'version_not_of_original'),
      )
      .mockImplementation(async (_id, payload) => ({ ...post, ...payload }))
    const hook = mount()
    let saved!: boolean
    await act(async () => {
      hook.result.current.changeDoc((d) => {
        d.content = 'carried'
      })
      hook.result.current.catchUpOnNextSave('v9')
      saved = await hook.result.current.saveNow()
    })
    expect(saved).toBe(true)
    expect(sentCatchUps()).toEqual(['v9', undefined])
    expect(api.updatePost.mock.calls[1][1]).toMatchObject({
      content: 'carried',
    })
  })

  it('rides on a status move that saves the text first, not only the autosave', async () => {
    api.updatePost.mockImplementation(async (_id, payload) => ({
      ...post,
      ...payload,
    }))
    const hook = mount()
    await act(async () => {
      hook.result.current.changeDoc((d) => {
        d.content = 'carried'
      })
      hook.result.current.catchUpOnNextSave('v9')
      expect(hook.result.current.catchUpQueued()).toBe(true)
      await hook.result.current.transitionStatus('ready_for_publish')
    })
    expect(sentCatchUps()).toEqual(['v9'])
    expect(hook.result.current.catchUpQueued()).toBe(false)
  })
})
