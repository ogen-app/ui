import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { i18next, loadLocaleResources } from '@/i18n'
import { moveQuestionFor } from '@/lib/pieceMove'
import { registerOpenPostEdit } from '@/lib/openPostEdits'
import { postKey } from '@/hooks/usePost'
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
  act(() => {
    useCalendarMoveStore.getState().dismiss()
    useCalendarMoveStore.getState().setDrawn(0)
  })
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
function ask(
  adaptations: PieceMember[],
  to = new Date(2026, 11, 16, 9),
  {
    from = new Date(2026, 11, 15, 9),
    status = 'ready_for_publish' as PostStatus,
  } = {},
) {
  const original = {
    id: 'li',
    campaign_id: 'c1',
    platform_id: 'li',
    status,
    piece: {
      id: 'pc1',
      original_post_id: 'li',
      is_original: true,
      size: adaptations.length + 1,
      ready: 0,
      members: [member('li', 'ready_for_publish', 15), ...adaptations],
    },
  } as Post
  const question = moveQuestionFor(original, from, to)!
  act(() => useCalendarMoveStore.getState().ask(question))
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MoveQuestionSlot />
    </QueryClientProvider>,
  )
}

const toasts = () => useToastStore.getState().toasts.map((t) => t.title)

describe('the move bar', () => {
  it('asks how far, and says the lines show where they would land', () => {
    setup()
    // The grid draws two of them.
    act(() => useCalendarMoveStore.getState().setDrawn(2))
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
      screen.getByRole('button', { name: /^Move all 2/ }),
    ).toBeInTheDocument()
  })

  it('promises no dashed lines the grid does not draw', () => {
    // Review on #375: a busy month cell shows its density instead.
    setup()
    ask([member('x', 'draft')])
    expect(screen.getByText('Each keeps its time.')).toBeInTheDocument()
    expect(screen.queryByText(/dashed lines/)).toBeNull()
  })

  it('says which way when the original went back', () => {
    setup()
    ask([member('x', 'draft')], new Date(2026, 11, 12, 9))
    expect(
      screen.getByText(/Move its adaptation 3 days earlier too\?$/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /^Move it too/ }),
    ).toBeInTheDocument()
  })

  it('closes on Esc, before anything else on the calendar', () => {
    setup()
    ask([member('x', 'draft')])
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(useCalendarMoveStore.getState().question).toBeNull()
    expect(shiftPiece).not.toHaveBeenCalled()
  })

  it('says one day without a number', () => {
    setup()
    ask([member('x', 'draft')])
    expect(
      screen.getByText(/^Moved to .+\. Move its adaptation a day later too\?$/),
    ).toBeInTheDocument()
  })

  it('answers yes on Enter, once, even from a card on the calendar (CON-672)', async () => {
    shiftPiece.mockResolvedValue({ moved: ['x'], skipped: [] })
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={qc}>
        <a href="#card" data-list-row="">
          card
        </a>
        <MoveQuestionSlot />
      </QueryClientProvider>,
    )
    ask([member('x', 'draft')])
    const move = screen.getByRole('button', { name: /^Move it too/ })
    expect(move.querySelector('kbd')).toHaveTextContent('↵')
    const card = screen.getByText('card')
    card.focus()
    const enter = fireEvent.keyDown(card, { key: 'Enter' })
    // Taken by the bar, so the card's link does not open.
    expect(enter).toBe(false)
    await waitFor(() =>
      expect(useCalendarMoveStore.getState().question).toBeNull(),
    )
    expect(shiftPiece).toHaveBeenCalledTimes(1)
    // With the bar gone Enter is the card's again.
    expect(fireEvent.keyDown(card, { key: 'Enter' })).toBe(true)
    expect(shiftPiece).toHaveBeenCalledTimes(1)
  })

  it('keeps Enter while the move runs, so a second one opens no card', async () => {
    // Review on #381: the shift is slow; the bar is still open.
    shiftPiece.mockReturnValue(new Promise(() => {}))
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={qc}>
        <a href="#card" data-list-row="">
          card
        </a>
        <MoveQuestionSlot />
      </QueryClientProvider>,
    )
    ask([member('x', 'draft')])
    const card = screen.getByText('card')
    card.focus()
    expect(fireEvent.keyDown(card, { key: 'Enter' })).toBe(false)
    expect(fireEvent.keyDown(card, { key: 'Enter' })).toBe(false)
    await waitFor(() => expect(shiftPiece).toHaveBeenCalledTimes(1))
    // A third, once the bar shows the move under way, is still the bar's.
    expect(fireEvent.keyDown(card, { key: 'Enter' })).toBe(false)
    expect(shiftPiece).toHaveBeenCalledTimes(1)
  })

  it('leaves Enter in the peek to the peek, and on any other control', () => {
    // Review on #381: the peek can be open over the calendar with the bar.
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={qc}>
        <div role="dialog">
          <a href="#peek-row" data-peek-row="x">
            peek row
          </a>
        </div>
        <button type="button">Today</button>
        <MoveQuestionSlot />
      </QueryClientProvider>,
    )
    ask([member('x', 'draft')])
    const row = screen.getByText('peek row')
    row.focus()
    expect(fireEvent.keyDown(row, { key: 'Enter' })).toBe(true)
    const today = screen.getByRole('button', { name: 'Today' })
    today.focus()
    expect(fireEvent.keyDown(today, { key: 'Enter' })).toBe(true)
    expect(shiftPiece).not.toHaveBeenCalled()
    expect(useCalendarMoveStore.getState().question).not.toBeNull()
  })

  it('answers Enter with nothing focused', async () => {
    shiftPiece.mockResolvedValue({ moved: ['x'], skipped: [] })
    setup()
    ask([member('x', 'draft')])
    ;(document.activeElement as HTMLElement | null)?.blur()
    expect(fireEvent.keyDown(document.body, { key: 'Enter' })).toBe(false)
    await waitFor(() => expect(shiftPiece).toHaveBeenCalledTimes(1))
  })

  it('leaves Enter on its own buttons to them', () => {
    setup()
    ask([member('x', 'draft')])
    const only = screen.getByRole('button', { name: /^Only this post/ })
    only.focus()
    expect(fireEvent.keyDown(only, { key: 'Enter' })).toBe(true)
    expect(shiftPiece).not.toHaveBeenCalled()
  })

  it('moves the rest in one request, and words the toast from the answer', async () => {
    shiftPiece.mockResolvedValue({
      moved: ['fb'],
      skipped: [{ post_id: 'x', reason: 'scheduled' }],
    })
    setup()
    ask([member('fb', 'draft'), member('x', 'draft')])
    fireEvent.click(screen.getByRole('button', { name: /^Move all 2/ }))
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

describe('a move under way', () => {
  it('leaves a question asked meanwhile open', async () => {
    // Review on #375: a drag made while the request ran asks again.
    let answer!: (r: unknown) => void
    shiftPiece.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    setup()
    ask([member('x', 'draft')])
    fireEvent.click(screen.getByRole('button', { name: /^Move it too/ }))
    ask([member('fb', 'draft'), member('x', 'draft')])
    const next = useCalendarMoveStore.getState().question
    await act(async () => answer({ moved: ['x'], skipped: [] }))
    expect(useCalendarMoveStore.getState().question).toBe(next)
  })
})

describe('an open editor', () => {
  it('takes the new date into an edit it holds unsaved', async () => {
    // Review on #375: its next autosave would otherwise put the old one back.
    shiftPiece.mockResolvedValue({ moved: ['x'], skipped: [] })
    const carry = vi.fn(() => true)
    const unregister = registerOpenPostEdit('x', carry)
    setup()
    ask([member('x', 'draft')])
    fireEvent.click(screen.getByRole('button', { name: /^Move it too/ }))
    await waitFor(() => expect(carry).toHaveBeenCalled())
    const old = new Date(2026, 11, 16, 10)
    const moved = new Date(2026, 11, 17, 10)
    expect(carry).toHaveBeenCalledWith(
      { scheduled_at: old.toISOString() },
      { scheduled_at: moved.toISOString() },
    )
    unregister()
  })

  it('moves the cached post an edit would start from, when none is held', async () => {
    // Typing after the move but before the refetch lands builds the edit
    // from the cache, so the cache takes the new date at once — in its own
    // spelling of the old one.
    shiftPiece.mockResolvedValue({ moved: ['x'], skipped: [] })
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const old = new Date(2026, 11, 16, 10)
    qc.setQueryData(postKey('x'), {
      id: 'x',
      scheduled_at: old.toISOString().replace('.000Z', 'Z'),
    })
    render(
      <QueryClientProvider client={qc}>
        <MoveQuestionSlot />
      </QueryClientProvider>,
    )
    ask([member('x', 'draft')])
    fireEvent.click(screen.getByRole('button', { name: /^Move it too/ }))
    await waitFor(() =>
      expect(qc.getQueryData<Post>(postKey('x'))?.scheduled_at).toBe(
        new Date(2026, 11, 17, 10).toISOString(),
      ),
    )
  })
})

describe('the move dialog', () => {
  const FRI = new Date(2026, 11, 11, 9)
  const MON = new Date(2026, 11, 14, 9)
  const sentence = () =>
    screen
      .getByRole('dialog', { name: 'Move the adaptations too?' })
      .querySelector('p')!.textContent

  it('names each post that stays, as the mockup does (3.1-C)', () => {
    setup()
    ask(
      [
        member('fb', 'published', 11),
        member('th', 'scheduled', 12),
        member('x', 'draft', 13),
        member('ig', 'scheduled_for_manual_publishing', 13),
      ],
      MON,
      { from: FRI, status: 'failed' },
    )
    expect(sentence()).toBe(
      'The LinkedIn original failed on Fri, Dec 11 and you moved it to Mon, 14. ' +
        'Facebook is already published and Threads is scheduled, so those two stay where they are; unschedule Threads to move it.',
    )
    // No second note under the rows.
    expect(screen.queryByText(/Auto-publish posts keep/)).toBeNull()
    expect(
      screen.getByText(/^Facebook, .+, Published, Stays$/),
    ).toBeInTheDocument()
    expect(screen.getByText(/^X, .+, Draft, 3 days later$/)).toBeInTheDocument()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Move 2 adaptations' }),
    )
  })

  it('draws Manual publish with an orange clock in its row', () => {
    setup()
    ask([
      member('fb', 'published', 11),
      member('ig', 'scheduled_for_manual_publishing'),
    ])
    const row = screen.getByText(/^Instagram, /).parentElement!
    expect(row.querySelector('svg.text-warning')).not.toBeNull()
    const fb = screen.getByText(/^Facebook, /).parentElement!
    expect(fb.querySelector('svg.text-warning')).toBeNull()
  })

  it('says where an original that had not failed came from', () => {
    setup()
    ask([member('fb', 'published', 11), member('x', 'draft')])
    expect(sentence()).toMatch(
      /^You moved the LinkedIn original from Tue, Dec 15 to Wed, 16\. Facebook is already published, so it stays where it is\.$/,
    )
  })

  it('keeps the month when the original moved into another one', () => {
    setup()
    ask(
      [member('fb', 'published', 11), member('x', 'draft')],
      new Date(2027, 0, 4, 9),
    )
    expect(sentence()).toContain('from Tue, Dec 15 to Mon, Jan 4.')
  })

  it('names several published posts', () => {
    setup()
    ask([
      member('fb', 'published', 11),
      member('th', 'published', 12),
      member('ig', 'published', 12),
      member('x', 'draft'),
    ])
    expect(sentence()).toContain(
      'Facebook, Threads, and Instagram are already published, so those 3 stay where they are.',
    )
  })

  it('names one scheduled post, and how to move it', () => {
    setup()
    ask([member('th', 'scheduled', 12), member('x', 'draft')])
    expect(sentence()).toContain(
      'Threads is scheduled, so it stays where it is; unschedule it to move it.',
    )
  })

  it('names several scheduled posts', () => {
    setup()
    ask([
      member('th', 'scheduled', 12),
      member('fb', 'scheduled', 12),
      member('x', 'draft'),
    ])
    expect(sentence()).toContain(
      'Threads and Facebook are scheduled, so those two stay where they are; unschedule them to move them.',
    )
  })

  it('names several of each when both stay', () => {
    setup()
    ask([
      member('fb', 'published', 11),
      member('ig', 'published', 11),
      member('th', 'scheduled', 12),
      member('li2', 'scheduled', 12),
      member('x', 'draft'),
    ])
    expect(sentence()).toContain(
      'Facebook and Instagram are already published and Threads and li2 are scheduled, so those 4 stay where they are; unschedule them to move them.',
    )
  })

  it('means only the original on its secondary button', () => {
    setup()
    ask([member('fb', 'published', 11), member('x', 'draft')])
    fireEvent.click(screen.getByRole('button', { name: 'Only the original' }))
    expect(useCalendarMoveStore.getState().question).toBeNull()
    expect(shiftPiece).not.toHaveBeenCalled()
  })
})

describe('in Ukrainian', () => {
  afterAll(async () => {
    await i18next.changeLanguage('en')
  })

  it('drops the number for exactly one, and keeps it for 21 (CON-672)', async () => {
    await loadLocaleResources('uk')
    await i18next.changeLanguage('uk')
    setup()
    ask([member('x', 'draft')])
    expect(
      screen.getByText(
        /^Перенесено на .+\. Перенести і адаптацію на день пізніше\?$/,
      ),
    ).toBeInTheDocument()
    act(() => useCalendarMoveStore.getState().dismiss())
    ask([member('x', 'draft')], new Date(2027, 0, 5, 9))
    expect(
      screen.getByText(/Перенести і адаптацію на 21 день пізніше\?$/),
    ).toBeInTheDocument()
  })
})

describe('the dialog in Ukrainian', () => {
  afterAll(async () => {
    await i18next.changeLanguage('en')
  })

  const sentence = () =>
    screen.getByRole('dialog').querySelector('p')!.textContent ?? ''

  it('says "this post" for exactly one, and keeps the number for 21 (review on #381)', async () => {
    await loadLocaleResources('uk')
    await i18next.changeLanguage('uk')
    setup()
    ask([member('fb', 'published', 11), member('x', 'draft')])
    expect(sentence()).toContain('тому цей допис лишається на місці.')
    act(() => useCalendarMoveStore.getState().dismiss())
    const many = Array.from({ length: 21 }, (_, i) =>
      member(`p${i + 1}`, 'published', 11),
    )
    ask([...many, member('x', 'draft')])
    expect(sentence()).toContain('тому ці 21 допис лишаються на місці.')
  })
})
