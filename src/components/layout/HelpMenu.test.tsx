import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSetting } from '@/services/api/settings'
import { fetchLatestRelease } from '@/services/help'
import { useAuthStore } from '@/stores/authStore'
import { releaseEntry, useHelpStore } from '@/stores/helpStore'
import { selectActivePanel, useSettingsStore } from '@/stores/settingsStore'
import { useShortcutsStore } from '@/stores/shortcutsStore'
import type { User } from '@/types/user'
import { HelpMenu } from './HelpMenu'

/**
 * Help in the top bar (CON-652): the screen's help, What's new with the
 * newest release under it, and the shortcuts — and a dot until the newest
 * release has been opened.
 */

vi.mock('@/config/featureFlags', () => ({
  useFeatureFlag: () => true,
  isFeatureEnabled: () => true,
}))

vi.mock('@/services/api/settings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/settings')>()),
  getSetting: vi.fn(),
  putSetting: vi.fn(async () => {}),
}))

vi.mock('@/services/help', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/help')>()
  const { HELP_ARTICLES } = await import('@/test/helpArticles')
  return {
    ...actual,
    fetchHelpIndex: vi.fn(async () =>
      actual.buildHelpIndex(Object.values(HELP_ARTICLES)),
    ),
    fetchLatestRelease: vi.fn(async () => ({
      number: 8,
      date: '2026-12-21',
      title: 'Telegram, Pinterest and a language for every campaign',
      shortTitle: 'Telegram and Pinterest',
    })),
  }
})

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

const openMenu = () =>
  fireEvent.keyDown(screen.getByRole('button', { name: /^Help/ }), {
    key: 'Enter',
  })

beforeEach(() => {
  vi.mocked(getSetting).mockReset()
  useAuthStore.setState({
    user: { id: 'u1', email: 'anna@example.com' } as User,
  })
  useHelpStore.setState({ history: [], page: 'posts' })
  useSettingsStore.setState({ assistantOpen: true, helpOpen: false })
  useShortcutsStore.getState().setOpen(false)
})

describe('HelpMenu', () => {
  it('marks Help until the newest release is opened', async () => {
    vi.mocked(getSetting).mockResolvedValue('7')
    render(<HelpMenu />, { wrapper })
    expect(await screen.findAllByLabelText('A new release')).toHaveLength(1)
  })

  it('has no mark once it has been opened', async () => {
    vi.mocked(getSetting).mockResolvedValue('8')
    render(<HelpMenu />, { wrapper })
    openMenu()
    expect(
      await screen.findByText('Ogen 8 · Telegram and Pinterest'),
    ).toBeVisible()
    expect(screen.queryByLabelText('A new release')).toBeNull()
  })

  it('opens the newest release in the help panel', async () => {
    vi.mocked(getSetting).mockResolvedValue(null)
    render(<HelpMenu />, { wrapper })
    await screen.findAllByLabelText('A new release')
    openMenu()
    fireEvent.click(await screen.findByRole('menuitem', { name: /What’s new/ }))
    expect(useHelpStore.getState().history).toEqual([releaseEntry(8)])
    expect(selectActivePanel(useSettingsStore.getState())).toBe('help')
  })

  it('opens the help for the screen on view', async () => {
    vi.mocked(getSetting).mockResolvedValue(null)
    render(<HelpMenu />, { wrapper })
    openMenu()
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Help for this page' }),
    )
    await waitFor(() =>
      expect(selectActivePanel(useSettingsStore.getState())).toBe('help'),
    )
  })

  it('opens the keyboard shortcuts from Help, so closing them comes back to it', async () => {
    vi.mocked(getSetting).mockResolvedValue(null)
    render(<HelpMenu />, { wrapper })
    openMenu()
    fireEvent.click(
      await screen.findByRole('menuitem', { name: /Keyboard shortcuts/ }),
    )
    await waitFor(() => expect(useShortcutsStore.getState().open).toBe(true))
    // The sheet remembers what had focus when it opened, and puts it back.
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /^Help/ }),
    )
  })

  it('leaves What’s new out until there is a release', async () => {
    vi.mocked(fetchLatestRelease).mockResolvedValueOnce(null)
    vi.mocked(getSetting).mockResolvedValue(null)
    render(<HelpMenu />, { wrapper })
    openMenu()
    await screen.findByRole('menuitem', { name: 'Help for this page' })
    expect(screen.queryByRole('menuitem', { name: /What’s new/ })).toBeNull()
    expect(screen.queryByLabelText('A new release')).toBeNull()
  })
})
