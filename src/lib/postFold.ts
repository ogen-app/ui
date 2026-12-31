import type { Post } from '@/types/posts'
import { comparePostOrder } from '@/lib/postOrder'

/**
 * Folding a posts list (CON-640): an original and its adaptations, as many of
 * them as the list holds, become one row until it is opened.
 *
 * Over the rows the list endpoint returned — unpaged, so a message lacks
 * members here only where the filter left them out. Each post carries its
 * message whole (`piece`), so the row can say how many it doesn't show
 * without fetching anything.
 */

/** What a folded row stands for. */
export type Fold = {
  pieceId: string
  /** The post the row is drawn as — the original, if the list holds it. */
  lead: Post
  /** The message's posts the list holds: the original first, then member order. */
  members: Post[]
  /** How many posts of the message the filter left out. */
  hidden: number
  /** The whole message's size. */
  size: number
}

/**
 * A row of a posts list: a post, or — folded — its message's lead with the
 * fold beside it. Every column reads the lead's own fields, so sorting and
 * grouping place the folded row by its original.
 */
export type PostRow = Post & { fold?: Fold }

/**
 * The list's rows with each message of two or more loaded posts folded into
 * one, where its lead stood. A message with one loaded post stays that post's
 * own row (with a mark — `isLone`). `enabled` false is every post its own
 * row, as without folding at all.
 */
export function foldPosts(rows: readonly Post[], enabled: boolean): PostRow[] {
  if (!enabled) return [...rows]
  const byPiece = new Map<string, Post[]>()
  for (const post of rows) {
    if (!post.piece) continue
    const group = byPiece.get(post.piece.id)
    if (group) group.push(post)
    else byPiece.set(post.piece.id, [post])
  }
  const folds = new Map<string, Fold>()
  for (const [pieceId, group] of byPiece) {
    if (group.length < 2) continue
    const piece = group[0].piece!
    const members = memberOrder(group, piece.original_post_id, piece.members)
    folds.set(pieceId, {
      pieceId,
      lead: members[0],
      members,
      hidden: Math.max(0, piece.size - members.length),
      size: piece.size,
    })
  }
  const out: PostRow[] = []
  for (const post of rows) {
    const fold = post.piece ? folds.get(post.piece.id) : undefined
    if (!fold) out.push(post)
    else if (fold.lead.id === post.id) out.push({ ...post, fold })
  }
  return out
}

/** The original first, then the server's member order; strays by time. */
function memberOrder(
  group: Post[],
  originalId: string,
  members: readonly { post_id: string }[],
): Post[] {
  const rank = new Map(members.map((m, i) => [m.post_id, i]))
  return [...group].sort((a, b) => {
    if (a.id === originalId) return -1
    if (b.id === originalId) return 1
    const ra = rank.get(a.id) ?? Number.POSITIVE_INFINITY
    const rb = rank.get(b.id) ?? Number.POSITIVE_INFINITY
    return ra - rb || comparePostOrder(a, b)
  })
}

/** How many posts a row stands for. */
export const rowWeight = (row: PostRow): number => row.fold?.members.length ?? 1

/** The posts a row stands for, in its order. */
export const rowPosts = (row: PostRow): Post[] => row.fold?.members ?? [row]

/**
 * A post in a message whose other posts the list doesn't fold with it — the
 * filter left them out, or folding is off. It carries a mark after its title.
 */
export const isLone = (row: PostRow): boolean => !row.fold && !!row.piece

/** Each status the members have, with how many, in the order given. */
export function statusCounts<S extends string>(
  members: readonly { status: S }[],
  order: readonly S[],
): { status: S; count: number }[] {
  const counts = new Map<S, number>()
  for (const m of members) counts.set(m.status, (counts.get(m.status) ?? 0) + 1)
  return order
    .filter((s) => counts.has(s))
    .map((status) => ({ status, count: counts.get(status)! }))
}

/**
 * The post type the members share (CON-673), as `typeOf` words it — `null`
 * when they differ, or when none has one yet.
 */
export function sharedType(
  members: readonly Post[],
  typeOf: (post: Post) => string | null,
): string | null {
  const types = new Set(members.map(typeOf))
  return types.size === 1 ? [...types][0] : null
}
