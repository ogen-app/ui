import { renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/services/api/errors'
import type { Post } from '@/types/posts'
import { postKey, usePost } from './usePost'

/**
 * A refusal from the ready gate keeps the rules it named (CON-585), so the
 * editor can put `thread_breaks_in_single_post` on its Checks row instead of
 * in a toast of the server's English.
 */

const api = vi.hoisted(() => ({
  getPost: vi.fn(),
  updatePost: vi.fn(),
  schedulePost: vi.fn(),
}))
vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  getPost: api.getPost,
  updatePost: api.updatePost,
  schedulePost: api.schedulePost,
}))

const post = {
  id: 'a',
  campaign_id: 'c1',
  platform_id: 'x',
  platform_post_type: 'text-post',
  title: 'a',
  content: 'One\n\n***\n\nTwo',
  status: 'draft',
  scheduled_at: '2099-01-01T09:00:00Z',
  thread_segments: [],
  media_urls: [],
  used_asset_ids: [],
} as unknown as Post

const refusal = new ApiError(
  422,
  'post is not ready for publish: Breaks',
  undefined,
  {
    error: 'post is not ready for publish',
    platform_validation: {
      x: [{ rule: 'thread_breaks_in_single_post', message: 'Breaks' }],
    },
  },
)

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  client.setQueryData(postKey('a'), post)
  api.getPost.mockResolvedValue(post)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(() => usePost('a'), { wrapper })
}

describe('usePost refusals', () => {
  it('keeps the rules a refused transition named', async () => {
    api.updatePost.mockRejectedValue(refusal)
    const hook = setup()
    const result =
      await hook.result.current.transitionStatus('ready_for_publish')
    expect(result).toMatchObject({
      ok: false,
      rules: ['thread_breaks_in_single_post'],
    })
  })

  it('keeps the rules a refused schedule named', async () => {
    api.schedulePost.mockRejectedValue(refusal)
    const hook = setup()
    const result = await hook.result.current.schedule()
    expect(result).toMatchObject({
      ok: false,
      rules: ['thread_breaks_in_single_post'],
    })
  })

  it('names none for a failure that is not the gate', async () => {
    api.updatePost.mockRejectedValue(new Error('offline'))
    const hook = setup()
    const result =
      await hook.result.current.transitionStatus('ready_for_publish')
    expect(result).toMatchObject({ ok: false, rules: [] })
  })
})
