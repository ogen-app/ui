import type { ReactNode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/queryClient'
import { recordAnnouncementClick } from '@/services/api/announcements'
import { ApiError } from '@/services/api/errors'
import { useToastStore } from '@/stores/toastStore'
import { useRecordAnnouncementClick } from './useAnnouncements'

vi.mock('@/services/api/announcements', () => ({
  dismissAnnouncement: vi.fn(),
  listAnnouncements: vi.fn(),
  recordAnnouncementClick: vi.fn(),
}))

// The app's own client: its mutation cache toasts whatever doesn't opt out.
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
)

beforeEach(() => useToastStore.setState({ toasts: [] }))

it('keeps a click that wasn’t counted to itself', async () => {
  vi.mocked(recordAnnouncementClick).mockRejectedValue(
    new ApiError(500, 'boom'),
  )
  const { result } = renderHook(() => useRecordAnnouncementClick(), { wrapper })
  await act(() => result.current.mutateAsync('An_1').catch(() => {}))
  expect(useToastStore.getState().toasts).toEqual([])
})
