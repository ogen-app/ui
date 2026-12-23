import { describe, expect, it } from 'vitest'
import { t } from '@/test/i18n'
import {
  canEditPublishingAccount,
  canEditScheduledAt,
  getActionMeta,
  getAllowedNextStatuses,
  getTransitionBlockers,
  isSubmitted,
  isTerminalStatus,
  type TransitionContext,
} from './postStatusMachine.ts'
import type { Post, PostStatus } from '@/types/posts'

const EVERY_STATUS: PostStatus[] = [
  'draft',
  'ready_for_publish',
  'scheduled',
  'scheduled_for_manual_publishing',
  'failed',
  'published',
  'not_published',
]

// Platform Sqid from platformDictionary.ts.
const LINKEDIN = 'linkedin'

function post(overrides: Partial<Post> = {}): Post {
  return {
    id: 'p1',
    campaign_id: 'c1',
    platform_id: LINKEDIN,
    platform_post_type: 'text-post',
    social_account_id: '',
    title: '',
    content: 'Hello',
    thread_segments: [],
    media_urls: [],
    // Far enough out that the future-date rule never trips these cases.
    scheduled_at: '2099-01-01T00:00:00Z',
    published_at: null,
    published_url: '',
    brand_voice_id: null,
    brand_audience_id: null,
    first_comment: '',
    first_comment_delay_minutes: 0,
    first_comment_status: null,
    content_format: null,
    grounding_mode: null,
    status: 'ready_for_publish',
    cta_type: 'none',
    cta_url: '',
    target_audience_notes: '',
    used_asset_ids: [],
    campaign_type_phase_id: null,
    created_by: 'u1',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    campaign: null,
    platform: null,
    used_assets: [],
    campaign_type_phase: null,
    ...overrides,
  }
}

const RESOLVED: TransitionContext = {
  account: { ambiguous: false, mismatched: false },
}
const AMBIGUOUS: TransitionContext = {
  account: { ambiguous: true, mismatched: false },
}
const MISMATCHED: TransitionContext = {
  account: { ambiguous: false, mismatched: true },
}

function fields(blockers: { field: string }[]): string[] {
  return blockers.map((b) => b.field)
}

// Mirrors checkAccountSelection in src/post_actions/schedule/schedule.go.
describe('getTransitionBlockers — account selection', () => {
  it('blocks auto-publish when the platform is ambiguous and none is chosen', () => {
    const blockers = getTransitionBlockers(t, post(), 'scheduled', AMBIGUOUS)
    expect(fields(blockers)).toEqual(['social_account_id'])
  })

  it('blocks auto-publish when the chosen account is no longer connected', () => {
    const blockers = getTransitionBlockers(
      t,
      post({ social_account_id: 'acc-gone' }),
      'scheduled',
      MISMATCHED,
    )
    expect(fields(blockers)).toEqual(['social_account_id'])
  })

  it('reports one account blocker at a time, preferring the disconnected one', () => {
    const both: TransitionContext = {
      account: { ambiguous: true, mismatched: true },
    }
    const blockers = getTransitionBlockers(t, post(), 'scheduled', both)
    expect(blockers).toHaveLength(1)
    expect(blockers[0].message).toMatch(/connected account/)
  })

  it('lets a resolved account through', () => {
    expect(getTransitionBlockers(t, post(), 'scheduled', RESOLVED)).toEqual([])
  })

  it('leaves manual publishing alone', () => {
    // The server gates only auto-publish: a manual post never reaches the
    // submit worker, so which account it would go out as is moot.
    const blockers = getTransitionBlockers(
      t,
      post(),
      'scheduled_for_manual_publishing',
      AMBIGUOUS,
    )
    expect(blockers).toEqual([])
  })

  it('leaves the earlier edges alone', () => {
    expect(
      getTransitionBlockers(
        t,
        post({ status: 'draft' }),
        'ready_for_publish',
        AMBIGUOUS,
      ),
    ).toEqual([])
  })

  it('reports the account alongside the other missing fields', () => {
    const blockers = getTransitionBlockers(
      t,
      post({ platform_post_type: '', scheduled_at: null }),
      'scheduled',
      AMBIGUOUS,
    )
    expect(fields(blockers)).toEqual([
      'platform_post_type',
      'scheduled_at',
      'social_account_id',
    ])
  })
})

