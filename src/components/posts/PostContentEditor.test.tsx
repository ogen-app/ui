import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { seamNeedle } from '@/lib/threadSeams'
import { PostContentEditor } from './PostContentEditor'
import type { ThreadSeamInput } from './editor/threadSeamPlugin'

/**
 * The seams in the mounted editor (CON-557): the plugin rides BlockNote's
 * own extension list, draws a label where each post begins, and "Break here
 * myself" saves a divider into the body without touching a word.
 */

vi.mock('@/services/api/images', () => ({ uploadImage: vi.fn() }))

const BODY =
  'One post here.\n\n***\n\nTwo starts. Three starts here after a cut.'

function seams(locked = false): ThreadSeamInput {
  return {
    stale: false,
    locked,
    breakLabel: 'Break here myself',
    seams: [
      {
        label: 'Post 1 · 14 / 280',
        aria: 'Post 1 of 3',
        warn: false,
        kind: 'start',
        needle: seamNeedle('One post here.'),
      },
      {
        label: 'Post 2 · 12 / 280',
        aria: 'Post 2 of 3',
        warn: true,
        kind: 'divider',
        needle: seamNeedle('Two starts.'),
      },
      {
        label: 'Post 3 · 30 / 280 · auto break',
        aria: 'Post 3 of 3',
        warn: false,
        kind: 'auto',
        needle: seamNeedle('Three starts here after a cut.'),
      },
    ],
  }
}

describe('PostContentEditor on a thread', () => {
  it('labels each post where it begins', async () => {
    const { container } = render(
      <PostContentEditor
        content={BODY}
        onContentChange={() => {}}
        thread={seams()}
      />,
    )
    await waitFor(() =>
      expect(container.querySelectorAll('.thread-seam')).toHaveLength(3),
    )
    const labels = [...container.querySelectorAll('.thread-seam')].map((el) =>
      el.getAttribute('aria-label'),
    )
    expect(labels).toEqual(['Post 1 of 3', 'Post 2 of 3', 'Post 3 of 3'])
    expect(container.querySelector('.thread-seam--warn')).toHaveTextContent(
      'Post 2 · 12 / 280',
    )
    expect(container.querySelectorAll('.thread-seam-rule')).toHaveLength(1)
  })

  it('makes a length break a divider of the author’s own', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const onContentChange = vi.fn()
    const { findByRole } = render(
      <PostContentEditor
        content={BODY}
        onContentChange={onContentChange}
        thread={seams()}
      />,
    )
    fireEvent.click(await findByRole('button', { name: 'Break here myself' }))
    await act(async () => {
      vi.advanceTimersByTime(600)
    })
    vi.useRealTimers()
    expect(onContentChange).toHaveBeenLastCalledWith(
      'One post here.\n\n***\n\nTwo starts.\n\n***\n\nThree starts here after a cut.\n',
    )
  })

  it('offers no break on a locked post', async () => {
    const { container, queryByRole } = render(
      <PostContentEditor
        content={BODY}
        onContentChange={() => {}}
        readOnly
        thread={seams(true)}
      />,
    )
    await waitFor(() =>
      expect(container.querySelectorAll('.thread-seam')).toHaveLength(3),
    )
    expect(queryByRole('button', { name: 'Break here myself' })).toBeNull()
  })

  it('offers no break while the assistant is rewriting the post', async () => {
    const { container, queryByRole } = render(
      <PostContentEditor
        content={BODY}
        onContentChange={() => {}}
        busy
        thread={seams()}
      />,
    )
    await waitFor(() =>
      expect(container.querySelectorAll('.thread-seam')).toHaveLength(3),
    )
    expect(queryByRole('button', { name: 'Break here myself' })).toBeNull()
  })

  it('finds a post past its divider when post 1 says the same words', async () => {
    const { container } = render(
      <PostContentEditor
        content={'Intro. Next step.\n\n***\n\nNext step.'}
        onContentChange={() => {}}
        thread={{
          ...seams(),
          seams: [
            { ...seams().seams[0], needle: 'Intro.' },
            { ...seams().seams[1], needle: 'Next step.' },
          ],
        }}
      />,
    )
    await waitFor(() =>
      expect(container.querySelectorAll('.thread-seam')).toHaveLength(2),
    )
    // The second seam opens the paragraph after the divider, not post 1.
    const second = container.querySelectorAll('.thread-seam')[1]
    expect(second.closest('p, [data-content-type]')?.textContent).toBe(
      'Post 2 · 12 / 280Next step.',
    )
  })

  it('draws nothing on a post that is not a thread', async () => {
    const { container, findByText } = render(
      <PostContentEditor content={BODY} onContentChange={() => {}} />,
    )
    await findByText(/One post here/)
    expect(container.querySelector('.thread-seam')).toBeNull()
  })
})
