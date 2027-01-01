import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AdaptMenu, type AdaptRow } from './AdaptMenu'

vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({ resolve: () => undefined }),
}))

const row = (platformId: string, label: string, detail: string): AdaptRow => ({
  key: platformId,
  platformId,
  label,
  detail,
  run: vi.fn(),
})

function open(unlinked?: () => void) {
  render(
    <AdaptMenu
      rows={[
        row('x', 'X', 'Thread'),
        row('th', 'Threads', 'Thread'),
        row('ig', 'Instagram', 'Carousel'),
      ]}
      unlinked={unlinked}
      onSeveral={vi.fn()}
      running={false}
      variant="bar"
    />,
  )
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Adapt' }), {
    button: 0,
    ctrlKey: false,
  })
}

describe('the Adapt menu (5.1-C, CON-674)', () => {
  it('lists what is left, each with its type, then Several platforms and a plain Duplicate', () => {
    const unlinked = vi.fn()
    open(unlinked)
    expect(
      screen.getAllByRole('menuitem').map((item) => item.textContent),
    ).toEqual([
      'XThread',
      'ThreadsThread',
      'InstagramCarousel',
      'Several platforms…',
      'Duplicate without linking',
    ])
    expect(screen.getByRole('separator')).toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Duplicate without linking' }),
    )
    expect(unlinked).toHaveBeenCalled()
  })

  it('has no Duplicate where it isn’t offered', () => {
    open()
    expect(
      screen.queryByRole('menuitem', { name: 'Duplicate without linking' }),
    ).toBeNull()
  })
})
