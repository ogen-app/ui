import { describe, expect, it } from 'vitest'
import { dayFirst, formatDate } from './intl'

/** The assistant's offer times, day first in English (CON-676). */
describe('dayFirst', () => {
  const when = '2026-12-16T10:00:00'
  const time = {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  } as const

  it('writes the day before its month in English, 24-hour', () => {
    expect(formatDate(when, time, dayFirst('en'))).toBe('Wed 16 Dec, 10:00')
  })

  it('leaves every other language its own order, 24-hour', () => {
    expect(dayFirst('uk')).toBe('uk')
    expect(dayFirst('es')).toBe('es')
    expect(formatDate(when, time, dayFirst('uk'))).toMatch(/16 груд.*10:00/)
    expect(formatDate(when, time, dayFirst('es'))).toMatch(/16 dic.*10:00/)
  })
})
