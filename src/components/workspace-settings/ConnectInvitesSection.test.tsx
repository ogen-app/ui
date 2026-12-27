import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/renderWithProviders'
import type { ConnectInvite } from '@/types/connectInvites'
import { ConnectInvitesSection } from './ConnectInvitesSection'

/**
 * Sent links (CON-616): each status with what can be done about it, the
 * revoke that asks first, and a card a member never sees.
 */

const { role, api, sendLink, showReady } = vi.hoisted(() => ({
  role: { current: 'owner' as 'owner' | 'member' },
  api: {
    list: vi.fn(),
    create: vi.fn(),
    get: vi.fn(),
    link: vi.fn(),
    revoke: vi.fn(),
    dismiss: vi.fn(),
  },
  sendLink: vi.fn(),
  showReady: vi.fn(),
}))

vi.mock('@/hooks/useWorkspaces', () => ({
  useWorkspace: () => ({ id: 'ws1', name: 'Lumen Studio', role: role.current }),
}))

vi.mock('./connectPlatform', () => ({
  useConnectPlatform: () => ({ sendLink, showReady, modal: null }),
}))

vi.mock('@/services/api/connectInvites', async (importActual) => ({
  ...(await importActual<typeof import('@/services/api/connectInvites')>()),
  listConnectInvites: api.list,
  createConnectInvite: api.create,
  getConnectInvite: api.get,
  getConnectInviteLink: api.link,
  revokeConnectInvite: api.revoke,
  dismissConnectInvite: api.dismiss,
}))

const DAY = 86_400_000

function invite(over: Partial<ConnectInvite>): ConnectInvite {
  return {
    id: 'inv',
    platform: 'linkedin',
    kind: 'connect',
    reconnectAccount: null,
    recipientName: 'Anna Kim',
    recipientEmail: 'anna@example.com',
    note: 'Please connect our page',
    status: 'pending',
    lastErrorCode: '',
    emailStatus: 'sent',
    createdBy: { id: 'u1', name: 'Dana Reyes' },
    createdAt: new Date(Date.now() - DAY).toISOString(),
    expiresAt: new Date(Date.now() + 6 * DAY).toISOString(),
    openedAt: null,
    usedAt: null,
    account: null,
    ...over,
  }
}

const LINKS = [
  invite({ id: 'p', recipientName: 'Pat', status: 'pending' }),
  invite({
    id: 'f',
    recipientName: 'Fay',
    status: 'failed',
    lastErrorCode: 'permission',
  }),
  invite({
    id: 'c',
    recipientName: 'Cam',
    status: 'connected',
    usedAt: new Date().toISOString(),
    account: { id: 'acc9', name: 'Lumen Studio', avatarUrl: '' },
  }),
  invite({
    id: 'e',
    recipientName: 'Eve',
    status: 'expired',
    expiresAt: new Date(Date.now() - 3 * DAY).toISOString(),
  }),
]

const row = (name: string) =>
  screen.getByText(`${name} · LinkedIn`).closest('li') as HTMLElement

beforeEach(() => {
  role.current = 'owner'
  api.list.mockImplementation(async (all?: boolean) =>
    all ? [...LINKS, invite({ id: 'old', recipientName: 'Old' })] : LINKS,
  )
})

afterEach(() => vi.clearAllMocks())

