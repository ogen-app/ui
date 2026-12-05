import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { formatDate } from '@/lib/intl'
import { PostLockNotice } from './PostLockNotice'

/** The one line that says why a post is read-only, and until when (CON-585). */

const AT = '2026-12-08T09:00:00Z'

describe('PostLockNotice', () => {
  it('says when a scheduled post goes out, and how to edit it', () => {
    render(<PostLockNotice status="scheduled" scheduledAt={AT} />)
    const when = formatDate(AT, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
    expect(
      screen.getByText(`Scheduled for ${when}. Unschedule to edit.`),
    ).toBeVisible()
  })

  it('keeps the plain sentence for a scheduled post with no date', () => {
    render(<PostLockNotice status="scheduled" scheduledAt={null} />)
    expect(
      screen.getByText(
        'This post is scheduled. Unschedule it to make changes.',
      ),
    ).toBeVisible()
  })

  it('offers no way out of a published post', () => {
    render(<PostLockNotice status="published" scheduledAt={AT} />)
    expect(screen.getByText(/This post is published/)).toBeVisible()
    expect(screen.queryByText(/Unschedule/)).not.toBeInTheDocument()
  })

  it('says nothing about a post that is not locked', () => {
    const { container } = render(
      <PostLockNotice status="draft" scheduledAt={AT} />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
