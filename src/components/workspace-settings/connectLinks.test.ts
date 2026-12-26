import { describe, expect, it } from 'vitest'
import { calendarDaysSince } from './connectLinks'

/** "From today" is a calendar day, not 24 hours (CON-623 review). */
describe('calendarDaysSince', () => {
  const at = (y: number, m: number, d: number, h = 0, min = 0) =>
    new Date(y, m - 1, d, h, min)

  it('calls last night yesterday, however few hours ago it was', () => {
    expect(
      calendarDaysSince(
        at(2026, 12, 25, 23).toISOString(),
        at(2026, 12, 26, 1),
      ),
    ).toBe(1)
  })

  it('calls this morning today, however many hours ago it was', () => {
    expect(
      calendarDaysSince(
        at(2026, 12, 26, 0, 5).toISOString(),
        at(2026, 12, 26, 23, 55),
      ),
    ).toBe(0)
  })

  it('counts whole calendar days back', () => {
    expect(
      calendarDaysSince(
        at(2026, 12, 20, 12).toISOString(),
        at(2026, 12, 26, 9),
      ),
    ).toBe(6)
  })

  it('is 0 for a date it cannot read', () => {
    expect(calendarDaysSince('not a date')).toBe(0)
  })
})
