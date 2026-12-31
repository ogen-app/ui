import { describe, expect, it } from 'vitest'
import {
  dayKey,
  foldDays,
  foldedShown,
  laneFacts,
  foldPreviews,
  densityHeight,
  previewRoom,
  previewsByDay,
  withPreviews,
  type LaneItem,
} from './calendarFold'
import { landing } from '@/lib/pieceMove'
import type { PieceMember, PieceSummary, Post } from '@/types/posts'

/** Tue 15 – Thu 17 December 2026, the boards' week. */
const TUE = new Date(2026, 11, 15)
const WED = new Date(2026, 11, 16)
const THU = new Date(2026, 11, 17)
const WEEK = [TUE, WED, THU]

const at = (day: Date, hour: number) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour).toISOString()

type Spec = { id: string; when: string | null }

/**
 * A message of `specs`, the first the original, in the server's member order
 * (scheduled by date, then the unscheduled).
 */
function message(specs: Spec[], id = 'pc1'): Post[] {
  const members: PieceMember[] = specs.map((s) => ({
    post_id: s.id,
    platform_id: `pl-${s.id}`,
    social_account_id: '',
    post_type: 'text',
    status: 'draft',
    scheduled_at: s.when,
  }))
  const summary = (postId: string): PieceSummary => ({
    id,
    original_post_id: specs[0].id,
    is_original: postId === specs[0].id,
    size: specs.length,
    ready: 0,
    members,
  })
  return specs.map((s) => post(s.id, s.when, summary(s.id)))
}

function post(
  id: string,
  when: string | null,
  piece: PieceSummary | null = null,
): Post {
  return { id, scheduled_at: when, piece } as Post
}

/** Each day's lane, as `card:id[folded]` and `line:id`. */
function lanes(posts: Post[], view: 'week' | 'month' = 'week', days = WEEK) {
  const folded = foldDays(posts, days, view)
  return days.map((day) =>
    folded
      .get(dayKey(day))!
      .map((item: LaneItem) =>
        item.kind === 'line'
          ? `line:${item.post.id}`
          : `card:${item.post.id}${item.carrier ? `[${item.folded.map((p) => p.id).join(',')}]` : ''}${item.standIn ? '*' : ''}`,
      ),
  )
}

