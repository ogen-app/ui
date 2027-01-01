import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Post, PostStatus } from '@/types/posts'
import { waitForCancel } from './waitForCancel'

const reads = vi.hoisted(() => ({
  statuses: [] as string[],
  workspaces: [] as (string | undefined)[],
}))
vi.mock('@/services/api/posts', () => ({
  getPost: async (id: string, workspaceId?: string) => {
    reads.workspaces.push(workspaceId)
    return { id, status: reads.statuses.shift() ?? 'scheduled' } as Post
  },
}))

describe('waitForCancel', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const settle = async (wait: Promise<Post | 'timeout'>) => {
    await vi.runAllTimersAsync()
    return wait
  }

  it('resolves with the post once the worker moves it out of scheduled', async () => {
    reads.statuses = ['scheduled', 'scheduled', 'draft']
    reads.workspaces = []
    const post = await settle(waitForCancel('p1', 'ws-a'))
    expect(post).toMatchObject({ id: 'p1', status: 'draft' })
    // In the workspace the cancel was sent in, whatever the tab does meanwhile.
    expect(reads.workspaces).toEqual(['ws-a', 'ws-a', 'ws-a'])
  })

  it('resolves with whatever it landed in when the race was lost', async () => {
    reads.statuses = ['published' satisfies PostStatus]
    expect(await settle(waitForCancel('p1', 'ws-a'))).toMatchObject({
      status: 'published',
    })
  })

  it('times out while it stays scheduled', async () => {
    reads.statuses = []
    expect(await settle(waitForCancel('p1', 'ws-a'))).toBe('timeout')
  })
})
