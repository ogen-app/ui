import type { QueryClient } from '@tanstack/react-query'
import { PLATFORMS_KEY } from '@/hooks/usePlatforms'
import { pieceAnalyticsKey } from '@/hooks/useMessageAnalytics'
import type { Platform } from '@/types/campaigns'
import type {
  MessagePerformerRow,
  MessagePerformersBoard,
  MessagesGrid,
  MessagesGridCell,
  PerformersBoard,
  PerformerRow,
  PieceStats,
  PieceStatsPost,
} from '@/types/analytics'
import type { PieceMember, PieceSummary, Post } from '@/types/posts'

/*
 * Fixtures for the CON-641 harness: one message — "Why we stopped writing
 * briefs" — published on LinkedIn (the original), Facebook, Threads and X,
 * with Instagram not out yet; a campaign's board by post and by message; and
 * its messages against its platforms. Inert: the page renders the same with
 * the API down. Platform ids are the slugs, so the catalog resolves both.
 */

export const CAMPAIGN_ID = 'fixture-campaign'
const FIXED_ISO = '2026-12-01T09:00:00.000Z'

const NAMES: Record<string, string> = {
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  threads: 'Threads',
  // The catalogue's own name, which the cards now shorten (CON-675).
  twitter: 'X (Twitter)',
  instagram: 'Instagram',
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
      },
      supported_post_types: ['text-post', 'thread', 'carousel'],
      text_constraints: { max_content_chars: 3000, max_title_chars: 0 },
      publishers: [
        {
          id: `${id}-pub`,
          name: 'Zernio',
          state: 'connected',
          connected: true,
          supported_post_types: ['text-post', 'thread', 'carousel'],
          accounts: ACCOUNTS[id],
        },
      ],
    }) as unknown as Platform,
)

const member = (
  post_id: string,
  platform_id: string,
  social_account_id: string,
  post_type = 'text-post',
  status: PieceMember['status'] = 'published',
): PieceMember => ({
  post_id,
  platform_id,
  social_account_id,
  post_type,
  status,
  scheduled_at: null,
})

const piece = (id: string, members: PieceMember[]): PieceSummary => ({
  id,
  original_post_id: members[0].post_id,
  is_original: false,
  size: members.length,
  ready: members.length,
  members,
})

const host = (id: string, p: PieceSummary) =>
  ({ id, campaign_id: CAMPAIGN_ID, piece: p }) as unknown as Post

const row = (over: Partial<PieceStatsPost>): PieceStatsPost => ({
  post_id: 'li',
  platform_id: 'linkedin',
  social_account_id: 'li-nw',
  is_original: false,
  published_at: '2026-12-15T09:00:00Z',
  seen_by: { metric: 'impressions', value: 18_400 },
  reactions: 610,
  comments: 48,
  shares: 96,
  link_clicks: 132,
  engagements: 754,
  interactions: 886,
  engagement_rate: 0.041,
  against_typical: 1.96,
  direction: 'above',
  baseline: null,
  metrics_state: 'ready',
  ...over,
})

const BRIEFS = piece('pc-briefs', [
  member('li', 'linkedin', 'li-nw'),
  member('fb', 'facebook', 'fb-nw'),
  member('th', 'threads', 'th-nw', 'thread'),
  member('x', 'twitter', 'x-nw', 'thread'),
  member('ig', 'instagram', 'ig-nw', 'carousel', 'scheduled'),
])

const BRIEFS_STATS: PieceStats = {
  piece_id: 'pc-briefs',
  posts: [
    row({ is_original: true }),
    row({
      post_id: 'fb',
      platform_id: 'facebook',
      social_account_id: 'fb-nw',
      seen_by: { metric: 'reach', value: 4_120 },
      reactions: 88,
      comments: 14,
      shares: 9,
      link_clicks: 21,
      engagements: 111,
      interactions: 132,
      engagement_rate: 0.027,
      against_typical: 1.08,
      direction: 'typical',
    }),
    row({
      post_id: 'th',
      platform_id: 'threads',
      social_account_id: 'th-nw',
      seen_by: { metric: 'views', value: 2_300 },
      reactions: 41,
      comments: 6,
      shares: 2,
      link_clicks: 0,
      engagements: 49,
      interactions: 49,
      engagement_rate: 0.021,
      against_typical: 0.62,
      direction: 'below',
    }),
    row({
      post_id: 'x',
      platform_id: 'twitter',
      social_account_id: 'x-nw',
      seen_by: null,
      reactions: 0,
      comments: 0,
      shares: 0,
      link_clicks: 0,
      engagements: null,
      interactions: null,
      engagement_rate: null,
      against_typical: null,
      direction: null,
      metrics_state: 'awaiting_platform',
    }),
  ],
  totals: {
    reactions: 739,
    comments: 68,
    shares: 107,
    link_clicks: 153,
    engagements: 914,
    interactions: 1067,
  },
  best_post_id: 'li',
  updated_at: '2026-12-29T10:00:00Z',
}

