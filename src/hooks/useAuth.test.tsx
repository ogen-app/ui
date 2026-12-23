import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { clearAllApplicationData } from '@/lib/cache-utils'
import { setActiveWorkspaceId } from '@/lib/activeWorkspace'
import { acceptInvitation } from '@/services/api/invitations'
import { useAssistantStore } from '@/stores/assistantStore'
import type { User } from '@/types/user'
import { useAcceptInvitation, useLogin } from './useAuth'

/**
 * The assistant's threads sit in a store that no cache reset reaches, so every
 * way of becoming somebody else, or of landing in another workspace without a
 * page load, has to drop them itself.
 */

vi.mock('@/services/api/sessions', () => ({
  login: vi.fn(async () => ({})),
  logout: vi.fn(),
  checkSession: vi.fn(async () => null),
  invalidateSession: vi.fn(),
}))
vi.mock('@/services/api/invitations', () => ({ acceptInvitation: vi.fn() }))

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      {children}
    </QueryClientProvider>
  )
}

const threads = () => Object.keys(useAssistantStore.getState().threads)

beforeEach(() => {
  setActiveWorkspaceId('ws-1')
  useAssistantStore.getState().reset()
  useAssistantStore.getState().openThread({ kind: 'workspace' }, 'Ogen', '')
  expect(threads()).toEqual(['workspace'])
})

describe('the assistant’s threads', () => {
  it('go when somebody signs in', async () => {
    const { result } = renderHook(() => useLogin(), { wrapper })
    await act(() =>
      result.current.mutateAsync({ email: 'b@acme.com', password: 'x' }),
    )
    expect(threads()).toEqual([])
  })

  it('go when an accepted invitation moves the tab', async () => {
    vi.mocked(acceptInvitation).mockResolvedValue({
      id: 'u1',
      tenant: { id: 'ws-2' },
    } as User)
    const { result } = renderHook(() => useAcceptInvitation('tok'), { wrapper })
    await act(() => result.current.mutateAsync(undefined))
    expect(threads()).toEqual([])
  })

  it('go at logout', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    await clearAllApplicationData()
    expect(threads()).toEqual([])
  })
})
