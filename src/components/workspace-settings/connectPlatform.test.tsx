import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/renderWithProviders'
import { getPlatformByZernioId } from '@/lib/platformDictionary'
import { ApiError, EntitlementError } from '@/services/api/errors'
import type { ConnectInvite } from '@/types/connectInvites'
import type { PublisherAccount } from '@/types/campaigns'
import { useConnectPlatform } from './connectPlatform'

/**
 * The connect modal's link steps (CON-616): who signs in, the link's form and
 * the link once made — reached the way a tile, Ask owner and the Sent links
 * card reach them.
 */

const { role, mutateConnect, api, connectedVia } = vi.hoisted(() => ({
  role: { current: 'owner' as 'owner' | 'member' },
  mutateConnect: vi.fn(),
  api: {
    create: vi.fn(),
    list: vi.fn(),
    resend: vi.fn(),
  },
  connectedVia: { current: null as unknown },
}))

vi.mock('@/hooks/useWorkspaces', () => ({
  useWorkspace: () => ({ id: 'ws1', name: 'Lumen Studio', role: role.current }),
}))

const linkedin = {
  platform: { id: 'pf-li', connect_mode: 'oauth' },
  info: getPlatformByZernioId('linkedin')!,
  allowed: [],
  publishers: [],
  connectedPublishers: [],
}

vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformViews: () => [linkedin],
}))

vi.mock('@/hooks/useZernio', () => ({
  useCreateConnectLink: () => ({
    mutate: mutateConnect,
    reset: () => {},
    error: null,
    isPending: true,
  }),
  useZernioAccounts: () => ({
    data: {
      accounts: [
        {
          id: 'acc1',
          platform: 'linkedin',
          username: 'lumen',
          displayName: 'Lumen Studio',
          avatarUrl: '',
          isActive: false,
          connectedAt: '',
          lastSyncedAt: '',
          connectedVia: connectedVia.current,
        },
      ],
    },
  }),
}))

vi.mock('@/services/api/connectInvites', async (importActual) => ({
  ...(await importActual<typeof import('@/services/api/connectInvites')>()),
  createConnectInvite: api.create,
  listConnectInvites: api.list,
  resendConnectInvite: api.resend,
}))

const account: PublisherAccount = {
  id: 'acc1',
  username: 'lumen',
  display_name: 'Lumen Studio',
  avatar_url: '',
  is_active: false,
  connected_at: '',
}

function invite(over: Partial<ConnectInvite> = {}): ConnectInvite {
  return {
    id: 'inv1',
    platform: 'linkedin',
    kind: 'connect',
    reconnectAccount: null,
    recipientName: 'Anna Kim',
    recipientEmail: 'anna@example.com',
    note: '',
    status: 'pending',
    lastErrorCode: '',
    emailStatus: 'sent',
    createdBy: { id: 'u1', name: 'Dana Reyes' },
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    openedAt: null,
    usedAt: null,
    account: null,
    ...over,
  }
}

function Harness() {
  const { choose, askOwner, sendLink, modal } = useConnectPlatform()
  return (
    <>
      <button type="button" onClick={() => choose(linkedin as never)}>
        tile
      </button>
      <button
        type="button"
        onClick={() => askOwner(linkedin as never, account)}
      >
        ask
      </button>
      <button type="button" onClick={() => sendLink()}>
        send
      </button>
      {modal}
    </>
  )
}

async function toForm() {
  await renderWithProviders(<Harness />)
  fireEvent.click(screen.getByText('tile'))
  fireEvent.click(screen.getByText('Send a link to the account’s owner'))
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
}