describe('Sent links', () => {
  it('is not there for a member, and asks nothing', async () => {
    role.current = 'member'
    await renderWithProviders(<ConnectInvitesSection onViewAccount={vi.fn()} />)
    expect(screen.queryByText('Sent links')).toBeNull()
    expect(api.list).not.toHaveBeenCalled()
  })

  it('says what will appear when there is nothing', async () => {
    api.list.mockResolvedValue([])
    await renderWithProviders(<ConnectInvitesSection onViewAccount={vi.fn()} />)
    expect(
      await screen.findByText('Links you send to account owners show up here.'),
    ).toBeTruthy()
  })

  it('gives each status its badge and the one thing to do with it', async () => {
    const view = vi.fn()
    await renderWithProviders(<ConnectInvitesSection onViewAccount={view} />)
    await screen.findByText('Pat · LinkedIn')

    expect(within(row('Pat')).getByText('Pending')).toBeTruthy()
    expect(within(row('Pat')).getByText('anna@example.com')).toBeTruthy()
    expect(within(row('Pat')).getByText('sent by Dana Reyes')).toBeTruthy()
    expect(within(row('Pat')).getByText('expires in 6 days')).toBeTruthy()
    expect(
      within(row('Pat')).getByRole('button', { name: 'Copy link' }),
    ).toBeTruthy()

    expect(within(row('Fay')).getByText('Failed')).toBeTruthy()
    expect(
      within(row('Fay')).getByText(
        'Signed in, but no Page was shared with Ogen',
      ),
    ).toBeTruthy()

    // A connected link is titled by the account it brought in.
    const cam = row('Lumen Studio')
    expect(within(cam).getByText('Connected')).toBeTruthy()
    expect(within(cam).getByText(/^Connected by Cam · /)).toBeTruthy()
    fireEvent.click(within(cam).getByRole('button', { name: 'View account' }))
    expect(view).toHaveBeenCalledWith('acc9', 'linkedin')

    expect(within(row('Eve')).getByText('Expired')).toBeTruthy()
    expect(within(row('Eve')).getByText('Never opened')).toBeTruthy()
    expect(within(row('Eve')).getByText('expired 3 days ago')).toBeTruthy()
    const created = {
      invite: invite({ id: 'e2', recipientName: 'Eve' }),
      url: 'https://app.test/connect/new',
    }
    api.create.mockResolvedValue(created)
    fireEvent.click(
      within(row('Eve')).getByRole('button', { name: 'Send again' }),
    )
    // One click: a new link to the same person with the same note, then
    // shown ready to copy.
    await waitFor(() => expect(showReady).toHaveBeenCalledWith(created))
    expect(api.create).toHaveBeenCalledWith({
      platform: 'linkedin',
      reconnectAccountId: undefined,
      recipientName: 'Eve',
      recipientEmail: 'anna@example.com',
      note: 'Please connect our page',
      expiresInDays: 7,
    })
    fireEvent.click(
      within(row('Eve')).getByRole('button', {
        name: 'Remove the link for Eve',
      }),
    )
    await waitFor(() => expect(api.dismiss).toHaveBeenCalledWith('e'))
  })

  it('offers no Send again for a reconnect whose account is gone', async () => {
    api.list.mockResolvedValue([
      invite({
        id: 'r',
        kind: 'reconnect',
        recipientName: 'Rae',
        reconnectAccount: null,
        status: 'expired',
        expiresAt: new Date(Date.now() - DAY).toISOString(),
      }),
    ])
    await renderWithProviders(<ConnectInvitesSection onViewAccount={vi.fn()} />)
    const rae = (await screen.findByText(/Reconnect Rae · LinkedIn/)).closest(
      'li',
    ) as HTMLElement
    expect(within(rae).queryByRole('button', { name: 'Send again' })).toBeNull()
    expect(
      within(rae).getByRole('button', { name: 'Remove the link for Rae' }),
    ).toBeTruthy()
  })

  it('says a copy failed when the browser has no clipboard', async () => {
    Object.assign(navigator, { clipboard: undefined })
    api.link.mockResolvedValue('https://app.test/connect/tok')
    const { useToastStore } = await import('@/stores/toastStore')
    await renderWithProviders(<ConnectInvitesSection onViewAccount={vi.fn()} />)
    await screen.findByText('Pat · LinkedIn')
    fireEvent.click(
      within(row('Pat')).getByRole('button', { name: 'Copy link' }),
    )
    await waitFor(() => {
      const toasts = useToastStore.getState().toasts
      expect(toasts[toasts.length - 1]?.title).toBe(
        'Couldn’t copy. Select the text and copy it yourself.',
      )
    })
  })

  it('copies a link by asking the server for it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    api.link.mockResolvedValue('https://app.test/connect/tok')
    await renderWithProviders(<ConnectInvitesSection onViewAccount={vi.fn()} />)
    await screen.findByText('Pat · LinkedIn')
    fireEvent.click(
      within(row('Pat')).getByRole('button', { name: 'Copy link' }),
    )
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith('https://app.test/connect/tok'),
    )
    expect(api.link).toHaveBeenCalledWith('p')
  })

  it('asks before it revokes', async () => {
    const user = userEvent.setup()
    api.revoke.mockResolvedValue(invite({ id: 'p', status: 'revoked' }))
    await renderWithProviders(<ConnectInvitesSection onViewAccount={vi.fn()} />)
    await screen.findByText('Pat · LinkedIn')
    await user.click(
      within(row('Pat')).getByRole('button', {
        name: 'More for the link for Pat',
      }),
    )
    await user.click(
      await screen.findByRole('menuitem', { name: 'Revoke link' }),
    )
    expect(screen.getByText('Revoke this link?')).toBeTruthy()
    expect(api.revoke).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Revoke link' }))
    await waitFor(() => expect(api.revoke).toHaveBeenCalledWith('p'))
  })

  it('keeps Extend and Details on an expired link', async () => {
    const user = userEvent.setup()
    await renderWithProviders(<ConnectInvitesSection onViewAccount={vi.fn()} />)
    await screen.findByText('Eve · LinkedIn')
    await user.click(
      within(row('Eve')).getByRole('button', {
        name: 'More for the link for Eve',
      }),
    )
    expect(
      await screen.findByRole('menuitem', { name: 'Extend by 7 days' }),
    ).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'Details' })).toBeTruthy()
  })

  it('lets a revoked link be cleared from the list', async () => {
    api.list.mockResolvedValue([
      invite({ id: 'v', recipientName: 'Vic', status: 'revoked' }),
    ])
    await renderWithProviders(<ConnectInvitesSection onViewAccount={vi.fn()} />)
    await screen.findByText('Vic · LinkedIn')
    fireEvent.click(
      within(row('Vic')).getByRole('button', {
        name: 'Remove the link for Vic',
      }),
    )
    await waitFor(() => expect(api.dismiss).toHaveBeenCalledWith('v'))
  })

  it('shows the older links on request', async () => {
    await renderWithProviders(<ConnectInvitesSection onViewAccount={vi.fn()} />)
    fireEvent.click(
      await screen.findByRole('button', { name: 'Show 1 older link' }),
    )
    expect(await screen.findByText('Old · LinkedIn')).toBeTruthy()
  })

  it('opens a link’s details from the address, with its timeline', async () => {
    api.get.mockResolvedValue({
      invite: LINKS[2],
      events: [
        { id: 'e1', type: 'created', createdAt: LINKS[2].createdAt },
        { id: 'e2', type: 'opened', createdAt: LINKS[2].createdAt },
        { id: 'e3', type: 'connected', createdAt: LINKS[2].createdAt },
        { id: 'e4', type: 'from_the_future', createdAt: LINKS[2].createdAt },
      ],
    })
    const closed = vi.fn()
    await renderWithProviders(
      <ConnectInvitesSection
        openLink="c"
        onLinkClosed={closed}
        onViewAccount={vi.fn()}
      />,
    )
    expect(await screen.findByText('LinkedIn link for Cam')).toBeTruthy()
    expect(screen.getByText('Created by Dana Reyes')).toBeTruthy()
    expect(screen.getByText('Connected Lumen Studio')).toBeTruthy()
    expect(api.get).toHaveBeenCalledWith('c')
    fireEvent.click(screen.getByText('Close'))
    expect(closed).toHaveBeenCalled()
  })
})

