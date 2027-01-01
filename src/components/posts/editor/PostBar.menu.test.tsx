import type { ReactNode } from 'react'
import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { renderWithProviders } from '@/test/renderWithProviders'

/** The bar's ⋮ (4.1-C, CON-674): the message's moves first, over a rule. */

const { PostBar } = await import('./PostBar')

const bar = (messageItems?: ReactNode) => (
  <PostBar
    campaignId="c1"
    postId="p1"
    title="Why we stopped writing briefs"
    status="draft"
    saving={false}
    buttons={[]}
    back={null}
    publishStatus={null}
    pending={false}
    onBlocked={() => {}}
    onDownloadMarkdown={() => {}}
    onDeletePost={() => {}}
    messageItems={messageItems}
  />
)

async function openMenu(messageItems?: ReactNode) {
  await renderWithProviders(bar(messageItems))
  fireEvent.pointerDown(screen.getByRole('button', { name: 'More actions' }), {
    button: 0,
    ctrlKey: false,
  })
}

describe('the PostBar ⋮', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]', { status: 200 })),
    )
  })

  it('leads with the message’s moves, with no rule before Delete', async () => {
    await openMenu(
      <>
        <DropdownMenuItem>Make this the original</DropdownMenuItem>
        <DropdownMenuItem>Unlink from the original</DropdownMenuItem>
      </>,
    )
    const menu = screen.getByRole('menu')
    const items = Array.from(
      menu.querySelectorAll('[role="menuitem"], [role="separator"]'),
    ).map((el) =>
      el.getAttribute('role') === 'separator' ? '—' : el.textContent,
    )
    expect(items).toEqual([
      'Make this the original',
      'Unlink from the original',
      '—',
      'Download as Markdown',
      'Delete post',
    ])
  })

  it('has no top group and no rule for a post in no message', async () => {
    await openMenu()
    expect(screen.queryByRole('separator')).toBeNull()
  })
})
