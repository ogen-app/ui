import { describe, expect, it } from 'vitest'
import type { ThreadPlan, ThreadPost } from '@/lib/threadSequence'
import { followFiles, homeOf, type FileHomes } from './threadFiles'

/**
 * Files follow their post's words, not its number (CON-584): whatever the
 * thread line did to the body, each file goes back onto its own post.
 */

type File = { id: string }

function post(text: string, files: string[] = []): ThreadPost<File> {
  return {
    position: 1,
    text,
    count: text.length,
    source: text,
    endsWith: 'divider',
    runt: false,
    attachments: files.map((id) => ({ id })),
    images: files.length,
    videos: 0,
    issues: [],
  }
}

function plan(posts: ThreadPost<File>[]): ThreadPlan<File> {
  return {
    posts,
    state: 'ready',
    rule: 'divider',
    charLimit: 280,
    pending: false,
    outdated: false,
    maxPosts: 25,
    overflowed: false,
    singular: posts.length === 1,
  }
}

/** The homes after a first look at A, B (with file f), C. */
function seen(): FileHomes {
  return followFiles(
    plan([post('Alpha.'), post('Beta.', ['f']), post('Gamma.')]),
    new Map(),
  ).homes
}

describe('followFiles', () => {
  it('leaves a file where it is the first time it is seen', () => {
    const { moves, homes } = followFiles(
      plan([post('Alpha.'), post('Beta.', ['f'])]),
      new Map(),
    )
    expect(moves).toEqual([])
    expect(homes.get('f')).toBe('beta.')
  })

  it('follows a post that moved, however many moves came before the answer', () => {
    // B moved above A, then C above A: the answer is B, C, A, and the file is
    // still stored against index 1 — which is C's now.
    const { moves } = followFiles(
      plan([post('Beta.'), post('Gamma.', ['f']), post('Alpha.')]),
      seen(),
    )
    expect(moves).toEqual([{ id: 'f', to: 0 }])
  })

  it('follows a post that a new post was added above', () => {
    const { moves } = followFiles(
      plan([
        post('Alpha.'),
        post('New one.', ['f']),
        post('Beta.'),
        post('Gamma.'),
      ]),
      seen(),
    )
    expect(moves).toEqual([{ id: 'f', to: 2 }])
  })

  it('follows a post into the one it was merged with', () => {
    const { moves } = followFiles(
      plan([post('Alpha. Beta.'), post('Gamma.', ['f'])]),
      seen(),
    )
    expect(moves).toEqual([{ id: 'f', to: 0 }])
  })

  it('stays on a post whose opening was rewritten, and remembers it instead', () => {
    const { moves, homes } = followFiles(
      plan([post('Alpha.'), post('Better opening.', ['f']), post('Gamma.')]),
      seen(),
    )
    expect(moves).toEqual([])
    expect(homes.get('f')).toBe('better opening.')
  })

  it('never moves a file between two posts that open alike', () => {
    const twins = plan([
      post('Read more.'),
      post('Alpha.'),
      post('Read more.', ['f']),
    ])
    const first = followFiles(twins, new Map())
    // Seen again with nothing moved: it stays on the second "Read more."
    expect(followFiles(twins, first.homes).moves).toEqual([])
    // Its post moved up: two posts still open with its words, so it stays.
    const { moves } = followFiles(
      plan([post('Read more.', ['f']), post('Read more.'), post('Alpha.')]),
      first.homes,
    )
    expect(moves).toEqual([])
  })

  it('keeps its home through an ambiguous step, so an undo finds it right', () => {
    // Alpha / Read more (with f) / Read more.
    const start = followFiles(
      plan([post('Alpha.'), post('Read more.', ['f']), post('Read more.')]),
      new Map(),
    )
    // The pictured post moved above Alpha; f is still stored on slot 1 (Alpha
    // now), and two posts open with its words: it stays, remembering them.
    const moved = followFiles(
      plan([post('Read more.'), post('Alpha.', ['f']), post('Read more.')]),
      start.homes,
    )
    expect(moved.moves).toEqual([])
    expect(moved.homes.get('f')).toBe('read more.')
    // Undone: slot 1 is a "Read more." again, so nothing moves onto Alpha.
    const undone = followFiles(
      plan([post('Alpha.'), post('Read more.', ['f']), post('Read more.')]),
      moved.homes,
    )
    expect(undone.moves).toEqual([])
  })

  it('finds a merged post by a phrase, never inside other words', () => {
    // "ai" was rewritten to "ML"; "daily" contains the letters, not the word.
    const start = followFiles(
      plan([post('Alpha.'), post('AI', ['f'])]),
      new Map(),
    )
    const { moves, homes } = followFiles(
      plan([post('Our daily update.'), post('ML', ['f'])]),
      start.homes,
    )
    expect(moves).toEqual([])
    expect(homes.get('f')).toBe('ml')
  })

  it('goes back to its post when a merge is undone', () => {
    const merged = followFiles(
      plan([post('Alpha. Bravo.', ['f']), post('Charlie.')]),
      followFiles(
        plan([post('Alpha.'), post('Bravo.', ['f']), post('Charlie.')]),
        new Map(),
      ).homes,
    )
    // On the merged post it remembers Bravo, not Alpha…
    expect(merged.moves).toEqual([])
    expect(merged.homes.get('f')).toBe('bravo.')
    // …so the undone merge sends it back to Bravo.
    const undone = followFiles(
      plan([post('Alpha.', ['f']), post('Bravo.'), post('Charlie.')]),
      merged.homes,
    )
    expect(undone.moves).toEqual([{ id: 'f', to: 1 }])
  })

  it('follows a post without spaces into a merge, though its opening was cut', () => {
    const han = '线'.repeat(60)
    const start = followFiles(
      plan([post('Alpha.'), post(han, ['f']), post('Gamma.')]),
      new Map(),
    )
    const { moves } = followFiles(
      plan([post(`Alpha. ${han}`), post('Gamma.', ['f'])]),
      start.homes,
    )
    expect(moves).toEqual([{ id: 'f', to: 0 }])
  })

  it('names the home of a file moved by hand', () => {
    expect(homeOf(plan([post('Alpha.'), post('Beta.')]), 1)).toBe('beta.')
    expect(homeOf(plan([post('Alpha.')]), 3)).toBeNull()
  })
})
