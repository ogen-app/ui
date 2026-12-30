import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import {
  heldByLocalWrite,
  invalidationsFor,
  localRunKeyFor,
  parseTopic,
  RECONCILE_FILTERS,
} from './eventRouting'
import { localWriteKey, postAttachmentsKey } from './queryKeys'
import type { AppEvent, EventSubject } from '@/types/events'
import eventRoutingSource from './eventRouting.ts?raw'

const event = (
  topic: string,
  type: string,
  payload: AppEvent['payload'] = null,
): AppEvent => ({
  id: 'evt-1',
  topic,
  type,
  payload,
  created_at: '2026-08-03T19:27:29Z',
})

/** The exact query keys an event invalidates, for filters that name one. */
const keys = (e: AppEvent) => invalidationsFor(e).map((f) => f.queryKey)

/** Whether any filter matches a campaign's post list. */
const hitsPostLists = (e: AppEvent) =>
  invalidationsFor(e).some((f) =>
    f.predicate?.({ queryKey: ['campaigns', 'c1', 'posts'] } as never),
  )

describe('parseTopic', () => {
  it('reads the entity topics', () => {
    expect(parseTopic('entity:post:p1')).toEqual({ kind: 'post', id: 'p1' })
    expect(parseTopic('entity:campaign:c1')).toEqual({
      kind: 'campaign',
      id: 'c1',
    })
    expect(parseTopic('entity:asset:a1')).toEqual({ kind: 'asset', id: 'a1' })
    expect(parseTopic('entity:zernio_account:z1')).toEqual({
      kind: 'zernioAccount',
      id: 'z1',
    })
  })

  it('reads the tenant-wide sync topic', () => {
    expect(parseTopic('zernio:sync')).toEqual({ kind: 'zernioSync' })
  })

  it('reports a topic it does not know rather than guessing', () => {
    // `job:*` and `user:*` are documented shapes with no publisher yet — the
    // stream has to survive one appearing.
    expect(parseTopic('job:j1')).toEqual({ kind: 'unknown', topic: 'job:j1' })
    expect(parseTopic('entity:post:')).toEqual({
      kind: 'unknown',
      topic: 'entity:post:',
    })
    expect(parseTopic('')).toEqual({ kind: 'unknown', topic: '' })
  })
})

