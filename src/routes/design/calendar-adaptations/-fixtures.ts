import type {
  PieceDetail,
  PieceMember,
  PieceSummary,
  Post,
  PostStatus,
} from '@/types/posts'

/*
 * Fixtures for the CON-637 harness: the boards' week, 13–19 December 2026.
 * Inert data — no request, no clock — so the page renders the same on every
 * load with the API down.
 *
 * Platform ids are Zernio slugs: with no platform rows loaded, the catalog
 * resolves a slug straight from `lib/platformDictionary`, and with no rows
 * there is no account to be ambiguous about, so every post is clean unless a
 * fixture says otherwise.
 */

export const CAMPAIGN_ID = 'fixture-campaign'
export const CAMPAIGN_NAME = 'Spring launch'

const FIXED_ISO = '2026-12-01T09:00:00.000Z'

/** A wall-clock time on a December 2026 day, as the wire carries it. */
export function at(day: number, hhmm: string): string {
  return new Date(
    `2026-12-${String(day).padStart(2, '0')}T${hhmm}:00`,
  ).toISOString()
}

/**
 * A cover drawn inline: a flat ground with a headline, as a post's own
 * picture would be. The repo commits no photographs (`public/temp` is
 * somebody's), and an SVG data URI needs no file.
 */
function cover(ground: string, ink: string, lines: string[], kicker = '') {
  const text = lines
    .map(
      (line, i) =>
        `<text x="56" y="${(kicker ? 84 : 62) + i * 30}" font-family="IBM Plex Sans,Arial" font-size="25" font-weight="700" fill="${ink}">${line}</text>`,
    )
    .join('')
  const head = kicker
    ? `<text x="56" y="48" font-family="IBM Plex Sans,Arial" font-size="15" letter-spacing="4" font-weight="600" fill="${ink}">${kicker}</text>`
    : ''
  // Square, with the words high and inset: a cover backs the whole card and
  // only its top band is clear, and a tall card crops the sides.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360"><rect width="360" height="360" fill="${ground}"/>${head}${text}</svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const COVERS = {
  briefs: cover('#14284b', '#ffffff', ['We stopped', 'writing briefs.']),
  spring: cover(
    '#173f2c',
    '#9fd9a8',
    ['Something is', 'growing.'],
    "SPRING '27",
  ),
  oakline: cover('#dfe6cf', '#24321f', [
    '“Projects start',
    'two days sooner.”',
  ]),
  instagram: cover('#ea8a68', '#3a1208', ['No more', 'briefs.']),
  wall: cover('#cfc4b4', '#3d3427', ['Sticky notes,', 'all the way', 'down.']),
}

let seq = 0

/** One post, every field defaulted to its most ordinary value. */
export function post(overrides: Partial<Post> = {}): Post {
  seq += 1
  return {
    id: `fixture-${seq}`,
    campaign_id: CAMPAIGN_ID,
    platform_id: 'linkedin',
    platform_post_type: 'text-post',
    social_account_id: '',
    title: 'A post',
    content: '',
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
    brand_voice_id: null,
    brand_audience_id: null,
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

const segments = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ content: `Part ${i + 1}` }))

/** The server's own rule for `ready`. */
const READY: PostStatus[] = ['ready_for_publish', 'scheduled', 'published']

/**
 * A message: its posts, the first the original, each carrying the summary the
 * API puts on every post read — members in member order (the scheduled by
 * date, then the unscheduled).
 */
export function message(id: string, posts: Post[]): Post[] {
  const ordered = [...posts].sort((a, b) =>
    a.scheduled_at && b.scheduled_at
      ? a.scheduled_at.localeCompare(b.scheduled_at)
      : a.scheduled_at
        ? -1
        : b.scheduled_at
          ? 1
          : 0,
  )
  const members: PieceMember[] = ordered.map((p) => ({
    post_id: p.id,
    platform_id: p.platform_id,
    social_account_id: p.social_account_id,
    post_type: p.platform_post_type,
    status: p.status,
    scheduled_at: p.scheduled_at,
  }))
  const summary = (postId: string): PieceSummary => ({
    id,
    original_post_id: posts[0].id,
    is_original: postId === posts[0].id,
    size: posts.length,
    ready: posts.filter((p) => READY.includes(p.status)).length,
    members,
  })
  return posts.map((p) => ({ ...p, piece: summary(p.id) }))
}

