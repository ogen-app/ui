import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ModalContainer } from './modal'

const escape = () => fireEvent.keyDown(document.body, { key: 'Escape' })

describe('ModalContainer', () => {
  it('keeps Tab inside, round both ends', async () => {
    const user = userEvent.setup()
    render(
      <>
        <button>Behind</button>
        <ModalContainer isOpen onClose={() => {}} showCloseButton={false}>
          <button>First</button>
          <input aria-label="Hidden one" type="file" hidden />
          <button>Last</button>
        </ModalContainer>
      </>,
    )
    await user.tab()
    expect(screen.getByText('First')).toHaveFocus()
    await user.tab()
    await user.tab()
    expect(screen.getByText('First')).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByText('Last')).toHaveFocus()
  })

  it('closes on Escape', () => {
    const onClose = vi.fn()
    render(
      <ModalContainer isOpen onClose={onClose}>
        Body
      </ModalContainer>,
    )
    escape()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('leaves an Escape that something inside it already used', () => {
    const onClose = vi.fn()
    render(
      <ModalContainer isOpen onClose={onClose}>
        <input
          aria-label="Search"
          onKeyDown={(e) => e.key === 'Escape' && e.preventDefault()}
        />
      </ModalContainer>,
    )
    fireEvent.keyDown(screen.getByLabelText('Search'), { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes only the one on top', () => {
    const under = vi.fn()
    const over = vi.fn()
    const { rerender } = render(
      <>
        <ModalContainer isOpen onClose={under}>
          Under
        </ModalContainer>
        <ModalContainer isOpen onClose={over}>
          Over
        </ModalContainer>
      </>,
    )
    escape()
    expect(over).toHaveBeenCalledTimes(1)
    expect(under).not.toHaveBeenCalled()

    rerender(
      <ModalContainer isOpen onClose={under}>
        Under
      </ModalContainer>,
    )
    escape()
    expect(under).toHaveBeenCalledTimes(1)
  })
})
