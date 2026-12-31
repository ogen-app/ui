/**
 * How a calendar keeps an original and its adaptations together (CON-637).
 *
 * A message — an original and the posts adapted from it for other platforms —
 * is drawn by **one card**, the carrier: the original when it is on screen,
 * else the first member on screen in the server's member order (a *stand-in*,
 * which says where the original is in a back row). On the week, the carrier
 * folds in its same-day members as short lines; every other member on screen
 * is a slim line in its own day. The month never folds: the carrier keeps its
 * card and every other member is a line, same day or not.
 *
 * Nothing here paints membership. What a line says — its platform, the shared
 * title in grey — is what ties it to the card; the relationship itself opens
 * on demand (the hover card, the peek).
 *
 * "On screen" is what the grid was handed (so after the search) with a date
 * on one of the visible days: a hidden weekday, another week and an
 * unscheduled post are off it. Placement reads each row's own `scheduled_at`,
 * so an optimistic drag moves at once; what the carrier counts — the ring, the
 * marks — reads `piece`, which is the whole message wherever its posts are.
 */

import type { PieceMember, Post } from '@/types/posts'
import { comparePostOrder } from '@/lib/postOrder'
import {
  CARD_GAP,
  MONTH_LINE,
  type CardFacts,
  type LaneFacts,
} from './cardRungs'

export type CalendarView = 'week' | 'month'

export type LaneItem =
  | {
      kind: 'card'
      post: Post
      /** Same-day members drawn inside the card — the week's only. */
      folded: Post[]
      /** The card draws its message: the footer, and the folded lines. */
      carrier: boolean
      /** Carrying for an original that is not on screen. */
      standIn: boolean
    }
  | { kind: 'line'; post: Post }

/**
 * Where an adaptation would land if the open move question is answered yes
 * (CON-638): drawn dashed, read by nobody, gone with the question.
 */
export type PreviewItem = { kind: 'preview'; member: PieceMember; at: Date }

/** What a lane draws: its posts, and the open question's previews. */
export type LaneEntry = LaneItem | PreviewItem

/** A grid's day key — unique per calendar day, as both grids key them. */
export const dayKey = (day: Date): string => day.toDateString()

/**
 * Every visible day's lane, in the order it is drawn. Each day keeps
 * `comparePostOrder` by its items' own posts; folded posts are inside their
 * card and not items of their own.
 */
export function foldDays(
  posts: Post[],
  days: Date[],
  view: CalendarView,
): Map<string, LaneItem[]> {
  const lanes = new Map<string, LaneItem[]>()
  for (const day of days) lanes.set(dayKey(day), [])

  const dayOf = new Map<string, string>()
  const byPiece = new Map<string, Post[]>()
  for (const post of posts) {
    if (!post.scheduled_at) continue
    const key = dayKey(new Date(post.scheduled_at))
    if (!lanes.has(key)) continue
    dayOf.set(post.id, key)
    if (post.piece) {
      const group = byPiece.get(post.piece.id)
      if (group) group.push(post)
      else byPiece.set(post.piece.id, [post])
    }
  }

  const push = (item: LaneItem) =>
    lanes.get(dayOf.get(item.post.id)!)!.push(item)

  for (const post of posts) {
    if (!dayOf.has(post.id) || post.piece) continue
    push({ kind: 'card', post, folded: [], carrier: false, standIn: false })
  }

  for (const group of byPiece.values()) {
    const carrier = carrierOf(group)
    const carrierDay = dayOf.get(carrier.id)
    const folded: Post[] = []
    for (const post of group) {
      if (post === carrier) continue
      if (view === 'week' && dayOf.get(post.id) === carrierDay)
        folded.push(post)
      else push({ kind: 'line', post })
    }
    folded.sort(comparePostOrder)
    push({
      kind: 'card',
      post: carrier,
      folded,
      carrier: true,
      standIn: carrier.id !== carrier.piece!.original_post_id,
    })
  }

  for (const lane of lanes.values()) {
    lane.sort((a, b) => comparePostOrder(a.post, b.post))
  }
  return lanes
}

/**
 * The post that draws its message, from that message's posts on screen: the
 * original if it is among them, else the first in member order. A member the
 * summary doesn't list yet (a row newer than its neighbours' summaries) can
 * only carry when none it does list is on screen.
 */
function carrierOf(group: Post[]): Post {
  const { original_post_id, members } = group[0].piece!
  const original = group.find((p) => p.id === original_post_id)
  if (original) return original
  for (const member of members) {
    const post = group.find((p) => p.id === member.post_id)
    if (post) return post
  }
  return [...group].sort(comparePostOrder)[0]
}

/**
 * Which same-day members a card draws as lines: all of them up to three; past
 * that two, and a third saying how many more — "N more on this day", which
 * opens the peek.
 *
 * A ticked member is never one of the more (review on #374): the peek can't
 * untick, so a tick hidden there would be one the bulk bar acts on and nobody
 * can see. Ticked members always draw, as many as there are, and the rest
 * fill what is left of the two.
 */
export const FOLD_LIMIT = 3

const NOTHING_TICKED: ReadonlySet<string> = new Set()