// The mechanism is the whole point of these three edges: each one has a
// dedicated endpoint that does work the plain status PUT skips, and the PUT
// is silently accepted by the server, so a regression here doesn't fail —
// it publishes, cancels or verifies incorrectly.
describe('action mechanisms', () => {
  it('completes a manual publish by verifying the URL, not by a status PUT', () => {
    // A PUT here would mark the post published with no publisher linkage,
    // stranding it outside analytics forever (CON-149).
    expect(
      getActionMeta('scheduled_for_manual_publishing', 'published')?.mechanism,
    ).toBe('verify')
  })

  it('unschedules through the cancel endpoint', () => {
    expect(getActionMeta('scheduled', 'ready_for_publish')?.mechanism).toBe(
      'cancel',
    )
    expect(getActionMeta('scheduled', 'draft')?.mechanism).toBe('cancel')
  })

  it('schedules auto-publish through the schedule endpoint', () => {
    expect(getActionMeta('ready_for_publish', 'scheduled')?.mechanism).toBe(
      'schedule',
    )
  })

  it('keeps the manual-publish schedule edge on the PUT path', () => {
    // Deliberately not 'schedule': the schedule endpoint would re-route an
    // allowlisted platform to auto-publish against the user's explicit choice.
    expect(
      getActionMeta('ready_for_publish', 'scheduled_for_manual_publishing')
        ?.mechanism,
    ).toBeUndefined()
  })
})

/**
 * The reopening edges (CON-251, and CON-130 before it). A post reaches
 * `failed`, `not_published` or `scheduled_for_manual_publishing` with nothing
 * of it living outside Ogen, and usually because the words need changing — so
 * every one of them goes back to `draft`. The server has accepted these all
 * along; the machine is what decides whether anything offers them.
 */
describe('reopening a post for editing', () => {
  it('offers the way back to draft from every status that has one', () => {
    for (const status of [
      'ready_for_publish',
      'scheduled_for_manual_publishing',
      'failed',
      'not_published',
    ] as const) {
      expect(getAllowedNextStatuses(status)).toContain('draft')
      expect(getActionMeta(status, 'draft')?.kind).toBe('user')
    }
  })

  it('goes back by a plain status PUT, having no job to cancel', () => {
    // Unlike `scheduled` → draft, which must cancel the Zernio submission
    // first: none of these statuses has one in flight.
    expect(getActionMeta('failed', 'draft')?.mechanism).toBeUndefined()
    expect(getActionMeta('not_published', 'draft')?.mechanism).toBeUndefined()
  })

  it('never claims the back button off another edge', () => {
    // At most one edge per status may be `reverse`, or the header would have
    // two candidates for its one icon button and pick by table order.
    for (const status of EVERY_STATUS) {
      const reversible = getAllowedNextStatuses(status).filter(
        (next) => getActionMeta(status, next)?.reverse,
      )
      expect(reversible.length).toBeLessThanOrEqual(1)
    }
  })
})

// The one edge in the machine the user cannot take.
describe('the convert-to-manual edge', () => {
  it('is the server’s move, not an action', () => {
    // CON-130: the publisher takes a scheduled post to manual publishing when
    // the platform's auto-publish allowlist is turned off under it. The cancel
    // endpoint accepts only ready_for_publish or draft, so there is no request
    // the UI could send — offering it would produce a 400.
    expect(getAllowedNextStatuses('scheduled')).toContain(
      'scheduled_for_manual_publishing',
    )
    expect(
      getActionMeta('scheduled', 'scheduled_for_manual_publishing')?.kind,
    ).toBe('system')
  })
})

