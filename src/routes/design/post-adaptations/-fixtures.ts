import type { QueryClient } from '@tanstack/react-query'
import { postKey } from '@/hooks/usePost'
import { campaignKey } from '@/hooks/useCampaigns'
import { PLATFORMS_KEY } from '@/hooks/usePlatforms'
import { campaignPostsKey } from '@/lib/queryKeys'
import type { Platform } from '@/types/campaigns'
import type { PieceMember, PieceSummary, Post, PostStatus } from '@/types/posts'

/*
 * Fixtures for the CON-639 harness: the boards' message — a LinkedIn
 * original, Facebook, Threads, X and Instagram — on a campaign that also
 * publishes to a second LinkedIn account and Pinterest, and three posts
 * written separately for Link to offer. Inert, so the page renders the same
 * with the API down.
 */

export const CAMPAIGN_ID = 'fixture-campaign'

const FIXED_ISO = '2026-12-01T09:00:00.000Z'
const at = (day: number, hhmm = '09:00') =>
  new Date(`2027-01-${String(day).padStart(2, '0')}T${hhmm}:00`).toISOString()

const NAMES: Record<string, string> = {
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  threads: 'Threads',
  twitter: 'X',
  instagram: 'Instagram',
  pinterest: 'Pinterest',
}

const account = (id: string, display_name: string) => ({
  id,
  username: id,
  display_name,
  avatar_url: '',
  is_active: true,
  connected_at: FIXED_ISO,
})

const ACCOUNTS: Record<string, ReturnType<typeof account>[]> = {
  linkedin: [
    account('li-nw', 'Northwind'),
    account('li-mk', 'Marta Kovalenko'),
  ],
  facebook: [account('fb-nw', 'Northwind')],
  threads: [account('th-nw', 'Northwind')],
  twitter: [account('x-nw', 'Northwind')],
  instagram: [account('ig-nw', 'Northwind')],
  pinterest: [account('pin-nw', 'Northwind')],
}

/** The platform rows the catalog reads, each with its connected accounts. */
export const PLATFORMS = Object.keys(NAMES).map(
  (id) =>
    ({
      id,
      name: NAMES[id],
      zernio_id: id,
      enabled: true,
      connect_supported: true,
      post_types: { 'text-post': 'Text post', thread: 'Thread' },
      supported_post_types:
        id === 'twitter' || id === 'threads'
          ? ['text-post', 'thread']
          : ['text-post'],
      text_constraints: {
        max_content_chars: id === 'twitter' ? 280 : 3000,
        max_title_chars: 0,
      },
      publishers: [
        {
          id: `${id}-pub`,
          name: 'Zernio',
          state: 'connected',
          connected: true,
          supported_post_types: ['text-post', 'thread'],
          accounts: ACCOUNTS[id],
        },
      ],
    }) as unknown as Platform,
)

let seq = 0
function post(overrides: Partial<Post>): Post {
  seq += 1
  return {
    id: `fixture-${seq}`,
    campaign_id: CAMPAIGN_ID,
    platform_id: 'linkedin',
    platform_post_type: 'text-post',
    social_account_id: '',
    title: 'A post',
    content: 'A post.',
    thread_segments: [],
    media_urls: [],
    scheduled_at: null,
    published_at: null,
    status: 'draft',
    cta_type: 'none',
    cta_url: '',
    target_audience_notes: '',
    used_asset_ids: [],
    campaign_type_phase_id: null,
    published_url: '',
    first_comment: '',
    first_comment_delay_minutes: 0,
    first_comment_status: null,
    content_format: null,
    grounding_mode: null,
    created_by: 'fixture',
    created_at: FIXED_ISO,
    updated_at: FIXED_ISO,
    campaign: null,
    platform: null,
    used_assets: [],
    campaign_type_phase: null,
    piece: null,
    ...overrides,
  } as Post
}

const BRIEFS = 'Why we stopped writing briefs'
const BODY =
  'We stopped writing briefs eighteen months ago. Not because briefs are bad, but because ours had turned into a ritual nobody read past the first line.'

const segments = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ content: `Part ${i + 1}` }))

