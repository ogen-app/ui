import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PieceSummary, Post } from '@/types/posts'
import { useAuthStore } from '@/stores/authStore'
import {
  parsePostsFold,
  usePostsFoldLine,
  usePostsTableFold,
} from './usePostsTableFold'

const settings = vi.hoisted(() => ({
  getSetting: vi.fn<(key: string) => Promise<string | null>>(),
  putSetting: vi.fn<(key: string, value: string) => Promise<void>>(),
}))
vi.mock('@/services/api/settings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/settings')>()),
  ...settings,
}))

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
}

describe('parsePostsFold (CON-640)', () => {
  it('folds unless the user turned it off', () => {
    expect(parsePostsFold(null)).toBe(true)
    expect(parsePostsFold('on')).toBe(true)
    expect(parsePostsFold('off')).toBe(false)
    // Hand-edited or from another build: the default, not off.
    expect(parsePostsFold('false')).toBe(true)
  })
})

describe('usePostsTableFold', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: { id: 'u1' } } as never)
    settings.getSetting.mockReset()
    settings.putSetting.mockReset().mockResolvedValue()
  })

  it('is on for a user with nothing stored', async () => {
    settings.getSetting.mockResolvedValue(null)
    const { result } = renderHook(() => usePostsTableFold(), { wrapper })
    await waitFor(() => expect(result.current.isPending).toBe(false))
    expect(result.current.folding).toBe(true)
    expect(settings.getSetting).toHaveBeenCalledWith('postsTableFold.u1')
  })

  it('stores a switch flicked off and on again as one write', async () => {
    settings.getSetting.mockResolvedValue(null)
    const { result } = renderHook(() => usePostsTableFold(), { wrapper })
    await waitFor(() => expect(result.current.isPending).toBe(false))
    act(() => result.current.setFolding(false))
    act(() => result.current.setFolding(true))
    act(() => result.current.setFolding(false))
    await waitFor(() => expect(result.current.folding).toBe(false))
    await waitFor(() => expect(settings.putSetting).toHaveBeenCalled())
    expect(settings.putSetting).toHaveBeenCalledTimes(1)
    expect(settings.putSetting).toHaveBeenCalledWith('postsTableFold.u1', 'off')
  })
})

describe('usePostsFoldLine', () => {
  const piece = (isOriginal: boolean): PieceSummary =>
    ({
      id: 'pc1',
      original_post_id: 'a',
      is_original: isOriginal,
      size: 2,
      members: [],
    }) as unknown as PieceSummary
  const posts = [
    { id: 'a', piece: piece(true) },
    { id: 'b', piece: { ...piece(false) } },
    { id: 'c', piece: null },
  ] as unknown as Post[]

  it('offers the switch and counts originals off the unfiltered read', () => {
    const { result } = renderHook(() => usePostsFoldLine(posts, posts, true))
    expect(result.current).toEqual({ offered: true, originals: 1, rows: 2 })
  })

  it('says nothing of rows when nothing folded', () => {
    const { result } = renderHook(() => usePostsFoldLine(posts, posts, false))
    expect(result.current.rows).toBeUndefined()
    const plain = [posts[2]]
    const none = renderHook(() => usePostsFoldLine(plain, plain, true))
    expect(none.result.current).toEqual({
      offered: false,
      originals: 0,
      rows: undefined,
    })
  })
})
