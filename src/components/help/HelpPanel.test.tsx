import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchHelpArticle, fetchHelpIndex } from '@/services/help'
import { releaseEntry, useHelpStore } from '@/stores/helpStore'
import { selectActivePanel, useSettingsStore } from '@/stores/settingsStore'
import { HelpPanel } from './HelpPanel'

/**
 * Help shows the page you are on, follows you to the next one — until you
 * have gone somewhere of your own — and sits in the rail in the assistant's
 * place.
 */

vi.mock('@/config/featureFlags', () => ({
  useFeatureFlag: () => true,
  isFeatureEnabled: () => true,
}))

// The test articles behind spies, so a test can make one request fail — and
// so nothing here reaches Sanity.
vi.mock('@/services/help', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/help')>()
  const { HELP_ARTICLES } = await import('@/test/helpArticles')
  const { HELP_RELEASES } = await import('@/test/helpArticles/releases')
  return {
    ...actual,
    fetchHelpArticle: vi.fn(async (key: string) => HELP_ARTICLES[key] ?? null),
    fetchRelease: vi.fn(
      async (number: number) => HELP_RELEASES[number] ?? null,
    ),
    fetchHelpIndex: vi.fn(async () =>
      actual.buildHelpIndex(Object.values(HELP_ARTICLES)),
    ),
  }
})

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

const navigateTo = (page: 'posts' | 'calendar' | 'analytics') =>
  act(() => useHelpStore.getState().setPage(page))

beforeEach(() => {
  window.location.hash = ''
  useHelpStore.setState({ history: [], page: 'posts' })
  useSettingsStore.setState({
    assistantOpen: true,
    helpOpen: false,
  })
})

