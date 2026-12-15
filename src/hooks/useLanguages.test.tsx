import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryWrapper } from '@/test/queryWrapper'

/**
 * The language catalog sits behind `campaign-language`: with the flag off no
 * caller asks the API for an endpoint the flag says may not be deployed.
 */

let flag = false
vi.mock('@/config/featureFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/featureFlags')>()
  return {
    ...actual,
    useFeatureFlag: vi.fn((name: string) =>
      name === 'campaign-language' ? flag : false,
    ),
  }
})

const { useLanguages, useLanguageChangePreview } =
  await import('./useLanguages')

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
  it('asks for nothing with the flag off', async () => {
    flag = false
    const { result } = renderHook(() => useLanguages(), {
      wrapper: QueryWrapper,
    })
    const preview = renderHook(
      () => useLanguageChangePreview('c1', 'fr', true),
      { wrapper: QueryWrapper },
    )
    await new Promise((r) => setTimeout(r, 20))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(result.current.fetchStatus).toBe('idle')
    expect(preview.result.current.fetchStatus).toBe('idle')
  })

  it('reads the catalog with the flag on', async () => {
    flag = true
    renderHook(() => useLanguages(), { wrapper: QueryWrapper })
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/languages')
  })
})