/** What `GET /api/posts/:id/piece` answers for a message. */
export function detail(id: string, posts: Post[]): PieceDetail {
  const original = posts.find((p) => p.piece?.is_original) ?? posts[0]
  const byMember = original.piece!.members.map((m) =>
    posts.find((p) => p.id === m.post_id)!,
  )
  return {
    piece: {
      id,
      campaign_id: CAMPAIGN_ID,
      original_post_id: original.id,
      created_at: FIXED_ISO,
    },
    posts: byMember,
  }
}

const BRIEFS = 'Why we stopped writing briefs'

/** The boards' message: LinkedIn on Tue, Facebook folded in, three elsewhere. */
export const briefs = message('pc-briefs', [
  post({
    id: 'li',
    title: BRIEFS,
    platform_id: 'linkedin',
    status: 'scheduled',
    scheduled_at: at(15, '09:00'),
    cover_url: COVERS.briefs,
  }),
  post({
    id: 'fb',
    title: BRIEFS,
    platform_id: 'facebook',
    status: 'scheduled',
    scheduled_at: at(15, '12:30'),
    cover_url: COVERS.briefs,
  }),
  post({
    id: 'th',
    title: BRIEFS,
    platform_id: 'threads',
    platform_post_type: 'thread',
    thread_segments: segments(3),
    status: 'scheduled',
    scheduled_at: at(16, '10:00'),
  }),
  post({
    id: 'x',
    title: BRIEFS,
    platform_id: 'twitter',
    platform_post_type: 'thread',
    thread_segments: segments(4),
    status: 'draft',
    scheduled_at: at(16, '16:00'),
    cover_url: COVERS.briefs,
  }),
  post({
    id: 'ig',
    title: BRIEFS,
    platform_id: 'instagram',
    platform_post_type: 'carousel',
    status: 'draft',
    scheduled_at: at(17, '11:00'),
    cover_url: COVERS.instagram,
  }),
])

/** Monday's reel and its TikTok, both out: 2/2 and a check. */
export const teaser = message('pc-teaser', [
  post({
    id: 'reel',
    title: 'Spring launch teaser',
    platform_id: 'instagram',
    platform_post_type: 'reel',
    status: 'scheduled',
    scheduled_at: at(14, '10:00'),
    cover_url: COVERS.spring,
  }),
  post({
    id: 'tt',
    title: 'Spring launch teaser',
    platform_id: 'tiktok',
    platform_post_type: 'video',
    status: 'scheduled',
    scheduled_at: at(14, '18:00'),
  }),
])

/** Posts in no message. */
export const singles = [
  post({
    id: 'oak',
    title: 'Customer story: Oakline',
    platform_id: 'linkedin',
    platform_post_type: 'carousel',
    status: 'scheduled',
    scheduled_at: at(15, '17:00'),
    cover_url: COVERS.oakline,
  }),
  post({
    id: 'office',
    title: 'Office hours: ask us anything',
    platform_id: 'linkedin',
    status: 'planned',
    scheduled_at: at(17, '09:30'),
  }),
  post({
    id: 'wall',
    title: 'Behind the scenes: our planning wall',
    platform_id: 'instagram',
    platform_post_type: 'carousel',
    status: 'ready_for_publish',
    scheduled_at: at(18, '12:00'),
    cover_url: COVERS.wall,
  }),
]

/** The next week's message, for the month: 0/3, its original on Mon 21. */
export const habits = message('pc-habits', [
  post({
    id: 'hab-li',
    title: 'Five planning habits',
    platform_id: 'linkedin',
    status: 'planned',
    scheduled_at: at(21, '09:00'),
  }),
  post({
    id: 'hab-fb',
    title: 'Five planning habits',
    platform_id: 'facebook',
    status: 'draft',
    scheduled_at: at(22, '11:30'),
  }),
  post({
    id: 'hab-th',
    title: 'Five planning habits',
    platform_id: 'threads',
    platform_post_type: 'thread',
    thread_segments: segments(2),
    status: 'draft',
    scheduled_at: at(22, '18:00'),
  }),
])

export const WEEK_POSTS: Post[] = [...briefs, ...teaser, ...singles]
export const MONTH_POSTS: Post[] = [
  ...WEEK_POSTS,
  ...habits,
  post({
    id: 'review',
    title: 'Year in review',
    platform_id: 'linkedin',
    status: 'planned',
    scheduled_at: at(23, '10:00'),
  }),
]

