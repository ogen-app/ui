import { useEffect, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import type { Asset } from '@/types/content'

const api = vi.hoisted(() => ({
  getAsset: vi.fn(),
  updateAsset: vi.fn(),
  listAssetAnalyses: vi.fn(),
}))
vi.mock('@/services/api/content', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/content')>()),
  ...api,
}))
vi.mock('@/hooks/useCampaigns', () => ({
  useCampaign: () => ({ data: undefined }),
  useCampaigns: () => ({ data: [], isSuccess: true }),
}))
vi.mock('@/hooks/useWorkspaces', () => ({
  useWorkspaceMembers: () => ({ data: [] }),
}))
const download = vi.hoisted(() => vi.fn())
vi.mock('@/lib/downloadMarkdown', () => ({ downloadMarkdown: download }))

/*
 * jsdom lays nothing out, so BlockNote is stood in for by a textarea. What
 * matters here is kept: one editor per mount, filled once by the caller.
 */
type FakeEditor = { document: string[]; redraw: () => void }
vi.mock('@blocknote/react', () => ({
  useCreateBlockNote: () =>
    useState(() => ({
      document: [''],
      redraw: () => {},
      tryParseMarkdownToBlocks: (markdown: string) => [markdown],
      replaceBlocks(this: FakeEditor, _old: string[], next: string[]) {
        this.document = next
        this.redraw()
      },
      blocksToMarkdownLossy(this: FakeEditor) {
        return this.document.join('\n')
      },
    }))[0],
}))
vi.mock('@blocknote/mantine', () => ({
  BlockNoteView: function View({
    editor,
    onChange,
  }: {
    editor: FakeEditor
    onChange: () => void
  }) {
    const [, redraw] = useState(0)
    useEffect(() => {
      editor.redraw = () => redraw((n) => n + 1)
    }, [editor])
    return (
      <textarea
        aria-label="Body"
        value={editor.document.join('\n')}
        onChange={(event) => {
          editor.document = [event.target.value]
          editor.redraw()
          onChange()
        }}
      />
    )
  },
}))

const { Route: BankRoute } =
  await import('@/routes/_authenticated/assets/$assetId')
const { Route: CampaignRoute } =
  await import('@/routes/_authenticated/campaigns/$campaignId_/assets/$assetId')

const asset = (id: string, over: Partial<Asset> = {}): Asset => ({
  id,
  title: `Title ${id}`,
  content: `Body ${id}`,
  status: 'ready',
  type: null,
  alt_text: '',
  tag_ids: [],
  tags: [],
  created_by: 'u1',
  created_at: '2026-10-12T10:00:00Z',
  updated_at: '2026-10-12T10:00:00Z',
  ...over,
})

/**
 * The real routes in a memory router: what is tested is that moving between
 * two assets on one route starts the page afresh, which is the router's
 * behaviour as much as the component's.
 */
