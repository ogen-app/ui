import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

/**
 * Post quality's language notice (CON-613, board 4 D): shown for a mismatch
 * only, with Translate into the campaign's language and Keep.
 */

import { LanguageMismatchNotice } from './LanguageMismatchNotice'

const mismatch = { detected: 'en', campaign: 'de', mismatch: true }

describe('LanguageMismatchNotice', () => {
  it('says what the post is in and offers translating or keeping it', () => {
    const onTranslate = vi.fn()
    const onKeep = vi.fn()
    render(
      <LanguageMismatchNotice
        language={mismatch}
        actions={{ onTranslate, onKeep }}
      />,
    )
    expect(
      screen.getByText(
        'This post is in English; the campaign writes in German',
      ),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Translate to German' }))
    expect(onTranslate).toHaveBeenCalledWith('de')
    fireEvent.click(screen.getByRole('button', { name: 'Keep English' }))
    expect(onKeep).toHaveBeenCalled()
  })

  it('states the fact without answers when it has none', () => {
    render(<LanguageMismatchNotice language={mismatch} />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('freezes both answers while one is out', () => {
    render(
      <LanguageMismatchNotice
        language={mismatch}
        actions={{ onTranslate: vi.fn(), onKeep: vi.fn(), busy: true }}
      />,
    )
    for (const button of screen.getAllByRole('button')) {
      expect((button as HTMLButtonElement).disabled).toBe(true)
    }
  })

  it('says nothing without a mismatch', () => {
    const { container, rerender } = render(
      <LanguageMismatchNotice language={{ ...mismatch, mismatch: false }} />,
    )
    expect(container.textContent).toBe('')
    rerender(<LanguageMismatchNotice language={undefined} />)
    expect(container.textContent).toBe('')
  })
})
