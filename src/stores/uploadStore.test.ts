import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { setActiveWorkspaceId } from '@/lib/activeWorkspace'
import { campaignKey } from '@/hooks/useCampaigns'
import { postKey } from '@/hooks/usePost'
import { detachFromPost } from '@/lib/postSources'
import { queryClient } from '@/lib/queryClient'
import { uploadAssetFile, type UploadResult } from '@/services/api/uploads'
import type { User } from '@/types/user'
import { useAuthStore } from './authStore'
import { useUploadStore, useWorkspaceUploads } from './uploadStore'

vi.mock('@/services/api/uploads', () => ({
  uploadAssetFile: vi.fn(),
  uploadAudioFile: vi.fn(),
}))

const pdf = () => new File(['%PDF'], 'brief.pdf', { type: 'application/pdf' })

/** Every request the follow-up writes made: what, and in which workspace. */
const requests = () =>
  vi.mocked(fetch).mock.calls.map(([url, init]) => ({
    call: `${init?.method} ${String(url)}`,
    workspace: (init?.headers as Record<string, string>)['X-Workspace-Id'],
  }))

let finish: (result: UploadResult) => void

beforeEach(() => {
  vi.mocked(uploadAssetFile)
    .mockReset()
    .mockImplementation(() => new Promise((resolve) => (finish = resolve)))
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (url: string) =>
        new Response(
          JSON.stringify(
            url.includes('/posts/')
              ? { id: 'p1', used_asset_ids: ['a1'], used_assets: [] }
              : { id: 'c1', use_assets: true, asset_ids: ['a0'] },
          ),
        ),
    ),
  )
  setActiveWorkspaceId('ws-a')
})

afterEach(() => {
  vi.unstubAllGlobals()
  useUploadStore.setState({ items: [] })
  queryClient.clear()
  setActiveWorkspaceId(null)
})

/** Starts an upload onto a campaign's post in `ws-a`, and finishes it. */
async function uploadThen(between: () => void) {
  useUploadStore.getState().enqueue([pdf()], {
    campaignId: 'c1',
    postId: 'p1',
  })
  between()
  finish({ filename: 'brief.pdf', status: 'created', asset_id: 'a1' })
  await vi.waitFor(() =>
    expect(requests().map((r) => r.call)).toEqual(
      expect.arrayContaining([
        'POST /api/campaigns/c1/assets',
        'POST /api/posts/p1/assets',
      ]),
    ),
  )
  // Whatever the answers do to the cache has been done.
  await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('an upload that outlives a workspace switch', () => {
  it('attaches the file in the workspace it was dropped in', async () => {
    await uploadThen(() => setActiveWorkspaceId('ws-b'))
    expect(new Set(requests().map((r) => r.workspace))).toEqual(
      new Set(['ws-a']),
    )
  })

  it('leaves the new workspace’s cache alone', async () => {
    await uploadThen(() => setActiveWorkspaceId('ws-b'))
    expect(queryClient.getQueryData(campaignKey('c1'))).toBeUndefined()
    expect(queryClient.getQueryData(postKey('p1'))).toBeUndefined()
  })

  it('leaves the cache alone while a login has the tab in no workspace', async () => {
    await uploadThen(() => setActiveWorkspaceId(null))
    expect(queryClient.getQueryData(campaignKey('c1'))).toBeUndefined()
    expect(queryClient.getQueryData(postKey('p1'))).toBeUndefined()
  })

  it('shows on the open post in a tab that never had a pin', async () => {
    setActiveWorkspaceId(null)
    useAuthStore.setState({ user: { tenant: { id: 'ws-home' } } as User })
    queryClient.setQueryData(postKey('p1'), { id: 'p1', used_asset_ids: [] })
    queryClient.setQueryData(campaignKey('c1'), { id: 'c1', asset_ids: [] })
    await uploadThen(() => {})
    await vi.waitFor(() =>
      expect(queryClient.getQueryData(postKey('p1'))).toMatchObject({
        used_asset_ids: ['a1'],
      }),
    )
    expect(queryClient.getQueryState(campaignKey('c1'))?.isInvalidated).toBe(
      true,
    )
    useAuthStore.setState({ user: null })
  })

  it('lands in the cache when the tab stayed put', async () => {
    queryClient.setQueryData(postKey('p1'), { id: 'p1', used_asset_ids: [] })
    await uploadThen(() => {})
    expect(queryClient.getQueryData(campaignKey('c1'))).toBeDefined()
    expect(queryClient.getQueryData(postKey('p1'))).toMatchObject({
      used_asset_ids: ['a1'],
    })
  })

  it('doesn’t put a post back once the cache has been emptied', async () => {
    let land = (_answer: Response) => {}
    vi.mocked(fetch).mockImplementationOnce(
      () => new Promise((resolve) => (land = resolve)),
    )
    queryClient.setQueryData(postKey('p1'), {
      id: 'p1',
      used_asset_ids: ['a1'],
    })
    const detached = detachFromPost('p1', 'a1')
    queryClient.clear()
    land(new Response(JSON.stringify({ id: 'p1', used_asset_ids: [] })))
    await detached
    expect(queryClient.getQueryData(postKey('p1'))).toBeUndefined()
  })

  it('is listed only in its own workspace, and still there on the way back', () => {
    const { result } = renderHook(() => useWorkspaceUploads())
    act(() =>
      useUploadStore
        .getState()
        .enqueue([pdf()], { campaignId: null, postId: null }),
    )
    expect(result.current).toHaveLength(1)

    act(() => setActiveWorkspaceId('ws-b'))
    expect(result.current).toHaveLength(0)

    act(() => setActiveWorkspaceId('ws-a'))
    expect(result.current).toHaveLength(1)
  })

  it('stays with the account’s default when the tab had no pin', async () => {
    setActiveWorkspaceId(null)
    useAuthStore.setState({ user: { tenant: { id: 'ws-home' } } as User })
    const { result } = renderHook(() => useWorkspaceUploads())
    // Refused before it was sent: listed here, so it can be cleared here.
    act(() =>
      useUploadStore
        .getState()
        .enqueue([new File([''], 'x.exe')], { campaignId: null, postId: null }),
    )
    expect(result.current).toHaveLength(1)
    act(() => useUploadStore.getState().clearFinished())
    expect(result.current).toHaveLength(0)

    await act(() => uploadThen(() => setActiveWorkspaceId('ws-b')))
    expect(new Set(requests().map((r) => r.workspace))).toEqual(
      new Set(['ws-home']),
    )
    expect(result.current).toHaveLength(0)
    useAuthStore.setState({ user: null })
  })

  it('is not cleared from another workspace', () => {
    const { enqueue } = useUploadStore.getState()
    // Refused before it was sent, so it is finished at once.
    enqueue([new File([''], 'x.exe')], { campaignId: null, postId: null })
    setActiveWorkspaceId('ws-b')
    useUploadStore.getState().clearFinished()
    expect(useUploadStore.getState().items).toHaveLength(1)
  })
})
