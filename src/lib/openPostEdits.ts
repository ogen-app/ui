import type { Post } from '@/types/posts'

/**
 * Edits the post editor is holding, not saved yet, by post.
 *
 * Its autosave sends the whole post, so a change made elsewhere (a drag on the
 * calendar, a bulk edit) has to reach the edit it holds too, or the next save
 * puts the old date back.
 */
type Carry = (from: Partial<Post>, to: Partial<Post>) => boolean

const holders = new Map<string, Carry>()

/** `carry` puts a change onto the held edit, or answers false with none held. */
export function registerOpenPostEdit(postId: string, carry: Carry): () => void {
  holders.set(postId, carry)
  return () => {
    if (holders.get(postId) === carry) holders.delete(postId)
  }
}

/** True when an edit was held, and now has the change. */
export function carryOntoOpenEdit(
  postId: string,
  from: Partial<Post>,
  to: Partial<Post>,
): boolean {
  return holders.get(postId)?.(from, to) ?? false
}

/**
 * `post` with the change from `from` to `to`, except in a field that no longer
 * reads as `from` does: the author has changed that one since.
 */
export function withChange<P extends Partial<Post>>(
  post: P,
  from: Partial<Post>,
  to: Partial<Post>,
): P {
  const next = { ...post }
  for (const key of Object.keys(from) as (keyof Post)[]) {
    if (sameValue(post[key], from[key])) Object.assign(next, { [key]: to[key] })
  }
  return next
}

/** The fields of `post` that `change` would alter, as `post` has them. */
export function fieldsAltered(
  post: Post,
  change: Partial<Post>,
): Partial<Post> {
  const altered: Partial<Post> = {}
  for (const key of Object.keys(change) as (keyof Post)[]) {
    if (!sameValue(post[key], change[key]))
      Object.assign(altered, { [key]: post[key] })
  }
  return altered
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
}