describe('Sent links, row by row', () => {
  it('reads a link made and emailed at once as one step', async () => {
    api.get.mockResolvedValue({
      invite: LINKS[0],
      events: [
        { id: 'e1', type: 'created', createdAt: LINKS[0].createdAt },
        { id: 'e2', type: 'emailed', createdAt: LINKS[0].createdAt },
      ],
    })
    await renderWithProviders(
      <ConnectInvitesSection openLink="p" onViewAccount={vi.fn()} />,
    )
    expect(await screen.findByText('Created and emailed')).toBeTruthy()
    expect(screen.queryByText('Created by Dana Reyes')).toBeNull()
  })

  it('names the person on a reconnect, and a link with no address as copied', async () => {
    api.list.mockResolvedValue([
      invite({
        id: 'r',
        kind: 'reconnect',
        recipientName: 'Ron',
        recipientEmail: '',
        emailStatus: '',
        reconnectAccount: { id: 'acc1', name: 'Bloom', avatarUrl: '' },
      }),
    ])
    await renderWithProviders(<ConnectInvitesSection onViewAccount={vi.fn()} />)
    const r = (await screen.findByText('Reconnect Bloom · LinkedIn')).closest(
      'li',
    ) as HTMLElement
    expect(within(r).getByText('Ron')).toBeTruthy()
    expect(within(r).getByText('no email, link copied')).toBeTruthy()
  })
})

describe('Sent links in Spanish', () => {
  it('says it all from the catalogue', async () => {
    const { i18next, loadLocaleResources } = await import('@/i18n')
    await loadLocaleResources('es')
    await i18next.changeLanguage('es')
    try {
      await renderWithProviders(
        <ConnectInvitesSection onViewAccount={vi.fn()} />,
      )
      expect(await screen.findByText('Enlaces enviados')).toBeTruthy()
      expect(within(row('Pat')).getByText('Pendiente')).toBeTruthy()
      expect(within(row('Pat')).getByText('caduca en 6 días')).toBeTruthy()
      expect(
        within(row('Pat')).getByRole('button', { name: 'Copiar enlace' }),
      ).toBeTruthy()
      expect(screen.queryByText(/Sent links|Copy link|expires in/)).toBeNull()
    } finally {
      await i18next.changeLanguage('en')
    }
  })
})

describe('Send a link', () => {
  it('opens the connect modal’s chooser', async () => {
    await renderWithProviders(<ConnectInvitesSection onViewAccount={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Send a link' }))
    expect(sendLink).toHaveBeenCalledWith()
  })
})
