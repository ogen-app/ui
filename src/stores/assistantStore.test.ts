import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AssistantStreamEvent } from '@/services/api/assistant'

const api = vi.hoisted(() => ({
  dismiss: vi.fn(async () => {}),
  undo: vi.fn(async () => ({
    undone: true,
    kind: 'campaign_dates',
    entityId: 'c1',
  })),
}))

const stream = vi.hoisted(() => ({
  events: [] as AssistantStreamEvent[],
  body: null as unknown,
}))

vi.mock('@/services/api/assistant', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/services/api/assistant')>()
  return {
    ...actual,
    listThreadMessages: vi.fn(async () => []),
    streamAssistantTurn: vi.fn(
      async (body: unknown, onEvent: (e: AssistantStreamEvent) => void) => {
        stream.body = body
        for (const event of stream.events) onEvent(event)
      },
    ),
    confirmProposal: vi.fn(
      async (
        id: string,
        optionId: string | undefined,
        onEvent: (e: AssistantStreamEvent) => void,
      ) => {
        stream.body = { id, optionId }
        for (const event of stream.events) onEvent(event)
      },
    ),
    dismissProposal: api.dismiss,
    undoAssistantAction: api.undo,
  }
})

const problems = vi.hoisted(() => ({
  dismiss: vi.fn(async () => {}),
  restore: vi.fn(async () => {}),
}))
vi.mock('@/services/api/campaignProblems', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/services/api/campaignProblems')>()
  return {
    ...actual,
    dismissCampaignFinding: problems.dismiss,
    restoreCampaignFinding: problems.restore,
  }
})

const refreshTouched = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('@/lib/assistantTouched', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/assistantTouched')>()
  return { ...actual, refreshTouched }
})

const { useAssistantStore, setUiActionApplier, selectStreamedPosts } =
  await import('./assistantStore')
const { useViewContextStore } = await import('./viewContextStore')
const { queryClient } = await import('@/lib/queryClient')

function result(changes: Record<string, unknown> = {}) {
  return {
    explanation: 'Done here.',
    action: 'answered' as const,
    details: {},
    saveVersion: false,
    touched: [],
    unsaved: false,
    proposals: [],
    uiActions: [],
    ...changes,
  }
}

function lastTurn(threadId: string) {
  const turns = useAssistantStore.getState().threads[threadId].turns
  return turns[turns.length - 1]
}

beforeEach(() => {
  useAssistantStore.setState({
    threads: {},
    activeThreadId: null,
    currentThreadId: null,
  })
  stream.events = []
  stream.body = null
  refreshTouched.mockClear()
  useViewContextStore.setState({
    location: { screen: null },
    page: null,
    pageToken: 0,
    dismissed: false,
  })
})

