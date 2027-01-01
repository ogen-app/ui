import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Post } from '@/types/posts'
import { useBulkPostActions } from './useBulkPostActions'

/** Each delete waits on its own resolver, so the test settles them in any order. */
const deletes = vi.hoisted(() => ({
  pending: new Map<string, () => void>(),
}))
/** Each detach in the order it started, waiting on its own settler. */
const detaches = vi.hoisted(() => ({
  started: [] as string[],
  settle: new Map<string, (ok: boolean) => void>(),
  workspaces: [] as (string | undefined)[],
}))
/** What the status moves sent (CON-673); a post named in `refuse` fails. */
const moves = vi.hoisted(() => ({
  scheduled: [] as { id: string; scheduledAt: string }[],
  cancelled: [] as string[],
  updated: [] as { id: string; status: string }[],
  refuse: new Set<string>(),
}))
const workspace = vi.hoisted(() => ({ id: 'ws-a' }))
vi.mock('@/lib/activeWorkspace', () => ({
  getActiveWorkspaceId: () => workspace.id,
}))
vi.mock('@/hooks/usePosts', () => ({
  refreshAfterDelete: vi.fn(),
  useDeletePost: () => ({
    mutateAsync: (id: string) =>
      new Promise<void>((resolve) => deletes.pending.set(id, resolve)),
    // What TanStack reports: the latest call only — false once it is done.
    isPending: false,
  }),
  useUpdatePost: () => ({
    mutateAsync: async ({
      id,
      payload,
    }: {
      id: string
      payload: { status: string }
    }) => {
      moves.updated.push({ id, status: payload.status })
      if (moves.refuse.has(id)) throw new Error('refused')
    },
    isPending: false,
  }),
  useSchedulePost: () => ({
    mutateAsync: async (args: { id: string; scheduledAt: string }) => {
      moves.scheduled.push(args)
      if (moves.refuse.has(args.id)) throw new Error('refused')
    },
  }),
  useCancelToDraft: () => ({
    mutateAsync: async ({
      id,
      workspaceId,
    }: {
      id: string
      workspaceId?: string
    }) => {
      moves.cancelled.push(`${id}@${workspaceId}`)
      if (moves.refuse.has(id)) throw new Error('refused')
    },
  }),
  useDetachPost: () => ({
    mutateAsync: ({ id, workspaceId }: { id: string; workspaceId?: string }) =>
      new Promise<void>((resolve, reject) => {
        detaches.workspaces.push(workspaceId)
        detaches.started.push(id)
        detaches.settle.set(id, (ok) =>
          ok ? resolve() : reject(new Error('refused')),
        )
      }),
  }),
}))

function piece(id: string, isOriginal: boolean) {
  return {
    id,
    is_original: isOriginal,
    members: [],
  } as unknown as Post['piece']
}

describe('useBulkPostActions (CON-472)', () => {
  it('stays busy until every request of a sweep has settled, in any order', async () => {
    const client = new QueryClient()
    const { result } = renderHook(() => useBulkPostActions('c1', () => {}), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    })
    let sweep!: Promise<number>
    act(() => {
      sweep = result.current.deletePosts([
        { id: 'p1' } as Post,
        { id: 'p2' } as Post,
      ])
    })
    expect(result.current.busy).toBe(true)
    await act(async () => deletes.pending.get('p2')!())
    expect(result.current.busy).toBe(true)
    await act(async () => {
      deletes.pending.get('p1')!()
      await sweep
    })
    expect(result.current.busy).toBe(false)
  })
})

describe('Unlink’s sweep (CON-640)', () => {
  it('detaches one at a time within a message, messages side by side', async () => {
    const client = new QueryClient()
    const { result } = renderHook(() => useBulkPostActions('c1', () => {}), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    })
    const posts = [
      { id: 'a0', piece: piece('A', true) },
      { id: 'a1', piece: piece('A', false) },
      { id: 'b1', piece: piece('B', false) },
    ] as Post[]
    let sweep!: Promise<number>
    act(() => {
      sweep = result.current.unlinkPosts(posts)
    })
    // A's adaptation and B's post at once; A's original waits its turn.
    expect(detaches.started).toEqual(['a1', 'b1'])
    // The tab switches mid-run: what is still to go stays in the first.
    workspace.id = 'ws-b'
    await act(async () => detaches.settle.get('a1')!(true))
    expect(detaches.started).toEqual(['a1', 'b1', 'a0'])
    expect(detaches.workspaces).toEqual(['ws-a', 'ws-a', 'ws-a'])
    // A refusal is counted, and stops nothing else.
    await act(async () => {
      detaches.settle.get('b1')!(false)
      detaches.settle.get('a0')!(true)
      expect(await sweep).toBe(1)
    })
    expect(result.current.busy).toBe(false)
  })
})

describe('the status moves (CON-673)', () => {
  function render() {
    const client = new QueryClient()
    return renderHook(() => useBulkPostActions('c1', () => {}), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    }).result
  }
  const at = '2027-01-10T09:00:00Z'

  it('schedules each post at its own date, and counts the refusals', async () => {
    moves.refuse = new Set(['p2'])
    const result = render()
    let failed = -1
    await act(async () => {
      failed = await result.current.schedulePosts([
        { id: 'p1', status: 'draft', scheduled_at: at } as Post,
        {
          id: 'p2',
          status: 'ready_for_publish',
          scheduled_at: '2027-01-11T10:00:00Z',
        } as Post,
      ])
    })
    expect(moves.scheduled).toEqual([
      { id: 'p1', scheduledAt: at },
      { id: 'p2', scheduledAt: '2027-01-11T10:00:00Z' },
    ])
    expect(failed).toBe(1)
  })

  it('cancels a scheduled post to draft and PUTs the rest', async () => {
    moves.refuse = new Set()
    workspace.id = 'ws-a'
    const result = render()
    let failed = -1
    await act(async () => {
      failed = await result.current.moveToDraft([
        { id: 's1', status: 'scheduled', scheduled_at: at } as Post,
        { id: 'r1', status: 'ready_for_publish', scheduled_at: at } as Post,
      ])
    })
    expect(moves.cancelled).toEqual(['s1@ws-a'])
    expect(moves.updated).toEqual([{ id: 'r1', status: 'draft' }])
    expect(failed).toBe(0)
  })
})
