import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import {
  clearReread,
  markReread,
  rereadFinished,
  rereadProgress,
  useReread,
} from './campaignReread'

describe('rereadProgress', () => {
  it('counts the rows with a lens and those still on their way', () => {
    expect(
      rereadProgress([
        { status: 'ready', analysis_status: 'ready' },
        { status: 'ready', analysis_status: 'running' },
        { status: 'ready', analysis_status: 'pending' },
        { status: 'processing', analysis_status: 'ready' },
        { status: 'ready', analysis_status: 'failed' },
        { status: 'ready', analysis_status: null },
      ]),
    ).toEqual({ inFlight: 3, total: 5 })
  })

  it('is nothing for no rows', () => {
    expect(rereadProgress([])).toEqual({ inFlight: 0, total: 0 })
  })
})

describe('rereadFinished', () => {
  const reread = { language: 'de', since: 1000 }

  it('ends on fresh, complete, settled rows', () => {
    expect(
      rereadFinished(reread, { updatedAt: 2000, hasMore: false, inFlight: 0 }),
    ).toBe(true)
  })

  it('ignores rows cached from before the change', () => {
    expect(
      rereadFinished(reread, { updatedAt: 900, hasMore: false, inFlight: 0 }),
    ).toBe(false)
  })

  it('never ends while pages are still to load', () => {
    expect(
      rereadFinished(reread, { updatedAt: 2000, hasMore: true, inFlight: 0 }),
    ).toBe(false)
  })

  it('waits for lenses still in flight', () => {
    expect(
      rereadFinished(reread, { updatedAt: 2000, hasMore: false, inFlight: 2 }),
    ).toBe(false)
  })
})

describe('useReread', () => {
  it('follows marks and clears for one campaign', () => {
    const { result } = renderHook(() => useReread('c1'))
    expect(result.current).toBeNull()
    act(() => markReread('c1', 'de', 1000))
    expect(result.current).toEqual({ language: 'de', since: 1000 })
    act(() => markReread('c2', 'fr', 2000))
    expect(result.current).toEqual({ language: 'de', since: 1000 })
    act(() => clearReread('c1'))
    expect(result.current).toBeNull()
  })
})
