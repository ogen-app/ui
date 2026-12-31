import { fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { i18next, loadLocaleResources } from '@/i18n'
import { useShortcutHandlers } from '@/hooks/useShortcuts'
import { useSettingsStore } from '@/stores/settingsStore'
import { useShortcutsStore } from '@/stores/shortcutsStore'
import { ShortcutsSheet } from './ShortcutsSheet'

let pathname = '/ideas'
vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({
    select,
  }: {
    select: (s: { location: { pathname: string } }) => unknown
  }) => select({ location: { pathname } }),
}))

/** A page under the sheet with a list on it. */
function ListPage() {
  useShortcutHandlers('list', { 'list.next': () => {} })
  return null
}

function open(at: string, page = false) {
  pathname = at
  useShortcutsStore.setState({ open: true })
  return render(
    <>
      {page && <ListPage />}
      <ShortcutsSheet />
    </>,
  )
}

beforeEach(() => {
  useShortcutsStore.setState({ open: false, registrations: [] })
  useSettingsStore.setState({ singleKeyShortcuts: true })
})

describe('ShortcutsSheet', () => {
  it('lists every place `g` goes, the workspace’s outside a campaign', () => {
    open('/ideas')
    expect(screen.getByText('Ogen keyboard shortcuts')).toBeInTheDocument()
    const text = document.body.textContent
    for (const place of [
      'Inbox',
      'Workspace settings',
      'Posts',
      'Calendar',
      'Activity',
    ])
      expect(text).toContain(place)
    expect(screen.queryByText('this campaign’s')).not.toBeInTheDocument()
  })

  it('narrows the places inside a campaign, the Inbox to its Overview', () => {
    open('/campaigns/c1/strategy')
    const text = document.body.textContent
    expect(text).toContain('Overview')
    expect(text).not.toContain('Inbox')
    expect(text).not.toContain('Workspace settings')
    // Every place but the Overview and Campaigns is the campaign's own.
    expect(screen.getAllByText('this campaign’s')).toHaveLength(8)
  })

  it('heads each group, and draws every key the table has', () => {
    open('/ideas')
    for (const group of ['Go to', 'Lists', 'Panels', 'Step', 'Filter'])
      expect(screen.getByRole('heading', { name: group })).toBeInTheDocument()
    expect(screen.getByLabelText('j or ↓')).toBeInTheDocument()
    expect(screen.getByLabelText('Shift x')).toBeInTheDocument()
    expect(screen.getByLabelText('g, then h')).toBeInTheDocument()
  })

  it('lists the peek’s keys under Original and adaptations (CON-671)', () => {
    open('/campaigns/c1/calendar')
    const group = screen.getByRole('heading', {
      name: 'Original and adaptations',
    }).parentElement!.parentElement!
    expect(group).toHaveTextContent('Move through the peek')
    expect(group).toHaveTextContent('Close the peek')
    expect(screen.getByLabelText('↑ or ↓')).toBeInTheDocument()
    expect(screen.getAllByLabelText('Esc').length).toBeGreaterThan(0)
    // The other dialogs' keys stay theirs: the move question's Esc, `?`.
    expect(group).not.toHaveTextContent('Clear the selection')
  })

  it('draws Enter as ↵ and Esc as Esc, the foot included', () => {
    open('/ideas')
    expect(screen.getByLabelText('↵')).toBeInTheDocument()
    expect(screen.queryByText('Enter')).toBeNull()
    expect(screen.getByText(/to close/).textContent).toContain('Esc')
  })

  it('marks the groups the page under it has keys for', () => {
    open('/ideas', true)
    // Lists only: the page under the sheet has a list and nothing else.
    expect(screen.getAllByText('On this page')).toHaveLength(1)
    const lists = screen.getByRole('heading', { name: 'Lists' })
    expect(lists.parentElement).toHaveTextContent('On this page')
  })

  it('says when single-key shortcuts are off', () => {
    useSettingsStore.setState({ singleKeyShortcuts: false })
    open('/ideas')
    expect(screen.getByText(/Single-key shortcuts are off/)).toBeInTheDocument()
  })

  it('closes on `?`', () => {
    open('/ideas')
    fireEvent.keyDown(screen.getByRole('dialog'), {
      key: '?',
      shiftKey: true,
    })
    expect(useShortcutsStore.getState().open).toBe(false)
  })

  it('leaves Ctrl + `?` to the browser', () => {
    open('/ideas')
    fireEvent.keyDown(screen.getByRole('dialog'), {
      key: '?',
      ctrlKey: true,
      shiftKey: true,
    })
    expect(useShortcutsStore.getState().open).toBe(true)
  })

  describe('in Spanish', () => {
    afterAll(async () => {
      await i18next.changeLanguage('en')
    })

    it('carries no English', async () => {
      await loadLocaleResources('es')
      await i18next.changeLanguage('es')
      open('/campaigns/c1/strategy')
      expect(screen.getByText('Atajos de teclado de Ogen')).toBeInTheDocument()
      const text = document.body.textContent
      for (const english of [
        'Go to',
        'Lists',
        'Next row',
        'Strategy',
        'to close',
        'the peek',
      ])
        expect(text).not.toContain(english)
    })
  })
})
