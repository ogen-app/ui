import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Post } from '@/types/posts'
import { useDuplicatePost } from './usePosts'

/**
 * Adapt and Duplicate without linking (CON-639): the same clone, one
 * joining the message from its original and keeping the title, the other
 * an unrelated copy as before.
 */

const api = vi.hoisted(() => ({ clonePost: vi.fn(), getPost: vi.fn() }))
vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  clonePost: api.clonePost,
  getPost: api.getPost,
}))
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))

const adaptation = {
  id: 'x',
  campaign_id: 'c1',
  platform_id: 'twitter',
  title: 'Why we stopped writing briefs',
  piece: {
    id: 'pc1',
    original_post_id: 'li',
    is_original: false,
    size: 2,
    ready: 0,
    members: [],
  },
} as unknown as Post

function mount() {
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(() => useDuplicatePost('c1'), { wrapper })
}

describe('Adapt from the post screen (CON-639)', () => {
  beforeEach(() => {
    api.clonePost.mockReset().mockResolvedValue({ id: 'new' })
    api.getPost.mockResolvedValue(adaptation)
  })

  it('makes the adaptation from the original, keeping its title', async () => {
    const hook = mount()
    act(() =>
      hook.result.current.run(
        adaptation,
        { platformId: 'threads', postType: 'thread', splits: true },
        { link: true },
      ),
    )
    await waitFor(() => expect(api.clonePost).toHaveBeenCalled())
    expect(api.clonePost).toHaveBeenCalledWith('li', {
      target_platform_id: 'threads',
      target_post_type: 'thread',
      link: true,
      title: null,
    })
  })

  it('copies without linking as before, "(copy)" on the same network', async () => {
    const hook = mount()
    act(() =>
      hook.result.current.run(adaptation, {
        platformId: 'twitter',
        postType: '',
        splits: false,
        accountId: 'a2',
      }),
    )
    await waitFor(() => expect(api.clonePost).toHaveBeenCalled())
    expect(api.clonePost).toHaveBeenCalledWith('x', {
      target_platform_id: 'twitter',
      target_post_type: '',
      target_social_account_id: 'a2',
      title: 'Why we stopped writing briefs (copy)',
    })
  })
})
