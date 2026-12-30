import type { AdaptDraft, AdaptResult, AdaptTarget } from '@/services/api/posts'

/**
 * The rules of the several-platforms dialog (CON-639) that don't need a
 * screen: which row an answer is about, the dates a spread proposes, and
 * what a run made of each row.
 */

/** At most this many in one request (CON-634's limit). */
export const MAX_ADAPT_TARGETS = 8

/** A row's key: one per account, as the message keeps its posts. */
export function targetKey(target: {
  platform_id: string
  social_account_id?: string
}): string {
  return `${target.platform_id}:${target.social_account_id ?? ''}`
}

/** The first and last dates a dry run proposed, or `null` with none. */
export function spreadRange(
  drafts: readonly AdaptDraft[],
): { first: string; last: string } | null {
  const dates = drafts
    .map((d) => d.scheduled_at)
    .filter((d): d is string => !!d)
    .sort((a, b) => Date.parse(a) - Date.parse(b))
  return dates.length
    ? { first: dates[0], last: dates[dates.length - 1] }
    : null
}

/** What a run made of one row. */
export type RowOutcome =
  | { state: 'created'; postId: string }
  | { state: 'failed'; code: string; maxPosts?: number }

/**
 * Each sent target's outcome, by key: the posts made are matched to their
 * targets by account (they come in request order, less the failed ones),
 * and every failure names its target.
 */
export function adaptOutcomes(
  sent: readonly AdaptTarget[],
  result: AdaptResult,
): Record<string, RowOutcome> {
  const out: Record<string, RowOutcome> = {}
  for (const f of result.failed)
    out[targetKey(f.target)] = {
      state: 'failed',
      code: f.code,
      ...(f.max_posts && { maxPosts: f.max_posts }),
    }
  const made = [...result.posts]
  for (const target of sent) {
    const key = targetKey(target)
    if (out[key]) continue
    const i = made.findIndex(
      (p) =>
        p.platform_id === target.platform_id &&
        (!target.social_account_id ||
          p.social_account_id === target.social_account_id),
    )
    if (i < 0) continue
    out[key] = { state: 'created', postId: made[i].id }
    made.splice(i, 1)
  }
  return out
}
