import type {
  AdaptationsResults,
  AdaptedPost,
  CardAdaptation,
  CardCarry,
  CardSkip,
  LineRun,
  OfferNotMade,
  StreamedPost,
} from '@/types/assistant'
import type { PieceStats } from '@/types/analytics'
import { isRecord } from './json'

/**
 * The post pack's results for a post and its adaptations (CON-636, drawn by
 * CON-642): `results.post.adaptations` (the drafts an adapt offer created),
 * `pieceStats` (how the post did on every platform) and `carriedOver` (the
 * adaptations a carry-over saved). The offers themselves arrive as cards, read
 * row by row with `cardAdaptation`, `cardCarry` and `cardSkip`.
 *
 * Every field is optional on the way in: an older server, or a turn that ran
 * none of these, reads as nothing.
 */
export function adaptationsResults(
  post: Record<string, unknown> | null,
): AdaptationsResults | undefined {
  if (!post) return undefined
  const out: AdaptationsResults = {}
  const made = record(post.adaptations)
  if (made)
    out.made = {
      posts: list(made.posts, adaptedPost),
      failed: list(made.failed, (f) =>
        str(f.code)
          ? {
              platformId: str(f.platformId),
              socialAccountId: str(f.socialAccountId),
              code: str(f.code),
            }
          : null,
      ),
    }
  const stats = record(post.pieceStats)
  if (stats) {
    const data = record(stats.data)
    out.stats = {
      pieceId: optStr(stats.pieceId) ?? null,
      // CON-635's `/pieces` body as it is: the card that reads it over REST
      // and this answer share one shape, and one set of formatters.
      data:
        data && Array.isArray(data.posts)
          ? (data as unknown as PieceStats)
          : undefined,
      reason: optStr(stats.reason),
      notOut: list(stats.notOut, (n) =>
        str(n.postId)
          ? {
              postId: str(n.postId),
              platformId: str(n.platformId),
              status: str(n.status),
            }
          : null,
      ),
    }
  }
  const carried = record(post.carriedOver)
  if (carried)
    out.carried = {
      saved: list(carried.saved, (s) =>
        str(s.postId)
          ? { postId: str(s.postId), versionNumber: num(s.versionNumber) }
          : null,
      ),
      skipped: list(carried.skipped, (s) =>
        str(s.postId) ? { postId: str(s.postId), reason: str(s.reason) } : null,
      ),
    }
  return Object.keys(out).length > 0 ? out : undefined
}

export function adaptedPost(raw: Record<string, unknown>): AdaptedPost | null {
  const postId = str(raw.postId)
  if (!postId) return null
  return {
    postId,
    campaignId: str(raw.campaignId),
    title: str(raw.title),
    platformId: str(raw.platformId),
    socialAccountId: str(raw.socialAccountId),
    postType: str(raw.postType),
    status: str(raw.status),
    scheduledAt: optStr(raw.scheduledAt) ?? null,
  }
}

/**
 * A created draft as the calendar takes a streamed one, so it lands on the
 * open calendar the moment it exists — as an idea's draft does.
 */
export function streamedAdaptation(post: AdaptedPost): StreamedPost {
  return {
    id: post.postId,
    campaign_id: post.campaignId || undefined,
    title: post.title,
    content: '',
    platform_id: post.platformId,
    platform_post_type: post.postType,
    campaign_type_phase_id: null,
    scheduled_at: post.scheduledAt,
  }
}

export function cardAdaptation(raw: unknown): CardAdaptation | undefined {
  const r = record(raw)
  if (!r || !str(r.platformId)) return undefined
  return {
    platformId: str(r.platformId),
    socialAccountId: str(r.socialAccountId),
    accountName: str(r.accountName),
    postType: str(r.postType),
    parts: num(r.parts),
    scheduledAt: str(r.scheduledAt),
    preview: str(r.preview),
    note: str(r.note),
  }
}

export function cardCarry(raw: unknown): CardCarry | undefined {
  const r = record(raw)
  if (!r || !str(r.postId)) return undefined
  return {
    postId: str(r.postId),
    platformId: str(r.platformId),
    socialAccountId: str(r.socialAccountId),
    accountName: str(r.accountName),
    threadPosts: num(r.threadPosts),
    changedPosts: Array.isArray(r.changedPosts)
      ? r.changedPosts.filter((n): n is number => typeof n === 'number')
      : [],
    lines: list(r.lines, lineRun),
  }
}

export function cardSkip(raw: unknown): CardSkip | undefined {
  const r = record(raw)
  if (!r || !str(r.code)) return undefined
  return {
    code: str(r.code),
    platformId: optStr(r.platformId),
    socialAccountId: optStr(r.socialAccountId),
    postId: optStr(r.postId),
  }
}

/**
 * What a confirmed adapt or carry-over left undone, with the why by code so
 * the client words it (CON-642). Adapt's `notMade` carries the failure code
 * as its reason and the platform by name; carry-over's carries English, and
 * a failed save's raw error, until CON-667 — so its skips take their code
 * from `skipped`, and anything else reads as `internal` rather than showing
 * the error text. Null for any other pack's result, which keeps its prose.
 */
export function adaptationsNotMade(
  out: Record<string, unknown> | null,
  notMade: OfferNotMade[],
): OfferNotMade[] | null {
  if (!out) return null
  if (Array.isArray(out.posts) && Array.isArray(out.failed))
    return notMade.map((n) => ({
      id: n.id,
      // "Threads", "LinkedIn (Marta Kovalenko)": the server's own name for
      // the target, as the offer's row named it.
      title: n.platform || n.title,
      reason: n.reason,
      code: n.reason,
    }))
  if (Array.isArray(out.saved) && Array.isArray(out.skipped)) {
    const skipped = new Map(
      out.skipped
        .filter(isRecord)
        .map((s) => [str(s.postId), str(s.reason)] as const),
    )
    return notMade.map((n) => ({
      id: n.id,
      title: n.title,
      reason: n.reason,
      code: skipped.get(n.id) || (CODE.test(n.reason) ? n.reason : 'internal'),
    }))
  }
  return null
}

/** A reason that is already a code (CON-667's), not prose or an error. */
const CODE = /^[a-z]+(_[a-z]+)*$/

function lineRun(raw: Record<string, unknown>): LineRun | null {
  const before = strings(raw.before)
  const after = strings(raw.after)
  return before.length > 0 || after.length > 0 ? { before, after } : null
}

function list<T>(
  value: unknown,
  read: (raw: Record<string, unknown>) => T | null,
): T[] {
  return (Array.isArray(value) ? value : [])
    .filter(isRecord)
    .map(read)
    .filter((v): v is T => v !== null)
}

function record(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function optStr(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined
}

function num(value: unknown): number {
  return typeof value === 'number' ? value : 0
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string')
    : []
}
