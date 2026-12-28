import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSetting, putSetting } from '@/services/api/settings'
import { useAuthStore } from '@/stores/authStore'
import type { User } from '@/types/user'
import {
  parseReleaseSeen,
  useMarkReleaseSeen,
  useWhatsNew,
} from './useWhatsNew'

/**
 * The dot on Help (CON-652): on until the reader opens the newest release,
 * and kept off on every device by a personal setting.
 */

vi.mock('@/services/api/settings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/settings')>()),
  getSetting: vi.fn(),
  putSetting: vi.fn(async () => {}),
}))

vi.mock('@/services/help', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/help')>()),
  fetchLatestRelease: vi.fn(async () => ({
    number: 8,
    date: '2026-12-21',
    title: 'Telegram, Pinterest and a language for every campaign',
    shortTitle: 'Telegram and Pinterest',
  })),
}))

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

/** Both hooks over one cache, as the bar and the panel share it. */
const renderWhatsNew = () =>
  renderHook(
    () => ({
      ...useWhatsNew({ enabled: true }),
      markSeen: useMarkReleaseSeen(),
    }),
    { wrapper },
  )

beforeEach(() => {
  vi.mocked(getSetting).mockReset()
  vi.mocked(putSetting).mockClear()
  useAuthStore.setState({ user: { id: 'u1' } as User })
})

describe('useWhatsNew', () => {
  it('shows the dot to a reader who has opened nothing yet', async () => {
    vi.mocked(getSetting).mockResolvedValue(null)
    const { result } = renderWhatsNew()
    await waitFor(() => expect(result.current.unread).toBe(true))
    expect(result.current.latest?.number).toBe(8)
    expect(getSetting).toHaveBeenCalledWith('whatsNew.u1')
  })

  it('shows no dot once the newest release has been opened', async () => {
    vi.mocked(getSetting).mockResolvedValue('8')
    const { result } = renderWhatsNew()
    await waitFor(() => expect(result.current.latest).not.toBeNull())
    expect(result.current.unread).toBe(false)
  })

  it('shows the dot again when a newer release ships', async () => {
    vi.mocked(getSetting).mockResolvedValue('7')
    const { result } = renderWhatsNew()
    await waitFor(() => expect(result.current.unread).toBe(true))
  })

  it('shows no dot when the setting cannot be read', async () => {
    vi.mocked(getSetting).mockRejectedValue(new Error('offline'))
    const { result } = renderWhatsNew()
    await waitFor(() => expect(result.current.latest).not.toBeNull())
    expect(result.current.unread).toBe(false)
  })

  it('clears the dot and stores the release for the next device', async () => {
    vi.mocked(getSetting).mockResolvedValue('7')
    const { result } = renderWhatsNew()
    await waitFor(() => expect(result.current.unread).toBe(true))

    await act(() => result.current.markSeen(8))
    // The cache tells its observers on the next tick.
    await waitFor(() => expect(result.current.unread).toBe(false))
    expect(putSetting).toHaveBeenCalledWith('whatsNew.u1', '8')
  })

  it('never moves back to an older release', async () => {
    vi.mocked(getSetting).mockResolvedValue('8')
    const { result } = renderWhatsNew()
    // Opened from a link before the stored number had even been read.
    await act(() => result.current.markSeen(7))
    expect(putSetting).not.toHaveBeenCalled()
    expect(result.current.unread).toBe(false)
  })
})

describe('parseReleaseSeen', () => {
  it('reads a release number and nothing else', () => {
    expect(parseReleaseSeen('8')).toBe(8)
    expect(parseReleaseSeen(null)).toBeNull()
    expect(parseReleaseSeen('')).toBeNull()
    expect(parseReleaseSeen('0')).toBeNull()
    expect(parseReleaseSeen('8.5')).toBeNull()
    expect(parseReleaseSeen('eight')).toBeNull()
  })
})