describe('assistantStore', () => {
  it('opens one workspace thread, and sends its scope with the turn', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'workspace' }, '', '')
    expect(id).toBe('workspace')

    stream.events = [{ type: 'complete', result: result() }]
    await useAssistantStore.getState().send(id, 'What happened yesterday?')

    expect(stream.body).toMatchObject({
      instruction: 'What happened yesterday?',
      viewContext: { version: 1, screen: 'home', scope: { kind: 'workspace' } },
    })
  })

  it('builds a turn from the stream and labels it from the pack result', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'campaign', campaignId: 'c1' }, 'Spring', 'Spring')
    stream.events = [
      { type: 'tool_call', name: 'runContentPlan', ref: 'r1' },
      { type: 'progress', step: 'build_context' },
      { type: 'explanation_delta', delta: 'Planning…' },
      { type: 'tool_result', ref: 'r1', ok: true },
      {
        type: 'complete',
        result: result({
          explanation: 'Twelve ideas are on the Ideas tab.',
          action: 'content_plan_generated',
          details: { contentPlan: { ideaCount: 12, warnings: [] } },
          touched: [{ kind: 'idea' }],
        }),
      },
    ]
    await useAssistantStore.getState().send(id, 'Plan this campaign')

    const turn = lastTurn(id)
    expect(turn.content).toBe('Twelve ideas are on the Ideas tab.')
    expect(turn.action).toBe('content_plan_generated')
    expect(turn.details?.contentPlan?.ideaCount).toBe(12)
    expect(turn.streaming).toBe(false)
    const tool = turn.steps?.find((s) => s.kind === 'tool')
    expect(tool?.progress).toBe('build_context')
    expect(tool?.endedAt).not.toBeNull()
    // What the turn said it touched is what gets refreshed.
    expect(refreshTouched).toHaveBeenCalledWith(expect.anything(), [
      { kind: 'idea' },
    ])
  })

  it('voids the reply streamed before a pack reload', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'workspace' }, '', '')
    stream.events = [
      { type: 'explanation_delta', delta: 'Let me look at the cam' },
      { type: 'pack_loaded', pack: 'ideas' },
      { type: 'explanation_delta', delta: 'Seven ideas match.' },
    ]
    await useAssistantStore.getState().send(id, 'Show me pricing ideas')
    expect(lastTurn(id).content).toBe('Seven ideas match.')
  })

  it('refreshes the whole subject when the turn never completed', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
    stream.events = [{ type: 'explanation_delta', delta: 'Half a thought' }]
    await useAssistantStore.getState().send(id, 'Plan this campaign')
    expect(refreshTouched).toHaveBeenCalledWith(expect.anything(), [
      { kind: 'campaign', id: 'c1' },
      { kind: 'idea' },
    ])
  })

  it('merges a workspace thread’s drafts into the campaign they name (CON-481)', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'workspace' }, '', '')
    let seen = 0
    stream.events = [
      {
        type: 'post_generated',
        post: {
          id: 'p1',
          campaign_id: 'c7',
          title: 'Draft',
          content: '',
          platform_id: 'linkedin',
          platform_post_type: '',
          campaign_type_phase_id: null,
          scheduled_at: null,
        },
      },
    ]
    const unsubscribe = useAssistantStore.subscribe((s) => {
      seen = Math.max(seen, selectStreamedPosts('c7')(s).length)
    })
    await useAssistantStore.getState().send(id, 'Draft two posts')
    unsubscribe()
    expect(seen).toBe(1)
    // Cleared with the turn, as a campaign thread's are.
    expect(selectStreamedPosts('c7')(useAssistantStore.getState())).toEqual([])
  })

  it('sends a draft to the campaign it names, and shows both threads’ drafts (review)', async () => {
    const own = useAssistantStore
      .getState()
      .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
    const post = (id: string, campaign: string) => ({
      id,
      campaign_id: campaign,
      title: 'Draft',
      content: '',
      platform_id: 'linkedin',
      platform_post_type: '',
      campaign_type_phase_id: null,
      scheduled_at: null,
    })
    // A draft for c9 from c1's thread goes to c9, not into c1's list.
    stream.events = [
      { type: 'post_generated', post: post('p1', 'c9') },
      { type: 'post_generated', post: post('p2', 'c1') },
    ]
    let c1 = 0
    let c9 = 0
    const unsubscribe = useAssistantStore.subscribe((s) => {
      c1 = Math.max(c1, selectStreamedPosts('c1')(s).length)
      c9 = Math.max(c9, selectStreamedPosts('c9')(s).length)
    })
    await useAssistantStore.getState().send(own, 'Draft them')
    unsubscribe()
    expect(c1).toBe(1)
    expect(c9).toBe(1)
  })

  it('reads the same merged list twice as the same array', () => {
    const p = (id: string) => ({
      id,
      title: '',
      content: '',
      platform_id: '',
      platform_post_type: '',
      campaign_type_phase_id: null,
      scheduled_at: null,
    })
    useAssistantStore.setState((s) => ({
      threads: {
        ...s.threads,
        'campaign:c3': {
          ...(s.threads['campaign:c3'] ?? {
            id: 'campaign:c3',
            subject: { kind: 'campaign', campaignId: 'c3' },
            title: '',
            turns: [],
            status: 'idle',
            runStartedAt: null,
            lastActiveAt: null,
            unread: false,
            loaded: true,
          }),
          streamedPosts: [p('a')],
        },
      },
      streamedElsewhere: { c3: [p('a'), p('b')] },
    }))
    const state = useAssistantStore.getState()
    const first = selectStreamedPosts('c3')(state)
    expect(first.map((x) => x.id)).toEqual(['a', 'b'])
    expect(selectStreamedPosts('c3')(state)).toBe(first)
  })

  it('keeps the drafts it is writing on the turn, and counts them against the plan', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
    stream.events = [
      { type: 'tool_call', name: 'draftIdeas', ref: 'r1' },
      {
        type: 'idea_draft',
        draft: {
          postId: 'p1',
          title: 'A pool',
          platformId: 'instagram',
          ideaIds: ['i1'],
          grounding: { mode: 'exploratory', sources: [] },
        },
        done: 1,
        total: 3,
      },
    ]
    let live: unknown
    const unsubscribe = useAssistantStore.subscribe((s) => {
      const turns = s.threads[id]?.turns ?? []
      const turn = turns[turns.length - 1]
      if (turn?.liveDrafts) live = turn.liveDrafts
    })
    await useAssistantStore.getState().send(id, 'Draft them')
    unsubscribe()
    expect(live).toMatchObject({ done: 1, total: 3, posts: [{ postId: 'p1' }] })
    expect(
      lastTurn(id).steps?.find((s) => s.tool === 'draftIdeas')?.planned,
    ).toBe(3)
  })

  it('keeps what it is writing next, and lets it go once written (CON-510)', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
    const next = {
      ideas: [{ ideaId: 'i1', title: 'A pool' }],
      platformId: 'instagram',
      count: 1,
      done: 0,
      total: 2,
    }
    stream.events = [
      { type: 'tool_call', name: 'draftIdeas', ref: 'r1' },
      { type: 'idea_draft_started', next },
    ]
    const seen: unknown[] = []
    const unsubscribe = useAssistantStore.subscribe((s) => {
      const turns = s.threads[id]?.turns ?? []
      const live = turns[turns.length - 1]?.liveDrafts
      if (live) seen.push(live.next)
    })
    await useAssistantStore.getState().send(id, 'Draft them')
    unsubscribe()
    expect(seen).toContainEqual(next)

    stream.events = [
      { type: 'idea_draft_started', next },
      {
        type: 'idea_draft',
        draft: {
          postId: 'p1',
          title: 'A pool',
          platformId: 'instagram',
          ideaIds: ['i1'],
          grounding: { mode: 'exploratory', sources: [] },
        },
        done: 1,
        total: 2,
      },
    ]
    let after: unknown = 'unset'
    const off = useAssistantStore.subscribe((s) => {
      const turns = s.threads[id]?.turns ?? []
      const live = turns[turns.length - 1]?.liveDrafts
      if (live?.posts.length) after = live.next
    })
    await useAssistantStore.getState().send(id, 'Again')
    off()
    expect(after).toBeUndefined()
  })

  it('stops writing when the drafts tool finishes, though a post failed (CON-510)', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
    stream.events = [
      { type: 'tool_call', name: 'draftIdeas', ref: 'r1' },
      {
        type: 'idea_draft_started',
        next: {
          ideas: [{ ideaId: 'i1', title: 'A pool' }],
          platformId: 'instagram',
          count: 1,
          done: 0,
          total: 2,
        },
      },
      { type: 'tool_result', ref: 'r1', ok: false },
    ]
    let live: unknown
    const off = useAssistantStore.subscribe((s) => {
      const turns = s.threads[id]?.turns ?? []
      live = turns[turns.length - 1]?.liveDrafts ?? live
    })
    await useAssistantStore.getState().send(id, 'Draft them')
    off()
    expect(live).toMatchObject({ ended: true, next: undefined })
  })

  it('counts a step’s adaptations as they are written (CON-642)', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'post', postId: 'li', campaignId: 'c1' }, '', '')
    let seen: unknown
    stream.events = [
      { type: 'tool_call', name: 'adaptPost', ref: 'r1' },
      { type: 'step_count', done: 2, total: 4 },
    ]
    const off = useAssistantStore.subscribe((s) => {
      const turns = s.threads[id]?.turns ?? []
      seen =
        turns[turns.length - 1]?.steps?.find((x) => x.tool === 'adaptPost')
          ?.count ?? seen
    })
    await useAssistantStore.getState().send(id, 'Adapt this everywhere')
    off()
    expect(seen).toEqual({ done: 2, total: 4 })
  })

  it('says the AI spending limit in its own words, not the cap’s arithmetic (CON-642)', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'post', postId: 'li', campaignId: 'c1' }, '', '')
    stream.events = [
      {
        type: 'error',
        message: 'usage_limit_exceeded: monthly cap 5000000 micros',
        status: 402,
        reason: 'usage_limit_exceeded',
      },
    ]
    await useAssistantStore.getState().send(id, 'Adapt this everywhere')
    expect(lastTurn(id)).toMatchObject({
      failed: true,
      content:
        'Your workspace has reached its AI spending limit, so the assistant can’t write these posts.',
    })
  })

  it('keeps a refusal’s code on the turn, for its card (CON-481)', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
    stream.events = [
      { type: 'tool_call', name: 'editIdea', ref: 'r1' },
      { type: 'tool_result', ref: 'r1', ok: false, code: 'idea_read_only' },
    ]
    await useAssistantStore.getState().send(id, 'Change its angle')
    expect(lastTurn(id).refusals).toEqual([
      { tool: 'editIdea', code: 'idea_read_only' },
    ])
  })

  it('merges streamed drafts into a campaign thread only', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'workspace' }, '', '')
    let seen = -1
    stream.events = [
      {
        type: 'post_generated',
        post: {
          id: 'p1',
          title: 'Draft',
          content: '',
          platform_id: 'linkedin',
          platform_post_type: '',
          campaign_type_phase_id: null,
          scheduled_at: null,
        },
      },
    ]
    const unsubscribe = useAssistantStore.subscribe((s) => {
      seen = Math.max(seen, s.threads[id]?.streamedPosts.length ?? 0)
    })
    await useAssistantStore.getState().send(id, 'Draft two posts')
    unsubscribe()
    expect(seen).toBe(0)
  })

  it('sends what the screen has selected, and keeps it on the turn', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
    useViewContextStore.getState().setLocation({ screen: 'campaign.ideas' })
    useViewContextStore.getState().registerPage({
      selection: { kind: 'idea', ids: ['i1', 'i2', 'i3'], count: 3 },
      filter: 'pile=waiting',
    })
    stream.events = [{ type: 'complete', result: result() }]
    await useAssistantStore.getState().send(id, 'What do these share?')

    const sent = {
      version: 1,
      screen: 'campaign.ideas',
      scope: { kind: 'campaign', id: 'c1' },
      selection: { kind: 'idea', ids: ['i1', 'i2', 'i3'], count: 3 },
      filter: 'pile=waiting',
    }
    expect(stream.body).toEqual({
      instruction: 'What do these share?',
      viewContext: sent,
    })
    const turns = useAssistantStore.getState().threads[id].turns
    expect(turns[turns.length - 2].view).toEqual(sent)
  })

  it('sends the screen alone once after the chip is dismissed', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'workspace' }, '', '')
    useViewContextStore.getState().setLocation({ screen: 'assets' })
    useViewContextStore.getState().registerPage({
      selection: { kind: 'asset', ids: ['a1'], count: 1 },
    })
    useViewContextStore.getState().dismiss()
    stream.events = [{ type: 'complete', result: result() }]
    await useAssistantStore.getState().send(id, 'Summarise everything')

    expect((stream.body as { viewContext: unknown }).viewContext).toEqual({
      version: 1,
      screen: 'assets',
      scope: { kind: 'workspace' },
    })
    expect(useViewContextStore.getState().dismissed).toBe(false)
  })

  describe('offers', () => {
    const card = {
      id: 'pr1',
      tool: 'draftIdeas',
      summary: 'Draft 2 posts from 3 ideas',
      options: [],
      status: 'pending' as const,
    }

    async function withOffer() {
      const id = useAssistantStore
        .getState()
        .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
      stream.events = [
        { type: 'proposal_created', proposal: card },
        { type: 'complete', result: result({ proposals: [card] }) },
      ]
      await useAssistantStore.getState().send(id, 'Draft these')
      return id
    }

    const offer = (id: string) => lastTurnWithOffer(id)?.proposals?.[0]

    function lastTurnWithOffer(id: string) {
      return useAssistantStore
        .getState()
        .threads[id].turns.find((t) => t.proposals?.length)
    }

    it('keeps an offer on the turn that made it', async () => {
      const id = await withOffer()
      expect(offer(id)).toMatchObject({ id: 'pr1', status: 'pending' })
    })

    it('confirms from the card, as a turn of its own', async () => {
      const id = await withOffer()
      stream.events = [
        { type: 'proposal_resolved', id: 'pr1', status: 'confirmed' },
        {
          type: 'complete',
          result: result({ explanation: 'Done: Draft 2 posts' }),
        },
      ]
      await useAssistantStore.getState().confirmProposal(id, 'pr1')
      expect(stream.body).toEqual({ id: 'pr1', optionId: undefined })
      expect(offer(id)?.status).toBe('confirmed')
      // No user turn: the button is the answer, and the server records it.
      const turns = useAssistantStore.getState().threads[id].turns
      expect(turns.filter((t) => t.role === 'user')).toHaveLength(1)
      expect(turns[turns.length - 1].content).toBe('Done: Draft 2 posts')
    })

    it('closes an offer the server says is gone', async () => {
      const id = await withOffer()
      stream.events = [
        { type: 'error', message: 'This offer no longer exists.', status: 404 },
      ]
      await useAssistantStore.getState().confirmProposal(id, 'pr1')
      expect(offer(id)).toMatchObject({
        status: 'closed',
        error: 'This offer no longer exists.',
      })
    })

    it('does not call an offer confirmed when its stream never answered', async () => {
      const id = await withOffer()
      const { confirmProposal } = await import('@/services/api/assistant')
      vi.mocked(confirmProposal).mockRejectedValueOnce(new Error('HTTP 500'))
      await useAssistantStore.getState().confirmProposal(id, 'pr1')
      expect(offer(id)).toMatchObject({
        status: 'closed',
        error: 'It didn’t go through. Ask again to retry.',
      })
    })

    it('calls a confirm that ran nothing stale, under its fresh offer (CON-467)', async () => {
      const id = await withOffer()
      const fresh = { ...card, id: 'pr2', summary: 'Draft 1 post from 2 ideas' }
      stream.events = [
        { type: 'proposal_created', proposal: fresh },
        // The old offer is answered either way, and the server says so.
        { type: 'proposal_resolved', id: 'pr1', status: 'confirmed' },
        {
          type: 'complete',
          result: result({
            explanation: 'Things changed since the offer: nothing ran.',
            proposals: [fresh],
            answered: { reoffered: true, notMade: [] },
          }),
        },
      ]
      await useAssistantStore.getState().confirmProposal(id, 'pr1')
      expect(offer(id)?.status).toBe('stale')
      expect(lastTurn(id).proposals?.[0]).toMatchObject({
        id: 'pr2',
        status: 'pending',
      })
    })

    it('says what changed when a confirm is refused for it', async () => {
      const id = await withOffer()
      stream.events = [
        {
          type: 'error',
          message: 'Things changed since the offer: the ideas were deleted',
          status: 409,
        },
      ]
      await useAssistantStore.getState().confirmProposal(id, 'pr1')
      expect(offer(id)).toMatchObject({
        status: 'stale',
        reasons: ['the ideas were deleted'],
      })
    })

    it('marks an offer stale from the stream, with what changed and its replacement (CON-482)', async () => {
      const id = await withOffer()
      stream.events = [
        {
          type: 'proposal_resolved',
          id: 'pr1',
          status: 'stale',
          reasons: ['“Spa” was scheduled since'],
          replacedBy: 'pr2',
        },
        { type: 'complete', result: result() },
      ]
      await useAssistantStore.getState().send(id, 'yes')
      expect(offer(id)).toMatchObject({
        status: 'stale',
        reasons: ['“Spa” was scheduled since'],
        replacedBy: 'pr2',
      })
    })

    it('reads a lapsed offer from a confirm’s conflict reason (CON-482)', async () => {
      const id = await withOffer()
      stream.events = [
        {
          type: 'error',
          message: 'That offer lapsed.',
          status: 409,
          reason: 'offer_expired',
        },
      ]
      await useAssistantStore.getState().confirmProposal(id, 'pr1')
      expect(offer(id)?.status).toBe('expired')
    })

    it('dismisses from the card', async () => {
      const id = await withOffer()
      await useAssistantStore.getState().dismissProposal(id, 'pr1')
      expect(api.dismiss).toHaveBeenCalledWith('pr1')
      expect(offer(id)?.status).toBe('dismissed')
    })

    it('moves past an offer when the next turn starts', async () => {
      const id = await withOffer()
      stream.events = [{ type: 'complete', result: result() }]
      await useAssistantStore.getState().send(id, 'Actually, wait')
      expect(offer(id)?.status).toBe('superseded')
    })
  })

  describe('undo', () => {
    it('undoes, and refreshes what it changed back', async () => {
      const id = useAssistantStore
        .getState()
        .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
      stream.events = [{ type: 'complete', result: result() }]
      await useAssistantStore.getState().send(id, 'Move the end date')
      const turn = lastTurn(id)
      await useAssistantStore.getState().undo(id, turn.id, 'u1')
      expect(lastTurn(id).undo).toEqual({ u1: 'undone' })
      expect(refreshTouched).toHaveBeenLastCalledWith(expect.anything(), [
        { kind: 'campaign', id: 'c1' },
      ])
    })

    it.each(['post_voice', 'post_rewritten'])(
      'refreshes the post a %s undo put back (CON-505)',
      async (kind) => {
        const id = useAssistantStore
          .getState()
          .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
        stream.events = [{ type: 'complete', result: result() }]
        await useAssistantStore.getState().send(id, 'Use Plain')
        api.undo.mockResolvedValueOnce({ undone: true, kind, entityId: 'p1' })
        await useAssistantStore.getState().undo(id, lastTurn(id).id, 'u1')
        expect(refreshTouched).toHaveBeenLastCalledWith(expect.anything(), [
          { kind: 'post' },
        ])
      },
    )

    it('says so when the change moved on since', async () => {
      const id = useAssistantStore
        .getState()
        .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
      stream.events = [{ type: 'complete', result: result() }]
      await useAssistantStore.getState().send(id, 'Move the end date')
      const { ApiError } = await import('@/services/api/errors')
      api.undo.mockRejectedValueOnce(new ApiError(409, 'changed'))
      await useAssistantStore.getState().undo(id, lastTurn(id).id, 'u2')
      expect(lastTurn(id).undo).toEqual({ u2: 'changed' })
    })

    it('reads an undo 409’s reason and how many changed since (CON-482)', async () => {
      const id = useAssistantStore
        .getState()
        .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
      stream.events = [{ type: 'complete', result: result() }]
      await useAssistantStore.getState().send(id, 'Tag these')
      const { ApiError } = await import('@/services/api/errors')
      api.undo.mockRejectedValueOnce(
        new ApiError(409, 'changed', 'changed_since', {
          reason: 'changed_since',
          changed: 4,
          of: 14,
        }),
      )
      await useAssistantStore.getState().undo(id, lastTurn(id).id, 'u5')
      expect(lastTurn(id).undo).toEqual({ u5: 'changed' })
      expect(lastTurn(id).undoRefused).toEqual({ u5: { changed: 4, of: 14 } })
      api.undo.mockRejectedValueOnce(
        new ApiError(409, 'done', 'already_undone'),
      )
      await useAssistantStore.getState().undo(id, lastTurn(id).id, 'u6')
      expect(lastTurn(id).undo?.u6).toBe('undone')
    })

    it('offers UNDO again after a failure that says nothing about the change', async () => {
      const id = useAssistantStore
        .getState()
        .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
      stream.events = [{ type: 'complete', result: result() }]
      await useAssistantStore.getState().send(id, 'Move the end date')
      const { ApiError } = await import('@/services/api/errors')
      api.undo.mockRejectedValueOnce(new ApiError(500, 'boom'))
      await useAssistantStore.getState().undo(id, lastTurn(id).id, 'u3')
      expect(lastTurn(id).undo).toEqual({})
      await useAssistantStore.getState().undo(id, lastTurn(id).id, 'u3')
      expect(lastTurn(id).undo).toEqual({ u3: 'undone' })
    })
  })
})