export function foldedShown(
  folded: Post[],
  ticked: ReadonlySet<string> = NOTHING_TICKED,
  /**
   * The member whose line has focus, kept drawn until focus leaves it: an
   * unticked line folding away under the cursor would take the list's
   * position with it (`calendarPeekStore.heldFold`).
   */
  held: string | null = null,
): { shown: Post[]; more: number } {
  if (folded.length <= FOLD_LIMIT) return { shown: folded, more: 0 }
  const always = (p: Post) => ticked.has(p.id) || p.id === held
  let room = FOLD_LIMIT - 1 - folded.filter(always).length
  const shown = folded.filter((p) => {
    if (always(p)) return true
    if (room <= 0) return false
    room -= 1
    return true
  })
  return { shown, more: folded.length - shown.length }
}

/**
 * What the ladder needs to know about a lane: each card's own facts, plus the
 * parts its message adds; each line, that it is a line. `ticked` because a
 * ticked member always draws (`foldedShown`).
 */
export function laneFacts(
  items: LaneEntry[],
  cardFacts: (post: Post) => CardFacts,
  ticked: ReadonlySet<string> = NOTHING_TICKED,
  held: string | null = null,
): LaneFacts[] {
  return items.map((item) => {
    if (item.kind !== 'card') return { line: true }
    const facts = cardFacts(item.post)
    if (!item.carrier) return facts
    const { shown, more } = foldedShown(item.folded, ticked, held)
    return {
      ...facts,
      folded: shown.length + (more > 0 ? 1 : 0),
      footer: true,
      backRow: item.standIn,
    }
  })
}

/**
 * The landing previews of a move question, by the day they fall on — only the
 * days `lanes` draws. `landing` places each at its own time, `days` later.
 */
export function previewsByDay(
  moves: readonly PieceMember[],
  days: number,
  lanes: ReadonlyMap<string, unknown>,
  landingOf: (scheduledAt: string, days: number) => Date,
): Map<string, PreviewItem[]> {
  const out = new Map<string, PreviewItem[]>()
  for (const member of moves) {
    const at = landingOf(member.scheduled_at!, days)
    const key = dayKey(at)
    if (!lanes.has(key)) continue
    const list = out.get(key)
    const item: PreviewItem = { kind: 'preview', member, at }
    if (list) list.push(item)
    else out.set(key, [item])
  }
  return out
}

/**
 * What a month cell's landing previews take off its lane (CON-672): a month
 * line each, with the gap before it. A month cell fits its posts in what is
 * left, so a preview is not what gives way first — when the posts don't fit,
 * the cell draws their density and the previews after it.
 */
export function previewRoom(previews: number): number {
  return previews * (MONTH_LINE + CARD_GAP)
}

/** One platform's mark in `MonthDensity` — glyph, count and the gap after it, rounded up. */
const DENSITY_MARK = 44

/**
 * The height `MonthDensity` takes in a lane `width` wide, drawing `groups`
 * platform marks and, when `ticked`, its "✓ 2 ticked" chip — two marks wide,
 * and never split: `p-1` round 16px rows, `gap-y-1` between them, as many
 * rows as the marks wrap to. Rounded up, as the ladder is, so the landing
 * lines after it stay in the cell when its marks wrap (review on #381).
 */
export function densityHeight(
  groups: number,
  width: number,
  ticked = false,
): number {
  const perRow = Math.max(1, Math.floor((width - 8 + 8) / DENSITY_MARK))
  let rows = 1
  let left = perRow
  const place = (slots: number) => {
    const wide = Math.min(slots, perRow)
    if (wide > left) {
      rows += 1
      left = perRow
    }
    left -= wide
  }
  for (let i = 0; i < groups; i++) place(1)
  if (ticked) place(2)
  return 8 + rows * 16 + (rows - 1) * 4
}

/**
 * The landing previews a month cell has room for, in `room` pixels (each a
 * month line with the gap before it): all of them, or as many as fit less
 * one, and `more` for the rest — drawn as one "+3 more would land here"
 * line, so the previews stay inside their day rather than running into the
 * next week's row (review on #381). That line is always drawn, however
 * little room there is.
 */
export function foldPreviews(
  previews: PreviewItem[],
  room: number,
): { shown: PreviewItem[]; more: number } {
  const lines = Math.max(1, Math.floor(room / (MONTH_LINE + CARD_GAP)))
  if (previews.length <= lines) return { shown: previews, more: 0 }
  return {
    shown: previews.slice(0, lines - 1),
    more: previews.length - (lines - 1),
  }
}

/** A lane with its previews in time order; a post comes before a preview at the same time. */
export function withPreviews(
  items: LaneItem[],
  previews: PreviewItem[] | undefined,
): LaneEntry[] {
  if (!previews?.length) return items
  const time = (item: LaneEntry) =>
    item.kind === 'preview'
      ? item.at.getTime()
      : item.post.scheduled_at
        ? new Date(item.post.scheduled_at).getTime()
        : Number.POSITIVE_INFINITY
  return [...items, ...previews].sort(
    (a, b) =>
      time(a) - time(b) ||
      Number(a.kind === 'preview') - Number(b.kind === 'preview'),
  )
}
