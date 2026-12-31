import { describe, expect, it } from 'vitest'
import type { PieceSummary, Post, PostStatus } from '@/types/posts'
import {
  foldPosts,
  isLone,
  rowWeight,
  sharedType,
  statusCounts,
} from './postFold'

/** A message of `ids`, the first the original, members in that order. */
function message(ids: string[], pieceId = 'pc1'): Post[] {
  const piece = (id: string): PieceSummary => ({
    id: pieceId,
    original_post_id: ids[0],
    is_original: id === ids[0],
    size: ids.length,
    ready: 0,
    members: ids.map((post_id) => ({
      post_id,
      platform_id: post_id,
      social_account_id: '',
      post_type: 'text-post',
      status: 'draft',
      scheduled_at: null,
    })),
  })
  return ids.map((id) => ({ id, scheduled_at: null, piece: piece(id) }) as Post)
}

const plain = (id: string) => ({ id, scheduled_at: null, piece: null }) as Post
const ids = (rows: Post[]) => rows.map((r) => r.id)

describe('foldPosts', () => {
  it('folds a message into one row where its original stood', () => {
    const rows = [plain('a'), ...message(['li', 'fb', 'x']), plain('b')]
    const folded = foldPosts(rows, true)
    expect(ids(folded)).toEqual(['a', 'li', 'b'])
    expect(folded[1].fold).toMatchObject({
      pieceId: 'pc1',
      hidden: 0,
      size: 3,
    })
    expect(ids(folded[1].fold!.members)).toEqual(['li', 'fb', 'x'])
    expect(rowWeight(folded[1])).toBe(3)
  })

  it('puts the original first whatever order the rows came in', () => {
    const rows = message(['li', 'fb', 'x']).reverse()
    expect(ids(foldPosts(rows, true)[0].fold!.members)).toEqual([
      'li',
      'fb',
      'x',
    ])
  })

  it('leads with the earliest member the filter left in, and counts the rest', () => {
    const rows = message(['li', 'fb', 'x', 'ig']).slice(1, 3)
    const [row] = foldPosts(rows, true)
    expect(row.id).toBe('fb')
    expect(row.fold).toMatchObject({ hidden: 2, size: 4 })
  })

  it('leaves a lone member its own row, with the mark', () => {
    const [only] = message(['li', 'fb'])
    const folded = foldPosts([only, plain('a')], true)
    expect(folded[0].fold).toBeUndefined()
    expect(isLone(folded[0])).toBe(true)
    expect(isLone(folded[1])).toBe(false)
  })

  it('keeps every post its own row when folding is off', () => {
    const rows = message(['li', 'fb'])
    const folded = foldPosts(rows, false)
    expect(ids(folded)).toEqual(['li', 'fb'])
    expect(folded.every(isLone)).toBe(true)
  })

  it('keeps two messages apart', () => {
    const rows = [...message(['a1', 'a2']), ...message(['b1', 'b2'], 'pc2')]
    expect(ids(foldPosts(rows, true))).toEqual(['a1', 'b1'])
  })
})

describe('what a folded row sums up', () => {
  it('counts statuses in the order given', () => {
    const order: PostStatus[] = ['draft', 'scheduled']
    expect(
      statusCounts(
        [{ status: 'scheduled' }, { status: 'draft' }, { status: 'scheduled' }],
        order,
      ),
    ).toEqual([
      { status: 'draft', count: 1 },
      { status: 'scheduled', count: 2 },
    ])
  })

  it('names the type the posts share, and nothing when they differ (CON-673)', () => {
    const p = (platform_post_type: string) => ({ platform_post_type }) as Post
    const typeOf = (post: Post) => post.platform_post_type || null
    expect(sharedType([p('text-post'), p('text-post')], typeOf)).toBe(
      'text-post',
    )
    expect(sharedType([p('text-post'), p('thread')], typeOf)).toBeNull()
    expect(sharedType([p(''), p('')], typeOf)).toBeNull()
    expect(sharedType([p('text-post'), p('')], typeOf)).toBeNull()
  })
})