describe('the assets pack (CON-460)', () => {
  it('keeps a turn’s assets results on its reply', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'workspace' }, '', '')
    stream.events = [
      {
        type: 'complete',
        result: result({
          assets: { savedViews: { list: 'assets', views: [] } },
        }),
      },
    ]
    await useAssistantStore.getState().send(id, 'Which smart groups?')
    expect(lastTurn(id).assets).toEqual({
      savedViews: { list: 'assets', views: [] },
    })
  })
})

describe('the thread list (CON-459)', () => {
  it('opens a listed thread without making it the current subject', () => {
    const store = useAssistantStore.getState()
    const here = store.openThread(
      { kind: 'campaign', campaignId: 'c1' },
      '',
      'Here',
    )
    const id = useAssistantStore
      .getState()
      .adoptThread({ kind: 'campaign', campaignId: 'c9' }, '', 'Elsewhere')
    const state = useAssistantStore.getState()
    expect(state.activeThreadId).toBe(id)
    expect(state.currentThreadId).toBe(here)
    expect(state.threads[id]).toMatchObject({ loaded: false, turns: [] })
  })

  it('forgets every thread on a workspace switch', () => {
    useAssistantStore
      .getState()
      .openThread({ kind: 'campaign', campaignId: 'c1' }, '', 'Here')
    useAssistantStore.getState().reset()
    const state = useAssistantStore.getState()
    expect(state.threads).toEqual({})
    expect(state.activeThreadId).toBeNull()
    expect(state.currentThreadId).toBeNull()
  })

  it('refreshes the list when a turn finishes', async () => {
    const { queryClient } = await import('@/lib/queryClient')
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
    stream.events = [{ type: 'complete', result: result() }]
    await useAssistantStore.getState().send(id, 'Hello')
    expect(spy).toHaveBeenCalledWith({ queryKey: ['assistant', 'threads'] })
    expect(useAssistantStore.getState().threads[id].lastActiveAt).toEqual(
      expect.any(Number),
    )
  })
})

