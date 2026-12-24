import { screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/renderWithProviders'
import { StrategyCampaigns } from './StrategyCampaigns'

vi.mock('@/hooks/useCampaigns', () => ({
  useCampaigns: () => ({
    data: [
      // What a cleared name is stored as.
      { id: 'c1', name: ' ', target_platforms: [] },
      { id: 'c2', name: 'Spring launch', target_platforms: [] },
    ],
    isPending: false,
  }),
}))
vi.mock('@/hooks/useBrand', () => ({ useBrand: () => ({ data: undefined }) }))
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({ resolve: () => undefined }),
}))

it('names a campaign with no name, so its row can be opened', async () => {
  await renderWithProviders(<StrategyCampaigns />)
  expect(screen.getByRole('link', { name: 'Spring launch' })).toBeVisible()
  expect(
    screen.getByRole('link', { name: 'Untitled campaign' }),
  ).toHaveAttribute('href', '/campaigns/c1/strategy')
})
