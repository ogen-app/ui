import { expect, it, vi } from 'vitest'
import { tableDate } from './utils'

// West of UTC, where a calendar day read as an instant is the day before.
vi.hoisted(() => vi.stubEnv('TZ', 'America/Los_Angeles'))

it('stamps the day a fact was given, in every timezone', () => {
  expect(tableDate('2026-08-01')).toBe('01 Aug 26')
  expect(tableDate('')).toBeNull()
  expect(tableDate('soon')).toBeNull()
})
