import type { TFunction } from 'i18next'
import { counted } from '@/lib/intl'
import { canEditScheduledAt } from '@/lib/postStatusMachine'
import { describeSkipped, type SkipReason } from '@/lib/bulkPostEdits'
import type {
  PieceMember,
  PieceSummary,
  Post,
  PostStatus,
  ShiftResult,
  ShiftSkipReason,
} from '@/types/posts'

/**
 * Moving an original's adaptations along with it (CON-638): the days it was
 * dragged by, who of the rest would move, and how the server's answer reads.
 *
 * The rule mirrors the server's shift (CON-633), which is the single post's
 * date rule: a published or auto-publish (`scheduled`) post keeps its date,
 * an undated one has none to move, and every other — failed, draft, planned,
 * ready, manual publish, not published — moves. The server has the last word;
 * this is only what the question says before asking.
 */

/**
 * Whole calendar days from `from`'s day to `to`'s, in the viewer's zone —
 * negative when `to` is earlier. Counted on the calendar dates, not on the
 * milliseconds between them, so a day across a clock change is still one.
 */
export function calendarDaysBetween(from: Date, to: Date): number {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  return Math.round((day(to) - day(from)) / 86_400_000)
}

/** A member's date moved by `days` calendar days, its wall-clock time kept. */
export function landing(scheduledAt: string, days: number): Date {
  const at = new Date(scheduledAt)
  at.setDate(at.getDate() + days)
  return at
}

export type MovePlan = {
  /** Dated adaptations that would move, in member order. */
  moves: PieceMember[]
  /** Dated adaptations whose date is locked: published or auto-publish. */
  stays: PieceMember[]
}

/**
 * Who of an original's adaptations a shift would move. Undated ones are not
 * part of the question — they aren't on the calendar, and the server leaves
 * them where they are.
 */
export function planMove(piece: PieceSummary, originalId: string): MovePlan {
  const plan: MovePlan = { moves: [], stays: [] }
  for (const member of piece.members) {
    if (member.post_id === originalId || !member.scheduled_at) continue
    if (canEditScheduledAt(member.status)) plan.moves.push(member)
    else plan.stays.push(member)
  }
  return plan
}

/** What the calendar asks once an original has moved (`calendarMoveStore`). */
export type MoveQuestion = {
  pieceId: string
  /** The original as it was dropped — its campaign, platform and title. */
  original: Post
  /** Where it was before the drop — the dialog says where it came from. */
  from: Date
  /** Its status before the drop: a failed original is said to have failed. */
  fromStatus: PostStatus
  /** The day it was dropped on. */
  day: Date
  /** Calendar days it moved by, in the viewer's zone; never 0. */
  days: number
  plan: MovePlan
}

/**
 * The question a drop of `post` from `from` to `to` raises, or `null` for
 * none: only an original with at least one dated adaptation, moved from a
 * day to another day. An adaptation — a stand-in carrier included — and a
 * post dragged in from Not scheduled never ask.
 */
export function moveQuestionFor(
  post: Post,
  from: Date | null,
  to: Date,
): MoveQuestion | null {
  const piece = post.piece
  if (!piece || !piece.is_original || piece.size < 2 || !from) return null
  const days = calendarDaysBetween(from, to)
  if (days === 0) return null
  const plan = planMove(piece, post.id)
  if (plan.moves.length === 0 && plan.stays.length === 0) return null
  return {
    pieceId: piece.id,
    original: post,
    from,
    fromStatus: post.status,
    day: to,
    days,
    plan,
  }
}

/** The server's skip reasons in the bulk edits' words (`describeSkipped`). */
const SKIP_WORDS: Record<ShiftSkipReason, SkipReason> = {
  published: 'published',
  scheduled: 'scheduled',
  unscheduled: 'undated',
}

/**
 * Why posts stayed, grouped, as `describeSkipped` takes them. Undated
 * members are left out: they were never part of the question, and a toast
 * saying "1 has no date yet" about a post nobody asked to move is noise.
 */
export function skippedByReason(
  skipped: ShiftResult['skipped'] | PieceMember[],
): { count: number; reason: SkipReason }[] {
  const counts = new Map<SkipReason, number>()
  for (const s of skipped) {
    const reason: ShiftSkipReason =
      'reason' in s
        ? s.reason
        : s.status === 'published'
          ? 'published'
          : 'scheduled'
    if (reason === 'unscheduled') continue
    const words = SKIP_WORDS[reason]
    counts.set(words, (counts.get(words) ?? 0) + 1)
  }
  return [...counts].map(([reason, count]) => ({ reason, count }))
}

/**
 * What a shift did, from the server's answer: "Moved 4 adaptations", or
 * "Moved 2 adaptations · 1 already published · 1 already scheduled".
 */
export function describeShift(t: TFunction, result: ShiftResult): string {
  const head = t('calendar.move.moved', counted(result.moved.length))
  const skipped = skippedByReason(result.skipped)
  if (skipped.length === 0) return head
  return `${head} · ${describeSkipped(t, skipped)}`
}
