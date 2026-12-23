import { describe, expect, it, vi } from 'vitest'
import { campaignWindow, localDay } from './calendarDay'

// West of UTC, where a calendar day read as an instant is the day before.
vi.hoisted(() => vi.stubEnv('TZ', 'America/Los_Angeles'))

describe('localDay', () => {
  it.each(['2026-10-01', '2026-10-01T00:00:00Z'])(
    'reads %s as the 1st wherever it is read',
    (value) => {
      expect(localDay(value)).toEqual(new Date(2026, 9, 1))
    },
  )

  it('answers an invalid date for anything that isn’t a day', () => {
    expect(localDay('').getTime()).toBeNaN()
    expect(localDay('soon').getTime()).toBeNaN()
  })

  it.each(['2026-13-01', '2026-02-30', '2026-00-10', '2026-1', '26-01-05'])(
    'doesn’t roll %s over into a day it never named',
    (value) => {
      expect(localDay(value).getTime()).toBeNaN()
    },
  )
})

describe('campaignWindow', () => {
  it('prints the days the campaign was given', () => {
    expect(
      campaignWindow({
        start_date: '2026-10-01T00:00:00Z',
        end_date: '2026-11-30T00:00:00Z',
      })?.replace(/\s/g, ' '),
    ).toBe('Oct 1 – Nov 30')
  })

  it('is nothing without both dates', () => {
    expect(
      campaignWindow({ start_date: '2026-10-01T00:00:00Z', end_date: null }),
    ).toBeNull()
  })
})
