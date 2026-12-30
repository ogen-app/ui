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

  it('keeps the two boards apart in the cache', () => {
    const byPost = analyticsPerformersKey({ window: '28d' }, 'interactions')
    const byMessage = analyticsMessagePerformersKey({ window: '28d' })
    expect(byMessage).toContain('message')
    expect(byMessage).not.toEqual(byPost)
  })
})
