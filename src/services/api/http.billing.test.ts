import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setActiveWorkspaceId } from '@/lib/activeWorkspace'
import { apiVoid } from './http'

const handleBillingRequired = vi.hoisted(() => vi.fn())
vi.mock('@/lib/billingGate', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/billingGate')>()),
  handleBillingRequired,
}))

beforeEach(() => {
  handleBillingRequired.mockClear()
  setActiveWorkspaceId('ws-b')
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({ error: 'No plan', code: 'billing_required' }),
          { status: 402, headers: { 'Content-Type': 'application/json' } },
        ),
    ),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  setActiveWorkspaceId(null)
})

const refused = (workspaceId?: string) =>
  expect(
    apiVoid('/api/uploads', 'no', { method: 'POST', workspaceId }),
  ).rejects.toThrow()

it.each([undefined, 'ws-b'])(
  'goes to the plans when the workspace on screen has none (%s)',
  async (workspaceId) => {
    await refused(workspaceId)
    expect(handleBillingRequired).toHaveBeenCalledOnce()
  },
)

it('stays put when it is another workspace that has none', async () => {
  await refused('ws-a')
  expect(handleBillingRequired).not.toHaveBeenCalled()
})
