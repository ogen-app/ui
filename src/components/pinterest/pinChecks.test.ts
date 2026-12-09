import { describe, expect, it, vi } from 'vitest'
import type { TFunction } from 'i18next'
import type { PostAttachmentWithValidation } from '@/types/attachments'
import type { Post } from '@/types/posts'
import {
  PIN_ADVICE,
  PIN_BLOCK,
  pinChecks,
  type PinCheckInput,
} from './pinChecks'
import { spacedDate } from './pinRules'

// Keys stand in for the words: the rows are what is under test, not the copy.
const t = ((key: string) => key) as unknown as TFunction

const post = (over: Partial<Post> = {}): Post =>
  ({
    id: 'p1',
    title: 'Lemon pasta',
    cta_url: '',
    status: 'draft',
    scheduled_at: null,
    published_at: null,
    platform_options: null,
    ...over,
  }) as Post

function input(over: Partial<PinCheckInput> = {}): PinCheckInput {
  return {
    post: post(),
    constraints: {
      max_content_chars: 800,
      max_title_chars: 100,
      requires_title: true,
      destination_link: true,
    },
    board: {
      id: 'b1',
      board: null,
      name: 'Recipes',
      source: 'account',
      missing: false,
      accountDefault: null,
    },
    boardPending: false,
    autoPublish: true,
    advice: [],
    attachments: [],
    keptShape: new Set(),
    spacedTo: null,
    locked: false,
    actions: {
      useLink: vi.fn(),
      pickBoard: vi.fn(),
      crop: vi.fn(),
      keepShape: vi.fn(),
      writeAltText: vi.fn(),
      addLink: vi.fn(),
      moveTo: vi.fn(),
    },
    ...over,
  }
}

const byId = (rows: ReturnType<typeof pinChecks>, id: string) =>
  rows.find((r) => r.id === id)

describe('pinChecks', () => {
  it('blocks a pin without a title', () => {
    const rows = pinChecks(t, input({ post: post({ title: ' ' }) }))
    expect(byId(rows, `${PIN_BLOCK}title`)?.status).toBe('fail')
  })

  it('blocks a short link and offers where it really goes', () => {
    const i = input({
      post: post({ cta_url: 'https://bit.ly/x' }),
      finalUrl: 'https://ogen.app/recipes/lemon',
    })
    const row = byId(pinChecks(t, i), `${PIN_BLOCK}link`)
    expect(row?.status).toBe('fail')
    row?.action?.run()
    expect(i.actions.useLink).toHaveBeenCalledWith(
      'https://ogen.app/recipes/lemon',
    )
  })

  it('asks for a board only on the auto-publish path', () => {
    const none = {
      id: null,
      board: null,
      name: '',
      source: null,
      missing: false,
      accountDefault: null,
    }
    expect(
      byId(pinChecks(t, input({ board: none })), `${PIN_BLOCK}board`)?.status,
    ).toBe('fail')
    expect(
      byId(
        pinChecks(t, input({ board: none, autoPublish: false })),
        `${PIN_BLOCK}board`,
      ),
    ).toBeUndefined()
    // No account yet: the account's own row is the question.
    expect(
      byId(pinChecks(t, input({ board: null })), `${PIN_BLOCK}board`),
    ).toBeUndefined()
  })

  it('turns the advice into rows, and a kept shape drops its row', () => {
    const square = {
      id: 'a1',
      width: 1080,
      height: 1080,
    } as PostAttachmentWithValidation
    const i = input({
      attachments: [square],
      advice: [
        { code: 'image_not_2_3', message: '', attachment_id: 'a1' },
        { code: 'link_repeated', message: '', count: 2 },
        { code: 'something_new', message: 'Said by the server' },
      ],
      spacedTo: '2026-12-12T19:30:00.000Z',
    })
    const rows = pinChecks(t, i)
    const shape = byId(rows, `${PIN_ADVICE}shape-a1`)
    expect(shape?.status).toBe('warn')
    shape?.action?.run()
    expect(i.actions.crop).toHaveBeenCalledWith(square)
    shape?.secondaryAction?.run()
    expect(i.actions.keepShape).toHaveBeenCalledWith('a1')
    byId(rows, `${PIN_ADVICE}repeated`)?.action?.run()
    expect(i.actions.moveTo).toHaveBeenCalledWith('2026-12-12T19:30:00.000Z')
    expect(rows.some((r) => r.label === 'Said by the server')).toBe(true)

    const kept = pinChecks(t, { ...i, keptShape: new Set(['a1']) })
    expect(byId(kept, `${PIN_ADVICE}shape-a1`)).toBeUndefined()
  })

  it('offers no fix on a locked pin', () => {
    const rows = pinChecks(
      t,
      input({
        locked: true,
        advice: [{ code: 'link_missing', message: '' }],
      }),
    )
    expect(byId(rows, `${PIN_ADVICE}link`)?.action).toBeUndefined()
  })
})

describe('spacedDate', () => {
  const day = 24 * 60 * 60 * 1000
  const at = (ms: number) => new Date(ms).toISOString()
  const base = Date.parse('2026-12-10T19:30:00Z')

  it('moves a pin past every other pin of the page within two days', () => {
    const doc = post({ id: 'me', scheduled_at: at(base) })
    const pins = [
      doc,
      post({ id: 'a', scheduled_at: at(base + day) }),
      post({ id: 'b', published_at: at(base + 2.5 * day) }),
    ]
    // Whole days, so it keeps its 19:30: clear of a at +3, of b at +5.
    expect(spacedDate(doc, pins)).toBe(at(base + 5 * day))
  })

  it('leaves an undated pin alone when tomorrow is already clear', () => {
    const doc = post({ id: 'me' })
    const old = post({ id: 'a', published_at: at(base - 30 * day) })
    expect(spacedDate(doc, [doc, old], base)).toBeNull()
  })

  it('says nothing when the pin is already clear, or out', () => {
    const doc = post({ id: 'me', scheduled_at: at(base) })
    expect(
      spacedDate(doc, [
        doc,
        post({ id: 'a', scheduled_at: at(base + 3 * day) }),
      ]),
    ).toBeNull()
    expect(
      spacedDate(post({ id: 'me', status: 'published' }), [
        post({ id: 'a', scheduled_at: at(base) }),
      ]),
    ).toBeNull()
  })
})
