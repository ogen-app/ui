import type { QueryClient } from '@tanstack/react-query'
import { PLATFORMS_KEY } from '@/hooks/usePlatforms'
import { postKey } from '@/hooks/usePost'
import { campaignKey } from '@/hooks/useCampaigns'
import type { Platform } from '@/types/campaigns'
import type { PieceStatsPost } from '@/types/analytics'
import type {
  AdaptationsResults,
  AssistantProposal,
  OfferOutcome,
  ProposalRow,
} from '@/types/assistant'
import type { PieceMember, PieceSummary, Post } from '@/types/posts'

/*
 * Fixtures for the CON-642 harness: "Why we stopped writing briefs", a
 * LinkedIn original with Facebook, Threads, X and Instagram, on a campaign
 * that also targets Pinterest and has a second LinkedIn account. Inert: the
 * page renders the same with the API down. Platform ids are the slugs.
 */

export const CAMPAIGN_ID = 'fixture-campaign'
export const THREAD_ID = 'post:li'
const FIXED_ISO = '2026-12-01T09:00:00.000Z'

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

const PLATFORMS = Object.keys(NAMES).map(
  (id) =>
    ({
      id,
      name: NAMES[id],
      zernio_id: id,
      enabled: true,
      connect_supported: true,
      analytics_supported: true,
      post_types: {
        'text-post': 'Text post',
        thread: 'Thread',
        carousel: 'Carousel',
        pin: 'Pin',
      },
      supported_post_types: ['text-post', 'thread', 'carousel', 'pin'],
      text_constraints: { max_content_chars: 3000, max_title_chars: 0 },
      publishers: [
        {
          id: `${id}-pub`,
          name: 'Zernio',
          state: 'connected',
          connected: true,
          supported_post_types: ['text-post', 'thread', 'carousel', 'pin'],
          accounts: ACCOUNTS[id],
        },
      ],
    }) as unknown as Platform,
)

const member = (
  post_id: string,
  platform_id: string,
  over: Partial<PieceMember> = {},
): PieceMember => ({
  post_id,
  platform_id,
  social_account_id: ACCOUNTS[platform_id][0].id,
  post_type: 'text-post',
  status: 'published',
  scheduled_at: null,
  ...over,
})

const PIECE: PieceSummary = {
  id: 'pc1',
  original_post_id: 'li',
  is_original: true,
  size: 5,
  ready: 5,
  members: [
    member('li', 'linkedin'),
    member('fb', 'facebook'),
    member('th', 'threads', { post_type: 'thread', behind_original: true }),
    member('x', 'twitter', { post_type: 'thread', behind_original: true }),
    member('ig', 'instagram', { post_type: 'carousel', status: 'scheduled' }),
  ],
}

const ORIGINAL = {
  id: 'li',
  campaign_id: CAMPAIGN_ID,
  title: 'Why we stopped writing briefs',
  content: 'We stopped writing briefs eighteen months ago.',
  platform_id: 'linkedin',
  piece: PIECE,
} as unknown as Post

export function seed(qc: QueryClient) {
  qc.setQueryData(PLATFORMS_KEY, PLATFORMS)
  qc.setQueryData(postKey('li'), ORIGINAL)
  qc.setQueryData(['campaigns', CAMPAIGN_ID, 'posts'], [ORIGINAL])
  qc.setQueryData(campaignKey(CAMPAIGN_ID), {
    id: CAMPAIGN_ID,
    name: 'Ways of working',
    target_platforms: Object.keys(NAMES).map((id) => ({ id, post_types: [] })),
  })
}

const adaptation = (
  platformId: string,
  over: Partial<NonNullable<ProposalRow['adaptation']>>,
): ProposalRow => ({
  kind: 'adaptation',
  value: NAMES[platformId],
  adaptation: {
    platformId,
    socialAccountId: ACCOUNTS[platformId][0].id,
    accountName: 'Northwind',
    postType: 'text-post',
    parts: 0,
    scheduledAt: '',
    preview: '',
    note: '',
    ...over,
  },
})

export const ADAPT_OFFER: AssistantProposal = {
  id: 'pr1',
  tool: 'createAdaptations',
  summary: 'Create 3 drafts adapted from the original',
  options: [],
  status: 'pending',
  card: {
    verb: 'Create 3 drafts',
    action: 'adapt',
    count: 3,
    sources: [],
    rows: [
      adaptation('threads', {
        postType: 'thread',
        parts: 3,
        scheduledAt: '2026-12-16T10:00:00',
        preview:
          'We stopped writing briefs 18 months ago. Here’s what replaced them, and what we still miss. ↓',
      }),
      adaptation('instagram', {
        postType: 'carousel',
        parts: 6,
        scheduledAt: '2026-12-17T11:00:00',
        preview:
          'Slide 1: “No more briefs.” Caption opens with the one question we ask instead.',
      }),
      adaptation('pinterest', {
        postType: 'pin',
        scheduledAt: '',
        preview: 'No more briefs: what we ask instead.',
        note: 'needs_image',
      }),
      {
        kind: 'kept',
        value: 'Left out',
        skip: {
          code: 'account_already_in_piece',
          platformId: 'facebook',
          socialAccountId: 'fb-nw',
        },
      },
      {
        kind: 'kept',
        value: 'Left out',
        skip: {
          code: 'reconnect',
          platformId: 'linkedin',
          socialAccountId: 'li-mk',
        },
      },
    ],
  },
}

