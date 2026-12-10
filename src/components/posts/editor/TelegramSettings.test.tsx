import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { PublisherAccount } from '@/types/campaigns'
import type { Post } from '@/types/posts'
import { TopicRow } from './TelegramSettings'

const topics = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}))
vi.mock('@/hooks/useTelegram', () => ({
  useTelegramTopics: () => topics.current,
}))

const account = {
  id: 'acc1',
  display_name: 'Ogen team',
  username: 'ogenteam',
} as PublisherAccount
const doc = { platform_options: {} } as Post

async function openPicker() {
  render(
    <TopicRow
      doc={doc}
      account={account}
      changeDoc={vi.fn()}
      readOnly={false}
    />,
  )
  await userEvent.click(
    screen.getByRole('button', { name: 'Change the topic' }),
  )
}

describe('TopicRow', () => {
  it('says the recent topics failed to load, and asks again on retry', async () => {
    const refetch = vi.fn()
    topics.current = { isError: true, isFetching: false, refetch }
    await openPicker()
    expect(
      screen.getByText("Couldn't load the recent topics."),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(refetch).toHaveBeenCalledOnce()
    // General is still there to pick.
    expect(screen.getByRole('button', { name: /General/ })).toBeInTheDocument()
  })

  it('says nothing of a failure for a chat with no recent topics', async () => {
    topics.current = { isError: false, isFetching: false, data: [] }
    await openPicker()
    expect(
      screen.queryByText("Couldn't load the recent topics."),
    ).not.toBeInTheDocument()
  })
})
