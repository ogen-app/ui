import type { ValueFilter } from '@/lib/assetFilter'
import type { FieldKind, FilterModel, SmartToken } from '@/lib/smartFilter'
import type { PostStatus } from '@/types/posts'

/**
 * What posts are narrowed to (CON-472), on a campaign's posts list and its
 * calendar and on the workspace's — the Ideas and Assets rule
 * (`lib/ideaFilter`), for posts.
 *
 * **The URL is the query.** Every key is a parameter of `GET
 * /api/campaigns/:id/posts` and of `GET /api/posts` under the same name — the
 * campaign (`campaign_id`) only on the workspace's pages, where it is a
 * choice rather than the address — so the assistant's
 * `set_filter` lands as the address, and "select all matching" is that same
 * string resolved by the server. Dates are `YYYY-MM-DD` days, read in the
 * viewer's zone (`tz`) — the endpoint takes no presets.
 *
 * The endpoint answers with the whole match, unpaged and uncounted, so the
 * filter has no facets and the table still sorts on the client.
 *
 * `adaptations` (CON-640) picks posts by their part in a message — an
 * original and the posts adapted from it: one value, like `scheduled`. It
 * picks rows only; each post's `piece` still lists the whole message.
 *
 * `text` (CON-534) is one phrase the server finds in a post's title, content
 * or thread segments. It is the only part of the filter the calendars carry
 * (`parseCalendarSearch`).
 *
 * Nothing here filters anything. It only says what to ask.
 */

/** The fields of the sentence, in the order its clauses read. */
export const POST_FILTER_FIELDS = [
  'campaign_id',
  'status',
  'platform',
  'post_type',
  'adaptations',
  'scheduled',
  'date',
  'text',
] as const

export type PostFilterField = (typeof POST_FILTER_FIELDS)[number]

/** A campaign's own pages: every post is in it, so there is no choosing. */
export const CAMPAIGN_POST_FILTER_FIELDS = POST_FILTER_FIELDS.filter(
  (field) => field !== 'campaign_id',
)

/** The longest `text` the server takes; longer is a 400 (CON-475). */
export const POST_TEXT_MAX = 200

/** The fields that choose from a list of values, several at once. */
const CHOICE_FIELDS = [
  'campaign_id',
  'status',
  'platform',
  'post_type',
] as const
type ChoiceField = (typeof CHOICE_FIELDS)[number]

/**
 * Every status the server has, in the order a post moves through them: the
 * way out before the failures (CON-486), a published post being where the
 * line ends and a failed one where it broke off.
 */
export const POST_STATUSES: readonly PostStatus[] = [
  'planned',
  'draft',
  'ready_for_publish',
  'scheduled',
  'scheduled_for_manual_publishing',
  'published',
  'failed',
  'not_published',
]

/**
 * Whether a post has a date at all. Two values, each the other's complement,
 * so the clause has no "not": an excluded one is asked as the other.
 */
export const POST_SCHEDULED = ['yes', 'no'] as const
export type PostScheduled = (typeof POST_SCHEDULED)[number]

/**
 * A post's part in a message (CON-640): in one at all, an original, an
 * adaptation, or in none. "Any post" is no clause, so it is never a value —
 * the server's `any` is never sent.
 */
export const POST_ADAPTATIONS = [
  'in_set',
  'originals',
  'adaptations',
  'none',
] as const
export type PostAdaptations = (typeof POST_ADAPTATIONS)[number]

const isAdaptations = (value: unknown): value is PostAdaptations =>
  (POST_ADAPTATIONS as readonly unknown[]).includes(value)

export type PostFilter = Record<ChoiceField, ValueFilter> & {
  adaptations: PostAdaptations | null
  scheduled: PostScheduled | null
  /** A `YYYY-MM-DD` day; inclusive. */
  after: string | null
  /** A `YYYY-MM-DD` day; exclusive, as the endpoint reads it. */
  before: string | null
  /** One phrase, trimmed; empty is no search. */
  text: string
}

export const EMPTY_POST_FILTER: PostFilter = {
  campaign_id: { any: [], not: [] },
  status: { any: [], not: [] },
  platform: { any: [], not: [] },
  post_type: { any: [], not: [] },
  adaptations: null,
  scheduled: null,
  after: null,
  before: null,
  text: '',
}

/**
 * How a posts list is grouped (`group`): by status anywhere, by campaign only
 * where the rows come from more than one. Not the endpoint's — the table
 * groups the rows it has — so it is never part of the request.
 */
export const POST_GROUPS = ['status', 'campaign'] as const
export type PostGrouping = (typeof POST_GROUPS)[number] | 'none'

/**
 * The posts pages' search params — the endpoint's own names, comma-joined —
 * and the list's grouping beside them.
 */
