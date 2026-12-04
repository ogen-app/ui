import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'

import { ThreadSummary } from './ThreadSummary'
import type { ThreadIssue, ThreadPlan } from '@/lib/threadSequence'

/**
 * The summary beside the title (CON-584): the total and the rule when there
 * is a split, and why not when there is none — never "working it out" for
 * good (CON-556).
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

const posts = (n: number, issues: (i: number) => ThreadIssue[] = () => []) =>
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
    issues: issues(i),
  }))

describe('ThreadSummary', () => {
  it('says how many posts, where, and to what limit', () => {
    const { container } = render(
      <ThreadSummary
        plan={plan({ posts: posts(3), singular: false })}
        platform="X"
      />,
    )
    expect(container).toHaveTextContent('3 posts · X · 280 characters each')
  })

  it('counts the posts over the limit, in the warning colour', () => {
    const { getByText } = render(
      <ThreadSummary
        plan={plan({
          posts: posts(3, (i) => (i === 2 ? ['too-long'] : [])),
          singular: false,
        })}
        platform="X"
      />,
    )
    expect(getByText('· 1 over the limit')).toHaveClass('text-warning')
  })

  it('offers a retry when asking failed with nothing to show', () => {
    const onRetry = vi.fn()
    const { getByText, getByRole } = render(
      <ThreadSummary
        plan={plan({ state: 'error', pending: true })}
        platform="X"
        onRetry={onRetry}
      />,
    )
    expect(getByText("Couldn't work out how this splits.")).toBeInTheDocument()
    fireEvent.click(getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('says the last split may be out of date, and still shows it', () => {
    const { getByText, getByRole } = render(
      <ThreadSummary
        plan={plan({ posts: posts(3), singular: false, outdated: true })}
        platform="X"
        onRetry={() => {}}
      />,
    )
    expect(getByText(/3 posts · X/)).toHaveClass('opacity-50')
    expect(getByText('This may be out of date.')).toBeInTheDocument()
    expect(getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('names an empty body and a missing platform', () => {
    const empty = render(
      <ThreadSummary
        plan={plan({ state: 'empty', pending: true })}
        platform="X"
      />,
    )
    expect(
      empty.getByText('Write the thread, and the preview shows each post.'),
    ).toBeInTheDocument()
    empty.unmount()

    const { getByText } = render(
      <ThreadSummary
        plan={plan({ state: 'noPlatform', pending: true })}
        platform=""
      />,
    )
    expect(
      getByText('Pick X or Threads to see how this splits.'),
    ).toBeInTheDocument()
  })

  it("quotes the server's post cap", () => {
    const { getByText } = render(
      <ThreadSummary
        plan={plan({
          posts: posts(13),
          singular: false,
          maxPosts: 12,
          overflowed: true,
        })}
        platform="X"
      />,
    )
    expect(getByText(/more than 12 posts/)).toBeInTheDocument()
  })
})
