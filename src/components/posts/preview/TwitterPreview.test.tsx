import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

import { TwitterPreview } from './TwitterPreview'
import { ThreadsPreview } from './ThreadsPreview'
import type { PreviewProps, PreviewSequenceItem } from './types'

/**
 * A thread on the X and Threads cards (CON-556/557): each post's problems are
 * the panel's words off the plan's verdicts, never a count the card makes;
 * each post is numbered and points back at the editor; and the feed view is
 * the first post alone.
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

const item = (text: string, problems: string[] = []): PreviewSequenceItem => ({
  text,
  media: [],
  problems,
})

const THREAD = [
  item('Short'),
  item('x'.repeat(300), ['Too long · 300 / 280']),
  item('Third'),
]

describe.each([
  ['X', TwitterPreview],
  ['Threads', ThreadsPreview],
])('the %s card', (_name, Card) => {
  it('draws the problems it is given, under their post', () => {
    render(<Card {...base} sequence={THREAD} />)
    expect(screen.getAllByText('Too long · 300 / 280')).toHaveLength(1)
  })

  it('takes the verdict at its word over a count of its own', () => {
    // 300 characters by the browser's count, passed by the gate: no line.
    render(<Card {...base} sequence={[item('x'.repeat(300)), item('y')]} />)
    expect(screen.queryByText(/Too long/)).not.toBeInTheDocument()
  })

  it('numbers each post, and goes to it in the editor when pressed', () => {
    const onSelectPost = vi.fn()
    render(
      <Card
        {...base}
        sequence={THREAD}
        current={1}
        onSelectPost={onSelectPost}
      />,
    )
    expect(screen.getByText('2/3')).toBeInTheDocument()
    const second = screen.getByRole('button', {
      name: 'Post 2 of 3 — go to it in the editor',
    })
    expect(second).toHaveAttribute('aria-current', 'true')
    expect(second).toHaveClass('bg-accent/5')
    fireEvent.click(second)
    expect(onSelectPost).toHaveBeenCalledWith(1)
    fireEvent.keyDown(
      screen.getByRole('button', {
        name: 'Post 3 of 3 — go to it in the editor',
      }),
      { key: 'Enter' },
    )
    expect(onSelectPost).toHaveBeenLastCalledWith(2)
  })

  it('shows only the first post in the feed', () => {
    render(<Card {...base} sequence={THREAD} feed={{ replies: 2 }} />)
    expect(screen.getByText('Short')).toBeInTheDocument()
    expect(screen.queryByText('Third')).not.toBeInTheDocument()
    expect(screen.queryByText('1/3')).not.toBeInTheDocument()
  })
})

it('offers the rest of the thread the way X does', () => {
  render(<TwitterPreview {...base} sequence={THREAD} feed={{ replies: 2 }} />)
  expect(screen.getByText('Show this thread')).toBeInTheDocument()
})

it('counts the replies the way Threads does', () => {
  render(<ThreadsPreview {...base} sequence={THREAD} feed={{ replies: 2 }} />)
  expect(screen.getByText('2 replies')).toBeInTheDocument()
})

it('leaves a carousel’s own controls to the carousel', () => {
  const onSelectPost = vi.fn()
  const image = (id: string) => ({
    id,
    url: `https://x.test/${id}.png`,
    kind: 'image' as const,
    durationMs: 0,
    width: 0,
    height: 0,
  })
  render(
    <ThreadsPreview
      {...base}
      sequence={[
        { text: 'One', media: [image('a'), image('b')], problems: [] },
        item('Two'),
      ]}
      onSelectPost={onSelectPost}
    />,
  )
  const row = screen.getByRole('button', {
    name: 'Post 1 of 2 — go to it in the editor',
  })
  const control = [...row.querySelectorAll('button')][0]
  expect(control).toBeDefined()
  fireEvent.keyDown(control, { key: 'Enter' })
  fireEvent.click(control)
  expect(onSelectPost).not.toHaveBeenCalled()
})

describe('the feed view of a long first post', () => {
  const long = [item(`${'word '.repeat(120)}end`), item('Two')]

  it('still says what is wrong with it', () => {
    const wrong = [item('One', ['Too long · 300 / 280']), item('Two')]
    render(<TwitterPreview {...base} sequence={wrong} feed={{ replies: 1 }} />)
    expect(screen.getByText('Too long · 300 / 280')).toBeInTheDocument()
  })

  it('folds it as X does', () => {
    render(<TwitterPreview {...base} sequence={long} feed={{ replies: 1 }} />)
    expect(screen.getByText('Show more')).toBeInTheDocument()
  })

  it('folds it as Threads does', () => {
    render(<ThreadsPreview {...base} sequence={long} feed={{ replies: 1 }} />)
    expect(screen.getByText('more')).toBeInTheDocument()
  })
})
