import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/services/api/errors'
import type { PieceSummary } from '@/types/posts'
import {
  analyticsMessagePerformersKey,
  usePieceAnalytics,
  useAnalyticsMessages,
} from './useMessageAnalytics'
import { analyticsPerformersKey } from './useAnalyticsPerformers'

/**
 * The message reads' states (CON-641): what the server withheld is a state,
 * not an error, and a set gone meanwhile is nothing to show.
 */

const api = vi.hoisted(() => ({
  fetchPieceStats: vi.fn(),
  fetchMessagesGrid: vi.fn(),
}))
const posts = vi.hoisted(() => ({ getPost: vi.fn() }))
vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  getPost: posts.getPost,
}))
vi.mock('@/services/api/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/analytics')>()),
  ...api,
}))

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
}

const piece = { id: 'pc1', members: [] } as unknown as PieceSummary

describe('usePieceAnalytics', () => {
  it('reads a set that has figures', async () => {
    api.fetchPieceStats.mockResolvedValue({
      available: true,
      data: { posts: [], best_post_id: null },
    })
    const { result } = renderHook(() => usePieceAnalytics(piece, true), {
      wrapper,
    })
    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.isError).toBe(false)
  })

  it('tells nothing published from nothing measured', async () => {
    api.fetchPieceStats.mockResolvedValue({
      available: false,
      reason: 'no_data',
      data: null,
    })
    const empty = renderHook(() => usePieceAnalytics(piece, true), { wrapper })
    await waitFor(() => expect(empty.result.current.isEmpty).toBe(true))
    api.fetchPieceStats.mockResolvedValue({
      available: false,
      reason: 'not_configured',
      data: null,
    })
    const off = renderHook(() => usePieceAnalytics(piece, true), { wrapper })
    await waitFor(() => expect(off.result.current.isUnavailable).toBe(true))
  })

  it('reads a set gone meanwhile as gone, not as a failure', async () => {
    api.fetchPieceStats.mockRejectedValue(new ApiError(404, 'piece_not_found'))
    const { result } = renderHook(() => usePieceAnalytics(piece, true), {
      wrapper,
    })
    await waitFor(() => expect(result.current.gone).toBe(true))
    expect(result.current.isError).toBe(false)
  })

  it('re-reads only the open post’s message when its set is gone (CON-675)', async () => {
    api.fetchPieceStats.mockRejectedValue(new ApiError(404, 'piece_not_found'))
    posts.getPost.mockResolvedValue({
      id: 'po1',
      content: 'what the server has',
      piece: null,
      behind_original: false,
    })
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    qc.setQueryData(['post', 'po1'], {
      id: 'po1',
      content: 'words not saved yet',
      piece,
    })
    const { result } = renderHook(
      () => usePieceAnalytics(piece, true, { postId: 'po1', campaignId: 'c1' }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <QueryClientProvider client={qc}>{children}</QueryClientProvider>
        ),
      },
    )
    await waitFor(() => expect(result.current.gone).toBe(true))
    await waitFor(() =>
      expect(qc.getQueryData(['post', 'po1'])).toMatchObject({ piece: null }),
    )
    // The author's words stay: only the message fields came over.
    expect(qc.getQueryData(['post', 'po1'])).toMatchObject({
      content: 'words not saved yet',
    })
    expect(posts.getPost).toHaveBeenCalledTimes(1)
  })

  it('recovers once per set gone, though its own refetch answers 404 again', async () => {
    api.fetchPieceStats.mockReset()
    // The first answer at once; every later one a moment on, as a real
    // request is, so the refetch's pending state is rendered in between.
    api.fetchPieceStats
      .mockRejectedValueOnce(new ApiError(404, 'piece_not_found'))
      .mockImplementation(
        () =>
          new Promise((_, reject) =>
            setTimeout(() => reject(new ApiError(404, 'piece_not_found')), 20),
          ),
      )
    posts.getPost.mockClear()
    // The post read never answers, so the open post keeps its set.
    posts.getPost.mockReturnValue(new Promise(() => {}))
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const { result } = renderHook(
      () => usePieceAnalytics(piece, true, { postId: 'po1', campaignId: 'c1' }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <QueryClientProvider client={qc}>{children}</QueryClientProvider>
        ),
      },
    )
    await waitFor(() => expect(result.current.gone).toBe(true))
    // The refresh's own refetch of the set 404s again.
    await waitFor(() => expect(api.fetchPieceStats).toHaveBeenCalledTimes(2))
    await new Promise((r) => setTimeout(r, 150))
    expect(posts.getPost).toHaveBeenCalledTimes(1)
    expect(api.fetchPieceStats).toHaveBeenCalledTimes(2)
  })

  it('asks nothing where the card doesn’t show', () => {
    api.fetchPieceStats.mockClear()
    renderHook(() => usePieceAnalytics(piece, false), { wrapper })
    expect(api.fetchPieceStats).not.toHaveBeenCalled()
  })
})

describe('the grid and the board by message', () => {
  it('asks the grid only for a campaign', () => {
    api.fetchMessagesGrid.mockClear()
    renderHook(() => useAnalyticsMessages({ window: '28d' }, undefined), {
      wrapper,
    })
    expect(api.fetchMessagesGrid).not.toHaveBeenCalled()
  })

  it('holds the last grid over another period, never over another campaign', async () => {
    const grid = (title: string) => ({
      available: true,
      data: { platforms: [], rows: [{ title, cells: {} }] },
    })
    api.fetchMessagesGrid.mockResolvedValueOnce(grid('A'))
    const { result, rerender } = renderHook(
      ({ window, campaign }) => useAnalyticsMessages({ window }, campaign),
      { wrapper, initialProps: { window: '28d', campaign: 'cA' } },
    )
    await waitFor(() => expect(result.current.data).toBeDefined())

    // Another period of the same campaign: A's grid stays while it loads.
    api.fetchMessagesGrid.mockReturnValue(new Promise(() => {}))
    rerender({ window: '7d', campaign: 'cA' })
    expect(result.current.data?.rows?.[0].title).toBe('A')

    // Another campaign: A's rows would link under B, so nothing is held.
    rerender({ window: '7d', campaign: 'cB' })
    expect(result.current.data).toBeUndefined()
    expect(result.current.isPending).toBe(true)
  })

  it('says whether the answer was asked for by date', async () => {
    api.fetchMessagesGrid.mockResolvedValue({
      available: true,
      data: { platforms: [], rows: [] },
    })
    const range = renderHook(
      () =>
        useAnalyticsMessages({ from: '2026-03-01', to: '2026-03-31' }, 'cD'),
      { wrapper },
    )
    await waitFor(() => expect(range.result.current.data).toBeDefined())
    expect(range.result.current.dated).toBe(true)

    const span = renderHook(
      () => useAnalyticsMessages({ window: '28d' }, 'cD'),
      { wrapper },
    )
    await waitFor(() => expect(span.result.current.data).toBeDefined())
    expect(span.result.current.dated).toBe(false)
  })

  it('keeps the two boards apart in the cache', () => {
    const byPost = analyticsPerformersKey({ window: '28d' }, 'interactions')
    const byMessage = analyticsMessagePerformersKey({ window: '28d' })
    expect(byMessage).toContain('message')
    expect(byMessage).not.toEqual(byPost)
  })
})
