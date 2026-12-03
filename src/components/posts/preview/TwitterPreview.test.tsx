import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'

import { TwitterPreview } from './TwitterPreview'
import { ThreadsPreview } from './ThreadsPreview'
import type { PreviewProps, PreviewSequenceItem } from './types'

/**
 * One verdict for "too long" (CON-556): the cards draw the over-limit line on
 * the gate's word (`over`, off the post's own errors) and on nothing else — a
 * post the browser would count as long but the gate passed gets no line, and
 * the reverse.
 */

const base: PreviewProps = {
  text: '',
  title: '',
  media: [],
  postType: 'thread',
  author: { name: 'Ogen', username: 'getogen' },
  timeLabel: 'now',
  charLimit: 280,
}

const item = (text: string, over: boolean): PreviewSequenceItem => ({
  text,
  media: [],
  count: [...text].length,
  over,
})

describe.each([
  ['X', TwitterPreview],
  ['Threads', ThreadsPreview],
])('the %s card', (_name, Card) => {
  it('marks only the posts the gate refused', () => {
    const { getAllByText } = render(
      <Card
        {...base}
        sequence={[item('Short', false), item('x'.repeat(300), true)]}
      />,
    )
    expect(
      getAllByText('300/280 characters — this post is too long'),
    ).toHaveLength(1)
  })

  it('takes the gate at its word over a count of its own', () => {
    // 300 characters by the browser's count, passed by the gate (it counts
    // visible text): no line, because the gate is the only verdict.
    const { queryByText } = render(
      <Card {...base} sequence={[item('x'.repeat(300), false)]} />,
    )
    expect(queryByText(/this post is too long/)).not.toBeInTheDocument()
  })
})
