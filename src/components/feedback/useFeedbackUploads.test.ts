import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/services/api/errors'
import type { FeedbackConfig } from '@/services/api/feedback'
import { useFeedbackUploads } from './useFeedbackUploads'

const api = vi.hoisted(() => ({
  storeFeedbackFile: vi.fn(),
  finalizeFeedbackUpload: vi.fn(),
}))
vi.mock('@/services/api/feedback', () => api)

const CONFIG: FeedbackConfig = {
  maxFiles: 2,
  maxFileBytes: 1_000,
  acceptedTypes: ['image/png'],
  assistantThumbs: true,
  prompts: true,
}

const png = (name: string) => new File(['x'], name, { type: 'image/png' })

beforeEach(() => {
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: vi.fn(() => 'blob:preview'),
    revokeObjectURL: vi.fn(),
  })
  api.storeFeedbackFile.mockResolvedValue('up1')
  api.finalizeFeedbackUpload.mockImplementation((uploadId: string) =>
    Promise.resolve({
      id: `att-${uploadId}`,
      kind: 'image',
      name: 'x',
      size: 1,
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('useFeedbackUploads', () => {
  it('spends slots only on files that can upload', async () => {
    const { result } = renderHook(() => useFeedbackUploads(CONFIG, []))
    act(() => result.current.add([png('a.png')]))
    // One slot left: the unsupported file mustn't take it from the screenshot.
    act(() =>
      result.current.add([
        new File(['x'], 'notes.exe', { type: 'application/x-msdownload' }),
        png('b.png'),
      ]),
    )
    await waitFor(() => expect(result.current.attachments).toHaveLength(2))
    expect(result.current.tiles.map((t) => t.name)).toEqual([
      'a.png',
      'notes.exe',
      'b.png',
    ])
    expect(result.current.full).toBe(false)

    act(() => result.current.add([png('c.png')]))
    expect(result.current.full).toBe(true)
    expect(result.current.tiles).toHaveLength(3)
  })

  it('retries a failed finalize without sending the bytes again', async () => {
    api.finalizeFeedbackUpload.mockRejectedValueOnce(
      new ApiError(503, 'down', 'processing_unavailable'),
    )
    const { result } = renderHook(() => useFeedbackUploads(CONFIG, []))
    act(() => result.current.add([png('a.png')]))
    await waitFor(() =>
      expect(result.current.tiles[0].problem).toBe('processing'),
    )

    act(() => result.current.retry(result.current.tiles[0].key))
    await waitFor(() => expect(result.current.attachments).toHaveLength(1))
    expect(api.storeFeedbackFile).toHaveBeenCalledTimes(1)
    expect(api.finalizeFeedbackUpload).toHaveBeenLastCalledWith('up1')
  })

  it('releases a removed image’s preview', async () => {
    const { result } = renderHook(() => useFeedbackUploads(CONFIG, []))
    act(() => result.current.add([png('a.png')]))
    act(() => result.current.remove(result.current.tiles[0].key))
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
    expect(result.current.tiles).toHaveLength(0)
  })
})
