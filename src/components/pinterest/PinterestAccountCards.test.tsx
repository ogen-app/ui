import { screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/renderWithProviders'
import { PinterestAccountCards } from './PinterestAccountCards'

// West of UTC, where a calendar day read as an instant is the day before.
vi.hoisted(() => vi.stubEnv('TZ', 'America/Los_Angeles'))

const data = vi.hoisted(() => ({ insights: {} as unknown }))
vi.mock('@/hooks/usePinterest', () => ({
  usePinterestInsights: () => ({ data: data.insights }),
}))
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformViews: () => [
    {
      info: { zernioId: 'pinterest' },
      connectedPublishers: [
        { accounts: [{ id: 'a1', username: 'hotel', is_active: true }] },
      ],
    },
  ],
}))

it('names the days the clicks were counted over, in every timezone', async () => {
  data.insights = {
    available: true,
    data: {
      accountId: 'a1',
      dateRange: { since: '2026-10-01', until: '2026-10-28' },
      metrics: { outbound_clicks: { total: 12 } },
    },
  }
  await renderWithProviders(
    <PinterestAccountCards range={{ from: '2026-10-01', to: '2026-10-28' }} />,
  )
  expect(screen.getByText(/Oct 1\s–\s28/)).toBeInTheDocument()
})