describe('invalidationsFor', () => {
  it('refreshes the plan and the billing read when the subscription moves', () => {
    // CON-324: checkout finished, a downgrade landed, a payment failed. The id
    // is the tenant, and the stream only carries this tab's.
    for (const topic of ['entity:billing:t1', 'entity:entitlements:t1']) {
      expect(parseTopic(topic)).toEqual({ kind: 'plan' })
      expect(keys(event(topic, 'updated'))).toEqual([
        ['entitlements'],
        ['billing'],
        // Each read carries the post's run allowance, which the plan sets.
        ['postAssessment'],
      ])
    }
  })

  it('refreshes every Ideas list and the asset rows after a bulk delete', () => {
    const e = event('entity:ideas:list', 'ideas.deleted', { ids: ['i1'] })
    expect(parseTopic('entity:ideas:list')).toEqual({ kind: 'ideaLists' })
    expect(keys(e)).toEqual([['ideas'], ['assets', 'list']])
  })

  it('refreshes the Ideas smart groups when a shared one changes', () => {
    const e = event('entity:saved_views:ideas', 'saved_view.updated')
    expect(keys(e)).toEqual([['ideas', 'savedViews']])
  })

  it('refreshes the Assets smart groups when a shared one changes', () => {
    const e = event('entity:saved_views:assets', 'saved_view.deleted')
    expect(keys(e)).toEqual([['assets', 'list', 'savedViews']])
  })

  it('refreshes the post and every calendar showing it on new analytics', () => {
    const e = event('entity:post:p1', 'post.analytics.updated')
    expect(keys(e)).toContainEqual(['post', 'p1'])
    expect(hitsPostLists(e)).toBe(true)
    // New numbers move a message's sums too (CON-641).
    expect(keys(e)).toContainEqual(['analytics', 'piece'])
  })

  it('refreshes only the lists on a clone — the new post is not in any cache', () => {
    // The topic names the *clone*, not the post it came from, so there is no
    // `['post', …]` entry to make stale — only the rows it has to appear in.
    const e = event('entity:post:p1', 'post.cloned')
    expect(keys(e)).toEqual([undefined, ['posts']])
    expect(hitsPostLists(e)).toBe(true)
  })

  it('keeps the workspace-wide post list in step with every post write', () => {
    // `['posts']` sits outside `['campaigns']` on purpose, so no campaign
    // filter ever reaches it — each of these events has to name it, or
    // `useAssetUsage` keeps counting from stale rows.
    for (const type of [
      'post.analytics.updated',
      'post.cloned',
      'post.piece_changed',
      'post.restored',
      'post.thread_split',
      'post.scheduled',
      'assistant.completed',
      'assistant.failed',
    ]) {
      expect(keys(event('entity:post:p1', type))).toContainEqual(['posts'])
    }
  })

  it("refreshes the media list and the calendars, never the body, when a post's files change", () => {
    // The Figma plugin attaching from outside the app is the case this is for
    // (CON-345). The body must not refetch — the editor may be mid-autosave —
    // but every list row carries a cover taken from those files (CON-247).
    const e = event('entity:post:p1', 'post.attachments.changed', {
      attachment_id: 'att1',
      action: 'created',
      source: 'figma_plugin',
    })
    expect(keys(e)).toContainEqual(['post', 'p1', 'attachments'])
    expect(keys(e)).toContainEqual(['posts'])
    expect(keys(e)).not.toContainEqual(['post', 'p1'])
    expect(hitsPostLists(e)).toBe(true)
  })

  it("refreshes the post, the calendars and an open peek when a post's message changes", () => {
    // CON-637: a teammate linking, detaching, making an original or shifting
    // sends this to every member. The peek's `['posts', 'piece', id]` is
    // under the workspace's list, so naming `['posts']` covers it.
    const e = event('entity:post:p1', 'post.piece_changed', {
      pieceId: 'pc1',
      change: 'linked',
    })
    expect(keys(e)).toContainEqual(['post', 'p1'])
    expect(keys(e)).toContainEqual(['posts'])
    expect(hitsPostLists(e)).toBe(true)
    // A new original moves the Original tag on the message's figures.
    expect(keys(e)).toContainEqual(['analytics', 'piece'])
  })

  it('refreshes the post, its history and its files after a split into a thread', () => {
    // CON-555: a new body and type, a version behind them, every file on post 1.
    const e = event('entity:post:p1', 'post.thread_split')
    expect(keys(e)).toContainEqual(['post', 'p1'])
    expect(keys(e)).toContainEqual(['post', 'p1', 'attachments'])
    expect(keys(e)).toContainEqual(['posts'])
  })

  it("refreshes every calendar after someone else's assistant turn", () => {
    // The turn can have rewritten the title, and there is no `post_updated`
    // in the catalogue — this event is the only notice a teammate's tab gets.
    // A failed turn counts: it can have written the body before it gave up.
    for (const type of ['assistant.completed', 'assistant.failed']) {
      const e = event('entity:post:p1', type)
      expect(keys(e)).toContainEqual(['post', 'p1'])
      expect(hitsPostLists(e)).toBe(true)
    }
  })

  it("re-reads the assistant's thread list after the stream comes back", () => {
    // No replay: a teammate's run that ended during the drop is only found by
    // refetching (CON-459).
    expect(RECONCILE_FILTERS).toContainEqual({
      queryKey: ['assistant', 'threads'],
    })
  })

  it("refreshes the assistant's thread list after someone else's run", () => {
    // A teammate's turn moves its thread to the top of the workspace's list,
    // or puts it there for the first time (CON-459).
    for (const subject of ['entity:post:p1', 'entity:campaign:c1']) {
      for (const type of ['assistant.completed', 'assistant.failed']) {
        expect(keys(event(subject, type))).toContainEqual([
          'assistant',
          'threads',
        ])
      }
    }
  })

  it('sends an assessment result to its own namespace, not the post', () => {
    // Nesting it under the post would drag it into every autosave refetch.
    expect(keys(event('entity:post:p1', 'assessment.completed'))).toEqual([
      ['postAssessment', 'p1'],
    ])
  })

  it('refreshes the whole campaign after a campaign-scoped AI run', () => {
    // Posts and overview both nest under this key; the workspace-wide post
    // list holds the same rows outside it, so it comes along by name.
    expect(keys(event('entity:campaign:c1', 'content_plan.completed'))).toEqual(
      [['campaigns', 'c1'], ['posts']],
    )
  })

  it('refreshes the documents when a background read finishes', () => {
    // A scraped page (CON-222) arrives empty and fills in from a worker, so
    // this event is the only notice any tab gets. One filter covers the
    // campaign's list and the open document — the latter nests under it.
    const e = event('entity:asset:a1', 'asset.updated', { status: 'ready' })
    expect(keys(e)).toEqual([['assets']])
  })

  it('refreshes the asset and the ideas when an analysis moves', () => {
    const e = event('entity:asset:a1', 'asset.analysis.updated', {
      status: 'ready',
      ideas_count: 7,
    })
    expect(keys(e)).toEqual([['assets', 'a1'], ['assets', 'list'], ['ideas']])
  })

  it('refreshes the asset and the ideas when a request for more ideas moves', () => {
    const e = event('entity:asset:a1', 'asset.ideas.distill.updated', {
      run_id: 'r1',
      status: 'ready',
      ideas_count: 5,
    })
    expect(keys(e)).toEqual([['assets', 'a1'], ['assets', 'list'], ['ideas']])
  })

  it('ignores a distill event on the campaign topic', () => {
    expect(
      invalidationsFor(
        event('entity:campaign:c1', 'asset.ideas.distill.updated'),
      ),
    ).toEqual([])
  })

  it('ignores an analysis event on the campaign topic', () => {
    expect(
      invalidationsFor(event('entity:campaign:c1', 'asset.analysis.updated')),
    ).toEqual([])
  })

  it('ignores an asset event it does not know', () => {
    expect(invalidationsFor(event('entity:asset:a1', 'asset.deleted'))).toEqual(
      [],
    )
  })

  it('refreshes the publishing surfaces when an account changes', () => {
    expect(
      keys(event('entity:zernio_account:z1', 'zernio.account.disconnected')),
    ).toEqual([['platforms'], ['zernio', 'accounts'], ['zernio', 'health']])
  })

  it('ignores a sync tick that moved nothing', () => {
    // Fires on a timer for the whole tenant, in every open tab, forever.
    const quiet = event('zernio:sync', 'zernio.sync.ok', {
      summary: 'upserts=0 soft_deletes=0',
    })
    expect(invalidationsFor(quiet)).toEqual([])
  })

  it('acts on a sync tick that moved something', () => {
    const busy = event('zernio:sync', 'zernio.sync.ok', {
      summary: 'upserts=1 soft_deletes=0',
    })
    expect(invalidationsFor(busy)).toHaveLength(3)
  })

  it('acts on a sync tick it cannot read', () => {
    // Wrong towards a refetch is the cheap direction.
    expect(
      invalidationsFor(event('zernio:sync', 'zernio.sync.ok')),
    ).toHaveLength(3)
    expect(
      invalidationsFor(
        event('zernio:sync', 'zernio.sync.ok', { summary: 'ok' }),
      ),
    ).toHaveLength(3)
  })

  it('always acts on a failed sync', () => {
    expect(
      invalidationsFor(event('zernio:sync', 'zernio.sync.failed')),
    ).toHaveLength(3)
  })

  it('acts on every type the bus actually publishes', () => {
    // The whole vocabulary, spelled as CON-285 fixed it. This is the one thing
    // in the file worth pinning: a drifted literal raises nothing and breaks
    // nothing on screen — it is an invalidation that silently stops happening,
    // and the symptom is a teammate's tab showing yesterday's post.
    const published: Array<[string, string]> = [
      ['entity:post:p1', 'assistant.completed'],
      ['entity:post:p1', 'assistant.failed'],
      ['entity:post:p1', 'assessment.completed'],
      ['entity:post:p1', 'assessment.failed'],
      ['entity:post:p1', 'post.cloned'],
      ['entity:post:p1', 'post.piece_changed'],
      ['entity:post:p1', 'post.restored'],
      ['entity:post:p1', 'post.thread_split'],
      ['entity:post:p1', 'post.scheduled'],
      ['entity:post:p1', 'post.analytics.updated'],
      ['entity:post:p1', 'post.attachments.changed'],
      ['entity:campaign:c1', 'assistant.completed'],
      ['entity:campaign:c1', 'assistant.failed'],
      ['entity:campaign:c1', 'content_plan.completed'],
      ['entity:campaign:c1', 'content_plan.failed'],
      ['entity:asset:a1', 'asset.updated'],
      ['entity:zernio_account:z1', 'zernio.account.attached'],
      ['entity:zernio_account:z1', 'zernio.account.attach_failed'],
      ['entity:zernio_account:z1', 'zernio.account.updated'],
      ['entity:zernio_account:z1', 'zernio.account.disconnected'],
      ['entity:zernio_account:z1', 'zernio.account.revived'],
      ['zernio:sync', 'zernio.sync.failed'],
    ]
    for (const [topic, type] of published) {
      expect(invalidationsFor(event(topic, type))).not.toHaveLength(0)
    }
  })

  it('refreshes the links, and the accounts a link may have brought, on a connect link’s change (CON-616)', () => {
    expect(parseTopic('entity:connect_invite:i1')).toEqual({
      kind: 'connectInvite',
      id: 'i1',
    })
    const hit = keys(
      event('entity:connect_invite:i1', 'connect_invite.updated'),
    )
    expect(hit).toContainEqual(['connectInvites'])
    expect(hit).toContainEqual(['platforms'])
    expect(hit).toContainEqual(['zernio', 'accounts'])
  })

  it('does nothing for an event type it does not know', () => {
    expect(
      invalidationsFor(event('entity:post:p1', 'post_teleported')),
    ).toEqual([])
    expect(invalidationsFor(event('job:j1', 'anything'))).toEqual([])
  })
})

