import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { QueryWrapper } from '@/test/queryWrapper'
import { useAddPostTo } from './usePosts'

const { createPost, navigate } = vi.hoisted(() => ({
  createPost: vi.fn(),
  navigate: vi.fn(),
}))
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useNavigate: () => navigate,
}))
vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  createPost,
}))

it('makes one post from a double click, and can be pressed again after', async () => {
  let refuse!: (reason: Error) => void
  createPost.mockReturnValueOnce(
    new Promise((_, reject) => {
      refuse = reject
    }),
  )
  const { result } = renderHook(() => useAddPostTo(), { wrapper: QueryWrapper })

  act(() => {
    result.current('c1')
    result.current('c1')
  })
  await waitFor(() => expect(createPost).toHaveBeenCalledTimes(1))

  await act(async () => refuse(new Error('no')))
  createPost.mockResolvedValueOnce({ id: 'p1', campaign_id: 'c1' })
  act(() => result.current('c1'))
  await waitFor(() => expect(navigate).toHaveBeenCalledTimes(1))
  expect(createPost).toHaveBeenCalledTimes(2)
})
