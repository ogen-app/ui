import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/renderWithProviders'
import type { PlatformView } from '@/lib/platformDictionary'
import type { Post } from '@/types/posts'
import { AutoPublishControl } from './AutoPublishControl'

const workspace = vi.hoisted(() => ({ id: 'ws-a' }))
const toggle = vi.hoisted(() => vi.fn(async () => [] as string[]))
const success = vi.hoisted(() => vi.fn())

vi.mock('@/lib/activeWorkspace', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/activeWorkspace')>()),
  getActiveWorkspaceId: () => workspace.id,
}))
vi.mock('@/hooks/useAutoPublishAllowlist', () => ({
  useAutoPublishState: () => 'allowed',
  useToggleAutoPublish: () => ({ toggle, isPending: false }),
}))
// The tab moves to another workspace while the posts convert.
vi.mock('@/hooks/useConvertToManualPublish', () => ({
  useConvertToManualPublish: () => ({
    progress: null,
    convert: async (posts: Post[]) => {
      workspace.id = 'ws-b'
      return { done: posts.length, total: posts.length, failed: [] }
    },
  }),
}))
vi.mock('@/services/api/posts', () => ({
  listPosts: async () => [
    {
      id: 'p1',
      title: 'Queued',
      platform_id: 'li',
      status: 'scheduled',
      scheduled_at: '2999-01-01T09:00:00Z',
    },
  ],
}))
vi.mock('@/stores/toastStore', () => ({
  toast: { success, error: vi.fn() },
}))

const view = {
  platform: { id: 'li' },
  info: { zernioId: 'linkedin', name: 'LinkedIn' },
} as unknown as PlatformView

describe('switching auto-publishing off over queued posts', () => {
  it('leaves the allowlist alone once the tab has left the workspace (CON-673 review)', async () => {
    await renderWithProviders(<AutoPublishControl view={view} />)
    fireEvent.click(screen.getByRole('button', { name: 'Disallow' }))
    fireEvent.click(
      await screen.findByRole('button', { name: 'Switch it to manual' }),
    )
    await waitFor(() => expect(success).toHaveBeenCalled())
    expect(toggle).not.toHaveBeenCalled()
    expect(success).toHaveBeenCalledWith('1 post moved to manual publishing', {
      description: expect.stringContaining('still on for LinkedIn'),
    })
  })
})
