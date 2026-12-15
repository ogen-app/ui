import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import {
  clearReread,
  markReread,
  rereadFinished,
  rereadProgress,
  useReread,
} from './campaignReread'

const counts = (over: Partial<Record<string, number>> = {}) => ({
  analysed: 0,
  waiting: 0,
  analysing: 0,
  analysisFailed: 0,
  skipped: 0,
  ...over,
})

describe('rereadProgress', () => {
  it('counts every campaign lens and those pending or running', () => {
    expect(
      rereadProgress(
        counts({
          analysed: 4,
          waiting: 2,
          analysing: 1,
          analysisFailed: 1,
          skipped: 1,
        }),
      ),
    ).toEqual({ inFlight: 3, total: 9 })
  })

  it('is nothing for a campaign without lenses', () => {
    expect(rereadProgress(counts())).toEqual({ inFlight: 0, total: 0 })
  })
})

describe('rereadFinished', () => {
  const reread = { language: 'de', since: 1000 }

  it('ends on counts read after the change with nothing in flight', () => {
    expect(rereadFinished(reread, { updatedAt: 2000, inFlight: 0 })).toBe(true)
  })

  it('ignores counts cached from before the change, even settled ones', () => {
    expect(rereadFinished(reread, { updatedAt: 900, inFlight: 0 })).toBe(false)
    expect(rereadFinished(reread, { updatedAt: 999, inFlight: 0 })).toBe(false)
  })

  it('waits for lenses still in flight', () => {
    expect(rereadFinished(reread, { updatedAt: 2000, inFlight: 2 })).toBe(false)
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
