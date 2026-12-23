import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/renderWithProviders'
import {
  getWorkspace,
  listMembers,
  listWorkspaces,
  removeMember,
} from '@/services/api/workspaces'
import type { User } from '@/types/user'
import type { Tenant } from '@/types/tenant'
import { LeaveWorkspaceDialog } from './LeaveWorkspaceDialog'

vi.mock('@/services/api/workspaces', () => ({
  getWorkspace: vi.fn(),
  listMembers: vi.fn(),
  listWorkspaces: vi.fn(),
  removeMember: vi.fn(),
}))

const EMAIL = 'ada@acme.com'

/** Signed in to an account whose default workspace is Acme. */
const USER = {
  id: 'u1',
  email: EMAIL,
  firstName: 'Ada',
  lastName: 'Lovelace',
  tenant: { id: 'ws-acme', name: 'Acme', slug: 'acme' },
} as User

/** The workspace this tab has switched to. */
const CLIENT_B = { id: 'ws-b', name: 'Client B', slug: 'client-b' } as Tenant

const render = () =>
  renderWithProviders(
    <LeaveWorkspaceDialog user={USER} isOpen onClose={() => {}} />,
  )

const confirmButton = () =>
  screen.getByRole('button', { name: 'Leave this workspace' })

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getWorkspace).mockResolvedValue(CLIENT_B)
  vi.mocked(listWorkspaces).mockResolvedValue([
    { id: 'ws-acme', name: 'Acme', role: 'owner' },
    { id: 'ws-b', name: 'Client B', role: 'member' },
  ] as Awaited<ReturnType<typeof listWorkspaces>>)
  // Never settles: what happens after the click is a page load.
  vi.mocked(listMembers).mockReturnValue(new Promise(() => {}))
  vi.mocked(removeMember).mockResolvedValue(undefined)
})

describe('LeaveWorkspaceDialog', () => {
  it('names the workspace the tab is in, not the account’s default', async () => {
    const user = userEvent.setup()
    await render()

    expect(await screen.findByText('Leave Client B?')).toBeInTheDocument()
    expect(screen.queryByText(/Acme/)).toBeNull()

    await user.type(screen.getByRole('textbox'), EMAIL)
    await user.click(confirmButton())
    expect(listMembers).toHaveBeenCalled()
  })

  it('can’t be confirmed before the workspace is named', async () => {
    let arrive: (tenant: Tenant) => void = () => {}
    vi.mocked(getWorkspace).mockReturnValue(
      new Promise((resolve) => (arrive = resolve)),
    )
    const user = userEvent.setup()
    await render()

    await user.type(screen.getByRole('textbox'), EMAIL)
    expect(screen.queryByText(/Acme/)).toBeNull()
    expect(confirmButton()).toBeDisabled()

    act(() => arrive(CLIENT_B))
    expect(await screen.findByText('Leave Client B?')).toBeInTheDocument()
    expect(confirmButton()).toBeEnabled()
  })
})
