import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/renderWithProviders'
import type { Campaign } from '@/types/campaigns'
import { AddNetworkToCampaignsDialog } from './AddNetworkToCampaignsDialog'

const mutateAsync = vi.hoisted(() => vi.fn(() => Promise.resolve({})))
const campaigns = vi.hoisted(() => ({ list: [] as Partial<Campaign>[] }))

vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformViews: () => [
    {
      platform: { id: 'pf-ig' },
      info: { zernioId: 'instagram', name: 'Instagram' },
      allowed: [{ slug: 'image-post' }, { slug: 'reel' }],
      connectedPublishers: [],
    },
  ],
}))
vi.mock('@/hooks/useCampaigns', () => ({
  useCampaigns: () => ({ data: campaigns.list }),
  useUpdateCampaign: () => ({ mutateAsync }),
}))

const campaign = (id: string, name: string, platforms: string[]) =>
  ({
    id,
    name,
    target_platforms: platforms.map((p) => ({ id: p, post_types: ['x'] })),
    publishing_days: [],
  }) as Partial<Campaign>

beforeEach(() => mutateAsync.mockClear())

describe('a network new to the workspace', () => {
  it('offers it to the campaigns that lack it, every one ticked', async () => {
    campaigns.list = [
      campaign('c1', 'Spring', ['pf-li']),
      campaign('c2', 'Summer', ['pf-ig']),
      campaign('c3', 'Autumn', []),
    ]
    const onClose = vi.fn()
    await renderWithProviders(
      <AddNetworkToCampaignsDialog zernioId="instagram" onClose={onClose} />,
    )
    expect(screen.getByText('Spring')).toBeTruthy()
    expect(screen.getByText('Autumn')).toBeTruthy()
    // Already publishing there: not asked about.
    expect(screen.queryByText('Summer')).toBeNull()

    // Leave one out.
    fireEvent.click(screen.getAllByRole('checkbox')[1])
    fireEvent.click(screen.getByText('Add to 1 campaign'))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(mutateAsync).toHaveBeenCalledTimes(1)
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'c1',
        payload: expect.objectContaining({
          target_platforms: [
            { id: 'pf-li', post_types: ['x'] },
            { id: 'pf-ig', post_types: ['image-post', 'reel'] },
          ],
        }),
      }),
    )
  })

  it('asks nothing when every campaign already publishes there', async () => {
    campaigns.list = [campaign('c2', 'Summer', ['pf-ig'])]
    await renderWithProviders(
      <AddNetworkToCampaignsDialog zernioId="instagram" onClose={() => {}} />,
    )
    expect(screen.queryByText('Not now')).toBeNull()
  })
})
