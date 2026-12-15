import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ASSETS_KEY } from '@/hooks/useContent'
import { clearReread, markReread } from '@/lib/campaignReread'

vi.mock('@/config/featureFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/featureFlags')>()
  return { ...actual, useFeatureFlag: vi.fn(() => true) }
})

vi.mock('@/hooks/useLanguages', () => ({
  useLanguages: () => ({
    data: {
      languages: [{ code: 'fr', name: 'French', native_name: 'Français' }],
      used_in_workspace: [],
    },
  }),
}))

const { CampaignRereadStrip } = await import('./CampaignRereadStrip')

const STATE_KEY = [...ASSETS_KEY, 'state', 'c1']

/** The server's assets-state body for the campaign. */
function stateBody(over: Record<string, number> = {}) {
  return {
    total: 0,
    processing: 0,
    processing_failed: 0,
    analysed: 0,
    waiting: 0,
    analysing: 0,
    analysis_failed: 0,
    skipped: 0,
    undecided: [],
    ...over,
  }
}

function respondWith(...bodies: Record<string, unknown>[]) {
  const fetchMock = vi.fn()
  for (const body of bodies) {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
  }
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function setup(cached?: Record<string, number>) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  if (cached) {
    // Settled counts read before the language change, still fresh.
    client.setQueryData(
      STATE_KEY,
      {
        total: 0,
        processing: 0,
        processingFailed: 0,
        analysed: cached.analysed ?? 0,
        waiting: 0,
        analysing: 0,
        analysisFailed: 0,
        skipped: 0,
        undecided: [],
      },
      { updatedAt: Date.now() - 1000 },
    )
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return render(<CampaignRereadStrip campaignId="c1" />, { wrapper })
}

describe('CampaignRereadStrip', () => {
  beforeEach(() => clearReread('c1'))
  afterEach(() => {
    clearReread('c1')
    vi.unstubAllGlobals()
  })

  it('reads nothing and shows nothing without a re-read', () => {
    const fetchMock = respondWith(stateBody())
    setup()
    expect(screen.queryByRole('status')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not end on counts cached before the change, and shows the fresh ones', async () => {
    const fetchMock = respondWith(stateBody({ analysed: 2, analysing: 1 }))
    setup({ analysed: 3 })
    act(() => markReread('c1', 'fr'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(String(fetchMock.mock.calls[0][0])).toContain('campaign_id=c1')
    expect(await screen.findByRole('status')).toHaveTextContent('Français')
    expect(screen.getByRole('status')).toHaveTextContent('2')
  })

  it('reads a cached empty campaign afresh and then ends', async () => {
    const fetchMock = respondWith(stateBody())
    setup({ analysed: 0 })
    act(() => markReread('c1', 'fr'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
  })

  it('stops polling when the counts read fails, and Try again recovers', async () => {
    const fetchMock = vi.fn()
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'down' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(stateBody({ analysed: 1, waiting: 1 })), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    setup()
    act(() => markReread('c1', 'fr'))
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    // The failure stops the poll: nothing asks again on its own.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(fetchMock).toHaveBeenCalledTimes(1)

    act(() => retry.click())
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('status')).toHaveTextContent('1 of 2')
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })

  it('stays up while lenses are still pending or running', async () => {
    respondWith(stateBody({ waiting: 1 }), stateBody({ waiting: 1 }))
    setup()
    act(() => markReread('c1', 'fr'))
    expect(await screen.findByRole('status')).toBeInTheDocument()
  })
})
