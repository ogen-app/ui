import type { ReactNode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { i18next } from '@/i18n'
import { queryClient } from '@/lib/queryClient'
import { createBillingPortalLink } from '@/services/api/billing'
import { ApiError } from '@/services/api/errors'
import { useToastStore } from '@/stores/toastStore'
import { useOpenBillingPortal } from './useBilling'

vi.mock('@/services/api/billing', () => ({
  createBillingPortalLink: vi.fn(),
  getBilling: vi.fn(),
}))

// The app's own client: its mutation cache toasts whatever doesn't opt out.
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
)

beforeEach(() => useToastStore.setState({ toasts: [] }))

it('says once that the portal could not be opened, and closes its tab', async () => {
  const tab = { close: vi.fn(), opener: window }
  vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
  vi.mocked(createBillingPortalLink).mockRejectedValue(
    new ApiError(500, 'provider timed out'),
  )

  const { result } = renderHook(() => useOpenBillingPortal(), { wrapper })
  await act(() => result.current.open())

  expect(tab.close).toHaveBeenCalled()
  expect(useToastStore.getState().toasts.map((t) => t.title)).toEqual([
    i18next.t('tiers.portalFailed'),
  ])
})
