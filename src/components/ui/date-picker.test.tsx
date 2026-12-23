import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DatePicker } from './date-picker'

// West of UTC, where a calendar day read as an instant is the day before.
vi.hoisted(() => vi.stubEnv('TZ', 'America/Los_Angeles'))

const day = (name: RegExp) => screen.getByRole('button', { name })

describe('DatePicker', () => {
  it.each(['2026-10-01', '2026-10-01T00:00:00Z'])(
    'shows the day %s names',
    (value) => {
      render(<DatePicker value={value} onChange={() => {}} />)
      expect(screen.getByRole('button')).toHaveTextContent('Oct 1, 2026')
    },
  )

  it('bounds the days, and answers the one picked', async () => {
    const onChange = vi.fn()
    render(
      <DatePicker
        value="2026-10-16"
        min="2026-10-10"
        max="2026-10-20"
        onChange={onChange}
      />,
    )
    await userEvent.click(screen.getByRole('button'))
    await screen.findByRole('grid')

    expect(day(/October 9th/)).toBeDisabled()
    expect(day(/October 10th/)).toBeEnabled()
    expect(day(/October 21st/)).toBeDisabled()
    await userEvent.click(day(/October 20th/))
    expect(onChange).toHaveBeenCalledWith('2026-10-20')
  })
})
