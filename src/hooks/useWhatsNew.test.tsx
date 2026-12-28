import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setActiveWorkspaceId } from '@/lib/activeWorkspace'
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
  setActiveWorkspaceId('ws-a')
  // An id that is the default workspace's membership, and an email that is
  // the reader in every workspace.
  useAuthStore.setState({
    user: { id: 'u1', email: 'Anna@Example.com' } as User,
  })
})

describe('useWhatsNew', () => {
  it('shows the dot to a reader who has opened nothing yet', async () => {
    vi.mocked(getSetting).mockResolvedValue(null)
    const { result } = renderWhatsNew()
    await waitFor(() => expect(result.current.unread).toBe(true))
    expect(result.current.latest?.number).toBe(8)
    // By email: `user.id` names the default workspace's membership, which
    // changes under this workspace's settings when the default does.
    expect(getSetting).toHaveBeenCalledWith('whatsNew.anna@example.com')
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
    expect(putSetting).toHaveBeenCalledWith('whatsNew.anna@example.com', '8')
  })

  it('never moves back to an older release', async () => {
    vi.mocked(getSetting).mockResolvedValue('8')
    const { result } = renderWhatsNew()
    // Opened from a link before the stored number had even been read.
    await act(() => result.current.markSeen(7))
    expect(putSetting).not.toHaveBeenCalled()
    expect(result.current.unread).toBe(false)
  })

  it('never moves back past a release opened on another device', async () => {
    vi.mocked(getSetting).mockResolvedValue('6')
    const { result } = renderWhatsNew()
    await waitFor(() => expect(result.current.unread).toBe(true))

    // Ogen 8 opened on the laptop; this tab still holds 6, then follows a
    // link to Ogen 7.
    vi.mocked(getSetting).mockResolvedValue('8')
    await act(() => result.current.markSeen(7))
    expect(putSetting).not.toHaveBeenCalled()
    await waitFor(() => expect(result.current.unread).toBe(false))
  })

  it('writes nothing when what is saved cannot be read', async () => {
    vi.mocked(getSetting).mockRejectedValue(new Error('offline'))
    const { result } = renderWhatsNew()
    await act(() => result.current.markSeen(8))
    expect(putSetting).not.toHaveBeenCalled()
  })

  it('writes nothing into a workspace switched to mid-read', async () => {
    let answer: (value: string | null) => void = () => {}
    vi.mocked(getSetting).mockReturnValue(
      new Promise((resolve) => (answer = resolve)),
    )
    const { result } = renderWhatsNew()
    const marking = result.current.markSeen(8)
    setActiveWorkspaceId('ws-b')
    answer('6')
    await act(() => marking)
    expect(putSetting).not.toHaveBeenCalled()
  })

  it('keeps the newer of two opens that overlap', async () => {
    vi.mocked(getSetting).mockResolvedValue('6')
    const { result } = renderWhatsNew()
    await waitFor(() => expect(result.current.unread).toBe(true))

    await act(() =>
      Promise.all([result.current.markSeen(8), result.current.markSeen(7)]),
    )
    expect(putSetting).toHaveBeenCalledTimes(1)
    expect(putSetting).toHaveBeenCalledWith('whatsNew.anna@example.com', '8')
    await waitFor(() => expect(result.current.unread).toBe(false))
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