// The rule the whole read-only post surface hangs off (CON-251): a post locks
// when a copy of it exists outside Ogen.
describe('isSubmitted', () => {
  it('locks the two statuses where something else holds a copy', () => {
    // Zernio holds the submission; the network holds the post.
    expect(isSubmitted('scheduled')).toBe(true)
    expect(isSubmitted('published')).toBe(true)
  })

  it('leaves a manual schedule open', () => {
    // Nothing has been submitted anywhere — the date is a reminder to a
    // human, and the post stays theirs to change until they go and post it.
    expect(isSubmitted('scheduled_for_manual_publishing')).toBe(false)
  })

  it('reopens the statuses the copy came back from', () => {
    // Both are reached *because* the post needs changing, so locking them
    // would remove the only thing left to do.
    expect(isSubmitted('failed')).toBe(false)
    expect(isSubmitted('not_published')).toBe(false)
  })

  it('leaves the pre-submission statuses open', () => {
    expect(isSubmitted('draft')).toBe(false)
    expect(isSubmitted('ready_for_publish')).toBe(false)
  })

  it('is not the same question as terminality', () => {
    // The trap this predicate exists to avoid. `isTerminalStatus` is true of
    // `published` alone, so a gate written that way locks every published post
    // correctly, passes review, and then silently freezes whatever gets an
    // empty edge list next. `scheduled` is where the two already part company.
    expect(isSubmitted('scheduled')).toBe(true)
    expect(isTerminalStatus('scheduled')).toBe(false)
  })

  it('is the same rule the date and account locks use', () => {
    // Not a restatement of their implementation — an assertion that the three
    // stay one rule, so a change to what "locked" means cannot reach the
    // document and leave the date picker behind.
    for (const status of EVERY_STATUS) {
      expect(canEditScheduledAt(status)).toBe(!isSubmitted(status))
      expect(canEditPublishingAccount(status)).toBe(!isSubmitted(status))
    }
  })
})

describe("an automatic post's type", () => {
  // Auto resolves the format from the body and the files, and the record only
  // gains a slug as the post is committed (`lib/postTypeAuto`).
  const automatic = post({ platform_post_type: '' })

  it('does not block the transition that writes it down', () => {
    // Reading the record here would disable the very button that pins it.
    expect(
      fields(
        getTransitionBlockers(t, automatic, 'ready_for_publish', {
          ...RESOLVED,
          postType: 'image-post',
        }),
      ),
    ).not.toContain('platform_post_type')
  })

  it('blocks when nothing fits, exactly as an unchosen type does', () => {
    // `''` is what the resolver answers with when no format takes the post, so
    // the unresolvable case needs no rule of its own here.
    expect(
      fields(
        getTransitionBlockers(t, automatic, 'ready_for_publish', {
          ...RESOLVED,
          postType: '',
        }),
      ),
    ).toContain('platform_post_type')
  })

  it('falls back to the record for every caller but the editor', () => {
    expect(
      fields(getTransitionBlockers(t, post(), 'ready_for_publish', RESOLVED)),
    ).not.toContain('platform_post_type')
    expect(
      fields(
        getTransitionBlockers(
          t,
          post({ platform_post_type: '' }),
          'ready_for_publish',
          RESOLVED,
        ),
      ),
    ).toContain('platform_post_type')
  })
})

// Mirrors checkFirstComment in src/domain/platforms/post_types.go (CON-360):
// part of the readiness gate, so every edge out of draft passes it.
describe('getTransitionBlockers — first comment', () => {
  const OVER: TransitionContext = {
    ...RESOLVED,
    firstCommentBlocker: 'Shorten the first comment to 1,250 characters',
  }

  it('blocks every edge out of draft while the comment would be refused', () => {
    for (const next of [
      'ready_for_publish',
      'scheduled',
      'scheduled_for_manual_publishing',
    ] as const) {
      expect(fields(getTransitionBlockers(t, post(), next, OVER))).toContain(
        'first_comment',
      )
    }
  })

  it('never blocks the way back into draft', () => {
    expect(getTransitionBlockers(t, post(), 'draft', OVER)).toEqual([])
  })

  /** Unscheduling is how a stale comment gets fixed — it must not wait on it. */
  it('never blocks leaving a submitted post', () => {
    const blockers = getTransitionBlockers(
      t,
      post({ status: 'scheduled' }),
      'ready_for_publish',
      OVER,
    )
    expect(fields(blockers)).not.toContain('first_comment')
  })
})