const MESSAGE: Post[] = [
  post({
    id: 'li',
    platform_id: 'linkedin',
    social_account_id: 'li-nw',
    status: 'scheduled',
    scheduled_at: at(15),
  }),
  post({
    id: 'fb',
    platform_id: 'facebook',
    social_account_id: 'fb-nw',
    status: 'scheduled',
    scheduled_at: at(15, '12:30'),
  }),
  post({
    id: 'th',
    platform_id: 'threads',
    social_account_id: 'th-nw',
    platform_post_type: 'thread',
    thread_segments: segments(3),
    status: 'scheduled',
    scheduled_at: at(16, '10:00'),
  }),
  post({
    id: 'x',
    platform_id: 'twitter',
    social_account_id: 'x-nw',
    platform_post_type: 'thread',
    thread_segments: segments(4),
    status: 'draft',
    scheduled_at: at(16, '16:00'),
    behind_original: true,
    original_changed_at: at(12, '11:00'),
    adapted_from_version_id: 'v1',
  }),
  post({
    id: 'ig',
    platform_id: 'instagram',
    social_account_id: 'ig-nw',
    status: 'draft',
    scheduled_at: at(17, '11:00'),
  }),
].map((p) => ({ ...p, title: BRIEFS, content: BODY }))

const members: PieceMember[] = MESSAGE.map((p) => ({
  post_id: p.id,
  platform_id: p.platform_id,
  social_account_id: p.social_account_id,
  post_type: p.platform_post_type,
  status: p.status as PostStatus,
  scheduled_at: p.scheduled_at,
  behind_original: p.behind_original,
}))
const summary = (id: string): PieceSummary => ({
  id: 'pc-briefs',
  original_post_id: 'li',
  is_original: id === 'li',
  size: MESSAGE.length,
  ready: 3,
  members,
})

export const BY_ID: Record<string, Post> = Object.fromEntries(
  MESSAGE.map((p) => [p.id, { ...p, piece: summary(p.id) }]),
)

/** The same X adaptation, scheduled: locked, so the notice only looks. */
export const X_SCHEDULED: Post = { ...BY_ID.x, status: 'scheduled' }

/** A post in no message: "On 1 platform". */
export const SOLO = post({
  id: 'solo',
  title: 'Client spotlight: Oakline',
  content: 'Projects start two days sooner.',
  social_account_id: 'li-nw',
  status: 'draft',
  scheduled_at: at(20),
})

/** Posts written separately, for Link. */
export const OTHERS: Post[] = [
  post({
    id: 'nobody',
    title: 'Briefs nobody reads: what we do instead',
    platform_id: 'pinterest',
    social_account_id: 'pin-nw',
    scheduled_at: at(18, '15:00'),
  }),
  post({
    id: 'tg',
    title: BRIEFS,
    platform_id: 'facebook',
    social_account_id: 'fb-nw',
    status: 'scheduled',
    scheduled_at: at(16),
  }),
  SOLO,
  post({
    id: 'teaser',
    title: 'Spring launch teaser',
    platform_id: 'instagram',
    social_account_id: 'ig-nw',
    status: 'scheduled',
    scheduled_at: at(14, '10:00'),
    piece: {
      ...summary('teaser'),
      id: 'pc-other',
      original_post_id: 'elsewhere',
      is_original: false,
    },
  }),
]

/** Everything a frame reads, so nothing waits on the API. */
export function seed(qc: QueryClient) {
  qc.setQueryData(PLATFORMS_KEY, PLATFORMS)
  qc.setQueryData(campaignKey(CAMPAIGN_ID), {
    id: CAMPAIGN_ID,
    name: 'Spring launch',
    language: 'en',
    target_platforms: [
      'linkedin',
      'facebook',
      'threads',
      'twitter',
      'instagram',
      'pinterest',
    ].map((id) => ({ id, post_types: [] })),
  })
  const all = [...Object.values(BY_ID), ...OTHERS]
  qc.setQueryData(campaignPostsKey(CAMPAIGN_ID), all)
  for (const p of all) qc.setQueryData(postKey(p.id), p)
  qc.setQueryData(
    [...postKey('li'), 'piece-suggestions'],
    [
      {
        post: OTHERS[0],
        reasons: ['same_idea', 'similar_opening'],
        in_other_piece: false,
      },
      { post: OTHERS[1], reasons: ['same_title'], in_other_piece: false },
    ],
  )
  qc.setQueryData(
    [...postKey('x'), 'original-diff'],
    [
      {
        before: ['What replaced them is a one-page note and a 15-minute call.'],
        after: [
          'What replaced them is a one-page “why now” note, a single question we want the work to answer, and a 15-minute call.',
        ],
      },
    ],
  )
}
