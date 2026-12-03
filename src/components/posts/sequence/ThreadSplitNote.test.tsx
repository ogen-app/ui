import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'

import { ThreadSplitNote } from './ThreadSplitNote'
import type { ThreadPlan } from '@/lib/threadSequence'

/**
 * The note under the editor never says "working it out" for good (CON-556):
 * each state with no split to report has its own sentence, and a failed
 * request offers a retry.
 */

function plan(over: Partial<ThreadPlan<unknown>> = {}): ThreadPlan<unknown> {
  return {
    posts: [],
    state: 'ready',
    rule: 'divider',
    charLimit: 280,
    pending: false,
    outdated: false,
    maxPosts: 25,
    overflowed: false,
    singular: true,
    ...over,
  }
}

const posts = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    position: i + 1,
    text: `p${i}`,
    count: 2,
    source: `p${i}`,
    endsWith: 'divider' as const,
    runt: false,
    attachments: [],
    images: 0,
    videos: 0,
    issues: [],
  }))

describe('ThreadSplitNote', () => {
  it('offers a retry when asking failed with nothing to show', () => {
    const onRetry = vi.fn()
    const { getByText, getByRole } = render(
      <ThreadSplitNote
        plan={plan({ state: 'error', pending: true })}
        onRetry={onRetry}
      />,
    )
    expect(getByText("Couldn't work out how this splits.")).toBeInTheDocument()
    fireEvent.click(getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('says the last split may be out of date, and still shows it', () => {
    const { getByText, getByRole } = render(
      <ThreadSplitNote
        plan={plan({ posts: posts(3), singular: false, outdated: true })}
        onRetry={() => {}}
      />,
    )
    expect(
      getByText('Publishes as 3 posts, broken where you put a divider.'),
    ).toHaveClass('opacity-50')
    expect(getByText('This may be out of date.')).toBeInTheDocument()
    expect(getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('names an empty body and a missing platform', () => {
    const empty = render(
      <ThreadSplitNote plan={plan({ state: 'empty', pending: true })} />,
    )
    expect(
      empty.getByText('Write the thread, and the preview shows each post.'),
    ).toBeInTheDocument()
    empty.unmount()

    const { getByText } = render(
      <ThreadSplitNote plan={plan({ state: 'noPlatform', pending: true })} />,
    )
    expect(
      getByText('Pick X or Threads to see how this splits.'),
    ).toBeInTheDocument()
  })

  it("quotes the server's post cap", () => {
    const { getByText } = render(
      <ThreadSplitNote
        plan={plan({
          posts: posts(13),
          singular: false,
          maxPosts: 12,
          overflowed: true,
        })}
      />,
    )
    expect(getByText(/more than 12 posts/)).toBeInTheDocument()
  })
})
