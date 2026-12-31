import { describe, expect, it } from 'vitest'
import { formatPieceDayAfter } from './pieceCopy'

describe('formatPieceDayAfter (CON-672)', () => {
  const FRI = new Date(2026, 11, 11, 9)
  const MON = new Date(2026, 11, 14, 9)

  it('leaves the month out when it is the one the day came from', () => {
    expect(formatPieceDayAfter(MON, FRI, 'en-GB')).toBe('Mon 14')
    // The weekday stays first, as the language's whole date has it.
    expect(formatPieceDayAfter(MON, FRI, 'en')).toBe('Mon, 14')
    expect(formatPieceDayAfter(MON, FRI, 'uk')).toBe('пн, 14')
  })

  it('keeps the month in another month, or another year', () => {
    expect(formatPieceDayAfter(new Date(2027, 0, 4), FRI, 'en-GB')).toBe(
      'Mon 4 Jan',
    )
    expect(formatPieceDayAfter(new Date(2025, 11, 15), FRI, 'en-GB')).toBe(
      'Mon 15 Dec',
    )
  })
})