describe('settleHistory', () => {
  it('reads answers, expiry and supersession back into a reloaded thread', async () => {
    const { settleHistory } = await import('./assistantStore')
    const offer = (id: string, summary: string, expiresAt?: string) => ({
      id,
      tool: 't',
      summary,
      expiresAt,
      options: [],
      status: 'pending' as const,
    })
    const turns = [
      { id: 'u1', role: 'user' as const, content: 'Draft these' },
      {
        id: 'a1',
        role: 'assistant' as const,
        content: '',
        proposals: [offer('p1', 'Draft 2 posts')],
      },
      {
        id: 'u2',
        role: 'user' as const,
        content: 'Confirmed: Draft 2 posts',
        answer: 'confirmed' as const,
      },
      {
        id: 'a2',
        role: 'assistant' as const,
        content: '',
        proposals: [offer('p2', 'Set aside 6 ideas', '2020-01-01T00:00:00Z')],
      },
      { id: 'u3', role: 'user' as const, content: 'And these?' },
      {
        id: 'a3',
        role: 'assistant' as const,
        content: '',
        proposals: [offer('p3', 'Merge 7 ideas')],
      },
    ]
    settleHistory(turns, Date.parse('2026-11-08T00:00:00Z'))
    expect(turns[1].proposals?.[0].status).toBe('confirmed')
    expect(turns[3].proposals?.[0].status).toBe('expired')
    expect(turns[5].proposals?.[0].status).toBe('pending')
  })

  it('reads a confirm that ran nothing as stale (CON-467)', async () => {
    const { settleHistory } = await import('./assistantStore')
    const offer = (id: string, summary: string) => ({
      id,
      tool: 't',
      summary,
      options: [],
      status: 'pending' as const,
    })
    const turns = [
      {
        id: 'a1',
        role: 'assistant' as const,
        content: '',
        proposals: [offer('p1', 'Move 5 posts'), offer('p2', 'Tag 9 assets')],
      },
      {
        id: 'u1',
        role: 'user' as const,
        content: 'Confirmed: Move 5 posts',
        answer: 'confirmed' as const,
      },
      {
        id: 'a2',
        role: 'assistant' as const,
        content: 'Things changed since the offer: nothing ran.',
        answered: { reoffered: true, notMade: [] },
      },
      {
        id: 'u2',
        role: 'user' as const,
        content: 'Confirmed: Tag 9 assets',
        answer: 'confirmed' as const,
      },
      {
        id: 'a3',
        role: 'assistant' as const,
        content: 'Things changed since the offer: 3 assets were deleted',
      },
    ]
    settleHistory(turns, Date.parse('2026-11-08T00:00:00Z'))
    expect(turns[0].proposals?.[0].status).toBe('stale')
    expect(turns[0].proposals?.[1]).toMatchObject({
      status: 'stale',
      reasons: ['3 assets were deleted'],
    })
  })
})