export type PostListSearch = Partial<
  Record<
    | ChoiceField
    | `${ChoiceField}_not`
    | 'adaptations'
    | 'scheduled'
    | 'scheduled_after'
    | 'scheduled_before'
    | 'text'
    | 'group',
    string
  >
>

const DAY = /^\d{4}-\d{2}-\d{2}$/

function splitValues(raw: unknown): string[] {
  if (raw === undefined || raw === null) return []
  const out: string[] = []
  for (const part of String(raw).split(',')) {
    const value = part.trim()
    if (value && !out.includes(value)) out.push(value)
  }
  return out
}

/** A real `YYYY-MM-DD` day: `2026-02-31` is refused, not rolled into March. */
function day(raw: unknown): string | undefined {
  const value = raw === undefined ? '' : String(raw).trim()
  if (!DAY.test(value)) return undefined
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d
    ? value
    : undefined
}

/**
 * A search as the server reads it — trimmed, a blank one none at all — and
 * cut to what it takes.
 */
function searchText(raw: unknown): string | undefined {
  const text = raw === undefined || raw === null ? '' : String(raw).trim()
  return text ? text.slice(0, POST_TEXT_MAX).trim() : undefined
}

/**
 * The router's `validateSearch` for the posts lists: keeps
 * what the filter understands and drops the rest — a stale link should narrow
 * less, never fail. Statuses are the server's list; platforms and types are
 * ids it checks itself.
 */
export function parsePostListSearch(
  raw: Record<string, unknown>,
): PostListSearch {
  const out: PostListSearch = {}
  for (const field of CHOICE_FIELDS) {
    for (const key of [field, `${field}_not`] as const) {
      const values = splitValues(raw[key]).filter(
        (v) => field !== 'status' || (POST_STATUSES as string[]).includes(v),
      )
      if (values.length) out[key] = values.join(',')
    }
  }
  const adaptations = splitValues(raw.adaptations)
  if (adaptations.length === 1 && isAdaptations(adaptations[0]))
    out.adaptations = adaptations[0]
  const scheduled = splitValues(raw.scheduled)
  if (scheduled.length === 1 && scheduled[0] === 'yes') out.scheduled = 'yes'
  if (scheduled.length === 1 && scheduled[0] === 'no') out.scheduled = 'no'
  // The endpoint refuses "no date" with a date range; the range wins.
  const after = day(raw.scheduled_after)
  const before = day(raw.scheduled_before)
  if (after) out.scheduled_after = after
  if (before) out.scheduled_before = before
  if ((after || before) && out.scheduled === 'no') delete out.scheduled
  const text = searchText(raw.text)
  if (text) out.text = text
  const group = String(raw.group ?? '')
  if ((POST_GROUPS as readonly string[]).includes(group)) out.group = group
  return out
}

/**
 * A campaign's pages: the workspace's params less the campaign, which the
 * address already names — a `campaign_id` carried over would be a pill
 * nobody could have chosen there.
 */
export function parseCampaignPostListSearch(
  raw: Record<string, unknown>,
): PostListSearch {
  const out = parsePostListSearch(raw)
  delete out.campaign_id
  delete out.campaign_id_not
  if (out.group === 'campaign') delete out.group
  return out
}

/**
 * The calendars' `validateSearch`: the search and nothing else. A calendar
 * draws every post of its days, and the rest of the filter is the lists'
 * (`destinationFor` sends it there).
 */
export function parseCalendarSearch(
  raw: Record<string, unknown>,
): Pick<PostListSearch, 'text'> {
  const text = searchText(raw.text)
  return text ? { text } : {}
}

export function postGroupingFromSearch(search: PostListSearch): PostGrouping {
  return (POST_GROUPS as readonly string[]).includes(search.group ?? '')
    ? (search.group as PostGrouping)
    : 'none'
}

export function postFilterFromSearch(search: PostListSearch): PostFilter {
  const pair = (key: ChoiceField): ValueFilter => ({
    any: splitValues(search[key]),
    not: splitValues(search[`${key}_not`]),
  })
  return {
    campaign_id: pair('campaign_id'),
    status: pair('status'),
    platform: pair('platform'),
    post_type: pair('post_type'),
    adaptations: isAdaptations(search.adaptations) ? search.adaptations : null,
    scheduled:
      search.scheduled === 'yes' || search.scheduled === 'no'
        ? search.scheduled
        : null,
    after: search.scheduled_after ?? null,
    before: search.scheduled_before ?? null,
    text: search.text ?? '',
  }
}

export function searchFromPostFilter(filter: PostFilter): PostListSearch {
  const out: PostListSearch = {}
  for (const key of CHOICE_FIELDS) {
    if (filter[key].any.length) out[key] = filter[key].any.join(',')
    if (filter[key].not.length) out[`${key}_not`] = filter[key].not.join(',')
  }
  if (filter.adaptations) out.adaptations = filter.adaptations
  if (filter.scheduled) out.scheduled = filter.scheduled
  if (filter.after) out.scheduled_after = filter.after
  if (filter.before) out.scheduled_before = filter.before
  if (filter.text) out.text = filter.text
  return out
}