/** Looked at from Facebook, the second post. */
export const BRIEFS_POST = host('fb', BRIEFS)

/** Two LinkedIn accounts carry the message; a short history on one. */
const TWO = piece('pc-two', [
  member('li2', 'linkedin', 'li-nw'),
  member('mk2', 'linkedin', 'li-mk'),
  member('fb2', 'facebook', 'fb-nw'),
  member('ig2', 'instagram', 'ig-nw', 'carousel', 'draft'),
  member('x2', 'twitter', 'x-nw', 'text-post', 'scheduled'),
])
const TWO_STATS: PieceStats = {
  piece_id: 'pc-two',
  posts: [
    row({
      post_id: 'li2',
      is_original: true,
      engagement_rate: 0.018,
      against_typical: 0.71,
      direction: 'below',
      seen_by: { metric: 'impressions', value: 6_200 },
      reactions: 92,
      comments: 11,
      shares: 6,
      link_clicks: 18,
      engagements: 109,
      interactions: 127,
    }),
    row({
      post_id: 'mk2',
      social_account_id: 'li-mk',
      seen_by: { metric: 'impressions', value: 9_800 },
      reactions: 260,
      comments: 37,
      shares: 21,
      link_clicks: 44,
      engagements: 318,
      interactions: 362,
      engagement_rate: 0.032,
      against_typical: null,
      direction: null,
      baseline: 'insufficient_history',
    }),
    row({
      post_id: 'fb2',
      platform_id: 'facebook',
      social_account_id: 'fb-nw',
      seen_by: { metric: 'reach', value: 1_900 },
      reactions: 12,
      comments: 2,
      shares: 1,
      link_clicks: 3,
      engagements: 15,
      interactions: 18,
      engagement_rate: 0.008,
      against_typical: 0.4,
      direction: 'below',
    }),
  ],
  totals: {
    reactions: 364,
    comments: 50,
    shares: 28,
    link_clicks: 65,
    engagements: 442,
    interactions: 507,
  },
  best_post_id: 'li2',
  updated_at: '2026-12-29T10:00:00Z',
}
export const TWO_POST = host('li2', TWO)

const WAITING = piece('pc-wait', [
  member('li3', 'linkedin', 'li-nw'),
  member('fb3', 'facebook', 'fb-nw'),
])
export const WAITING_POST = host('fb3', WAITING)
const WAITING_STATS: PieceStats = {
  ...BRIEFS_STATS,
  piece_id: 'pc-wait',
  posts: BRIEFS_STATS.posts!.slice(0, 2).map((p) => ({
    ...p,
    post_id: p.post_id + '3',
    metrics_state: 'awaiting_platform' as const,
  })),
  best_post_id: null,
}

/** Not seeded: its read fails against the absent API. */
export const FAILING_POST = host(
  'fb4',
  piece('pc-fail', [
    member('li4', 'linkedin', 'li-nw'),
    member('fb4', 'facebook', 'fb-nw'),
  ]),
)

export function seed(qc: QueryClient) {
  qc.setQueryData(PLATFORMS_KEY, PLATFORMS)
  qc.setQueryData(pieceAnalyticsKey('pc-briefs'), {
    available: true,
    data: BRIEFS_STATS,
  })
  qc.setQueryData(pieceAnalyticsKey('pc-two'), {
    available: true,
    data: TWO_STATS,
  })
  qc.setQueryData(pieceAnalyticsKey('pc-wait'), {
    available: true,
    data: WAITING_STATS,
  })
}

const WINDOW = { from: '2026-12-02', to: '2026-12-29', days: 28 }

const prow = (
  n: number,
  title: string,
  platform: string,
  reach: number,
  pace: number,
  over: Partial<PerformerRow> = {},
): PerformerRow => ({
  post_id: `p${n}`,
  publisher_post_id: `z${n}`,
  title,
  platform,
  account: {
    id: `${platform}-nw`,
    username: 'northwind',
    display_name: 'Northwind',
  },
  reach,
  reach_still_accruing: false,
  period_share: 0.04,
  metrics: {
    impressions: reach * 2,
    likes: 40,
    comments: 6,
    shares: 4,
    engagement_rate: 0.03,
  },
  against_typical: pace,
  direction: pace > 1.2 ? 'above' : pace < 0.8 ? 'below' : 'typical',
  published_at: '2026-12-15T09:00:00Z',
  age_days: 14,
  ...over,
})