describe('screen changes', () => {
  it('applies a turn’s ui actions in order, and remembers where each left', async () => {
    const applied: string[] = []
    const restored: string[] = []
    setUiActionApplier({
      apply: async (action) => {
        applied.push(action.type)
        return action.type === 'select' ? undefined : `/before-${action.type}`
      },
      restore: async (href) => {
        restored.push(href)
      },
    })
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'workspace' }, '', '')
    stream.events = [
      { type: 'ui_action', action: { type: 'navigate', screen: 'ideas' } },
      {
        type: 'ui_action',
        action: { type: 'set_filter', screen: 'ideas', filter: 'pile=waiting' },
      },
      {
        type: 'ui_action',
        action: {
          type: 'select',
          screen: 'ideas',
          selection: { kind: 'idea', ids: ['i1'] },
        },
      },
      { type: 'complete', result: result() },
    ]
    await useAssistantStore.getState().send(id, 'Show me what is waiting')

    expect(applied).toEqual(['navigate', 'set_filter', 'select'])
    const turn = lastTurn(id)
    expect(turn.uiActions?.map((a) => a.before)).toEqual([
      '/before-navigate',
      '/before-set_filter',
      undefined,
    ])

    await useAssistantStore.getState().undoUiAction(id, turn.id, 1)
    expect(restored).toEqual(['/before-set_filter'])
    expect(lastTurn(id).uiActions?.[1].undone).toBe(true)
    setUiActionApplier(null)
  })

  it('runs nothing on the screen for a turn that failed', async () => {
    const applied: string[] = []
    setUiActionApplier({
      apply: async (action) => {
        applied.push(action.type)
        return '/x'
      },
      restore: async () => {},
    })
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'workspace' }, '', '')
    stream.events = [
      { type: 'ui_action', action: { type: 'navigate', screen: 'ideas' } },
      { type: 'error', message: 'Something went wrong on my side.' },
    ]
    await useAssistantStore.getState().send(id, 'Open ideas')
    expect(applied).toEqual([])
    setUiActionApplier(null)
  })
})

