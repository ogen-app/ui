import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { planThread } from '@/lib/threadSequence'
import type { Post } from '@/types/posts'
import { PostPreviewPanel } from './PostPreviewPanel'

/**
 * What the preview says about a thread it has no posts to draw for yet
 * (CON-585): the loading rows, the no-platform line, and the note about
 * "each post below", which only goes under posts that are there.
 */

const platform = {
  current: {
    zernioId: 'twitter',
    name: 'X',
    icon: () => null,
    color: 'currentColor',
    postTypes: [{ slug: 'thread', label: 'Thread' }],
  } as object | null,
}

vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({ resolve: () => platform.current }),
}))
vi.mock('@/hooks/usePublishingAccount', () => ({
  usePublishingAccount: () => ({
    name: null,
    username: null,
    avatarUrl: null,
    connected: true,
  }),
}))
vi.mock('@/hooks/useCharLimit', () => ({
  useCharLimit: () => ({ limit: 280, titleLimit: null, ready: true }),
}))

const x = platform.current

beforeEach(() => {
  platform.current = x
})

const NOTE =
  'A thread: each post below goes out separately, replying to the one before it.'

function post(over: Partial<Post> = {}): Post {
  return {
    id: 'p1',
    campaign_id: 'c1',
    platform_id: 'x',
    platform_post_type: 'thread',
    title: '',
    content: 'One\n\n***\n\nTwo',
    published_at: null,
    scheduled_at: null,
    thread_segments: [],
    ...over,
  } as unknown as Post
}

const base = {
  chain: true,
  content: 'One\n\n***\n\nTwo',
  attachments: [],
  imageCap: 4,
  videoCap: 1,
}

const segments = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ content: `Post ${i + 1}` }))

const rows = () =>
  screen.getByTestId('thread-pending-rows').querySelectorAll(':scope > div')
    .length

describe('PostPreviewPanel on a thread with nothing drawn', () => {
  it('says what it is waiting for, over one row per post the thread had', () => {
    render(
      <PostPreviewPanel
        doc={post({ thread_segments: segments(5) as Post['thread_segments'] })}
        postType="thread"
        attachments={[]}
        sequence={planThread({ ...base, preview: undefined })}
      />,
    )
    expect(
      screen.getByText('Working out how this breaks into posts…'),
    ).toBeVisible()
    expect(rows()).toBe(5)
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument()
  })

  it('draws three rows for a thread never split, and never more than eight', () => {
    const { unmount } = render(
      <PostPreviewPanel
        doc={post()}
        postType="thread"
        attachments={[]}
        sequence={planThread({ ...base, preview: undefined })}
      />,
    )
    expect(rows()).toBe(3)
    unmount()

    render(
      <PostPreviewPanel
        doc={post({
          thread_segments: segments(20) as Post['thread_segments'],
        })}
        postType="thread"
        attachments={[]}
        sequence={planThread({ ...base, preview: undefined })}
      />,
    )
    expect(rows()).toBe(8)
  })

  it('says nothing about posts below a failure or an empty body', () => {
    const { unmount } = render(
      <PostPreviewPanel
        doc={post()}
        postType="thread"
        attachments={[]}
        sequence={planThread({ ...base, preview: undefined, failed: true })}
        onRetry={() => {}}
      />,
    )
    expect(screen.getByText(/Couldn't work out how this splits/)).toBeVisible()
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument()
    unmount()

    render(
      <PostPreviewPanel
        doc={post({ content: '' })}
        postType="thread"
        attachments={[]}
        sequence={planThread({
          ...base,
          content: '',
          preview: undefined,
          idle: 'empty',
        })}
      />,
    )
    expect(
      screen.getByText('Write the thread, and the preview shows each post.'),
    ).toBeVisible()
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument()
  })

  it('says it under the posts once they are drawn', () => {
    render(
      <PostPreviewPanel
        doc={post()}
        postType="thread"
        attachments={[]}
        sequence={planThread({
          ...base,
          preview: {
            segments: ['One', 'Two'].map((content) => ({
              content,
              char_count: content.length,
              start: 0,
              end: 0,
              break: 'end' as const,
              errors: [],
            })),
            limit: 280,
            max_segments: 25,
            valid: true,
            errors: [],
          },
        })}
      />,
    )
    expect(screen.getByText(NOTE)).toBeVisible()
  })
})

describe('PostPreviewPanel with no platform', () => {
  beforeEach(() => {
    platform.current = null
  })

  it('names the two networks a thread splits for', () => {
    render(
      <PostPreviewPanel doc={post({ platform_id: '' })} attachments={[]} />,
    )
    expect(
      screen.getByText('Pick X or Threads to see how this splits.'),
    ).toBeVisible()
  })

  it('names them for an automatic post whose dividers will make it a thread', () => {
    render(
      <PostPreviewPanel
        doc={post({ platform_id: '', platform_post_type: '' })}
        postType=""
        attachments={[]}
      />,
    )
    expect(
      screen.getByText('Pick X or Threads to see how this splits.'),
    ).toBeVisible()
  })

  it('asks for any platform on every other post', () => {
    render(
      <PostPreviewPanel
        doc={post({
          platform_id: '',
          platform_post_type: '',
          content: 'Just one post.',
        })}
        postType=""
        attachments={[]}
      />,
    )
    expect(
      screen.getByText(
        'Pick a platform for this post and its preview appears here.',
      ),
    ).toBeVisible()
    expect(screen.queryByText(/Pick X or Threads/)).not.toBeInTheDocument()
  })
})
