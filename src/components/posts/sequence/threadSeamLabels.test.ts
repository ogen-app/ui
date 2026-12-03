import { describe, expect, it } from 'vitest'
import { i18next } from '@/i18n'
import { planThread } from '@/lib/threadSequence'
import type { ThreadPreview } from '@/types/posts'
import { threadSeams } from './threadSeamLabels'

/** The seams' words, off the same plan as the preview and Checks (CON-557). */

const t = i18next.t.bind(i18next)

function plan(
  posts: {
    content: string
    ends?: 'divider' | 'auto' | 'end'
    long?: boolean
  }[],
  attachments: {
    id: string
    mime_type: string
    segment_index: number | null
  }[] = [],
) {
  const preview: ThreadPreview = {
    segments: posts.map((p, i) => ({
      content: p.content,
      char_count: [...p.content].length,
      start: 0,
      end: 0,
      break: p.ends ?? (i === posts.length - 1 ? 'end' : 'divider'),
      errors: p.long
        ? [
            {
              platform: 'x',
              attachment_id: '',
              rule: 'max_content_chars',
              expected: '',
              actual: '',
              message: '',
              segment: i,
            },
          ]
        : [],
    })),
    limit: 280,
    max_segments: 25,
    valid: true,
    errors: [],
  }
  return planThread({
    chain: true,
    content: '',
    preview,
    attachments,
    imageCap: 4,
    videoCap: 1,
  })
}

const opts = { stale: false, locked: false }

describe('threadSeams', () => {
  it('labels each post with its number, length and files', () => {
    const input = threadSeams(
      t,
      plan([{ content: 'We shipped.' }, { content: 'Scheduled **threads**.' }]),
      opts,
    )!
    expect(input.seams.map((s) => s.label)).toEqual([
      'Post 1 · 11 / 280',
      'Post 2 · 22 / 280',
    ])
    expect(input.seams[1]).toMatchObject({
      kind: 'divider',
      aria: 'Post 2 of 2, 22 of 280 characters',
      needle: 'Scheduled threads.',
      warn: false,
    })
  })

  it('names the media a post carries', () => {
    const input = threadSeams(
      t,
      plan(
        [{ content: 'One post here.' }, { content: 'Two post here.' }],
        [{ id: 'a', mime_type: 'image/png', segment_index: 1 }],
      ),
      opts,
    )!
    expect(input.seams[1].label).toBe('Post 2 · 14 / 280 · 1 image')
  })

  it('marks a length break, and a post the gate refuses', () => {
    const input = threadSeams(
      t,
      plan([
        { content: 'One post here.', ends: 'auto' },
        { content: 'Two post here.', long: true },
      ]),
      opts,
    )!
    expect(input.seams[1]).toMatchObject({
      kind: 'auto',
      label: 'Post 2 · 14 / 280 · auto break',
      warn: true,
    })
    expect(input.breakLabel).toBe('Break here myself')
  })

  it('draws nothing for one post or no answer', () => {
    expect(threadSeams(t, plan([{ content: 'Alone.' }]), opts)).toBeNull()
    expect(
      threadSeams(
        t,
        planThread({
          chain: true,
          content: 'x',
          preview: undefined,
          attachments: [],
          imageCap: 4,
          videoCap: 1,
        }),
        opts,
      ),
    ).toBeNull()
  })

  it('carries a stale answer and a locked post through', () => {
    const input = threadSeams(
      t,
      plan([{ content: 'One.' }, { content: 'Two.' }]),
      { stale: true, locked: true },
    )!
    expect(input).toMatchObject({ stale: true, locked: true })
  })
})