beforeEach(() => {
  role.current = 'owner'
  connectedVia.current = null
  api.list.mockResolvedValue([])
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('who signs in', () => {
  it('moves the choice with the arrow keys, one Tab stop for the two', async () => {
    await renderWithProviders(<Harness />)
    fireEvent.click(screen.getByText('tile'))
    const [self, link] = screen.getAllByRole('radio')
    expect(self.getAttribute('tabindex')).toBe('0')
    expect(link.getAttribute('tabindex')).toBe('-1')
    fireEvent.keyDown(self, { key: 'ArrowDown' })
    expect(link.getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(link)
  })

  it('asks an owner first', async () => {
    await renderWithProviders(<Harness />)
    fireEvent.click(screen.getByText('tile'))
    expect(
      screen.getByText('Who signs in to this LinkedIn account?'),
    ).toBeTruthy()
    expect(mutateConnect).not.toHaveBeenCalled()
  })

  it('runs today’s flow unchanged for “I’ll sign in myself”', async () => {
    await renderWithProviders(<Harness />)
    fireEvent.click(screen.getByText('tile'))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(mutateConnect).toHaveBeenCalledWith('linkedin', expect.anything())
  })

  it('never asks a member', async () => {
    role.current = 'member'
    await renderWithProviders(<Harness />)
    fireEvent.click(screen.getByText('tile'))
    expect(
      screen.queryByText('Who signs in to this LinkedIn account?'),
    ).toBeNull()
    expect(mutateConnect).toHaveBeenCalledWith('linkedin', expect.anything())
  })
})

describe('the link’s form', () => {
  it('says it will email the link once there is an address', async () => {
    await toForm()
    expect(screen.getByRole('button', { name: 'Create link' })).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Their email'), {
      target: { value: 'anna@example.com' },
    })
    expect(
      screen.getByRole('button', { name: 'Create and email link' }),
    ).toBeTruthy()
  })

  it('goes back to the chooser', async () => {
    await toForm()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(
      screen.getByText('Who signs in to this LinkedIn account?'),
    ).toBeTruthy()
  })

  it('offers to resend or replace the recipient’s live link', async () => {
    api.list.mockResolvedValue([
      invite({
        id: 'inv0',
        createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      }),
    ])
    api.create
      .mockRejectedValueOnce(
        new ApiError(409, 'pending_invite_exists', undefined, {
          error: 'pending_invite_exists',
          inviteId: 'inv0',
        }),
      )
      .mockResolvedValueOnce({
        invite: invite(),
        url: 'https://app.test/connect/tok',
      })
    await toForm()
    fireEvent.change(screen.getByLabelText('Their name'), {
      target: { value: 'Anna' },
    })
    fireEvent.change(screen.getByLabelText('Their email'), {
      target: { value: 'anna@example.com' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Create and email link' }),
    )
    expect(
      await screen.findByText(
        'Anna already has a LinkedIn link from 2 days ago.',
      ),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Create a new one' }))
    // Names the link it was shown, so no other one is revoked unseen.
    await waitFor(() =>
      expect(api.create).toHaveBeenLastCalledWith(
        expect.objectContaining({ replaceInviteId: 'inv0' }),
      ),
    )
    expect(await screen.findByText('Link ready')).toBeTruthy()
  })

  it('shows the link that took the first one’s place, rather than revoking it', async () => {
    const ago = (days: number) =>
      new Date(Date.now() - days * 86_400_000).toISOString()
    api.list.mockResolvedValue([
      invite({ id: 'inv0', createdAt: ago(2) }),
      invite({ id: 'inv9', createdAt: ago(0) }),
    ])
    const conflict = (inviteId: string) =>
      new ApiError(409, 'pending_invite_exists', undefined, {
        error: 'pending_invite_exists',
        inviteId,
      })
    api.create
      .mockRejectedValueOnce(conflict('inv0'))
      // Another owner replaced inv0 with inv9 meanwhile.
      .mockRejectedValueOnce(conflict('inv9'))
    await toForm()
    fireEvent.change(screen.getByLabelText('Their name'), {
      target: { value: 'Anna' },
    })
    fireEvent.change(screen.getByLabelText('Their email'), {
      target: { value: 'anna@example.com' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Create and email link' }),
    )
    expect(
      await screen.findByText(
        'Anna already has a LinkedIn link from 2 days ago.',
      ),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Create a new one' }))
    expect(
      await screen.findByText('Anna already has a LinkedIn link from today.'),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Create a new one' }))
    await waitFor(() =>
      expect(api.create).toHaveBeenLastCalledWith(
        expect.objectContaining({ replaceInviteId: 'inv9' }),
      ),
    )
  })

  it('never offers to resend a live link that is a different grant', async () => {
    // Their live LinkedIn link renews an account; this one would add one.
    api.list.mockResolvedValue([
      invite({
        id: 'inv0',
        kind: 'reconnect',
        reconnectAccount: { id: 'acc7', name: 'Old Page', avatarUrl: '' },
      }),
    ])
    api.create.mockRejectedValueOnce(
      new ApiError(409, 'pending_invite_exists', undefined, {
        error: 'pending_invite_exists',
        inviteId: 'inv0',
      }),
    )
    await toForm()
    fireEvent.change(screen.getByLabelText('Their name'), {
      target: { value: 'Anna' },
    })
    fireEvent.change(screen.getByLabelText('Their email'), {
      target: { value: 'anna@example.com' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Create and email link' }),
    )
    expect(
      await screen.findByText(
        'Anna already has a different LinkedIn link that still works. Creating this one turns that one off.',
      ),
    ).toBeTruthy()
    expect(
      screen.queryByRole('button', { name: 'Send that one again' }),
    ).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Create a new one' }),
    ).toBeTruthy()
  })

  it('sends the live link again instead, when asked', async () => {
    // Offered only for the same link: a connect, for no account.
    api.list.mockResolvedValue([invite({ id: 'inv0' })])
    api.create.mockRejectedValueOnce(
      new ApiError(409, 'pending_invite_exists', undefined, {
        error: 'pending_invite_exists',
        inviteId: 'inv0',
      }),
    )
    api.resend.mockResolvedValue(undefined)
    await toForm()
    fireEvent.change(screen.getByLabelText('Their email'), {
      target: { value: 'anna@example.com' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Create and email link' }),
    )
    fireEvent.click(
      await screen.findByRole('button', { name: 'Send that one again' }),
    )
    await waitFor(() => expect(api.resend).toHaveBeenCalledWith('inv0'))
  })

  it('answers the plan’s refusal with the upgrade', async () => {
    api.create.mockRejectedValueOnce(
      new EntitlementError(402, 'limit', {
        reason: 'limit',
        feature: 'connected_accounts',
        limit: 3,
        current: 3,
      }),
    )
    await toForm()
    fireEvent.click(screen.getByRole('button', { name: 'Create link' }))
    expect(await screen.findByText("You've reached your limit")).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Upgrade' })).toBeTruthy()
  })

  it('keeps an address that isn’t one off the wire', async () => {
    await toForm()
    fireEvent.change(screen.getByLabelText('Their email'), {
      target: { value: 'anna' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Create and email link' }),
    )
    expect(
      await screen.findByText(
        'Enter a valid email address, or leave it empty.',
      ),
    ).toBeTruthy()
    expect(api.create).not.toHaveBeenCalled()
  })
})

describe('the link, made', () => {
  it('shows where it went and copies it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    api.create.mockResolvedValue({
      invite: invite(),
      url: 'https://app.test/connect/tok',
    })
    await toForm()
    fireEvent.change(screen.getByLabelText('Their email'), {
      target: { value: 'anna@example.com' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Create and email link' }),
    )
    expect(
      (await screen.findByText(/You can also send it yourself/)).textContent,
    ).toBe('Emailed to anna@example.com. You can also send it yourself:')
    // Shown without its scheme, as board 2B draws it; copied whole.
    expect(screen.getByText('app.test/connect/tok')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Copy the link' }))
    expect(writeText).toHaveBeenCalledWith('https://app.test/connect/tok')
    expect(
      screen.getByRole('link', { name: /See their page/ }).getAttribute('href'),
    ).toBe('https://app.test/connect/tok?preview=1')
  })
})

describe('Ask owner', () => {
  it('fills in who connected the account, and renews it', async () => {
    connectedVia.current = {
      inviteId: 'inv-old',
      recipientName: 'Anna Kim',
      recipientEmail: 'anna@example.com',
      connectedAt: '2026-11-12T10:00:00Z',
    }
    api.create.mockResolvedValue({
      invite: invite({ kind: 'reconnect' }),
      url: 'https://app.test/connect/tok',
    })
    await renderWithProviders(<Harness />)
    fireEvent.click(screen.getByText('ask'))
    expect(screen.getByText('Ask the owner to reconnect')).toBeTruthy()
    expect(
      screen.getByText(
        'LinkedIn · they sign in, and this account is renewed, not added',
      ),
    ).toBeTruthy()
    expect(
      (screen.getByLabelText('Their name') as HTMLInputElement).value,
    ).toBe('Anna Kim')
    expect(
      screen.getByText(
        'Filled in from the link Anna used to connect it on Nov 12.',
      ),
    ).toBeTruthy()
    fireEvent.click(
      screen.getByRole('button', { name: 'Create and email link' }),
    )
    await waitFor(() =>
      expect(api.create).toHaveBeenCalledWith(
        expect.objectContaining({
          platform: 'linkedin',
          reconnectAccountId: 'acc1',
          recipientEmail: 'anna@example.com',
        }),
      ),
    )
  })
})

describe('Ask owner, when who connected it arrives late', () => {
  it('leaves an address the owner emptied on purpose empty', async () => {
    await renderWithProviders(<Harness />)
    fireEvent.click(screen.getByText('ask'))
    const email = screen.getByLabelText('Their email') as HTMLInputElement
    fireEvent.change(email, { target: { value: 'someone@example.com' } })
    fireEvent.change(email, { target: { value: '' } })
    // The accounts answer lands, naming who connected it.
    connectedVia.current = {
      inviteId: 'inv-old',
      recipientName: 'Anna Kim',
      recipientEmail: 'anna@example.com',
      connectedAt: '2026-11-12T10:00:00Z',
    }
    fireEvent.change(screen.getByLabelText('Note for them'), {
      target: { value: 'Hi' },
    })
    await waitFor(() =>
      expect(
        (screen.getByLabelText('Their name') as HTMLInputElement).value,
      ).toBe('Anna Kim'),
    )
    expect(email.value).toBe('')
    expect(screen.getByRole('button', { name: 'Create link' })).toBeTruthy()
  })
})

describe('Send a link', () => {
  it('opens the chooser, with the platform to pick first', async () => {
    await renderWithProviders(<Harness />)
    fireEvent.click(screen.getByText('send'))
    expect(screen.getByText('Connect an account')).toBeTruthy()
    expect(screen.getByText('Platform')).toBeTruthy()
    expect(
      screen.getByText('Pick the platform, then who signs in.'),
    ).toBeTruthy()
    expect(screen.getByText('I’ll sign in myself')).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Continue' }).hasAttribute('disabled'),
    ).toBe(true)
  })
})