describe('foldDays', () => {
  // The original, one same-day adaptation, three on other days.
  const fivePosts = () =>
    message([
      { id: 'li', when: at(TUE, 9) },
      { id: 'fb', when: at(TUE, 12) },
      { id: 'th', when: at(WED, 10) },
      { id: 'x', when: at(WED, 16) },
      { id: 'ig', when: at(THU, 11) },
    ])

  it('draws a message as one card with its same-day member folded in and the rest as lines', () => {
    expect(lanes(fivePosts())).toEqual([
      ['card:li[fb]'],
      ['line:th', 'line:x'],
      ['line:ig'],
    ])
  })

  it('leaves a post in no message a plain card, in time order with the rest', () => {
    const posts = [
      ...fivePosts(),
      post('solo', at(TUE, 17)),
      post('early', at(TUE, 8)),
    ]
    expect(lanes(posts)[0]).toEqual(['card:early', 'card:li[fb]', 'card:solo'])
  })

  it('hands the card to the earliest member on screen when the original is not', () => {
    // The original's week paged away: Wednesday's first member stands in.
    const posts = fivePosts()
    expect(lanes(posts, 'week', [WED, THU])).toEqual([
      ['card:th[x]*'],
      ['line:ig'],
    ])
  })

  it('hands it on the same way when a search hid the original', () => {
    const visible = fivePosts().filter((p) => p.id !== 'li')
    expect(lanes(visible)).toEqual([
      ['card:fb[]*'],
      ['line:th', 'line:x'],
      ['line:ig'],
    ])
  })

  it('picks the stand-in by member order, not by the order of the rows', () => {
    const posts = fivePosts()
      .filter((p) => p.id !== 'li')
      .reverse()
    expect(lanes(posts)[0]).toEqual(['card:fb[]*'])
  })

  it('keeps an unscheduled original off the grid and lets a member carry', () => {
    const posts = message([
      { id: 'li', when: null },
      { id: 'fb', when: at(WED, 12) },
    ])
    expect(lanes(posts)).toEqual([[], ['card:fb[]*'], []])
  })

  it('folds every same-day member, in time order', () => {
    const posts = message([
      { id: 'li', when: at(TUE, 9) },
      { id: 'th', when: at(TUE, 14) },
      { id: 'fb', when: at(TUE, 11) },
      { id: 'x', when: at(TUE, 10) },
      { id: 'ig', when: at(TUE, 12) },
    ])
    expect(lanes(posts)[0]).toEqual(['card:li[x,fb,ig,th]'])
  })

  it('places each row by its own date, so a dragged post moves at once', () => {
    // The summary still says Wednesday; the row has been dropped on Thursday.
    const posts = fivePosts().map((p) =>
      p.id === 'th' ? { ...p, scheduled_at: at(THU, 10) } : p,
    )
    expect(lanes(posts)).toEqual([
      ['card:li[fb]'],
      ['line:x'],
      ['line:th', 'line:ig'],
    ])
  })

  it('never folds on the month: every other member is a line, same day or not', () => {
    expect(lanes(fivePosts(), 'month')).toEqual([
      ['card:li[]', 'line:fb'],
      ['line:th', 'line:x'],
      ['line:ig'],
    ])
  })

  it('keeps two messages apart', () => {
    const posts = [
      ...fivePosts(),
      ...message(
        [
          { id: 'a', when: at(TUE, 10) },
          { id: 'b', when: at(WED, 9) },
        ],
        'pc2',
      ),
    ]
    expect(lanes(posts)).toEqual([
      ['card:li[fb]', 'card:a[]'],
      ['line:b', 'line:th', 'line:x'],
      ['line:ig'],
    ])
  })

  it('gives every visible day a lane, empty or not', () => {
    const folded = foldDays([], WEEK, 'week')
    expect([...folded.keys()]).toEqual(WEEK.map(dayKey))
  })
})

describe('foldedShown', () => {
  const ids = (n: number) =>
    Array.from({ length: n }, (_, i) => post(`p${i}`, null))
  const names = (r: { shown: Post[] }) => r.shown.map((p) => p.id)

  it('draws up to three, and past that two and a line saying how many more', () => {
    expect(foldedShown(ids(3))).toEqual({ shown: ids(3), more: 0 })
    expect(names(foldedShown(ids(4)))).toEqual(['p0', 'p1'])
    expect(foldedShown(ids(7)).more).toBe(5)
  })

  it('never folds a ticked member out of sight', () => {
    // Review on #374: the peek can't untick, so a hidden tick is one the
    // bulk bar acts on and nobody can see.
    const r = foldedShown(ids(5), new Set(['p3']))
    expect(names(r)).toEqual(['p0', 'p3'])
    expect(r.more).toBe(3)
  })

  it('keeps the line under the cursor drawn once it is unticked', () => {
    // Review on #374: folding it away from under focus lost the list's place.
    const r = foldedShown(ids(5), new Set(), 'p4')
    expect(names(r)).toEqual(['p0', 'p4'])
    expect(r.more).toBe(3)
  })

  it('draws every ticked member, however many', () => {
    const r = foldedShown(ids(5), new Set(['p1', 'p2', 'p4']))
    expect(names(r)).toEqual(['p1', 'p2', 'p4'])
    expect(r.more).toBe(2)
  })

  it('budgets the lines the card draws, ticks included', () => {
    const [carrier, ...folded] = message(
      ['li', 'a', 'b', 'c', 'd'].map((id) => ({ id, when: at(TUE, 9) })),
    )
    const item: LaneItem = {
      kind: 'card',
      post: carrier,
      folded,
      carrier: true,
      standIn: false,
    }
    const facts = (ticked?: Set<string>) =>
      laneFacts([item], () => ({ hasTime: true }), ticked)[0] as {
        folded: number
      }
    // Two lines and the "more" line…
    expect(facts().folded).toBe(3)
    // …and three ticked members are three lines and the "more" line.
    expect(facts(new Set(['a', 'b', 'c'])).folded).toBe(4)
  })
})

