import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryWrapper } from '@/test/queryWrapper'
import { useLanguageChangePreview, useLanguages } from './useLanguages'

/**
 * The language catalog loads wherever a picker needs it; the preview of a
 * language change waits until a different language is picked.
 */

const fetchMock = vi.fn()
beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ languages: [], used_in_workspace: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

describe('useLanguages', () => {
  it('reads the catalog', async () => {
    renderHook(() => useLanguages(), { wrapper: QueryWrapper })
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/languages')
  })
})

describe('useLanguageChangePreview', () => {
  it('asks nothing until a different language is picked', async () => {
    const off = renderHook(() => useLanguageChangePreview('c1', 'fr', false), {
      wrapper: QueryWrapper,
    })
    const empty = renderHook(() => useLanguageChangePreview('c1', '', true), {
      wrapper: QueryWrapper,
    })
    await new Promise((r) => setTimeout(r, 20))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(off.result.current.fetchStatus).toBe('idle')
    expect(empty.result.current.fetchStatus).toBe('idle')
  })

  it('reads the preview for the picked language', async () => {
    renderHook(() => useLanguageChangePreview('c1', 'fr', true), {
      wrapper: QueryWrapper,
    })
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      '/api/campaigns/c1/language-change?language=fr',
    )
  })
})
