import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'

import { AccountCell } from './AccountCell'
import type { Post } from '@/types/posts'

/**
 * The posts table's Account cell (CON-550). The network badge on the picture
 * is `aria-hidden`, and the column used to be the only place a row named its
 * network, so the name has to survive for a screen reader.
 */

const account = vi.hoisted(() => ({ name: 'Alex Rivera' as string | null }))

vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({ resolve: () => ({ name: 'LinkedIn' }) }),
}))
vi.mock('@/hooks/usePublishingAccount', () => ({
  usePublishingAccount: () => ({ name: account.name, avatarUrl: null }),
}))

const post = {
  platform_id: 'p1',
  social_account_id: 'a1',
  social_account: null,
  platform: { name: 'LinkedIn' },
} as unknown as Post

describe('AccountCell', () => {
  it('names the account, and the network for a screen reader', () => {
    account.name = 'Alex Rivera'
    const { container } = render(<AccountCell post={post} />)
    expect(container.textContent).toContain('Alex Rivera')
    expect(container.querySelector('.sr-only')?.textContent?.trim()).toBe(
      'LinkedIn',
    )
  })

  it('falls back to the platform when the post has no account', () => {
    account.name = null
    const { container } = render(<AccountCell post={post} />)
    expect(container.textContent).toBe('LinkedIn')
  })
})
