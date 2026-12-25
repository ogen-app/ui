import { useState } from 'react'
import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/renderWithProviders'
import { PlatformsSection } from './PlatformsSection'

const { start, askOwner, role } = vi.hoisted(() => ({
  start: vi.fn(),
  askOwner: vi.fn(),
  role: { current: 'member' as 'owner' | 'member' },
}))

vi.mock('./connectPlatform', () => ({
  useConnectPlatform: () => ({ start, askOwner, modal: null }),
}))
vi.mock('@/hooks/useWorkspaces', () => ({
  useWorkspace: () => ({ id: 'ws1', name: 'Lumen', role: role.current }),
}))
vi.mock('./AutoPublishControl', () => ({ AutoPublishControl: () => null }))
vi.mock('./DisconnectAccountDialog', () => ({
  DisconnectAccountDialog: () => null,
}))

const instagram = {
  platform: { id: 'pf1' },
  info: { zernioId: 'instagram', name: 'Instagram' },
  allowed: [],
  connectedPublishers: [
    {
      id: 'zernio',
      name: 'Zernio',
      state: 'active',
      connected: true,
      supported_post_types: [],
      accounts: [
        {
          id: 'a1',
          username: 'villaaurora',
          display_name: 'Villa Aurora',
          avatar_url: '',
          is_active: false,
          connected_at: '',
        },
      ],
    },
  ],
}

vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformViews: () => [instagram],
}))

// jsdom draws nothing, so it has no scrolling to do.
Element.prototype.scrollIntoView = () => {}

describe('arriving at an account to reconnect (CON-480)', () => {
  it('asks first, and CONTINUE is what starts the flow', async () => {
    await renderWithProviders(
      <PlatformsSection focus={{ accountId: 'a1', platform: 'instagram' }} />,
    )
    expect(screen.getByText('Reconnect Instagram')).toBeTruthy()
    expect(screen.getByText('Needs reconnecting')).toBeTruthy()
    expect(start).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Continue to Instagram'))
    expect(start).toHaveBeenCalledWith(instagram)
  })

  it('leaves the row singled out when cancelled, without starting anything', async () => {
    start.mockClear()
    await renderWithProviders(
      <PlatformsSection focus={{ accountId: 'a1', platform: 'instagram' }} />,
    )
    fireEvent.click(screen.getByText('Cancel'))
    expect(screen.queryByText('Reconnect Instagram')).toBeNull()
    expect(start).not.toHaveBeenCalled()
  })

  it('asks nothing when the address names no account', async () => {
    await renderWithProviders(<PlatformsSection />)
    expect(screen.queryByText('Reconnect Instagram')).toBeNull()
  })

  it('keeps the focus in the dialog, and gives it back to Reconnect after', async () => {
    await renderWithProviders(
      <PlatformsSection focus={{ accountId: 'a1', platform: 'instagram' }} />,
    )
    expect(document.activeElement?.textContent).not.toBe('Reconnect')
    fireEvent.click(screen.getByText('Cancel'))
    expect(document.activeElement?.textContent).toBe('Reconnect')
  })

  it('closes the dialog when the address moves on', async () => {
    function Moving() {
      const [here, setHere] = useState(true)
      return (
        <>
          <button type="button" onClick={() => setHere(false)}>
            move on
          </button>
          <PlatformsSection
            focus={
              here ? { accountId: 'a1', platform: 'instagram' } : undefined
            }
          />
        </>
      )
    }
    await renderWithProviders(<Moving />)
    expect(screen.getByText('Reconnect Instagram')).toBeTruthy()
    fireEvent.click(screen.getByText('move on'))
    expect(screen.queryByText('Reconnect Instagram')).toBeNull()
  })
})

describe('asking the account’s owner to reconnect (CON-616)', () => {
  it('offers Ask owner beside Reconnect, to an owner', async () => {
    role.current = 'owner'
    askOwner.mockClear()
    await renderWithProviders(<PlatformsSection />)
    fireEvent.click(screen.getByRole('button', { name: 'Ask owner' }))
    expect(askOwner).toHaveBeenCalledWith(
      instagram,
      expect.objectContaining({ id: 'a1' }),
    )
    role.current = 'member'
  })

  it('never offers it to a member', async () => {
    role.current = 'member'
    await renderWithProviders(<PlatformsSection />)
    expect(screen.getByText('Reconnect')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ask owner' })).toBeNull()
  })

  it('opens the form the address asks for, once, and lets go of it', async () => {
    role.current = 'owner'
    askOwner.mockClear()
    const opened = vi.fn()
    await renderWithProviders(
      <PlatformsSection askOwner="a1" onAskOwnerOpened={opened} />,
    )
    expect(askOwner).toHaveBeenCalledTimes(1)
    expect(askOwner).toHaveBeenCalledWith(
      instagram,
      expect.objectContaining({ id: 'a1' }),
    )
    expect(opened).toHaveBeenCalledTimes(1)
    role.current = 'member'
  })

  it('opens nothing for a member following the email’s link', async () => {
    role.current = 'member'
    askOwner.mockClear()
    await renderWithProviders(<PlatformsSection askOwner="a1" />)
    expect(askOwner).not.toHaveBeenCalled()
  })

  it('points at an account without asking, for View account', async () => {
    await renderWithProviders(
      <PlatformsSection focus={{ accountId: 'a1', quiet: true }} />,
    )
    expect(screen.queryByText('Reconnect Instagram')).toBeNull()
  })
})
