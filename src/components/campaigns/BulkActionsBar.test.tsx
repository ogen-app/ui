import { screen } from '@testing-library/react'
import { afterAll, describe, expect, it } from 'vitest'
import { i18next, loadLocaleResources } from '@/i18n'
import { renderWithProviders } from '@/test/renderWithProviders'
import type { Post } from '@/types/posts'
import {
  CalendarSelectionBar,
  PostSelectionLine,
  PostsListSelectionBar,
} from './BulkActionsBar'

const posts = [{ id: 'p1' }, { id: 'p2' }] as Post[]

const handlers = {
  onClear: () => {},
  onApply: async () => 0,
  onDelete: async () => 0,
  onUnlink: async () => 0,
}

const CALENDAR = ['date', 'time', 'unschedule', 'unlink', 'delete'] as const

function show(allMatching = false) {
  return renderWithProviders(
    <PostSelectionLine
      posts={posts}
      allMatching={allMatching}
      actions={CALENDAR}
      {...handlers}
    />,
  )
}

describe('the posts selection line (CON-482)', () => {
  it('says when every matching post is ticked', async () => {
    await show(true)
    expect(screen.getByText('All 2 matching posts selected')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Clear' })).toBeTruthy()
  })

  it('counts a plain selection', async () => {
    await show()
    expect(screen.getByText('2 selected')).toBeTruthy()
  })

  it('offers each action as a button of its own, not a menu', async () => {
    await show()
    for (const name of ['Change date', 'Change time', 'Unschedule', 'Delete'])
      expect(screen.getByRole('button', { name })).toBeTruthy()
  })

  it('offers Unlink only where a ticked post is an original or an adaptation (CON-640)', async () => {
    await show()
    expect(screen.queryByRole('button', { name: 'Unlink' })).toBeNull()
  })

  it('puts Unlink before Delete when a ticked post is in a message', async () => {
    await renderWithProviders(
      <PostSelectionLine
        posts={[...posts, { id: 'p3', piece: {} } as Post]}
        actions={CALENDAR}
        {...handlers}
      />,
    )
    const unlink = screen.getByRole('button', { name: 'Unlink' })
    expect(
      unlink.compareDocumentPosition(
        screen.getByRole('button', { name: 'Delete' }),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('floats over the calendar’s grid, which has no list head (CON-486)', async () => {
    await renderWithProviders(
      <CalendarSelectionBar posts={posts} {...handlers} />,
    )
    expect(screen.getByText('2 selected').closest('.absolute')).toBeTruthy()
  })
})

describe('the posts list’s bar (CON-673)', () => {
  const listHandlers = {
    onSchedule: async () => 0,
    onMoveToDraft: async () => 0,
    onDelete: async () => 0,
    onUnlink: async () => 0,
  }

  it('floats with the count and four plain text actions, as 6.1-C draws it', async () => {
    await renderWithProviders(
      <PostsListSelectionBar
        posts={[...posts, { id: 'p3', piece: {} } as Post]}
        {...listHandlers}
      />,
    )
    expect(screen.getByText('3 selected').closest('.absolute')).toBeTruthy()
    const names = screen.getAllByRole('button').map((b) => b.textContent)
    expect(names).toEqual(['Schedule', 'Move to draft', 'Unlink', 'Delete'])
    for (const button of screen.getAllByRole('button'))
      expect(button.querySelector('svg')).toBeNull()
  })

  it('has no Clear: Esc clears', async () => {
    await renderWithProviders(
      <PostsListSelectionBar posts={posts} {...listHandlers} />,
    )
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Change date' })).toBeNull()
  })
})

describe('in Spanish', () => {
  afterAll(async () => {
    await i18next.changeLanguage('en')
  })

  it('words the line (bug 9)', async () => {
    await loadLocaleResources('es')
    await i18next.changeLanguage('es')
    await show()
    expect(screen.getByText('2 seleccionadas')).toBeTruthy()
    expect(screen.getByText('Desprogramar')).toBeTruthy()
    expect(screen.queryByText('2 selected')).toBeNull()
    expect(screen.queryByText('Unschedule')).toBeNull()
  })
})
