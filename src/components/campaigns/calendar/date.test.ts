import { describe, expect, it } from 'vitest'
import {
  addMonths,
  calendarRange,
  dayLabel,
  formatAnchor,
  isSameMonth,
  monthColumnDays,
  monthLabel,
  monthWeeks,
  postsInRange,
  weekLabel,
} from './date'

describe('addMonths', () => {
  it('keeps the day of month where the target month is long enough', () => {
    expect(formatAnchor(addMonths(new Date(2026, 7, 12), 1))).toBe('2026-09-12')
    expect(formatAnchor(addMonths(new Date(2026, 7, 12), -1))).toBe(
      '2026-07-12',
    )
  })

  it('clamps to the last day when the target month is shorter', () => {
    // The bug this guards: without clamping, 31 Jan + 1 month rolls over into
    // 3 March and paging forward skips February entirely.
    expect(formatAnchor(addMonths(new Date(2026, 0, 31), 1))).toBe('2026-02-28')
    expect(formatAnchor(addMonths(new Date(2026, 4, 31), -1))).toBe(
      '2026-04-30',
    )
  })

  it('knows about leap years', () => {
    expect(formatAnchor(addMonths(new Date(2028, 0, 31), 1))).toBe('2028-02-29')
  })

  it('crosses the year boundary', () => {
    expect(formatAnchor(addMonths(new Date(2026, 11, 15), 1))).toBe(
      '2027-01-15',
    )
    expect(formatAnchor(addMonths(new Date(2026, 0, 15), -1))).toBe(
      '2025-12-15',
    )
  })
})

describe('monthWeeks', () => {
  it('covers the whole month in whole weeks', () => {
    // August 2026 starts on a Saturday and ends on a Monday.
    const weeks = monthWeeks(new Date(2026, 7, 12), 1)
    const flat = weeks.flat()
    expect(formatAnchor(flat[0])).toBe('2026-07-27') // Monday before the 1st
    expect(formatAnchor(flat[flat.length - 1])).toBe('2026-09-06') // Sunday after the 31st
    expect(weeks.every((w) => w.length === 7)).toBe(true)
  })

  it('spans six rows when the month needs them, four when it does not', () => {
    // August 2026: Sat 1st, 31 days — needs six rows starting on Monday.
    expect(monthWeeks(new Date(2026, 7, 1), 1)).toHaveLength(6)
    // February 2027: Mon 1st, 28 days — exactly four Monday-start weeks.
    expect(monthWeeks(new Date(2027, 1, 1), 1)).toHaveLength(4)
  })

  it('honours the first day of the week', () => {
    const monday = monthWeeks(new Date(2026, 7, 12), 1)
    const sunday = monthWeeks(new Date(2026, 7, 12), 0)
    expect(monday[0][0].getDay()).toBe(1)
    expect(sunday[0][0].getDay()).toBe(0)
  })

  it('drops hidden days from every row', () => {
    // Weekdays only.
    const weeks = monthWeeks(new Date(2026, 7, 12), 1, [0, 6])
    expect(weeks.every((w) => w.length === 5)).toBe(true)
    expect(weeks.flat().some((d) => d.getDay() === 0 || d.getDay() === 6)).toBe(
      false,
    )
  })

  it('includes the spill days from the neighbouring months', () => {
    const anchor = new Date(2026, 7, 12)
    const flat = monthWeeks(anchor, 1).flat()
    expect(flat.some((d) => !isSameMonth(d, anchor))).toBe(true)
  })
})

describe('monthColumnDays', () => {
  it('returns the visible weekdays in the user’s order', () => {
    expect(monthColumnDays(1).map((d) => d.getDay())).toEqual([
      1, 2, 3, 4, 5, 6, 0,
    ])
    expect(monthColumnDays(0).map((d) => d.getDay())).toEqual([
      0, 1, 2, 3, 4, 5, 6,
    ])
  })

  it('matches what monthWeeks lays out, so headers line up with cells', () => {
    const hidden = [0, 6]
    const columns = monthColumnDays(1, hidden).map((d) => d.getDay())
    const firstRow = monthWeeks(new Date(2026, 7, 12), 1, hidden)[0].map((d) =>
      d.getDay(),
    )
    expect(columns).toEqual(firstRow)
  })
})

describe('calendarRange (CON-472)', () => {
  it('is the week around the anchor from the first day the user chose', () => {
    // Thu 23 Apr 2026, weeks starting Monday.
    expect(calendarRange(new Date(2026, 3, 23), 'week', 1)).toEqual({
      from: '2026-04-20',
      to: '2026-04-26',
    })
  })

  it('is a month’s whole weeks, as its grid draws them', () => {
    expect(calendarRange(new Date(2026, 3, 23), 'month', 1)).toEqual({
      from: '2026-03-30',
      to: '2026-05-03',
    })
  })
})

describe('postsInRange (CON-486)', () => {
  const at = (id: string, scheduled_at: string | null) => ({ id, scheduled_at })
  const posts = [
    at('mon', new Date(2026, 3, 20, 9).toISOString()),
    at('sun', new Date(2026, 3, 26, 9).toISOString()),
    at('next', new Date(2026, 3, 27, 9).toISOString()),
    at('undated', null),
  ]
  const week = { from: '2026-04-20', to: '2026-04-26' }

  it('keeps what the days on screen draw, the last day included', () => {
    expect(postsInRange(posts, week, []).map((p) => p.id)).toEqual([
      'mon',
      'sun',
    ])
  })

  it('leaves out the weekdays this user hides', () => {
    expect(postsInRange(posts, week, [0]).map((p) => p.id)).toEqual(['mon'])
  })
})

describe('the calendar’s dates', () => {
  const monday = new Date(2026, 11, 21)
  // `Intl` writes some of its spaces as thin or no-break ones.
  const plain = (text: string) => text.replace(/\s/g, ' ')

  it('are whole patterns, in the language’s own case and order', () => {
    expect(plain(dayLabel(monday, 'uk'))).toBe('21 грудня 2026 р.')
    expect(plain(weekLabel(monday, 'uk'))).toBe('21–27 грудня 2026 р.')
    // On its own a month stays in the nominative.
    expect(plain(monthLabel(monday, 'uk'))).toBe('грудень 2026 р.')
    expect(plain(dayLabel(monday, 'es'))).toBe('21 de diciembre de 2026')
    expect(plain(weekLabel(monday, 'es'))).toBe('21–27 de diciembre de 2026')
    expect(plain(dayLabel(monday, 'en'))).toBe('December 21, 2026')
    expect(plain(weekLabel(monday, 'en'))).toBe('December 21 – 27, 2026')
  })

  it('name both months, and both years, of a week that spans them', () => {
    expect(plain(weekLabel(new Date(2026, 10, 30), 'uk'))).toBe(
      '30 листопада – 6 грудня 2026 р.',
    )
    expect(plain(weekLabel(new Date(2026, 11, 28), 'en'))).toBe(
      'December 28, 2026 – January 3, 2027',
    )
  })
})
