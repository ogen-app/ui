import type { PieceMember, PieceSummary, Post, PostStatus } from '@/types/posts'

/*
 * Fixtures for the CON-640 harness: one campaign's list in January 2027,
 * 24 posts in 17 rows
 * — three messages (5, 3 and 2 posts) and fourteen posts on their own. Inert
 * data, so the page renders the same on every load with the API down.
 *
 * Platform ids are Zernio slugs, which the catalog resolves with no platform
 * rows loaded.
 */

export const CAMPAIGN_ID = 'fixture-campaign'
export const CAMPAIGN_NAME = 'Spring launch'

const FIXED_ISO = '2026-12-01T09:00:00.000Z'

/** A wall-clock time on a January 2027 day, as the wire carries it. */
function at(day: number, hhmm = '09:00'): string {
  return new Date(
    `2027-01-${String(day).padStart(2, '0')}T${hhmm}:00`,
  ).toISOString()
}

/** A December 2026 day: what has gone out already. */
function past(day: number): string {
  return new Date(
    `2026-12-${String(day).padStart(2, '0')}T09:00:00`,
  ).toISOString()
}

let seq = 0

function post(overrides: Partial<Post> = {}): Post {
  seq += 1
  const made = {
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
  // The row's network by name, as the list endpoint joins it.
  return {
    ...made,
    platform: {
      id: made.platform_id,
      name: PLATFORM_NAMES[made.platform_id] ?? made.platform_id,
    },
  } as Post
}

const PLATFORM_NAMES: Record<string, string> = {
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  threads: 'Threads',
  twitter: 'X',
  instagram: 'Instagram',
  pinterest: 'Pinterest',
}

/** A message: its posts, the first the original, each carrying the summary. */
function message(id: string, posts: Post[]): Post[] {
  const READY: PostStatus[] = ['ready_for_publish', 'scheduled', 'published']
  const members: PieceMember[] = [...posts]
    .sort((a, b) =>
      (a.scheduled_at ?? '~').localeCompare(b.scheduled_at ?? '~'),
    )
    .map((p) => ({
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

const BRIEFS = 'Why we stopped writing briefs'
const LAUNCH = 'Spring collection: first look'
const QUOTE = '“Projects start two days sooner”'

/** The boards' message: three going out by themselves, two still drafts. */
const briefs = message('pc-briefs', [
  post({
    id: 'li',
    title: BRIEFS,
    platform_id: 'linkedin',
    status: 'scheduled',
    scheduled_at: at(15),
    content_format: 'story',
  }),
  post({
    id: 'fb',
    title: BRIEFS,
    platform_id: 'facebook',
    status: 'scheduled',
    scheduled_at: at(15, '12:30'),
    content_format: 'story',
  }),
  post({
    id: 'th',
    title: BRIEFS,
    platform_id: 'threads',
    platform_post_type: 'thread',
    status: 'scheduled',
    scheduled_at: at(16, '10:00'),
    content_format: 'story',
  }),
  post({
    id: 'x',
    title: BRIEFS,
    platform_id: 'twitter',
    status: 'draft',
    scheduled_at: at(16, '16:00'),
    content_format: 'story',
  }),
  post({
    id: 'ig',
    title: BRIEFS,
    platform_id: 'instagram',
    platform_post_type: 'carousel',
    status: 'draft',
    scheduled_at: at(17, '11:00'),
    content_format: 'listicle',
  }),
])

const launch = message('pc-launch', [
  post({
    id: 'launch-ig',
    title: LAUNCH,
    platform_id: 'instagram',
    status: 'ready_for_publish',
    scheduled_at: at(18),
  }),
  post({
    id: 'launch-pin',
    title: LAUNCH,
    platform_id: 'pinterest',
    status: 'draft',
    scheduled_at: at(18, '15:00'),
  }),
  post({
    id: 'launch-fb',
    title: LAUNCH,
    platform_id: 'facebook',
    status: 'draft',
    scheduled_at: at(19),
  }),
])

const quote = message('pc-quote', [
  post({
    id: 'quote-li',
    title: QUOTE,
    platform_id: 'linkedin',
    status: 'published',
    published_at: past(9),
    scheduled_at: past(9),
  }),
  post({
    id: 'quote-x',
    title: QUOTE,
    platform_id: 'twitter',
    status: 'published',
    published_at: past(10),
    scheduled_at: past(10),
  }),
])

const SINGLES: [string, PostStatus, number | null, string][] = [
  ['Behind the work: the studio at 7am', 'scheduled', 14, 'linkedin'],
  ['Five questions before any kickoff', 'scheduled', 21, 'linkedin'],
  ['The sticky-note wall, explained', 'draft', 22, 'instagram'],
  ['Client spotlight: Oakline', 'ready_for_publish', 20, 'linkedin'],
  ['What a brief was supposed to do', 'draft', null, 'linkedin'],
  ['Our first week without briefs', 'published', 2, 'linkedin'],
  ['Team retro: the numbers', 'published', 4, 'facebook'],
  ['Why the first meeting is an hour', 'planned', null, 'linkedin'],
  ['A tour of the new office', 'planned', null, 'instagram'],
  ['Hiring: a producer who hates paperwork', 'scheduled', 23, 'linkedin'],
  ['Kickoff checklist (free download)', 'draft', 24, 'facebook'],
  [
    'How we price a project now',
    'scheduled_for_manual_publishing',
    28,
    'linkedin',
  ],
  ['The questions clients ask most', 'failed', 11, 'twitter'],
  ['Year in review', 'planned', null, 'linkedin'],
]

const singles = SINGLES.map(([title, status, day, platform]) =>
  post({
    title,
    status,
    platform_id: platform,
    scheduled_at: day ? (status === 'published' ? past(day) : at(day)) : null,
    published_at: status === 'published' && day ? past(day) : null,
  }),
)

/** The whole list: 24 posts, 17 rows folded. */
export const ALL_POSTS: Post[] = [...briefs, ...launch, ...quote, ...singles]

/** What "Adaptations only" leaves: every post but the originals. */
export const ADAPTATIONS_ONLY: Post[] = ALL_POSTS.filter(
  (p) => p.piece && !p.piece.is_original,
)

/** The ticks of the selection frame: two of the boards' five. */
export const TICKED = ['li', 'x']