export const CARRY_OFFER: AssistantProposal = {
  id: 'pr2',
  tool: 'applyCarryOver',
  summary: 'Carry the original’s change over to 2 posts',
  options: [],
  status: 'pending',
  card: {
    action: 'carry_over',
    count: 2,
    sources: [],
    rows: [
      {
        kind: 'carry',
        value: 'X: 1 line changes',
        carry: {
          postId: 'x',
          platformId: 'twitter',
          socialAccountId: 'x-nw',
          accountName: 'Northwind',
          threadPosts: 4,
          changedPosts: [2],
          lines: [
            {
              before: ['Instead: a short note, one question, and a call.'],
              after: [
                'Instead: a one-page “why now” note, one question the work must answer, and a 15-minute call. We start two days sooner.',
              ],
            },
          ],
        },
      },
      {
        kind: 'carry',
        value: 'Threads: 1 line changes',
        carry: {
          postId: 'th',
          platformId: 'threads',
          socialAccountId: 'th-nw',
          accountName: 'Northwind',
          threadPosts: 3,
          changedPosts: [1, 3],
          lines: [
            {
              before: ['A short note + a call'],
              after: ['A one-page “why now” note + a 15-minute call.'],
            },
          ],
        },
      },
      {
        kind: 'kept',
        value: 'Left as it is',
        skip: {
          code: 'published',
          platformId: 'facebook',
          socialAccountId: 'fb-nw',
          postId: 'fb',
        },
      },
      {
        kind: 'kept',
        value: 'Left as it is',
        skip: {
          code: 'scheduled',
          platformId: 'instagram',
          socialAccountId: 'ig-nw',
          postId: 'ig',
        },
      },
    ],
  },
}

export const MADE: AdaptationsResults = {
  made: {
    posts: [
      {
        postId: 'th9',
        campaignId: CAMPAIGN_ID,
        title: 'Why we stopped writing briefs',
        platformId: 'threads',
        socialAccountId: 'th-nw',
        postType: 'thread',
        status: 'draft',
        scheduledAt: '2026-12-16T10:00:00',
      },
      {
        postId: 'ig9',
        campaignId: CAMPAIGN_ID,
        title: 'Why we stopped writing briefs',
        platformId: 'instagram',
        socialAccountId: 'ig-nw',
        postType: 'carousel',
        status: 'draft',
        scheduledAt: '2026-12-17T11:00:00',
      },
    ],
    failed: [
      { platformId: 'pinterest', socialAccountId: 'pin-nw', code: 'timeout' },
    ],
  },
}

export const MADE_PARTLY: OfferOutcome = {
  reoffered: false,
  made: 2,
  total: 3,
  notMade: [
    {
      id: 'account:pin-nw',
      title: 'Pinterest',
      reason: 'timeout',
      code: 'timeout',
    },
  ],
  retryProposalId: 'pr9',
}

export const RETRY: AssistantProposal = {
  id: 'pr9',
  tool: 'createAdaptations',
  summary: 'Retry: Create 1 draft adapted from the original',
  options: [],
  status: 'pending',
  retryOf: 'pr1',
}

export const CARRIED: AdaptationsResults = {
  carried: {
    saved: [
      { postId: 'x', versionNumber: 7 },
      { postId: 'th', versionNumber: 4 },
    ],
    skipped: [],
  },
}

const row = (over: Partial<PieceStatsPost>): PieceStatsPost => ({
  post_id: 'li',
  platform_id: 'linkedin',
  social_account_id: 'li-nw',
  is_original: false,
  published_at: '2026-12-15T09:00:00Z',
  seen_by: { metric: 'impressions', value: 18_400 },
  reactions: 0,
  comments: 0,
  shares: 0,
  link_clicks: 0,
  engagements: 0,
  engagement_rate: 0.041,
  against_typical: 1.92,
  direction: 'above',
  baseline: null,
  metrics_state: 'ready',
  ...over,
})

export const STATS: AdaptationsResults = {
  stats: {
    pieceId: 'pc1',
    notOut: [],
    data: {
      piece_id: 'pc1',
      posts: [
        row({ is_original: true }),
        row({
          post_id: 'ig',
          platform_id: 'instagram',
          seen_by: { metric: 'reach', value: 6_100 },
          engagement_rate: 0.03,
          against_typical: 1.22,
          direction: 'above',
        }),
        row({
          post_id: 'fb',
          platform_id: 'facebook',
          seen_by: { metric: 'reach', value: 4_120 },
          engagement_rate: 0.022,
          against_typical: 0.9,
          direction: 'typical',
        }),
        row({
          post_id: 'th',
          platform_id: 'threads',
          seen_by: { metric: 'views', value: 2_300 },
          engagement_rate: 0.021,
          against_typical: 1.15,
          direction: 'typical',
        }),
        row({
          post_id: 'x',
          platform_id: 'twitter',
          seen_by: { metric: 'impressions', value: 3_900 },
          engagement_rate: 0.015,
          against_typical: 0.65,
          direction: 'below',
        }),
      ],
      totals: {
        reactions: 1284,
        comments: 96,
        shares: 141,
        link_clicks: 312,
        engagements: 1833,
      },
      best_post_id: 'li',
      updated_at: '2026-12-29T10:00:00Z',
    },
  },
}
