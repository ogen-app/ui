import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

/**
 * The campaign language picker (CON-613, board 2): the trigger's three states,
 * and a list that filters by native name, English name or code, ignoring
 * accents, with the keys a listbox answers to.
 */

const LANGS = [
  { code: 'cs', name: 'Czech', native_name: 'Čeština' },
  { code: 'de', name: 'German', native_name: 'Deutsch' },
  { code: 'en', name: 'English', native_name: 'English' },
  { code: 'sk', name: 'Slovak', native_name: 'Slovenčina' },
  { code: 'sl', name: 'Slovenian', native_name: 'Slovenščina' },
  { code: 'uk', name: 'Ukrainian', native_name: 'Українська' },
]
let catalogFails = false
const refetchCatalog = vi.fn()
vi.mock('@/hooks/useLanguages', () => ({
  LANGUAGES_KEY: ['languages'],
  useLanguages: () =>
    catalogFails
      ? {
          data: undefined,
          isPending: false,
          isError: true,
          refetch: refetchCatalog,
        }
      : {
          data: { languages: LANGS, used_in_workspace: ['de'] },
          isPending: false,
          isError: false,
          refetch: refetchCatalog,
        },
}))
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }))

const { LanguagePicker } = await import('./LanguagePicker')

function Harness({
  initial,
  onChange = () => {},
}: {
  initial: string
  onChange?: (code: string) => void
}) {
  const [value, setValue] = useState(initial)
  return (
    <LanguagePicker
      value={value}
      onChange={(code) => {
        setValue(code)
        onChange(code)
      }}
    />
  )
}

async function open() {
  await userEvent.click(
    screen.getByRole('button', { name: /Deutsch|English|Choose/ }),
  )
  return screen.getByRole('listbox')
}

describe('LanguagePicker', () => {
  it('names the picked language in its own words, then in the reader’s', () => {
    render(<Harness initial="de" />)
    const trigger = screen.getByRole('button')
    expect(trigger).toHaveTextContent('Deutsch')
    expect(trigger).toHaveTextContent('German')
  })

  it('says when nothing is picked, and when the stored value isn’t one', () => {
    const { unmount } = render(<Harness initial="" />)
    expect(screen.getByRole('button')).toHaveTextContent('Choose a language')
    unmount()
    render(<Harness initial="Englisch" />)
    const trigger = screen.getByRole('button')
    expect(trigger).toHaveTextContent('“Englisch”')
    expect(trigger).toHaveTextContent('Not a supported language')
    expect(trigger).toHaveAttribute('aria-invalid', 'true')
  })

  it('lists the workspace’s languages first and marks the picked one', async () => {
    render(<Harness initial="de" />)
    const list = await open()
    const groups = within(list).getAllByRole('group')
    expect(groups[0]).toHaveAccessibleName('Used in this workspace')
    const picked = within(groups[0]).getByRole('option', { name: /Deutsch/ })
    expect(picked).toHaveAttribute('aria-selected', 'true')
  })

  it('filters by English name and highlights the match', async () => {
    render(<Harness initial="de" />)
    await open()
    await userEvent.type(screen.getByRole('textbox'), 'slov')
    const options = screen.getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual([
      expect.stringContaining('Slovenčina'),
      expect.stringContaining('Slovenščina'),
    ])
    expect(screen.getByText('2 matches')).toBeInTheDocument()
    expect(options[0].querySelector('mark')).toHaveTextContent('Slov')
  })

  it('finds another script through its English name, ignoring accents elsewhere', async () => {
    render(<Harness initial="de" />)
    await open()
    await userEvent.type(screen.getByRole('textbox'), 'ukr')
    expect(
      screen.getByRole('option', { name: /Українська/ }),
    ).toBeInTheDocument()
    await userEvent.clear(screen.getByRole('textbox'))
    await userEvent.type(screen.getByRole('textbox'), 'cestina')
    expect(screen.getByRole('option', { name: /Čeština/ })).toBeInTheDocument()
  })

  it('says so when nothing matches', async () => {
    render(<Harness initial="de" />)
    await open()
    await userEvent.type(screen.getByRole('textbox'), 'klingon')
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    expect(
      screen.getByText('No language matches “klingon”.'),
    ).toBeInTheDocument()
  })

  it('picks the first match with Enter', async () => {
    const onChange = vi.fn()
    render(<Harness initial="de" onChange={onChange} />)
    await open()
    await userEvent.type(screen.getByRole('textbox'), 'slov{Enter}')
    expect(onChange).toHaveBeenCalledWith('sk')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button')).toHaveTextContent('Slovenčina')
  })

  it('closes on Escape without changing anything', async () => {
    const onChange = vi.fn()
    render(<Harness initial="de" onChange={onChange} />)
    await open()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button')).toHaveTextContent('Deutsch')
  })

  it('moves into the list with the arrow keys', async () => {
    render(<Harness initial="de" />)
    await open()
    await userEvent.keyboard('{ArrowDown}')
    expect(document.activeElement).toHaveAttribute('role', 'option')
    expect(document.activeElement).toHaveTextContent('Deutsch')
  })
})

describe('LanguagePicker edge cases', () => {
  it('says when the catalog can’t be read and offers to try again', async () => {
    catalogFails = true
    try {
      render(<Harness initial="" />)
      await userEvent.click(
        screen.getByRole('button', { name: /Choose a language/ }),
      )
      expect(
        screen.getByText('Couldn’t load the languages.'),
      ).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
      expect(refetchCatalog).toHaveBeenCalled()
    } finally {
      catalogFails = false
    }
  })

  it('keeps the whole list for a query that folds to nothing', async () => {
    render(<Harness initial="de" />)
    const list = await open()
    await userEvent.type(screen.getByRole('textbox'), '\u0301')
    expect(within(list).queryByText(/No language matches/)).toBeNull()
    expect(within(list).getAllByRole('option').length).toBeGreaterThan(0)
  })

  it('picks the focused row with Space', async () => {
    const onChange = vi.fn()
    render(<Harness initial="de" onChange={onChange} />)
    const list = await open()
    const english = within(list).getByRole('option', { name: /English/ })
    english.focus()
    await userEvent.keyboard(' ')
    expect(onChange).toHaveBeenCalledWith('en')
  })
})
