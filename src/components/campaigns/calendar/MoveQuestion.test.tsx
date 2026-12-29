import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { moveQuestionFor } from '@/lib/pieceMove'
import { useCalendarMoveStore } from '@/stores/calendarMoveStore'
import { useToastStore } from '@/stores/toastStore'
import type { PieceMember, Post, PostStatus } from '@/types/posts'
import { MoveQuestionSlot } from './MoveQuestion'

vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({
    resolve: (id: string) => ({
      name:
        {
          li: 'LinkedIn',
          fb: 'Facebook',
          th: 'Threads',
          x: 'X',
          ig: 'Instagram',
        }[id] ?? id,
      icon: () => null,
      color: 'currentColor',
      postTypes: [],
    }),
    account: () => undefined,
  }),
}))
const shiftPiece = vi.hoisted(() => vi.fn())
vi.mock('@/services/api/posts', async (original) => ({
  ...(await original<typeof import('@/services/api/posts')>()),
  shiftPiece,
}))

afterEach(() => {
  act(() => useCalendarMoveStore.getState().dismiss())
  useToastStore.setState({ toasts: [] })
  shiftPiece.mockReset()
})

const member = (id: string, status: PostStatus, day = 16): PieceMember => ({
  post_id: id,
  platform_id: id,
  social_account_id: '',
  post_type: 'text-post',
  status,
  scheduled_at: new Date(2026, 11, day, 10).toISOString(),
})

/** LinkedIn dragged from Tue 15 to `to`, its adaptations as given. */
function ask(adaptations: PieceMember[], to = new Date(2026, 11, 16, 9)) {
  const original = {
    id: 'li',
    campaign_id: 'c1',
    platform_id: 'li',
    piece: {
      id: 'pc1',
      original_post_id: 'li',
      is_original: true,
      size: adaptations.length + 1,
      ready: 0,
      members: [member('li', 'ready_for_publish', 15), ...adaptations],
    },
  } as Post
  const question = moveQuestionFor(original, new Date(2026, 11, 15, 9), to)!
  act(() => useCalendarMoveStore.getState().ask(question))
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MoveQuestionSlot onScreen={() => true} />
    </QueryClientProvider>,
  )
}

const toasts = () => useToastStore.getState().toasts.map((t) => t.title)

describe('the move bar', () => {
  it('asks how far, and says the lines show where they would land', () => {
    setup()
    ask([member('fb', 'draft'), member('x', 'failed', 17)])
    expect(
      screen.getByText(
        /^Moved to .+\. Move its 2 adaptations a day later too\?$/,
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Each keeps its time\. The dashed lines show/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Move all 2' }),
    ).toBeInTheDocument()
  })

  it('says which way when the original went back', () => {
    setup()
    ask([member('x', 'draft')], new Date(2026, 11, 12, 9))
    expect(
      screen.getByText(/Move its adaptation 3 days earlier too\?$/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Move it too' }),
    ).toBeInTheDocument()
  })

  it('closes on Esc, before anything else on the calendar', () => {
    setup()
    ask([member('x', 'draft')])
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(useCalendarMoveStore.getState().question).toBeNull()
    expect(shiftPiece).not.toHaveBeenCalled()
  })

  it('moves the rest in one request, and words the toast from the answer', async () => {
    shiftPiece.mockResolvedValue({
      moved: ['fb'],
      skipped: [{ post_id: 'x', reason: 'scheduled' }],
    })
    setup()
    ask([member('fb', 'draft'), member('x', 'draft')])
    fireEvent.click(screen.getByRole('button', { name: 'Move all 2' }))
    await waitFor(() =>
      expect(useCalendarMoveStore.getState().question).toBeNull(),
    )
    expect(shiftPiece).toHaveBeenCalledWith('pc1', {
      days: 1,
      except_post_id: 'li',
      tz: expect.any(String),
    })
    // A teammate scheduled X meanwhile: the server's answer is the truth.
    expect(toasts()).toContain('Moved 1 adaptation · 1 already scheduled')
  })
})

describe('the move dialog', () => {
  it('lists who moves and who stays, and starts on the move', () => {
    setup()
    ask([
      member('fb', 'published', 11),
      member('th', 'scheduled', 12),
      member('x', 'draft', 14),
    ])
    const dialog = screen.getByRole('dialog', {
      name: 'Move the adaptations too?',
    })
    expect(dialog).toHaveTextContent('You moved the LinkedIn original to')
    expect(dialog).toHaveTextContent(
      '2 of its adaptations can’t move and stay where they are.',
    )
    expect(dialog).toHaveTextContent(
      'Auto-publish posts keep their time until you unschedule them.',
    )
    expect(
      screen.getByText(/^Facebook, .+, Published, Stays$/),
    ).toBeInTheDocument()
    expect(screen.getByText(/^X, .+, Draft, a day later$/)).toBeInTheDocument()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Move 1 adaptation' }),
    )
  })

  it('leaves out the Auto-publish note when nothing staying is scheduled', () => {
    setup()
    ask([member('fb', 'published', 11), member('x', 'draft')])
    expect(screen.queryByText(/Auto-publish posts keep/)).toBeNull()
  })

  it('means only the original on its secondary button', () => {
    setup()
    ask([member('fb', 'published', 11), member('x', 'draft')])
    fireEvent.click(screen.getByRole('button', { name: 'Only the original' }))
    expect(useCalendarMoveStore.getState().question).toBeNull()
    expect(shiftPiece).not.toHaveBeenCalled()
  })
})