describe('findings dismissed and restored (CON-478)', () => {
  function threadWithMark() {
    useAssistantStore.setState({
      threads: {
        'campaign:c1': {
          id: 'campaign:c1',
          subject: { kind: 'campaign', campaignId: 'c1' },
          title: '',
          turns: [
            { id: 't1', role: 'assistant', content: '', ignored: ['k1'] },
          ],
          status: 'idle',
          loaded: true,
        } as never,
      },
    })
  }

  it('dismisses on the server an offer the thread doesn’t hold', async () => {
    api.dismiss.mockClear()
    await useAssistantStore.getState().dismissProposal('campaign:c1', 'pr9')
    expect(api.dismiss).toHaveBeenCalledWith('pr9')
  })

  it('puts the turns’ marks back when the server refuses a restore', async () => {
    threadWithMark()
    problems.restore.mockRejectedValueOnce(new Error('no'))
    await useAssistantStore.getState().restoreFinding('c1', 'k1')
    expect(lastTurn('campaign:c1').ignored).toEqual(['k1'])
  })

  it('re-reads the campaign’s list once a dismissal lands', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    threadWithMark()
    await useAssistantStore
      .getState()
      .ignoreFinding('campaign:c1', 't1', 'c1', 'k2')
    await useAssistantStore.getState().restoreFinding('c1', 'k1')
    const keys = invalidate.mock.calls.map((c) => c[0]?.queryKey)
    expect(keys).toContainEqual(['campaigns', 'c1', 'dismissedFindings'])
    expect(
      keys.filter((k) => JSON.stringify(k).includes('dismissedFindings')),
    ).toHaveLength(2)
    invalidate.mockRestore()
  })
})

describe('settleHistory with the server’s offer states (CON-482)', () => {
  it('settles an older row’s offer by its answer when a newer row has states', async () => {
    const { settleHistory } = await import('./assistantStore')
    const offer = (id: string, summary: string) => ({
      id,
      tool: 't',
      summary,
      options: [],
      status: 'pending' as const,
    })
    const turns = [
      {
        id: 'a1',
        role: 'assistant' as const,
        content: '',
        proposals: [offer('p1', 'Move 5 posts')],
      },
      {
        id: 'u1',
        role: 'user' as const,
        content: 'Confirmed: Move 5 posts',
        answer: 'confirmed' as const,
      },
      {
        id: 'a2',
        role: 'assistant' as const,
        content: '',
        proposals: [offer('p2', 'Tag 14 assets')],
      },
    ]
    settleHistory(
      turns,
      Date.now(),
      new Map([['a2', [{ id: 'p2', status: 'dismissed' }]]]),
    )
    expect(turns[0].proposals?.[0].status).toBe('confirmed')
    expect(turns[2].proposals?.[0].status).toBe('dismissed')
  })

  it('reads each offer as it stands now, a replaced one stale and a retry still open', async () => {
    const { settleHistory } = await import('./assistantStore')
    const offer = (id: string, summary: string) => ({
      id,
      tool: 't',
      summary,
      options: [],
      status: 'pending' as const,
    })
    const turns = [
      {
        id: 'a1',
        role: 'assistant' as const,
        content: '',
        proposals: [offer('p1', 'Move 5 posts'), offer('p2', 'Pick one')],
      },
      {
        id: 'a2',
        role: 'assistant' as const,
        content: '',
        proposals: [
          offer('p3', 'Move 2 posts instead'),
          offer('p4', 'Retry 3'),
        ],
      },
      { id: 'a3', role: 'assistant' as const, content: 'Later' },
    ]
    settleHistory(
      turns,
      Date.now(),
      new Map([
        [
          'a1',
          [
            { id: 'p1', status: 'pending', replaced_by: 'p3' },
            {
              id: 'p2',
              status: 'confirmed',
              chosen: 'friday',
              resolved_at: '2026-11-13T10:00:00Z',
            },
          ],
        ],
        [
          'a2',
          [
            { id: 'p3', status: 'pending', replaces: 'p1' },
            { id: 'p4', status: 'pending', retry_of: 'p0' },
          ],
        ],
      ]),
    )
    expect(turns[0].proposals?.[0]).toMatchObject({
      status: 'stale',
      replacedBy: 'p3',
    })
    expect(turns[0].proposals?.[1]).toMatchObject({
      status: 'confirmed',
      chosen: 'friday',
      answeredAt: '2026-11-13T10:00:00Z',
    })
    expect(turns[1].proposals?.[0]).toMatchObject({
      status: 'pending',
      replaces: 'p1',
    })
    // A retry outside the last turn stays open: the server says it is.
    expect(turns[1].proposals?.[1]).toMatchObject({
      status: 'pending',
      retryOf: 'p0',
    })
  })
})

describe('an offer made again once its source is read (CON-484)', () => {
  const thread = (status: 'idle' | 'running', turns: { id: string }[]) =>
    useAssistantStore.setState({
      threads: {
        'campaign:c1': {
          id: 'campaign:c1',
          subject: { kind: 'campaign', campaignId: 'c1' },
          campaignTitle: 'Spring reopening',
          turns: turns.map((t) => ({
            id: t.id,
            role: 'assistant' as const,
            content: t.id,
          })),
          status,
          loaded: true,
        },
      } as never,
    })

  it('replaces the thread with its history rather than appending to it', async () => {
    const { listThreadMessages } = await import('@/services/api/assistant')
    vi.mocked(listThreadMessages).mockResolvedValueOnce(
      ['a', 'b', 'c'].map((id) => ({
        id,
        role: 'assistant',
        content: JSON.stringify({ explanation: id, action: 'answered' }),
        created_at: '2026-11-14T10:00:00Z',
      })) as never,
    )
    thread('idle', [{ id: 'a' }, { id: 'b' }])
    await useAssistantStore.getState().reloadHistory('campaign:c1')
    expect(
      useAssistantStore
        .getState()
        .threads['campaign:c1'].turns.map((t) => t.id),
    ).toEqual(['a', 'b', 'c'])
  })

  it('drops an answer asked for before the store was emptied', async () => {
    const { listThreadMessages } = await import('@/services/api/assistant')
    let land = (_rows: never) => {}
    vi.mocked(listThreadMessages).mockImplementationOnce(
      () => new Promise((resolve) => (land = resolve)),
    )
    thread('idle', [{ id: 'a' }])
    const read = useAssistantStore.getState().reloadHistory('campaign:c1')
    // Another workspace, with a thread of the same id.
    useAssistantStore.getState().reset()
    thread('idle', [{ id: 'theirs' }])
    land([{ id: 'ours', role: 'user', content: 'Hello' }] as never)
    await read
    expect(
      useAssistantStore
        .getState()
        .threads['campaign:c1'].turns.map((t) => t.id),
    ).toEqual(['theirs'])
  })

  it('waits for a running turn, then reads it', async () => {
    const { listThreadMessages } = await import('@/services/api/assistant')
    vi.mocked(listThreadMessages).mockClear()
    thread('running', [{ id: 'a' }])
    await useAssistantStore.getState().reloadHistory('campaign:c1')
    expect(listThreadMessages).not.toHaveBeenCalled()
    // The turn ends — here, through a send that completes.
    useAssistantStore.setState((s) => ({
      threads: {
        ...s.threads,
        'campaign:c1': { ...s.threads['campaign:c1'], status: 'idle' },
      },
    }))
    stream.events = [{ type: 'complete', result: result() }]
    await useAssistantStore.getState().send('campaign:c1', 'hello')
    await vi.waitFor(() => expect(listThreadMessages).toHaveBeenCalled())
  })
})