/** Five on one day: two folded lines and "2 more on this day". */
export const busy = message('pc-busy', [
  post({
    id: 'b-li',
    title: 'Launch day: what is new in Ogen',
    platform_id: 'linkedin',
    status: 'scheduled',
    scheduled_at: at(15, '09:00'),
  }),
  ...(
    [
      ['b-fb', 'facebook', '10:00', 'scheduled'],
      ['b-x', 'twitter', '11:00', 'draft'],
      ['b-th', 'threads', '12:00', 'ready_for_publish'],
      ['b-ig', 'instagram', '13:00', 'draft'],
    ] as const
  ).map(([id, platform, hhmm, status]) =>
    post({
      id,
      title: 'Launch day: what is new in Ogen',
      platform_id: platform,
      platform_post_type: platform === 'instagram' ? 'carousel' : 'text-post',
      status,
      scheduled_at: at(15, hhmm),
    }),
  ),
])

/** Readiness at its three states: nothing, some, all. */
export function readinessOf(ready: 0 | 3 | 5): Post[] {
  const statuses: PostStatus[] =
    ready === 0
      ? ['draft', 'draft', 'draft', 'draft', 'draft']
      : ready === 3
        ? ['scheduled', 'scheduled', 'scheduled', 'draft', 'draft']
        : ['scheduled', 'scheduled', 'scheduled', 'scheduled', 'scheduled']
  return message(
    `pc-ready-${ready}`,
    (['linkedin', 'facebook', 'threads', 'twitter', 'instagram'] as const).map(
      (platform, i) =>
        post({
          id: `r${ready}-${platform}`,
          title: BRIEFS,
          platform_id: platform,
          status: statuses[i],
          // The original and Facebook on Tuesday, the rest later in the week.
          scheduled_at:
            i === 0
              ? at(15, '09:00')
              : i === 1
                ? at(15, '12:30')
                : at(16, '10:00'),
        }),
    ),
  )
}

/*
 * CON-638: the boards' original dragged from Tue 15 to Wed 16 (3.1-A), and a
 * failed original moved from Fri 11 to Mon 14 with two adaptations locked
 * (3.1-C). `before` is the original as it was dropped — its summary still
 * carries every adaptation's old date; `after` is the week once it saved.
 */
const moving = (day: number, hhmm: string) => ({
  li: post({
    id: 'mv-li',
    title: BRIEFS,
    platform_id: 'linkedin',
    status: 'ready_for_publish',
    scheduled_at: at(day, hhmm),
  }),
})

export const moveAll = (() => {
  const before = message('pc-move', [
    moving(15, '09:00').li,
    post({
      id: 'mv-fb',
      title: BRIEFS,
      platform_id: 'facebook',
      scheduled_at: at(15, '12:30'),
    }),
    post({
      id: 'mv-th',
      title: BRIEFS,
      platform_id: 'threads',
      platform_post_type: 'thread',
      scheduled_at: at(16, '10:00'),
    }),
    post({
      id: 'mv-x',
      title: BRIEFS,
      platform_id: 'twitter',
      platform_post_type: 'thread',
      scheduled_at: at(16, '16:00'),
    }),
    post({
      id: 'mv-ig',
      title: BRIEFS,
      platform_id: 'instagram',
      platform_post_type: 'carousel',
      scheduled_at: at(17, '11:00'),
    }),
  ])
  const original = before[0]
  // Saved on Wednesday; the rest are where they were.
  const after = before.map((p) =>
    p.id === original.id ? { ...p, scheduled_at: at(16, '09:00') } : p,
  )
  return { original, after: [...after, ...teaser, ...singles] }
})()

export const moveSome = (() => {
  const before = message('pc-move-some', [
    post({
      id: 'ms-li',
      title: BRIEFS,
      platform_id: 'linkedin',
      status: 'failed',
      scheduled_at: at(11, '09:00'),
    }),
    post({
      id: 'ms-fb',
      title: BRIEFS,
      platform_id: 'facebook',
      status: 'published',
      scheduled_at: at(11, '12:30'),
    }),
    post({
      id: 'ms-th',
      title: BRIEFS,
      platform_id: 'threads',
      platform_post_type: 'thread',
      status: 'scheduled',
      scheduled_at: at(12, '10:00'),
    }),
    post({
      id: 'ms-x',
      title: BRIEFS,
      platform_id: 'twitter',
      platform_post_type: 'thread',
      scheduled_at: at(14, '16:00'),
    }),
    post({
      id: 'ms-ig',
      title: BRIEFS,
      platform_id: 'instagram',
      platform_post_type: 'carousel',
      status: 'scheduled_for_manual_publishing',
      scheduled_at: at(15, '11:00'),
    }),
  ])
  return { original: before[0] }
})()

export const PIECES: PieceDetail[] = [
  detail('pc-briefs', briefs),
  detail('pc-teaser', teaser),
  detail('pc-habits', habits),
  detail('pc-busy', busy),
]