async function open(path: string, assets: Asset[]) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  // In the cache already, so no loader unmounts the page in between.
  for (const a of assets) queryClient.setQueryData(['assets', a.id], a)
  const root = createRootRoute()
  const authenticated = createRoute({
    getParentRoute: () => root,
    id: '/_authenticated',
  })
  const getParentRoute = () => authenticated
  // As `routeTree.gen.ts` mounts them.
  const children = [
    BankRoute.update({
      id: '/assets/$assetId',
      path: '/assets/$assetId',
      getParentRoute,
    } as never),
    CampaignRoute.update({
      id: '/campaigns/$campaignId_/assets/$assetId',
      path: '/campaigns/$campaignId/assets/$assetId',
      getParentRoute,
    } as never),
  ]
  const router = createRouter({
    routeTree: root.addChildren([
      authenticated.addChildren(children as never) as never,
    ]),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  await router.load()
  render(
    <QueryClientProvider client={queryClient}>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <RouterProvider router={router as any} />
    </QueryClientProvider>,
  )
  await screen.findByLabelText('Body')
  return { router, queryClient }
}

const body = () => screen.getByLabelText('Body')
const title = () => screen.getByRole('textbox', { name: 'Title' })
const type = (field: HTMLElement, value: string) =>
  fireEvent.change(field, { target: { value } })

beforeEach(() => {
  download.mockReset()
  api.updateAsset.mockReset().mockResolvedValue(undefined)
  api.listAssetAnalyses.mockReset().mockResolvedValue([])
  api.getAsset.mockReset().mockReturnValue(new Promise(() => {}))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('going from one asset to another', () => {
  it.each(['/assets', '/campaigns/c1/assets'])(
    'under %s, opens the second with its own text and saves the first’s to the first',
    async (base) => {
      const { router } = await open(`${base}/a`, [asset('a'), asset('b')])
      type(title(), 'Typed title')
      type(body(), 'Typed body')

      // Inside the debounce: leaving is what saves both.
      await act(() => router.navigate({ to: `${base}/b` } as never))
      await waitFor(() => expect(body()).toHaveValue('Body b'))
      expect(title()).toHaveValue('Title b')
      await waitFor(() =>
        expect(api.updateAsset).toHaveBeenLastCalledWith('a', {
          title: 'Typed title',
          content: 'Typed body',
        }),
      )
      expect(api.updateAsset.mock.calls.map(([id]) => id)).not.toContain('b')

      // And what is typed on the second carries nothing of the first.
      type(title(), 'Second title')
      await waitFor(() =>
        expect(api.updateAsset).toHaveBeenLastCalledWith('b', {
          title: 'Second title',
        }),
      )
    },
  )
})

describe('coming back before the save is in', () => {
  it.each(['/assets', '/campaigns/c1/assets'])(
    'under %s, opens on what was typed, and saves after the first save',
    async (base) => {
      const { router } = await open(`${base}/a`, [asset('a'), asset('b')])
      let land = () => {}
      api.updateAsset.mockImplementationOnce(
        () => new Promise<void>((resolve) => (land = resolve)),
      )
      type(body(), 'Typed body')
      await act(() => router.navigate({ to: `${base}/b` } as never))
      await waitFor(() => expect(body()).toHaveValue('Body b'))
      await act(() => router.navigate({ to: `${base}/a` } as never))
      await waitFor(() => expect(body()).toHaveValue('Typed body'))

      type(title(), 'New title')
      await waitFor(() => expect(title()).toHaveValue('New title'))
      await act(() => new Promise((resolve) => setTimeout(resolve, 700)))
      // The first is still out, so the second waits its turn.
      expect(api.updateAsset).toHaveBeenCalledTimes(1)
      await act(async () => land())
      await waitFor(() =>
        expect(api.updateAsset).toHaveBeenLastCalledWith('a', {
          title: 'New title',
        }),
      )
    },
  )
})

describe('downloading as Markdown', () => {
  const downloadNow = () => {
    fireEvent.keyDown(screen.getByRole('button', { name: 'More options' }), {
      key: 'Enter',
    })
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Download as Markdown' }),
    )
  }

  it('takes the body in the editor, before it is saved', async () => {
    await open('/assets/a', [asset('a')])
    vi.useFakeTimers()
    type(body(), 'Typed a moment ago')
    downloadNow()
    expect(api.updateAsset).not.toHaveBeenCalled()
    expect(download).toHaveBeenCalledWith('Title a', 'Typed a moment ago')
  })

  it('takes the new body once the page has been read again', async () => {
    const page = asset('a', { type: 'URL', source_url: 'https://example.com' })
    const { queryClient } = await open('/assets/a', [page])
    type(body(), 'Edited here')
    const answer = (over: Partial<Asset>) =>
      act(async () => {
        queryClient.setQueryData(['assets', 'a'], { ...page, ...over })
        // The cache tells its readers a tick later.
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
    await answer({ status: 'pending' })
    expect(screen.queryByLabelText('Body')).not.toBeInTheDocument()
    await answer({ content: 'Read again' })
    expect(body()).toHaveValue('Read again')

    downloadNow()
    expect(download).toHaveBeenCalledWith('Title a', 'Read again')
  })
})