describe('drafts the assistant writes (CON-485)', () => {
  it('marks an undated one as just written, and not a dated one', async () => {
    const { useJustWrittenStore } = await import('./justWrittenStore')
    useJustWrittenStore.setState({ ids: new Set() })
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'campaign', campaignId: 'c1' }, '', '')
    const post = (pid: string, scheduled_at: string | null) => ({
      id: pid,
      campaign_id: 'c1',
      title: 'Draft',
      content: '',
      platform_id: 'linkedin',
      platform_post_type: '',
      campaign_type_phase_id: null,
      scheduled_at,
    })
    stream.events = [
      { type: 'post_generated', post: post('p1', null) },
      { type: 'post_generated', post: post('p2', '2026-11-26T09:00:00Z') },
      { type: 'complete', result: result() },
    ]
    await useAssistantStore.getState().send(id, 'Draft two posts')
    expect([...useJustWrittenStore.getState().ids]).toEqual(['p1'])
  })
})

describe('a finding’s fixes, answered (CON-495)', () => {
  const fix = {
    kind: 'move_post',
    title: 'Move to another slot',
    postId: 'p1',
    postIds: [],
    proposalId: 'f1',
  }
  const findings = {
    campaignId: 'c1',
    dismissed: 0,
    dismissedFindings: [],
    findings: [
      {
        key: 'k1',
        code: 'off_day',
        severity: 'warning' as const,
        message: 'Late check-out is scheduled on Sunday',
        blocksPublishing: false,
        postIds: ['p1'],
        posts: [],
        fixes: [fix],
      },
    ],
  }

  it('settles a fix’s offer the turn doesn’t carry, with where the move landed', async () => {
    const { settleHistory } = await import('./assistantStore')
    const turns = [
      { id: 'a1', role: 'assistant' as const, content: '', findings },
    ]
    settleHistory(
      turns,
      Date.now(),
      new Map([
        [
          'a1',
          [
            {
              id: 'f1',
              status: 'confirmed',
              resolved_at: '2026-11-14T10:00:00Z',
              outcome: {
                text: 'Done: Move “Late check-out” to Mon 14',
                made: 1,
                total: 1,
                result: {
                  moves: [
                    { postId: 'p1', from: '2026-04-19', to: '2026-04-14' },
                  ],
                },
              },
            },
          ],
        ],
      ]),
    )
    expect(turns[0]).toMatchObject({
      proposals: [
        {
          id: 'f1',
          summary: 'Move to another slot',
          status: 'confirmed',
          outcome: { movedTo: { day: '2026-04-14' } },
        },
      ],
    })
  })

  it('settles a fix on an ignored finding, for when it is restored', async () => {
    const { settleHistory } = await import('./assistantStore')
    const turns = [
      {
        id: 'a1',
        role: 'assistant' as const,
        content: '',
        findings: {
          ...findings,
          findings: [],
          dismissedFindings: findings.findings,
        },
      },
    ]
    settleHistory(
      turns,
      Date.now(),
      new Map([['a1', [{ id: 'f1', status: 'confirmed' }]]]),
    )
    expect(turns[0]).toMatchObject({
      proposals: [{ id: 'f1', status: 'confirmed' }],
    })
  })

  it('adds nothing for a fix still waiting', async () => {
    const { settleHistory } = await import('./assistantStore')
    const turns: {
      id: string
      role: 'assistant'
      content: string
      findings: typeof findings
      proposals?: unknown[]
    }[] = [{ id: 'a1', role: 'assistant', content: '', findings }]
    settleHistory(
      turns as never,
      Date.now(),
      new Map([['a1', [{ id: 'f1', status: 'pending' }]]]),
    )
    expect(turns[0].proposals).toBeUndefined()
  })

  function threadWithFinding() {
    useAssistantStore.setState({
      threads: {
        'campaign:c1': {
          id: 'campaign:c1',
          subject: { kind: 'campaign', campaignId: 'c1' },
          title: '',
          campaignTitle: '',
          turns: [{ id: 'a1', role: 'assistant', content: '', findings }],
          status: 'idle',
          loaded: true,
          streamedPosts: [],
        } as never,
      },
    })
  }

  it('settles from a confirm’s conflict and drops the reply that carried it', async () => {
    threadWithFinding()
    stream.events = [
      {
        type: 'error',
        message: 'That offer was already answered.',
        status: 409,
        reason: 'offer_answered',
        offer: { id: 'f1', status: 'confirmed', outcome: { text: 'Done' } },
      },
    ]
    await useAssistantStore.getState().confirmProposal('campaign:c1', 'f1')
    const turns = useAssistantStore.getState().threads['campaign:c1'].turns
    expect(turns).toHaveLength(1)
    expect(turns[0].proposals?.[0]).toMatchObject({
      id: 'f1',
      status: 'confirmed',
    })
  })

  it('keeps an offer open over the plan’s limit, and drops the reply that carried it (CON-670)', async () => {
    useAssistantStore.setState({
      threads: {
        'post:li': {
          id: 'post:li',
          subject: { kind: 'post', postId: 'li', campaignId: 'c1' },
          title: '',
          campaignTitle: '',
          turns: [
            {
              id: 'a1',
              role: 'assistant',
              content: '',
              proposals: [
                {
                  id: 'pr1',
                  tool: 'createAdaptations',
                  summary: 'Create 3 drafts',
                  options: [],
                  status: 'pending',
                  card: {
                    action: 'adapt',
                    count: 3,
                    sources: [],
                    rows: [
                      {
                        kind: 'adaptation',
                        value: 'Threads',
                        adaptation: {
                          platformId: 'threads',
                          socialAccountId: 'th-nw',
                          postType: 'thread',
                          parts: 3,
                          scheduledAt: '',
                          preview: '',
                          note: '',
                        },
                      },
                    ],
                  },
                },
              ],
            },
          ],
          status: 'idle',
          loaded: true,
          streamedPosts: [],
        } as never,
      },
    })
    stream.events = [
      {
        type: 'error',
        message: 'entitlement_exceeded: posts_total (limit 50, current 49)',
        status: 402,
        reason: 'entitlement_exceeded',
        refusal: { feature: 'posts_total', limit: 50, current: 49 },
      },
    ]
    await useAssistantStore.getState().confirmProposal('post:li', 'pr1')
    const turns = useAssistantStore.getState().threads['post:li'].turns
    expect(turns).toHaveLength(1)
    expect(turns[0].proposals?.[0]).toMatchObject({
      status: 'pending',
      limit: { feature: 'posts_total', limit: 50, current: 49 },
    })
  })

  it.each([
    [
      'a card with no facts to draw',
      { rows: [{ kind: 'draft', value: 'x' }] },
      {},
    ],
    ['a retry, which no card draws', {}, { retryOf: 'pr0' }],
  ])(
    'keeps the reply for an adapt offer that can’t say it: %s',
    async (_name, cardChanges, changes) => {
      useAssistantStore.setState({
        threads: {
          'post:li': {
            id: 'post:li',
            subject: { kind: 'post', postId: 'li', campaignId: 'c1' },
            title: '',
            campaignTitle: '',
            turns: [
              {
                id: 'a1',
                role: 'assistant',
                content: '',
                proposals: [
                  {
                    id: 'pr1',
                    tool: 'createAdaptations',
                    summary: 'Create 3 drafts',
                    options: [],
                    status: 'pending',
                    card: {
                      action: 'adapt',
                      count: 3,
                      sources: [],
                      rows: [
                        {
                          kind: 'adaptation',
                          value: 'Threads',
                          adaptation: {
                            platformId: 'threads',
                            socialAccountId: 'th-nw',
                            postType: 'thread',
                            parts: 3,
                            scheduledAt: '',
                            preview: '',
                            note: '',
                          },
                        },
                      ],
                      ...cardChanges,
                    },
                    ...changes,
                  },
                ],
              },
            ],
            status: 'idle',
            loaded: true,
            streamedPosts: [],
          } as never,
        },
      })
      stream.events = [
        {
          type: 'error',
          message: 'entitlement_exceeded: posts_total (limit 50, current 49)',
          status: 402,
          reason: 'entitlement_exceeded',
          refusal: { feature: 'posts_total', limit: 50, current: 49 },
        },
      ]
      await useAssistantStore.getState().confirmProposal('post:li', 'pr1')
      const turns = useAssistantStore.getState().threads['post:li'].turns
      expect(turns).toHaveLength(2)
      expect(turns[1]).toMatchObject({
        failed: true,
        content: 'Your plan’s limit stops this from going ahead.',
      })
    },
  )

  it('keeps the reply, worded, for an offer no card draws (CON-670)', async () => {
    threadWithFinding()
    useAssistantStore.setState((st) => {
      const thread = st.threads['campaign:c1']
      return {
        threads: {
          'campaign:c1': {
            ...thread,
            turns: [
              {
                ...thread.turns[0],
                proposals: [
                  {
                    id: 'f1',
                    tool: 'applyCalendarMoves',
                    summary: 'Move 3 posts',
                    options: [],
                    status: 'pending',
                  },
                ],
              },
            ],
          },
        },
      }
    })
    stream.events = [
      {
        type: 'error',
        message: 'entitlement_exceeded: posts_total (limit 50, current 49)',
        status: 402,
        reason: 'entitlement_exceeded',
        refusal: { feature: 'posts_total', limit: 50, current: 49 },
      },
    ]
    await useAssistantStore.getState().confirmProposal('campaign:c1', 'f1')
    const turns = useAssistantStore.getState().threads['campaign:c1'].turns
    expect(turns).toHaveLength(2)
    expect(turns[1]).toMatchObject({
      failed: true,
      content: 'Your plan’s limit stops this from going ahead.',
    })
    expect(turns[0].proposals?.[0]).toMatchObject({ status: 'pending' })
  })

  it('settles from a dismissal’s conflict instead of an error', async () => {
    threadWithFinding()
    const { ApiError } = await import('@/services/api/errors')
    api.dismiss.mockRejectedValueOnce(
      new ApiError(409, 'already answered', 'offer_expired', {
        error: 'offer_expired',
        reason: 'offer_expired',
        offer: { id: 'f1', status: 'expired' },
      }),
    )
    await useAssistantStore.getState().dismissProposal('campaign:c1', 'f1')
    expect(lastTurn('campaign:c1').proposals?.[0]).toMatchObject({
      id: 'f1',
      status: 'expired',
    })
  })
})

describe('a post thread asked to fix a review finding (CON-495)', () => {
  it('sends the finding’s key alone and keeps the finding on the user turn', async () => {
    const id = useAssistantStore
      .getState()
      .openThread({ kind: 'post', postId: 'p1', campaignId: 'c1' }, '', '')
    stream.events = [{ type: 'complete', result: result() }]
    const finding = {
      key: 'k1',
      postId: 'p1',
      title: 'Late check-out',
      issue: 'The facts say parking is €25 a night.',
      quote: 'Free parking for guests',
    }
    await useAssistantStore.getState().send(id, 'Fix this', {
      kind: 'finding',
      campaignId: 'c1',
      key: 'k1',
      finding,
    })
    const body = stream.body as { viewContext: { from?: unknown } }
    expect(body.viewContext.from).toEqual({
      kind: 'finding',
      campaignId: 'c1',
      key: 'k1',
    })
    const user = useAssistantStore
      .getState()
      .threads[id].turns.find((t) => t.role === 'user')
    expect(user?.view?.from?.finding).toEqual(finding)
  })
})
