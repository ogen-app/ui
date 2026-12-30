import { useRef } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { LIST_ROW, useListKeys } from '@/hooks/useListKeys'
import { useCalendarPeekStore } from '@/stores/calendarPeekStore'
import type { PieceMember, Post } from '@/types/posts'
import { rowData } from './memberRow'
import { usePieceKeys } from './usePieceKeys'

beforeAll(() => {
  // jsdom lays nothing out, so it has no `scrollIntoView` to call.
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  act(() => {
    useCalendarPeekStore.getState().close()
    useCalendarPeekStore.getState().stopAdapting()
  })
})

/** A message of four, in member order; `x3` is folded out of sight. */
const MEMBERS = ['li', 'fb', 'x3', 'ig'].map((id): PieceMember => ({
  post_id: id,
  platform_id: id,
  social_account_id: '',
  post_type: 'text',
  status: 'draft',
  scheduled_at: null,
}))
const inPiece = (id: string): Post =>
  ({
    id,
    campaign_id: 'c1',
    piece: {
      id: 'pc1',
      original_post_id: 'li',
      is_original: id === 'li',
      size: 4,
      ready: 0,
      members: MEMBERS,
    },
  }) as Post
const POSTS: Post[] = [
  ...['li', 'fb', 'x3', 'ig'].map(inPiece),
  { id: 'solo', campaign_id: 'c1', piece: null } as Post,
]
/** What the grid draws, in DOM order — not member order. */
const DRAWN = ['ig', 'solo', 'li', 'fb']

function Grid() {
  const ref = useRef<HTMLDivElement>(null)
  const rowActions = usePieceKeys(POSTS, ref)
  useListKeys(ref, { pinned: 0, rowActions })
  return (
    <div ref={ref}>
      {DRAWN.map((id) => (
        <div
          key={id}
          {...LIST_ROW}
          {...rowData(POSTS.find((p) => p.id === id)!)}
          data-testid={id}
        >
          {id}
        </div>
      ))}
    </div>
  )
}

const press = (key: string) =>
  act(() => {
    fireEvent.keyDown(document.activeElement ?? document.body, { key })
  })
const focus = (id: string) => act(() => screen.getByTestId(id).focus())

describe('the calendar keys for a message (CON-637)', () => {
  it('peeks at the message of the post under the cursor with Space', () => {
    render(<Grid />)
    focus('fb')
    press(' ')
    expect(useCalendarPeekStore.getState()).toMatchObject({
      pieceId: 'pc1',
      fromPostId: 'fb',
      fromRow: true,
    })
  })

  it('leaves Space alone on a post in no message', () => {
    render(<Grid />)
    focus('solo')
    press(' ')
    expect(useCalendarPeekStore.getState().pieceId).toBeNull()
  })

  it('walks the message in member order with n and p, past what is not drawn', () => {
    render(<Grid />)
    focus('li')
    press('n')
    expect(document.activeElement).toBe(screen.getByTestId('fb'))
    // `x3` is folded out of sight, so `n` goes on to Instagram.
    press('n')
    expect(document.activeElement).toBe(screen.getByTestId('ig'))
    // And stops at the end.
    press('n')
    expect(document.activeElement).toBe(screen.getByTestId('ig'))
    press('p')
    expect(document.activeElement).toBe(screen.getByTestId('fb'))
  })

  it('adapts the message’s original with a, wherever the cursor is (CON-639)', () => {
    render(<Grid />)
    focus('ig')
    press('a')
    expect(useCalendarPeekStore.getState().adapting).toEqual({
      originalPostId: 'li',
      campaignId: 'c1',
    })
    act(() => useCalendarPeekStore.getState().stopAdapting())
    focus('solo')
    press('a')
    expect(useCalendarPeekStore.getState().adapting).toEqual({
      originalPostId: 'solo',
      campaignId: 'c1',
    })
  })
})
