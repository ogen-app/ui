import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { StrictMode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Post } from '@/types/posts'
import { ApiError } from '@/services/api/errors'
import { BehindOriginalNotice } from './BehindOriginalNotice'

/**
 * An adaptation behind its original (CON-639): its states — behind,
 * scheduled, carried over, undone — and keeping it as it is.
 */

const api = vi.hoisted(() => ({
  carryOver: vi.fn(),
  keepAsIs: vi.fn(),
  originalDiff: vi.fn(),
  getPost: vi.fn(),
}))
vi.mock('@/services/api/posts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/api/posts')>()),
  ...api,
}))
const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }))
vi.mock('@/stores/toastStore', () => ({ toast: toasts }))
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({
    resolve: (id: string) =>
      id === 'linkedin' ? { name: 'LinkedIn' } : { name: 'X' },
  }),
}))

const adaptation = (extra: Partial<Post> = {}) =>
  ({
    id: 'x',
    campaign_id: 'c1',
    platform_id: 'twitter',
    content: 'the old thing',
    status: 'draft',
    behind_original: true,
    original_changed_at: '2026-12-12T10:00:00Z',
    adapted_from_version_id: 'v1',
    piece: {
      id: 'pc1',
      original_post_id: 'li',
      is_original: false,
      size: 2,
      ready: 0,
      members: [
        {
          post_id: 'li',
          platform_id: 'linkedin',
          social_account_id: '',
          post_type: 'text-post',
          status: 'scheduled',
          scheduled_at: null,
        },
      ],
    },
    ...extra,
  }) as unknown as Post

function show(post: Post) {
  const doc = { current: post }
  const changeDoc = vi.fn((fn: (p: Post) => void) => {
    const next = { ...doc.current }
    fn(next)
    doc.current = next
  })
  // The catch-up waits for its save until the test says it was sent.
  const queued = { current: false }
  const catchUp = vi.fn((v: string | null) => {
    queued.current = v !== null
  })
  const saveNow = vi.fn(async () => true)
  const onBusy = vi.fn()
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  // Under StrictMode, as the app mounts: effects run twice on mount.
  const ui = (p: Post) => (
    <StrictMode>
      <QueryClientProvider client={qc}>
        <BehindOriginalNotice
          post={p}
          campaignId="c1"
          changeDoc={changeDoc}
          saveNow={saveNow}
          catchUpOnNextSave={catchUp}
          catchUpQueued={() => queued.current}
          onBusy={onBusy}
        />
      </QueryClientProvider>
    </StrictMode>
  )
  const view = render(ui(post))
  return {
    doc,
    changeDoc,
    catchUp,
    queued,
    saveNow,
    onBusy,
    rerender: (p: Post) => view.rerender(ui(p)),
  }
}

describe('the behind-the-original notice (CON-639)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getPost.mockResolvedValue(adaptation())
    api.carryOver.mockResolvedValue({
      content: 'the new thing',
      from_version_id: 'v1',
      to_version_id: 'v2',
    })
  })

  it('says what changed, and when', () => {
    show(adaptation())
    expect(
      screen.getByText('The original changed after this was adapted'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /^The LinkedIn post was edited on .*12.*\. This one still says/,
      ),
    ).toBeInTheDocument()
  })

  it('only looks on a scheduled adaptation', () => {
    show(adaptation({ status: 'scheduled' }))
    expect(
      screen.getByText(
        'The original changed after this was scheduled. Unschedule it to carry the change over.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Carry the change over' }),
    ).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Show what changed' }),
    ).toBeInTheDocument()
  })

  it('is never on a post in step', () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <BehindOriginalNotice
          post={adaptation({ behind_original: false })}
          campaignId="c1"
          changeDoc={vi.fn()}
          saveNow={vi.fn()}
          catchUpOnNextSave={vi.fn()}
          catchUpQueued={() => false}
        />
      </QueryClientProvider>,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('carries the change over as an unsaved edit, the next save catching up', async () => {
    const s = show(adaptation())
    fireEvent.click(
      screen.getByRole('button', { name: 'Carry the change over' }),
    )
    expect(
      await screen.findByText('Carried over. Check it reads right.'),
    ).toBeInTheDocument()
    expect(s.saveNow).toHaveBeenCalled()
    expect(s.doc.current.content).toBe('the new thing')
    expect(s.catchUp).toHaveBeenLastCalledWith('v2')
  })

  it('undoes before the save by dropping the catch-up', async () => {
    const s = show(adaptation())
    fireEvent.click(
      screen.getByRole('button', { name: 'Carry the change over' }),
    )
    await screen.findByText('Carried over. Check it reads right.')
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(s.doc.current.content).toBe('the old thing')
    expect(s.catchUp).toHaveBeenLastCalledWith(null)
    // Behind again.
    expect(
      screen.getByRole('button', { name: 'Carry the change over' }),
    ).toBeInTheDocument()
  })

  it('undoes a sent catch-up by marking it behind again, answered or not', async () => {
    const s = show(adaptation())
    fireEvent.click(
      screen.getByRole('button', { name: 'Carry the change over' }),
    )
    await screen.findByText('Carried over. Check it reads right.')
    // The save took the catch-up and is still out: the read says behind.
    s.queued.current = false
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(s.catchUp).toHaveBeenLastCalledWith('v1')
  })

  it('holds the editor still while the proposal is written', async () => {
    let answer!: (v: unknown) => void
    api.carryOver.mockReturnValueOnce(new Promise((r) => (answer = r)))
    const s = show(adaptation())
    fireEvent.click(
      screen.getByRole('button', { name: 'Carry the change over' }),
    )
    await waitFor(() => expect(s.onBusy).toHaveBeenLastCalledWith(true))
    await act(async () =>
      answer({
        content: 'the new thing',
        from_version_id: 'v1',
        to_version_id: 'v2',
      }),
    )
    await waitFor(() => expect(s.onBusy).toHaveBeenLastCalledWith(false))
  })

  it('drops a proposal that answers after the post was left', async () => {
    let answer!: (v: unknown) => void
    api.carryOver.mockReturnValueOnce(new Promise((r) => (answer = r)))
    const s = show(adaptation())
    fireEvent.click(
      screen.getByRole('button', { name: 'Carry the change over' }),
    )
    await waitFor(() => expect(api.carryOver).toHaveBeenCalled())
    cleanup()
    await act(async () =>
      answer({
        content: 'the new thing',
        from_version_id: 'v1',
        to_version_id: 'v2',
      }),
    )
    expect(s.changeDoc).not.toHaveBeenCalled()
    expect(s.catchUp).not.toHaveBeenCalled()
  })

  it('keeps it as it is, for good', async () => {
    api.keepAsIs.mockResolvedValue(adaptation({ behind_original: false }))
    show(adaptation())
    fireEvent.click(screen.getByRole('button', { name: 'Keep as it is' }))
    await waitFor(() =>
      expect(
        screen.queryByText('The original changed after this was adapted'),
      ).toBeNull(),
    )
    expect(api.keepAsIs).toHaveBeenCalledWith('x')
  })

  it('drops itself, unworded, when keep finds it in step already (CON-657)', async () => {
    api.keepAsIs.mockRejectedValueOnce(
      new ApiError(409, 'not behind', 'not_behind'),
    )
    show(adaptation())
    fireEvent.click(screen.getByRole('button', { name: 'Keep as it is' }))
    await waitFor(() =>
      expect(
        screen.queryByText('The original changed after this was adapted'),
      ).toBeNull(),
    )
    expect(toasts.error).not.toHaveBeenCalled()
  })
})