export const POST_BOARD: PerformersBoard = {
  window: WINDOW,
  updated_at: '2026-12-29T10:00:00Z',
  by: 'against_typical',
  total_posts: 14,
  best: [
    prow(1, 'Why we stopped writing briefs', 'linkedin', 9_200, 1.96),
    prow(2, 'Three calls we stopped taking', 'linkedin', 6_100, 1.7),
    prow(3, 'Why we stopped writing briefs', 'facebook', 4_120, 1.08),
  ],
  worst: [
    prow(4, 'Hiring: a producer in Lviv', 'facebook', 1_900, 0.4),
    prow(5, 'Why we stopped writing briefs', 'threads', 2_300, 0.62),
  ],
  insights: [],
}

const mrow = (over: Partial<MessagePerformerRow>): MessagePerformerRow => ({
  piece_id: 'pc-briefs',
  post_id: 'li',
  campaign_id: CAMPAIGN_ID,
  title: 'Why we stopped writing briefs',
  platforms: ['linkedin', 'facebook', 'threads', 'twitter'],
  engagements: 914,
  interactions: 1079,
  published_at: '2026-12-15T09:00:00Z',
  best_platform_id: 'linkedin',
  ...over,
})

export const MESSAGE_BOARD: MessagePerformersBoard = {
  window: WINDOW,
  updated_at: '2026-12-29T10:00:00Z',
  by: 'interactions',
  group: 'message',
  total_posts: 14,
  total_messages: 6,
  best: [
    mrow({}),
    mrow({
      piece_id: 'pc-two',
      post_id: 'li2',
      title: 'Three calls we stopped taking',
      platforms: ['linkedin', 'facebook'],
      engagements: 442,
      interactions: 522,
      published_at: '2026-12-09T09:00:00Z',
    }),
    mrow({
      piece_id: null,
      post_id: 'ig7',
      title: 'Behind the shoot, in six frames',
      platforms: ['instagram'],
      engagements: 286,
      interactions: 337,
      best_platform_id: 'instagram',
      published_at: '2026-12-21T17:00:00Z',
      account: { display_name: 'Northwind', avatar_url: '' },
      reach: 5_400,
      reach_still_accruing: true,
    }),
  ],
  worst: [
    mrow({
      piece_id: 'pc-hire',
      post_id: 'fb8',
      title: 'Hiring: a producer in Lviv',
      platforms: ['facebook', 'linkedin'],
      engagements: 38,
      interactions: 45,
      best_platform_id: 'linkedin',
      published_at: '2026-12-04T09:00:00Z',
    }),
    mrow({
      piece_id: null,
      post_id: 'th9',
      title: 'A note on the holiday schedule',
      platforms: ['threads'],
      engagements: 12,
      interactions: 14,
      best_platform_id: 'threads',
      published_at: '2026-12-23T12:00:00Z',
      account: { display_name: 'Northwind', avatar_url: '' },
    }),
  ],
}

const cell = (
  post_id: string,
  against_typical: number | null,
  over: Partial<MessagesGridCell> = {},
): MessagesGridCell => ({
  post_id,
  against_typical,
  direction:
    against_typical === null
      ? null
      : against_typical > 1.2
        ? 'above'
        : against_typical < 0.8
          ? 'below'
          : 'typical',
  baseline: null,
  engagement_rate: 0.03,
  metrics_state: 'ready',
  ...over,
})

export const GRID: MessagesGrid = {
  window: WINDOW,
  updated_at: '2026-12-29T10:00:00Z',
  platforms: ['linkedin', 'facebook', 'threads', 'twitter', 'instagram'],
  rows: [
    {
      piece_id: 'pc-briefs',
      post_id: 'li',
      title: 'Why we stopped writing briefs',
      published_at: '2026-12-15T09:00:00Z',
      cells: {
        linkedin: cell('li', 1.96),
        facebook: cell('fb', 1.08),
        threads: cell('th', 0.62),
        twitter: cell('x', null, { metrics_state: 'awaiting_platform' }),
        instagram: null,
      },
    },
    {
      piece_id: 'pc-two',
      post_id: 'li2',
      title: 'Three calls we stopped taking',
      published_at: '2026-12-09T09:00:00Z',
      cells: {
        linkedin: cell('li2', 1.45),
        facebook: cell('fb2', 0.4),
        threads: null,
        twitter: null,
        instagram: null,
      },
    },
    {
      piece_id: 'pc-hire',
      post_id: 'fb8',
      title: 'Hiring: a producer in Lviv',
      published_at: '2026-12-04T09:00:00Z',
      cells: {
        linkedin: cell('li8', 1.3),
        facebook: cell('fb8', 0.55),
        threads: null,
        twitter: null,
        instagram: null,
      },
    },
    {
      piece_id: null,
      post_id: 'ig7',
      title: 'Behind the shoot, in six frames',
      published_at: '2026-12-21T17:00:00Z',
      cells: {
        linkedin: null,
        facebook: null,
        threads: null,
        twitter: null,
        instagram: cell('ig7', null, { baseline: 'insufficient_history' }),
      },
    },
  ],
}
