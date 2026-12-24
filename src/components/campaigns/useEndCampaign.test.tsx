import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useBlocker } from '@tanstack/react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/renderWithProviders'
import type { Campaign } from '@/types/campaigns'
import { useEndCampaign } from './useEndCampaign'

const api = vi.hoisted(() => ({
  archiveCampaign: vi.fn(),
  deleteCampaign: vi.fn(),
}))
vi.mock('@/services/api/campaigns', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/campaigns')>()),
  ...api,
}))

beforeEach(() => {
  api.archiveCampaign.mockReset().mockResolvedValue({})
})

/** A page with unsaved edits, and the campaign's menu beside it. */
function Page() {
  const blocked = useBlocker({
    shouldBlockFn: () => true,
    enableBeforeUnload: false,
    withResolver: true,
  })
  const { ask, dialogs } = useEndCampaign({
    id: 'c1',
    name: 'Spring',
  } as Campaign)
  return (
    <>
      <button onClick={() => ask('archive')}>open</button>
      {blocked.status === 'blocked' && <p>Asked</p>}
      {dialogs}
    </>
  )
}

async function archiveFrom(path: string) {
  const { router } = await renderWithProviders(<Page />, { path })
  await userEvent.click(screen.getByText('open'))
  const dialog = screen.getByRole('dialog')
  const buttons = dialog.querySelectorAll('button')
  await act(async () => buttons[buttons.length - 1].click())
  await waitFor(() => expect(api.archiveCampaign).toHaveBeenCalled())
  return router
}

it('leaves the campaign’s own pages without asking', async () => {
  const router = await archiveFrom('/campaigns/c1/settings')
  await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns'))
})

it.each(['/profile', '/campaigns/c12/settings'])(
  'asks first on %s, whose edits are not the campaign’s',
  async (path) => {
    const router = await archiveFrom(path)
    expect(await screen.findByText('Asked')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(path)
  },
)
