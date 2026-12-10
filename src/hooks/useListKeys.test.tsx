import { useRef } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { LIST_OPEN, LIST_ROW, useListKeys } from '@/hooks/useListKeys'

const IDS = ['a', 'b', 'c', 'd']

beforeAll(() => {
  // jsdom lays nothing out, so it has no `scrollIntoView` to call.
  Element.prototype.scrollIntoView = vi.fn()
})

function List({
  onBox,
  onOpen,
  selected = 0,
  onClear,
  reach,
}: {
  onBox: (id: string, shift: boolean) => void
  onOpen: (id: string) => void
  selected?: number
  onClear?: () => void
  reach?: (last: boolean) => void
}) {
  const ref = useRef<HTMLUListElement>(null)
  useListKeys(ref, { selected, onClear, reach })
  return (
    <>
      <input aria-label="search" />
      <ul ref={ref}>
        {IDS.map((id) => (
          <li key={id} {...LIST_ROW} data-testid={id}>
            <input
              type="checkbox"
              aria-label={`tick ${id}`}
              onClick={(e) => onBox(id, e.shiftKey)}
            />
            <a
              {...LIST_OPEN}
              href={`#${id}`}
              onClick={(e) => {
                e.preventDefault()
                onOpen(id)
              }}
            >
              {id}
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

const press = (key: string, init: KeyboardEventInit = {}) =>
  act(() => {
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key,
      ...init,
    })
  })

function setup(props: Partial<Parameters<typeof List>[0]> = {}) {
  const onBox = vi.fn()
  const onOpen = vi.fn()
  render(<List onBox={onBox} onOpen={onOpen} {...props} />)
  return { onBox, onOpen }
}

describe('useListKeys', () => {
  it('moves a cursor down and up with j / k and the arrows', () => {
    setup()
    press('j')
    expect(document.activeElement).toBe(screen.getByTestId('a'))
    press('ArrowDown')
    press('j')
    expect(document.activeElement).toBe(screen.getByTestId('c'))
    press('k')
    expect(document.activeElement).toBe(screen.getByTestId('b'))
    press('ArrowUp')
    press('ArrowUp')
    // The top is the top: no wrapping round to the end.
    expect(document.activeElement).toBe(screen.getByTestId('a'))
  })

  it('goes to the ends on Home and End', () => {
    setup()
    press('End')
    expect(document.activeElement).toBe(screen.getByTestId('d'))
    press('Home')
    expect(document.activeElement).toBe(screen.getByTestId('a'))
  })

  it('reaches a virtual list’s real ends before landing on them', async () => {
    const reach = vi.fn()
    setup({ reach })
    press('End')
    expect(reach).toHaveBeenCalledWith(true)
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('d')),
    )
    press('Home')
    expect(reach).toHaveBeenLastCalledWith(false)
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('a')),
    )
  })

  it('ticks with x and ranges with ⇧x, through the row’s own box', () => {
    const { onBox } = setup()
    press('j')
    press('j')
    press('x')
    expect(onBox).toHaveBeenLastCalledWith('b', false)
    press('j')
    press('X', { shiftKey: true })
    expect(onBox).toHaveBeenLastCalledWith('c', true)
  })

  it('ticks as it moves with ⇧j', () => {
    const { onBox } = setup()
    press('j')
    press('J', { shiftKey: true })
    expect(onBox.mock.calls).toEqual([
      ['a', false],
      ['b', false],
    ])
    expect(document.activeElement).toBe(screen.getByTestId('b'))
  })

  it('opens the row’s link on Enter', () => {
    const { onOpen } = setup()
    press('j')
    press('j')
    press('Enter')
    expect(onOpen).toHaveBeenCalledWith('b')
  })

  it('leaves Enter to a control that has focus of its own', () => {
    const { onOpen } = setup()
    const box = screen.getByLabelText('tick c')
    box.focus()
    press('Enter')
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('keeps moving after a box was clicked', () => {
    setup()
    screen.getByLabelText('tick b').focus()
    press('j')
    expect(document.activeElement).toBe(screen.getByTestId('c'))
  })

  it('clears the selection on Esc, then the cursor', () => {
    const onClear = vi.fn()
    const { rerender } = render(
      <List onBox={vi.fn()} onOpen={vi.fn()} selected={2} onClear={onClear} />,
    )
    press('j')
    press('Escape')
    expect(onClear).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(screen.getByTestId('a'))
    rerender(
      <List onBox={vi.fn()} onOpen={vi.fn()} selected={0} onClear={onClear} />,
    )
    press('Escape')
    expect(document.activeElement).toBe(document.body)
  })

  it('stays out of a field being typed in', () => {
    setup()
    screen.getByLabelText('search').focus()
    press('j')
    expect(document.activeElement).toBe(screen.getByLabelText('search'))
  })
})
