import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { PostsListFrame } from './PostsListFrame'

vi.mock('./AddPostAction', () => ({ AddPostAction: () => null }))
vi.mock('@/components/page-primitives/PageHeader', () => ({
  PageHeader: () => null,
}))

it('takes the closed warnings out of the tab order while they stay drawn', () => {
  const frame = (open: boolean) => (
    <PostsListFrame
      campaignId="c1"
      drawer={open ? <button>Fix it</button> : null}
    >
      list
    </PostsListFrame>
  )
  const { rerender } = render(frame(true))
  const drawer = screen.getByRole('complementary')
  expect(drawer).not.toHaveAttribute('inert')

  rerender(frame(false))
  expect(screen.getByText('Fix it')).toBeInTheDocument()
  expect(drawer).toHaveAttribute('inert')
})