/**
 * The filter as the endpoint's query, in a stable key order — the same object
 * is the Query key. `tz` goes with a date bound only, so an unfiltered read
 * asks exactly what it always did.
 */
export function postRequestParams(
  filter: PostFilter,
  timeZone: string,
): Record<string, string> {
  const out: Record<string, string> = { ...searchFromPostFilter(filter) }
  if (filter.after || filter.before) out.tz = timeZone
  return out
}

export function isPostFilterActive(filter: PostFilter): boolean {
  return postTokensOf(filter).length > 0
}

// ---------------------------------------------------------------------------
// Tokens — the filter as the sentence reads it.

export type PostToken = SmartToken<PostFilterField>

export function postTokensOf(filter: PostFilter): PostToken[] {
  const tokens: PostToken[] = []
  for (const field of POST_FILTER_FIELDS) {
    if (field === 'adaptations') {
      if (filter.adaptations)
        tokens.push({ field, negated: false, values: [filter.adaptations] })
      continue
    }
    if (field === 'scheduled') {
      if (filter.scheduled)
        tokens.push({ field, negated: false, values: [filter.scheduled] })
      continue
    }
    if (field === 'date') {
      // A range is one token holding both bounds; a lone end is "before".
      const { after, before } = filter
      if (after && before)
        tokens.push({ field, negated: false, values: [after, before] })
      else if (after) tokens.push({ field, negated: false, values: [after] })
      else if (before) tokens.push({ field, negated: true, values: [before] })
      continue
    }
    if (field === 'text') {
      if (filter.text)
        tokens.push({ field, negated: false, values: [filter.text] })
      continue
    }
    const { any, not } = filter[field]
    if (any.length) tokens.push({ field, negated: false, values: any })
    if (not.length) tokens.push({ field, negated: true, values: not })
  }
  return tokens
}

function clone(filter: PostFilter): PostFilter {
  return {
    ...filter,
    campaign_id: { ...filter.campaign_id },
    status: { ...filter.status },
    platform: { ...filter.platform },
    post_type: { ...filter.post_type },
  }
}

export function withPostToken(
  filter: PostFilter,
  token: PostToken,
): PostFilter {
  const next = clone(filter)
  const { field, negated, values } = token
  if (field === 'adaptations') {
    // One value at a time. The picker adds a choice after the one it holds,
    // so the last is the newest and replaces the old; "Any post" is no
    // clause.
    const choice = values[values.length - 1]
    next.adaptations = choice && isAdaptations(choice) ? choice : null
    return next
  }
  if (field === 'scheduled') {
    // Both values are no filter at all; one is the answer.
    next.scheduled =
      values.length === 1 && (values[0] === 'yes' || values[0] === 'no')
        ? values[0]
        : null
    // "No date" and a date range can't both hold; the newer choice wins.
    if (next.scheduled === 'no') {
      next.after = null
      next.before = null
    }
    return next
  }
  if (field === 'date') {
    if (values.length === 2) {
      next.after = values[0]
      next.before = values[1]
    } else if (negated) {
      next.before = values[0] ?? null
      next.after = null
    } else {
      next.after = values[0] ?? null
      next.before = null
    }
    if (next.scheduled === 'no') next.scheduled = null
    return next
  }
  if (field === 'text') {
    next.text = values[0]?.trim() ?? ''
    return next
  }
  next[field] = negated
    ? { ...next[field], not: [...values] }
    : { ...next[field], any: [...values] }
  return next
}

export function withoutPostToken(
  filter: PostFilter,
  token: Pick<PostToken, 'field' | 'negated'>,
): PostFilter {
  const next = clone(filter)
  const { field, negated } = token
  if (field === 'adaptations') {
    next.adaptations = null
    return next
  }
  if (field === 'scheduled') {
    next.scheduled = null
    return next
  }
  if (field === 'date') {
    next.after = null
    next.before = null
    return next
  }
  if (field === 'text') {
    next.text = ''
    return next
  }
  next[field] = negated
    ? { ...next[field], not: [] }
    : { ...next[field], any: [] }
  return next
}

function kindOf(field: PostFilterField): FieldKind {
  if (field === 'text') return 'search'
  return field === 'date' ? 'date' : 'choice'
}

/** The posts filter as the sentence reads it (`lib/smartFilter`). */
export const POST_FILTER_MODEL: FilterModel<PostFilter, PostFilterField> = {
  kindOf,
  tokensOf: postTokensOf,
  withToken: withPostToken,
  withoutToken: withoutPostToken,
  freeText: ['text'],
  searchMin: 1,
  textMax: POST_TEXT_MAX,
}
