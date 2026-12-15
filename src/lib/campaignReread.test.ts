import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import {
  clearReread,
  markReread,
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

describe('useReread', () => {
  it('follows marks and clears for one campaign', () => {
    const { result } = renderHook(() => useReread('c1'))
    expect(result.current).toBeNull()
    act(() => markReread('c1', 'de'))
    expect(result.current).toBe('de')
    act(() => markReread('c2', 'fr'))
    expect(result.current).toBe('de')
    act(() => clearReread('c1'))
    expect(result.current).toBeNull()
  })
})
