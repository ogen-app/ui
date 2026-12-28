import { describe, expect, it } from 'vitest'
import { releaseEntry, releaseOf } from './helpStore'

/**
 * A release shares the panel's trail and the address bar with articles
 * (CON-652), so telling the two apart is the whole contract.
 */
describe('releaseOf', () => {
  it('reads back the release an entry names', () => {
    expect(releaseOf(releaseEntry(8))).toBe(8)
    expect(releaseEntry(8)).toBe('whats-new/ogen-8')
  })

  it('takes an article key for an article, never a release', () => {
    expect(releaseOf('page-posts')).toBeNull()
    // Kebab case can spell "ogen-8", but never with the `/`.
    expect(releaseOf('ogen-8')).toBeNull()
    expect(releaseOf(null)).toBeNull()
  })

  it('refuses a release number that is not one', () => {
    expect(releaseOf('whats-new/ogen-')).toBeNull()
    expect(releaseOf('whats-new/ogen-0')).toBeNull()
    expect(releaseOf('whats-new/ogen-8.5')).toBeNull()
    expect(releaseOf('whats-new/ogen-eight')).toBeNull()
  })
})
