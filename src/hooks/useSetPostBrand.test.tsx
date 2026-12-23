import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import type { Post } from '@/types/posts'
import { useSetPostBrand } from './useBrand'
import { postKey } from './usePost'

const api = vi.hoisted(() => ({ setPostBrand: vi.fn() }))
vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  ...api,
}))

it('takes the voice from the answer and leaves unsaved words alone', async () => {
  const typed = {
    id: 'a',
    campaign_id: 'c1',
    content: 'Typed a moment ago',
    brand_voice_id: null,
    brand_audience_id: null,
  } as Post
  api.setPostBrand.mockResolvedValue({
    ...typed,
    content: 'What the server had',
    brand_voice_id: 'v1',
  })
  const client = new QueryClient()
  client.setQueryData(postKey('a'), typed)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const { result } = renderHook(() => useSetPostBrand('a'), { wrapper })
  await act(() => result.current.mutateAsync({ brand_voice_id: 'v1' }))
  expect(client.getQueryData(postKey('a'))).toMatchObject({
    content: 'Typed a moment ago',
    brand_voice_id: 'v1',
  })
})