describe('HelpPanel', () => {
  it('opens in the assistant’s place, and closing it gives the assistant back', () => {
    act(() => useHelpStore.getState().open('page-posts'))
    expect(selectActivePanel(useSettingsStore.getState())).toBe('help')
    act(() => useSettingsStore.getState().closeRightPanel())
    expect(selectActivePanel(useSettingsStore.getState())).toBe('assistant')
  })

  it('moves the page’s help along with the page', async () => {
    render(<HelpPanel onClose={() => {}} />, { wrapper })
    act(() => useHelpStore.getState().open('page-posts'))
    expect(await screen.findByRole('heading', { name: 'Posts' })).toBeVisible()

    navigateTo('calendar')
    await waitFor(() =>
      expect(useHelpStore.getState().history).toEqual(['page-calendar']),
    )
    expect(
      await screen.findByRole('heading', { name: 'Calendar' }),
    ).toBeVisible()

    // A screen with nothing written says so, rather than keeping help for a
    // place the reader has left.
    navigateTo('analytics')
    await waitFor(() => expect(useHelpStore.getState().history).toEqual([]))
    expect(await screen.findByText('No help for this page yet')).toBeVisible()
  })

  it('catches up with an index that lands after Help was pressed', async () => {
    // Pressed before the index arrived: nothing to show yet.
    act(() => useHelpStore.getState().open(null))
    render(<HelpPanel onClose={() => {}} />, { wrapper })
    await waitFor(() =>
      expect(useHelpStore.getState().history).toEqual(['page-posts']),
    )
  })

  it('leaves a trail the reader made alone', async () => {
    render(<HelpPanel onClose={() => {}} />, { wrapper })
    act(() => useHelpStore.getState().open('page-posts'))
    await screen.findByRole('heading', { name: 'Posts' })
    act(() => useHelpStore.getState().push('post-statuses'))

    navigateTo('calendar')
    await new Promise((r) => setTimeout(r, 0))
    expect(useHelpStore.getState().history).toEqual([
      'page-posts',
      'post-statuses',
    ])
  })

  it('comes back, trail and all, when the link on screen is followed after closing', async () => {
    render(<HelpPanel onClose={() => {}} />, { wrapper })
    act(() => useHelpStore.getState().open('page-posts'))
    await screen.findByRole('heading', { name: 'Posts' })
    act(() => useHelpStore.getState().push('post-statuses'))
    act(() => useSettingsStore.getState().closeRightPanel())

    act(() => {
      window.location.hash = '#help/post-statuses'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(selectActivePanel(useSettingsStore.getState())).toBe('help')
    expect(useHelpStore.getState().history).toEqual([
      'page-posts',
      'post-statuses',
    ])
  })

  it('ignores a link cut off inside an escape', async () => {
    window.location.hash = '#help/campaign%E'
    render(<HelpPanel onClose={() => {}} />, { wrapper })
    expect(await screen.findByRole('heading', { name: 'Help' })).toBeVisible()
    expect(useHelpStore.getState().history).toEqual([])
  })

  describe('a release, from What’s new', () => {
    const ogen8 = releaseEntry(8)

    it('shows what it brought, and links the full list on the site', async () => {
      render(<HelpPanel onClose={() => {}} />, { wrapper })
      act(() => useHelpStore.getState().open(ogen8))

      expect(
        await screen.findByRole('heading', {
          name: 'Telegram, Pinterest and a language for every campaign',
        }),
      ).toBeVisible()
      expect(screen.getByRole('heading', { name: 'Ogen 8' })).toBeVisible()
      expect(
        screen.getByRole('heading', { name: 'Pin to Pinterest' }),
      ).toBeVisible()
      // Only a change not everyone has yet is tagged.
      expect(screen.getByText('Rolling out')).toBeVisible()
      expect(
        screen.getByRole('img', { name: 'A pin with its board chosen' }),
      ).toBeVisible()
      expect(
        screen.getByRole('link', { name: /Read on getogen\.com/ }),
      ).toHaveAttribute('href', 'https://getogen.com/en/changelog/ogen-8')
      expect(window.location.hash).toBe('#help/whats-new/ogen-8')
    })

    it('opens a highlight’s help beside it, and Back returns to the release', async () => {
      render(<HelpPanel onClose={() => {}} />, { wrapper })
      act(() => useHelpStore.getState().open(ogen8))

      await userEvent.click(
        await screen.findByRole('button', { name: 'Open help: Posts' }),
      )
      expect(
        await screen.findByRole('heading', { name: 'Posts' }),
      ).toBeVisible()

      await userEvent.click(screen.getByRole('button', { name: 'Ogen 8' }))
      expect(
        await screen.findByRole('heading', { name: 'Ogen 8' }),
      ).toBeVisible()
      expect(useHelpStore.getState().history).toEqual([ogen8])
    })

    it('opens from a link', async () => {
      window.location.hash = '#help/whats-new/ogen-8'
      render(<HelpPanel onClose={() => {}} />, { wrapper })
      expect(
        await screen.findByRole('heading', { name: 'Ogen 8' }),
      ).toBeVisible()
      expect(useHelpStore.getState().history).toEqual([ogen8])
    })

    it('comes back when its link is followed after Help was closed', async () => {
      render(<HelpPanel onClose={() => {}} />, { wrapper })
      act(() => useHelpStore.getState().open(ogen8))
      await screen.findByRole('heading', { name: 'Ogen 8' })
      act(() => useSettingsStore.getState().closeRightPanel())

      act(() => {
        window.location.hash = '#help/whats-new/ogen-8'
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      })
      expect(selectActivePanel(useSettingsStore.getState())).toBe('help')
      expect(useHelpStore.getState().history).toEqual([ogen8])
    })

    it('stays open while the reader moves between screens', async () => {
      render(<HelpPanel onClose={() => {}} />, { wrapper })
      act(() => useHelpStore.getState().open(ogen8))
      await screen.findByRole('heading', { name: 'Ogen 8' })

      navigateTo('calendar')
      await new Promise((r) => setTimeout(r, 0))
      expect(useHelpStore.getState().history).toEqual([ogen8])
    })

    it('names a release that is not published', async () => {
      render(<HelpPanel onClose={() => {}} />, { wrapper })
      act(() => useHelpStore.getState().open(releaseEntry(99)))
      expect(await screen.findByText('This release isn’t here')).toBeVisible()
    })
  })

  describe('with nothing to show', () => {
    it('says help could not load, rather than that none was written, and tries again', async () => {
      vi.mocked(fetchHelpIndex).mockRejectedValueOnce(new Error('offline'))
      act(() => useHelpStore.getState().open(null))
      render(<HelpPanel onClose={() => {}} />, { wrapper })

      expect(await screen.findByText('Couldn’t load help')).toBeVisible()
      expect(screen.queryByText('No help for this page yet')).toBeNull()

      await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
      expect(
        await screen.findByRole('heading', { name: 'Posts' }),
      ).toBeVisible()
    })

    it('retries a failed article', async () => {
      vi.mocked(fetchHelpArticle).mockRejectedValueOnce(new Error('offline'))
      render(<HelpPanel onClose={() => {}} />, { wrapper })
      act(() => useHelpStore.getState().open('page-posts'))

      expect(await screen.findByText('Couldn’t load help')).toBeVisible()
      await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
      expect(
        await screen.findByRole('heading', { name: 'Posts' }),
      ).toBeVisible()
    })

    it('names a link that answers nothing', async () => {
      render(<HelpPanel onClose={() => {}} />, { wrapper })
      act(() => useHelpStore.getState().open('no-such-article'))
      expect(await screen.findByText('This article isn’t here')).toBeVisible()
    })

    it('hands a screen with no help to the assistant', async () => {
      useHelpStore.setState({ page: 'analytics' })
      act(() => useHelpStore.getState().open(null))
      render(<HelpPanel onClose={() => {}} />, { wrapper })

      await userEvent.click(
        await screen.findByRole('button', { name: 'Ask Ogen' }),
      )
      expect(selectActivePanel(useSettingsStore.getState())).toBe('assistant')
    })
  })
})
