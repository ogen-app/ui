import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/renderWithProviders'

/**
 * A plan written in another language than its campaign's — one the request
 * asked for — carries the language tag beside its count (CON-613).
 */

vi.mock('@/config/featureFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/featureFlags')>()
  return { ...actual, useFeatureFlag: vi.fn(() => true) }
})

vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({ resolve: () => undefined }),
}))

const { ResultCard } = await import('./ResultCard')

const undo = { states: {}, onUndo: () => {} }

const plan = (language?: string) => (
  <ResultCard
    undo={undo}
    campaignId="c1"
    details={{ contentPlan: { ideaCount: 3, warnings: [], language } }}
  />
)

describe('plan card language', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        String(url).includes('/api/campaigns/c1')
          ? new Response(JSON.stringify({ id: 'c1', language: 'de' }), {
              status: 200,
            })
          : new Response('[]', { status: 200 }),
      ),
    )
  })

  it('tags a plan written in another language', async () => {
    await renderWithProviders(plan('fr'))
    expect(
      await screen.findByRole('img', {
        name: 'Written in French; the campaign writes in German',
      }),
    ).toBeTruthy()
  })

  it('leaves a plan in the campaign language untagged', async () => {
    await renderWithProviders(plan('de'))
    expect(await screen.findByText('3 ideas', { exact: false })).toBeTruthy()
    // Only once the campaign is in does "no tag" mean anything.
    await waitFor(() =>
      expect(
        vi
          .mocked(fetch)
          .mock.calls.some(([url]) =>
            String(url).includes('/api/campaigns/c1'),
          ),
      ).toBe(true),
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByRole('img', { name: /Written in/ })).toBeNull()
  })
})
