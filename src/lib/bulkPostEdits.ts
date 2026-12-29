import type { TFunction } from 'i18next'
import type { Post } from '@/types/posts'
import { DELETABLE_STATUSES } from '@/types/posts'
import { counted, formatList } from '@/lib/intl'
import { canEditScheduledAt } from '@/lib/postStatusMachine'
import { fromLocalParts, toLocalParts } from '@/lib/postSchedule'

/**
 * Splitting a bulk action into the rows it will touch and the rows it must
 * leave alone, so the caller can report both.
 *
 * Every bulk action here is "apply the same edit to each of these posts", and
 * the interesting part is always what it refuses to do: a `scheduled` post's
 * date belongs to the Zernio submission, not to us (`canEditScheduledAt`), and
 * silently rewriting it would move the displayed date without moving the
 * actual publish.
 */
export type BulkPlan = {
  /** Posts the edit applies to, already carrying their new value. */
  changes: { post: Post; scheduled_at: string | null }[]
  /** Posts left untouched, and why — one reason per group, for one message. */
  skipped: { count: number; reason: SkipReason }[]
}

/** Why a post was left alone: worded by `campaigns.bulk.skipped`. */
export type SkipReason = 'scheduled' | 'published' | 'undated'

function sameMoment(a: string | null, b: string | null): boolean {
  if (!a || !b) return !a && !b
  return new Date(a).getTime() === new Date(b).getTime()
}

function plan(
  posts: Post[],
  next: (post: Post) => string | null | undefined,
  extraReason?: (post: Post) => SkipReason | undefined,
): BulkPlan {
  const changes: BulkPlan['changes'] = []
  const reasons = new Map<SkipReason, number>()
  const skip = (reason: SkipReason) =>
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1)

  for (const post of posts) {
    if (!canEditScheduledAt(post.status)) {
      skip(post.status === 'published' ? 'published' : 'scheduled')
      continue
    }
    const reason = extraReason?.(post)
    if (reason) {
      skip(reason)
      continue
    }
    const scheduled_at = next(post)
    if (scheduled_at === undefined) continue
    // By moment, not by spelling: ours carries milliseconds and the server's
    // doesn't, so the two strings never match.
    if (sameMoment(scheduled_at, post.scheduled_at)) continue
    changes.push({ post, scheduled_at })
  }

  return {
    changes,
    skipped: [...reasons].map(([reason, count]) => ({ count, reason })),
  }
}

/**
 * Move every selected post to `dateStr` ("YYYY-MM-DD"), keeping each post's
 * own time of day. A post with no date yet gets the default hour, the same as
 * picking a day on the calendar does.
 */
export function planSetDate(posts: Post[], dateStr: string): BulkPlan {
  return plan(posts, (post) => {
    const { timeStr } = toLocalParts(post.scheduled_at)
    return fromLocalParts(dateStr, timeStr)
  })
}

/**
 * Move every selected post to `timeStr` ("HH:MM") on the day it already sits
 * on. Posts with no date are skipped rather than invented onto today — a bulk
 * edit that schedules previously-unscheduled posts is not what "set the time"
 * asks for.
 */
export function planSetTime(posts: Post[], timeStr: string): BulkPlan {
  return plan(
    posts,
    (post) => {
      const { dateStr } = toLocalParts(post.scheduled_at)
      return fromLocalParts(dateStr, timeStr)
    },
    (post) => (post.scheduled_at ? undefined : 'undated'),
  )
}

/** Clear the schedule on every selected post that still owns its date. */
export function planClearDate(posts: Post[]): BulkPlan {
  return plan(posts, () => null)
}

/** Which of the selected posts may actually be deleted. */
export function planDelete(posts: Post[]): {
  deletable: Post[]
  blocked: number
} {
  const deletable = posts.filter((p) => DELETABLE_STATUSES.includes(p.status))
  return { deletable, blocked: posts.length - deletable.length }
}

/**
 * Whether deleting `posts` takes an original away from posts that stay —
 * whose earliest adaptation then becomes the original (CON-633).
 */
export function handsOverOriginal(posts: readonly Post[]): boolean {
  const going = new Set(posts.map((p) => p.id))
  return posts.some(
    (p) =>
      p.piece?.is_original &&
      p.piece.members.some((m) => !going.has(m.post_id)),
  )
}

/**
 * What Unlink (CON-640) will do to the selection: the posts in a message,
 * how many aren't in one, and whether an original is among them.
 */
export function planUnlink(posts: readonly Post[]): {
  linked: Post[]
  notLinked: number
  original: boolean
} {
  const linked = posts.filter((p) => p.piece)
  return {
    linked,
    notLinked: posts.length - linked.length,
    original: linked.some((p) => p.piece!.is_original),
  }
}

/**
 * The detaches in the order they must run: each message's posts one after
 * another — the server hands the original over and dissolves a message by
 * what is left of it, so two at once would race — and the messages side by
 * side. Adaptations go first, so an original unlinked with some of its
 * adaptations hands over once, to a post that stays.
 */
export function unlinkRuns(posts: readonly Post[]): Post[][] {
  const runs = new Map<string, Post[]>()
  for (const post of posts) {
    if (!post.piece) continue
    const run = runs.get(post.piece.id) ?? []
    run.push(post)
    runs.set(post.piece.id, run)
  }
  return [...runs.values()].map((run) =>
    [...run].sort(
      (a, b) => Number(a.piece!.is_original) - Number(b.piece!.is_original),
    ),
  )
}

/** "2 already scheduled and 1 has no date yet" — the posts left alone, by why. */
export function describeSkipped(
  t: TFunction,
  skipped: BulkPlan['skipped'],
): string {
  return formatList(
    skipped.map((s) =>
      t(`campaigns.bulk.skipped.${s.reason}`, counted(s.count)),
    ),
  )
}

/** "3 posts updated · 2 already scheduled" — one line covering both halves. */
export function describeResult(
  t: TFunction,
  applied: number,
  skipped: BulkPlan['skipped'],
): string {
  const head = t('campaigns.bulk.updated', counted(applied))
  if (skipped.length === 0) return head
  return `${head} · ${describeSkipped(t, skipped)}`
}
