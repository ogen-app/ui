import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchMessagePerformers,
  fetchMessagesGrid,
  fetchPerformers,
  fetchPieceStats,
} from './analytics'
import type { PieceSummary } from '@/types/posts'

/**
 * CON-635's three reads, as CON-641 asks them (ogen #407): the paths, the
 * parameters, and that the post board's request is untouched by them.
 */

function stubFetch(body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const url = (fetchMock: ReturnType<typeof stubFetch>) =>
  new URL(fetchMock.mock.calls[0][0] as string, 'http://x')

afterEach(() => {
  vi.unstubAllGlobals()
})

const piece = { id: 'pc1', members: [] } as unknown as PieceSummary

describe('the message reads (CON-641)', () => {
  it('measures a set by its own id', async () => {
    const fetchMock = stubFetch({ available: true, data: null })
    await fetchPieceStats(piece)
    expect(url(fetchMock).pathname).toBe('/api/analytics/pieces/pc1')
  })

  it('ranks messages with group=message and no basis', async () => {
    const fetchMock = stubFetch({ available: true, data: null })
    await fetchMessagePerformers({
      window: '28d',
      platforms: ['linkedin', 'threads'],
      campaignId: 'c1',
    })
    const u = url(fetchMock)
    expect(u.pathname).toBe('/api/analytics/performers')
    expect(u.searchParams.get('group')).toBe('message')
    expect(u.searchParams.has('by')).toBe(false)
    expect(u.searchParams.getAll('platform')).toEqual(['linkedin', 'threads'])
    expect(u.searchParams.get('campaign_id')).toBe('c1')
  })

  it('leaves the post board’s request exactly as it was', async () => {
    const fetchMock = stubFetch({ available: true, data: null })
    await fetchPerformers({ window: '28d', by: 'reach' })
    expect(url(fetchMock).search).toBe('?window=28d&by=reach')
  })

  it('asks the grid for a campaign, without the platform filter', async () => {
    const fetchMock = stubFetch({ available: true, data: null })
    await fetchMessagesGrid({
      from: '2026-12-01',
      to: '2026-12-28',
      campaignId: 'c1',
    })
    const u = url(fetchMock)
    expect(u.pathname).toBe('/api/analytics/messages')
    expect(Object.fromEntries(u.searchParams)).toEqual({
      from: '2026-12-01',
      to: '2026-12-28',
      campaign_id: 'c1',
    })
  })
})
