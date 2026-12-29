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

import type { Post } from '@/types/posts'
import { comparePostOrder } from '@/lib/postOrder'
import type { CardFacts, LaneFacts } from './cardRungs'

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
 * How many folded lines a card draws for `count` same-day members: all of
 * them up to three; past that two, and a third saying how many more.
 */
export const FOLD_LIMIT = 3

export function foldedLines(count: number): {
  shown: number
  more: number
} {
  if (count <= FOLD_LIMIT) return { shown: count, more: 0 }
  return { shown: FOLD_LIMIT - 1, more: count - (FOLD_LIMIT - 1) }
}

/**
 * What the ladder needs to know about a lane: each card's own facts, plus the
 * parts its message adds; each line, that it is a line.
 */
export function laneFacts(
  items: LaneItem[],
  cardFacts: (post: Post) => CardFacts,
): LaneFacts[] {
  return items.map((item) => {
    if (item.kind === 'line') return { line: true }
    const facts = cardFacts(item.post)
    if (!item.carrier) return facts
    const { shown, more } = foldedLines(item.folded.length)
    return {
      ...facts,
      folded: shown + (more > 0 ? 1 : 0),
      footer: true,
      backRow: item.standIn,
    }
  })
}
