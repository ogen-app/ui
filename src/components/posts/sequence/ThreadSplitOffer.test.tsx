import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { ThreadSplitOffer } from './ThreadSplitOffer'
import type { SplitOffer } from '@/lib/threadSplit'

/**
 * The offer above a long post (CON-558): the figures, the two ways on, and —
 * over the thread's cap — only the rewrite, with the reason.
 */

function renderOffer(offer: SplitOffer, over = {}) {
  const props = {
    offer,
    platform: 'Threads',
    onSplit: vi.fn(),
    onRewrite: vi.fn(),
    splitting: false,
    rewriting: false,
    ...over,
  }
  render(<ThreadSplitOffer {...props} />)
  return props
}

const split = (name: RegExp | string) => screen.getByRole('button', { name })

describe('ThreadSplitOffer', () => {
  it('says how long it is, what it splits into, and splits on the button', () => {
    const props = renderOffer({
      state: 'split',
      length: 906,
      limit: 500,
      posts: 3,
    })
    expect(
      screen.getByText(/characters, written for a longer format/).textContent,
    ).toBe(
      '906 characters, written for a longer format. A post on Threads takes 500.',
    )
    expect(
      screen.getByText(
        'Splitting keeps every word and makes 3 posts. You can move or remove any break.',
      ),
    ).toBeTruthy()

    // Split first, then rewrite — the order the keyboard reaches them in.
    const buttons = screen.getAllByRole('button').map((b) => b.textContent)
    expect(buttons).toEqual(['Split into a thread', 'Rewrite as a thread'])

    fireEvent.click(split('Split into a thread'))
    expect(props.onSplit).toHaveBeenCalledOnce()
    fireEvent.click(split('Rewrite as a thread'))
    expect(props.onRewrite).toHaveBeenCalledOnce()
  })

  it('promises no count before the preview has one', () => {
    renderOffer({ state: 'split', length: 906, limit: 500, posts: null })
    expect(
      screen.getByText(
        'Splitting keeps every word. You can move or remove any break.',
      ),
    ).toBeTruthy()
  })

  it('over the cap, offers only the rewrite and says why', () => {
    renderOffer({ state: 'rewriteOnly', length: 20_000, limit: 500, max: 25 })
    expect((split('Split into a thread') as HTMLButtonElement).disabled).toBe(
      true,
    )
    expect((split('Rewrite as a thread') as HTMLButtonElement).disabled).toBe(
      false,
    )
    expect(
      screen.getByText(
        'This would be more than 25 posts, so only a rewrite will fit.',
      ),
    ).toBeTruthy()
    // The rewrite is the way on, so it is the primary.
    expect(split('Rewrite as a thread').className).toContain('bg-accent')
    expect(split('Split into a thread').className).not.toContain('bg-accent')
  })

  it('holds both while the assistant is already rewriting', () => {
    renderOffer(
      { state: 'split', length: 906, limit: 500, posts: 3 },
      { rewriting: true },
    )
    expect((split('Split into a thread') as HTMLButtonElement).disabled).toBe(
      true,
    )
  })
})