describe('landing previews', () => {
  const members = (specs: Spec[]) =>
    message(specs).map((p) => p.piece!.members)[0]

  it('places each where it would land, on the days drawn only', () => {
    const moves = members([
      { id: 'th', when: at(TUE, 10) },
      { id: 'ig', when: at(THU, 11) },
    ])
    const lanes = foldDays([], WEEK, 'week')
    const previews = previewsByDay(moves, 1, lanes, landing)
    // Tuesday's lands on Wednesday; Thursday's would land on Friday, off screen.
    expect([...previews.keys()]).toEqual([dayKey(WED)])
    expect(previews.get(dayKey(WED))?.[0].at.getHours()).toBe(10)
  })

  it('merges into a lane by time, after a post at the same time', () => {
    const [x] = message([{ id: 'x', when: at(WED, 10) }], 'pc9')
    const items: LaneItem[] = [
      { kind: 'card', post: x, folded: [], carrier: false, standIn: false },
    ]
    const preview = (h: number) => ({
      kind: 'preview' as const,
      member: members([{ id: `p${h}`, when: at(WED, h) }])[0],
      at: new Date(at(WED, h)),
    })
    const lane = withPreviews(items, [preview(10), preview(9)])
    expect(
      lane.map((e) => (e.kind === 'preview' ? e.at.getHours() : e.post.id)),
    ).toEqual([9, 'x', 10])
  })

  it('takes a month line each off a month cell, and nothing without one', () => {
    // CON-672: the posts are fitted in what is left, so no preview is dropped.
    expect(previewRoom(0)).toBe(0)
    expect(previewRoom(2)).toBe(2 * (24 + 2))
  })

  describe('in a month cell with no room for them all (review on #381)', () => {
    const previews = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        kind: 'preview' as const,
        member: members([{ id: `m${i}`, when: at(WED, 9 + i) }])[0],
        at: new Date(at(WED, 9 + i)),
      }))

    it('draws them all when they fit', () => {
      const all = previews(3)
      expect(foldPreviews(all, 104 + 2)).toEqual({ shown: all, more: 0 })
    })

    it('folds the rest into one line, inside the cell', () => {
      // An empty 104px day holds four lines: three, and "+2".
      const { shown, more } = foldPreviews(previews(5), 104 + 2)
      expect(shown).toHaveLength(3)
      expect(more).toBe(2)
      expect(previewRoom(shown.length + 1)).toBeLessThanOrEqual(104 + 2)
    })

    it('budgets a density at the rows its marks wrap to', () => {
      // Three marks to a 132px row: one row, then two, then three.
      expect(densityHeight(3, 132)).toBe(24)
      expect(densityHeight(4, 132)).toBe(44)
      expect(densityHeight(7, 132)).toBe(64)
      // A narrow lane wraps sooner.
      expect(densityHeight(3, 80)).toBe(64)
    })

    it('counts the "ticked" chip, which never splits across rows', () => {
      // Two marks fill two of a row's three slots; the chip needs two more.
      expect(densityHeight(2, 132, true)).toBe(44)
      expect(densityHeight(1, 132, true)).toBe(24)
      expect(densityHeight(0, 132, true)).toBe(24)
    })

    it('keeps the "+N" line after a density, however tight', () => {
      expect(
        foldPreviews(previews(3), 104 - densityHeight(4, 132)),
      ).toMatchObject({
        more: 2,
      })
      expect(foldPreviews(previews(3), 10)).toMatchObject({
        shown: [],
        more: 3,
      })
    })
  })

  it('costs a line on the ladder', () => {
    const p = {
      kind: 'preview' as const,
      member: members([{ id: 'a', when: at(WED, 9) }])[0],
      at: new Date(),
    }
    expect(laneFacts([p], () => ({ hasTime: true }))).toEqual([{ line: true }])
  })
})
