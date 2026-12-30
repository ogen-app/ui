import { describe, expect, it } from 'vitest'
import type { PublisherAccount } from '@/types/campaigns'
import type { PieceSummary } from '@/types/posts'
import { adaptTargets } from './adaptTargets'

const account = (id: string, display_name: string) =>
  ({ id, display_name, username: id }) as PublisherAccount

const ACCOUNTS: Record<string, PublisherAccount[]> = {
  linkedin: [account('li-nw', 'Northwind'), account('li-mk', 'Marta')],
  twitter: [account('x-nw', 'Northwind')],
  facebook: [account('fb-nw', 'Northwind')],
  mastodon: [],
}

const piece: PieceSummary = {
  id: 'pc1',
  original_post_id: 'li',
  is_original: true,
  size: 2,
  ready: 0,
  members: [
    {
      post_id: 'li',
      platform_id: 'linkedin',
      social_account_id: 'li-nw',
      post_type: 'text-post',
      status: 'draft',
      scheduled_at: null,
    },
    {
      post_id: 'fb',
      platform_id: 'facebook',
      social_account_id: 'fb-nw',
      post_type: 'text-post',
      status: 'draft',
      scheduled_at: null,
    },
  ],
}

const target = (platformId: string) => ({
  platformId,
  postType: platformId === 'twitter' ? 'thread' : '',
  splits: platformId === 'twitter',
})

describe('adaptTargets (CON-639)', () => {
  const rows = adaptTargets({
    targets: ['linkedin', 'twitter', 'facebook', 'mastodon'].map(target),
    accountsOf: (id) => ACCOUNTS[id] ?? [],
    piece,
    self: { platformId: 'linkedin', accountId: 'li-nw' },
  })
  const byKey = Object.fromEntries(
    rows.map((r) => [`${r.platformId}:${r.accountId ?? ''}`, r]),
  )

  it('makes a row per account, the post’s own left to Duplicate', () => {
    expect(Object.keys(byKey)).toEqual([
      'linkedin:li-mk',
      'twitter:x-nw',
      'facebook:fb-nw',
      'mastodon:',
    ])
  })

  it('names the account only where the platform has several', () => {
    expect(byKey['linkedin:li-mk'].accountName).toBe('Marta')
    expect(byKey['twitter:x-nw'].accountName).toBeUndefined()
  })

  it('marks accounts the message already has a post on', () => {
    expect(byKey['facebook:fb-nw'].already).toBe(true)
    expect(byKey['twitter:x-nw'].already).toBe(false)
  })

  it('keeps what each becomes', () => {
    expect(byKey['twitter:x-nw']).toMatchObject({
      postType: 'thread',
      splits: true,
    })
  })
})
