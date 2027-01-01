import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RailPanel } from './RailPanel'

/** The rail header's context slot (CON-676): the assistant's chip. */
describe('a rail panel’s context', () => {
  it('sits in the header beside the title, outside the title’s button', () => {
    render(
      <RailPanel
        title="Assistant"
        onTitleClick={vi.fn()}
        titleLabel="Back to conversations"
        context={<button type="button">Send without this</button>}
      >
        body
      </RailPanel>,
    )
    const title = screen.getByRole('button', {
      name: 'Back to conversations',
    })
    const chip = screen.getByRole('button', { name: 'Send without this' })
    expect(title.contains(chip)).toBe(false)
    // Same header row as the title.
    expect(title.parentElement?.contains(chip)).toBe(true)
    // The title gives the chip the room it doesn't need.
    expect(title).toHaveClass('shrink-0')
  })

  it('leaves the title the room with no context', () => {
    render(
      <RailPanel title="Assistant" onTitleClick={vi.fn()} titleLabel="Back">
        body
      </RailPanel>,
    )
    expect(screen.getByRole('button', { name: 'Back' })).toHaveClass('flex-1')
  })
})