describe('RECONCILE_FILTERS', () => {
  /** One topic per kind of subject; the type fails on a kind left out. */
  const TOPICS: Record<EventSubject['kind'], string[]> = {
    post: ['entity:post:p1'],
    campaign: ['entity:campaign:c1'],
    asset: ['entity:asset:a1'],
    zernioAccount: ['entity:zernio_account:z1'],
    zernioSync: ['zernio:sync'],
    ideaLists: ['entity:ideas:list'],
    savedViews: ['entity:saved_views:ideas', 'entity:saved_views:assets'],
    plan: ['entity:billing:t1'],
    brandDistill: ['entity:brand_distill:r1'],
    connectInvite: ['entity:connect_invite:i1'],
    unknown: ['job:j1'],
  }

  /**
   * Every event type the router matches on, read off its source, so a new
   * case is walked here without anybody remembering to list it.
   */
  const TYPES = [
    ...new Set(
      [...eventRoutingSource.matchAll(/'([a-z_]+(?:\.[a-z_]+)+)'/g)].map(
        (m) => m[1],
      ),
    ),
    // Matched by prefix, so never spelled out there.
    'zernio.account.updated',
  ]

  it('cover every target an event can have', async () => {
    // The stream has no replay: a target missing here stays stale for good
    // when its event falls in a gap.
    expect(TYPES).toContain('assistant.completed')
    const client = new QueryClient()
    const targets = Object.values(TOPICS)
      .flat()
      .flatMap((topic) =>
        TYPES.flatMap((type) => invalidationsFor(event(topic, type))),
      )
    // A filter that names no key matches by shape: a campaign's post list.
    const postList = ['campaigns', 'c1', 'posts']
    for (const target of targets) {
      if (!target.queryKey)
        expect(target.predicate?.({ queryKey: postList } as never)).toBe(true)
      client.setQueryData(target.queryKey ?? postList, {})
    }

    await Promise.all(
      RECONCILE_FILTERS.map((filters) => client.invalidateQueries(filters)),
    )

    const missed = client
      .getQueryCache()
      .getAll()
      .filter((query) => !query.state.isInvalidated)
      .map((query) => query.queryKey)
    expect(missed).toEqual([])
  })

  it('leave the starter questions alone, which no event moves', () => {
    const client = new QueryClient()
    const key = ['brandDistills', 'starter-questions']
    client.setQueryData(key, [])
    for (const filters of RECONCILE_FILTERS)
      void client.invalidateQueries(filters)
    expect(client.getQueryState(key)?.isInvalidated).toBe(false)
  })
})

