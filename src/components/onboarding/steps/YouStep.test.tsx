import { expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { YouStep } from './YouStep'

const noop = () => {}

it('says which role is chosen, not only by how it looks', () => {
  const step = (role: 'client' | 'own' | null) => (
    <YouStep role={role} name="" onRole={noop} onName={noop} onNext={noop} />
  )
  const pressed = () =>
    screen
      .getAllByRole('button', { name: /A client|My own business/ })
      .map((tile) => tile.getAttribute('aria-pressed'))

  const { rerender } = render(step(null))
  expect(pressed()).toEqual(['false', 'false'])
  rerender(step('client'))
  expect(pressed()).toEqual(['true', 'false'])
  rerender(step('own'))
  expect(pressed()).toEqual(['false', 'true'])
})