describe('localRunKeyFor', () => {
  it('matches a terminal AI event to the run that would have produced it', () => {
    expect(localRunKeyFor(event('entity:post:p1', 'assistant.completed'))).toBe(
      'assistant:p1',
    )
    expect(localRunKeyFor(event('entity:post:p1', 'assessment.failed'))).toBe(
      'assessment:p1',
    )
    expect(
      localRunKeyFor(event('entity:campaign:c1', 'content_plan.completed')),
    ).toBe('contentPlan:c1')
  })

  it('leaves plain mutations alone', () => {
    // `post.scheduled` also duplicates the initiator's own invalidation, but
    // redundant is not harmful — there is no stream mid-write to protect.
    expect(localRunKeyFor(event('entity:post:p1', 'post.scheduled'))).toBeNull()
    expect(localRunKeyFor(event('zernio:sync', 'zernio.sync.ok'))).toBeNull()
  })

  it('does not match an AI event against the wrong subject kind', () => {
    expect(
      localRunKeyFor(event('entity:campaign:c1', 'assessment.completed')),
    ).toBeNull()
    expect(
      localRunKeyFor(event('entity:post:p1', 'content_plan.completed')),
    ).toBeNull()
  })
})

describe('heldByLocalWrite', () => {
  /** Starts a write that never lands, under `mutationKey`. */
  const startWrite = async (client: QueryClient, mutationKey: unknown[]) => {
    void client
      .getMutationCache()
      .build(client, { mutationKey, mutationFn: () => new Promise(() => {}) })
      .execute(undefined)
    await vi.waitFor(() => expect(client.isMutating()).toBe(1))
  }

  const media = { queryKey: postAttachmentsKey('p1') }

  it('lets a refetch through when nothing is being written', () => {
    expect(heldByLocalWrite(new QueryClient(), media)).toBe(false)
  })

  it('holds a refetch back while this tab is writing the same list', async () => {
    const client = new QueryClient()
    await startWrite(client, [...localWriteKey(postAttachmentsKey('p1'))])
    expect(heldByLocalWrite(client, media)).toBe(true)
  })

  it('does not hold back another post, or the post above the list', async () => {
    // The post's own refetch has nobody to catch it up afterwards — a write
    // on the media list settles by refreshing the list, not the body.
    const client = new QueryClient()
    await startWrite(client, [...localWriteKey(postAttachmentsKey('p1'))])
    expect(
      heldByLocalWrite(client, { queryKey: postAttachmentsKey('p2') }),
    ).toBe(false)
    expect(heldByLocalWrite(client, { queryKey: ['post', 'p1'] })).toBe(false)
  })

  it('never holds a filter that names no key', async () => {
    const client = new QueryClient()
    await startWrite(client, [...localWriteKey(postAttachmentsKey('p1'))])
    expect(heldByLocalWrite(client, { predicate: () => true })).toBe(false)
  })
})
