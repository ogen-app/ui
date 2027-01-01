import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { queryClient } from '@/lib/queryClient'
import { ASSISTANT_THREADS_KEY } from '@/hooks/useAssistantThreads'
import {
  campaignProblemsKey,
  dismissedFindingsKey,
} from '@/hooks/useCampaignProblems'
import {
  dismissCampaignFinding,
  restoreCampaignFinding,
} from '@/services/api/campaignProblems'
import { threadName } from '@/lib/assistantTools'
import { refreshTouched, subjectTouches } from '@/lib/assistantTouched'
import { flushPendingSave } from '@/lib/pendingSaves'
import { beginLocalRun } from '@/lib/localRuns'
import { buildViewContext, type ViewContext } from '@/lib/viewContext'
import { useViewContextStore } from '@/stores/viewContextStore'
import { useAssistantRemovalStore } from '@/stores/assistantRemovalStore'
import { useAddSourceRequestStore } from '@/stores/addSourceRequestStore'
import { useJustWrittenStore } from '@/stores/justWrittenStore'
import { campaignAssistantStateKey } from '@/hooks/useCampaignAssistantState'
import { campaignKey } from '@/hooks/useCampaigns'
import type { Campaign } from '@/types/campaigns'
import {
  confirmProposal as confirmProposalRequest,
  dismissProposal as dismissProposalRequest,
  listThreadMessages,
  offerState,
  parseHistoryResult,
  proposalOutcome,
  streamAssistantTurn,
  undoAssistantAction,
  type AssistantStreamEvent,
  type AssistantTurnResult,
  type OfferState,
} from '@/services/api/assistant'
import { ApiError } from '@/services/api/errors'
import type { AppliedUIAction, UIAction } from '@/lib/assistantUiActions'
import { fixOffer, turnFixes } from '@/lib/assistantFindings'
import { selectActivePanel, useSettingsStore } from '@/stores/settingsStore'
import { toast } from '@/stores/toastStore'
import { i18next } from '@/i18n'
import type {
  AssistantProposal,
  AssistantStep,
  AssistantThread,
  AssistantTurn,
  PlanRefusal,
  StreamedPost,
  ThreadSubject,
  Touched,
  UndoState,
} from '@/types/assistant'
import { isAdaptationsOffer } from '@/lib/adaptationOffers'

/**
 * Assistant threads, one per scope — the workspace, a campaign or a post
 * (CON-450). A thread is *started* from its subject's page, but from then on
 * it is reachable from anywhere: the panel lists every open thread, and a turn
 * keeps running while the user navigates away.
 *
 * That is why a run lives here rather than in a component — the `fetch` and
 * its AbortController are held at module scope, so unmounting the panel or
 * leaving the page can't cancel work in flight. Same reasoning as
 * `uploadStore`.
 */

/**
 * What applies a turn's screen changes. Registered by the authenticated
 * layout (`useAssistantUiActions`), which holds the router; null outside it,
 * where a turn's `ui_action`s are kept but not run.
 */
export type UiActionApplier = {
  /**
   * Runs one action; returns the address it replaced, or undefined. `report`
   * hears how many rows a list acted on, when it says (CON-482).
   */
  apply: (
    action: UIAction,
    report?: (count: number) => void,
  ) => Promise<string | undefined>
  /** Puts the screen back to `href`, undoing `action`. */
  restore: (href: string, action: UIAction) => Promise<void>
}

let uiApplier: UiActionApplier | null = null

export function setUiActionApplier(applier: UiActionApplier | null) {
  uiApplier = applier
}

/**
 * Runs one screen change the user asked for from a result — a smart group's
 * OPEN — through the same applier a turn's `ui_action`s use.
 */
export async function applyScreenAction(action: UIAction): Promise<void> {
  await uiApplier?.apply(action)
}

/** In-flight runs, keyed by thread id. Never rendered — kept out of state. */
const runners = new Map<string, AbortController>()

/**
 * Threads the server offered something in while a turn was running (CON-484),
 * reloaded once it ends; and, for a reload in flight, the turns the thread
 * held when it began — the history replaces those, never appends to them.
 */
const pendingReloads = new Set<string>()
const reloadSnapshots = new Map<string, Set<string>>()

export function threadIdFor(subject: ThreadSubject): string {
  switch (subject.kind) {
    case 'workspace':
      return 'workspace'
    case 'campaign':
      return `campaign:${subject.campaignId}`
    case 'post':
      return `post:${subject.postId}`
  }
}

/**
 * The id whose pending edits a turn must flush before it starts — and whose
 * broadcast echo it mutes. The workspace has no autosave of its own.
 */
function saveKeyFor(subject: ThreadSubject): string | null {
  switch (subject.kind) {
    case 'workspace':
      return null
    case 'campaign':
      return subject.campaignId
    case 'post':
      return subject.postId
  }
}

let turnCounter = 0
const nextTurnId = (role: AssistantTurn['role']) => `${role}-${++turnCounter}`

/** How a streamed turn ended. */
type TurnOutcome = 'answered' | 'failed' | 'cancelled'

type AssistantState = {
  threads: Record<string, AssistantThread>
  /**
   * Drafts streamed by a thread that isn't their campaign's own (CON-481),
   * by campaign: the workspace thread drafting from ideas.
   */
  streamedElsewhere: Record<string, StreamedPost[]>
  /** The thread the panel is showing, or null for the thread list. */
  activeThreadId: string | null
  /**
   * The thread for whatever the user is *looking at* — set on arrival at a
   * subject's page and left alone by panel navigation, so it survives
   * `selectThread(null)`. The list uses it to sort and to mark the current row;
   * `activeThreadId` can't, because browsing the list clears it.
   */
  currentThreadId: string | null
  /**
   * A draft asked for from outside the panel — an overview CTA, a starter
   * chip's equivalent elsewhere. The panel puts it in the composer and clears
   * it; `token` makes the same text asked for twice count twice.
   */
  prefillRequest: { threadId: string; text: string; token: number } | null

  /** Register a thread for a subject and make it the active one. */
  openThread: (
    subject: ThreadSubject,
    title: string,
    campaignTitle: string,
  ) => string
  /**
   * Register a thread picked from the list (CON-459) and show it, without
   * making it the current subject — the user is still wherever they are.
   */
  adoptThread: (
    subject: ThreadSubject,
    title: string,
    campaignTitle: string,
  ) => string
  /** Keep a thread's labels in sync with its subject, without selecting it. */
  renameThread: (
    threadId: string,
    title: string,
    campaignTitle?: string,
  ) => void
  /** Show a thread that is already open. */
  selectThread: (threadId: string | null) => void
  /**
   * Show a thread with `text` waiting in its composer. Never sends it — same
   * rule as the starter chips: the campaign tools write, so the user gets the
   * last word.
   */
  askFor: (threadId: string, text: string) => void
  /** Called by the panel once the draft has landed in the composer. */
  clearPrefillRequest: () => void
  /** Load persisted history once per thread. */
  loadHistory: (threadId: string) => Promise<void>
  /**
   * Reads an open thread's history again (CON-484): the server offered
   * something in it on its own — a request that waited on a source, offered
   * again once the source is read. Not while a turn runs, which would
   * replace what is streaming.
   */
  reloadHistory: (threadId: string) => Promise<void>
  /**
   * Run one turn. No-op if the thread is already running. `from` is what a
   * post thread's message was sent from (CON-495): only the key goes out, and
   * the user turn keeps the finding it names, for FROM THE REVIEW.
   */
  send: (
    threadId: string,
    instruction: string,
    from?: NonNullable<ViewContext['from']>,
  ) => Promise<void>
  /**
   * Runs an offer exactly as proposed, from its card (CON-446). `optionId`
   * picks one of an offer's options, and `input` is the value that option
   * asked for (CON-484).
   */
  confirmProposal: (
    threadId: string,
    proposalId: string,
    optionId?: string,
    input?: string,
  ) => Promise<void>
  /** Withdraws an offer from its card. Nothing runs. */
  dismissProposal: (threadId: string, proposalId: string) => Promise<void>
  /** Reverses a change a turn made, by the undo id its result carried. */
  undo: (threadId: string, turnId: string, undoId: string) => Promise<void>
  /**
   * Ignores one of a turn's findings, by its key, in the campaign's scope —
   * shared with the Overview and the campaign's thread (CON-462).
   */
  ignoreFinding: (
    threadId: string,
    turnId: string,
    campaignId: string,
    key: string,
  ) => Promise<void>
  /** Takes a dismissal back, in every turn showing the finding (CON-478). */
  restoreFinding: (campaignId: string, key: string) => Promise<void>
  /**
   * Runs a screen change a result's button asks for — the health card's
   * RECONNECT (CON-480) — and records it on the turn like one of its own
   * `ui_action`s, so it gets an ON SCREEN row with BACK.
   */
  runUiAction: (
    threadId: string,
    turnId: string,
    action: UIAction,
  ) => Promise<void>
  /** Puts the screen back to before one of a turn's `ui_action`s. */
  undoUiAction: (
    threadId: string,
    turnId: string,
    index: number,
  ) => Promise<void>
  /** Abort the running turn. Work already written server-side stands. */
  cancel: (threadId: string) => void
  /**
   * Forget every thread — for a workspace switch, which clears the Query
   * cache but cannot reach this store. Runs in flight are stopped; what they
   * wrote server-side stands.
   */
  reset: () => void
  markRead: (threadId: string) => void
}

export const useAssistantStore = create<AssistantState>()(
  devtools(
    (set, get) => {
      /** How many times the store was emptied, for a read to know it was. */
      let resets = 0

      const patchThread = (id: string, changes: Partial<AssistantThread>) =>
        set((s) =>
          s.threads[id]
            ? {
                threads: {
                  ...s.threads,
                  [id]: { ...s.threads[id], ...changes },
                },
              }
            : s,
        )

      /**
       * Runs a turn's screen changes in order, and keeps each on the turn with
       * the address it replaced. One that fails is kept without one, so it
       * offers no way back to a screen it never left.
       */
      const applyUiActions = async (
        threadId: string,
        turnId: string,
        actions: UIAction[],
      ) => {
        const applied: AppliedUIAction[] = []
        // A list answers how many it ticked after it renders, which may be
        // before or after the row is stored; either way the count lands.
        const ticked: (number | undefined)[] = []
        const report = (index: number) => (count: number) => {
          ticked[index] = count
          patchTurn(threadId, turnId, (t) => ({
            ...t,
            uiActions: t.uiActions?.map((a, i) =>
              i === index ? { ...a, ticked: count } : a,
            ),
          }))
        }
        for (const [index, action] of actions.entries()) {
          let before: string | undefined
          try {
            before =
              (await uiApplier?.apply(action, report(index))) ?? undefined
          } catch {
            before = undefined
          }
          // The Assets page says the assistant opened it, with BACK (CON-484).
          if (action.type === 'open_add_source' && before)
            useAddSourceRequestStore.getState().mark({
              campaignId: action.campaignId ?? null,
              threadId,
              turnId,
              index,
            })
          applied.push({
            action,
            before,
            ...(ticked[index] !== undefined ? { ticked: ticked[index] } : {}),
          })
        }
        patchTurn(threadId, turnId, (t) => ({
          ...t,
          // Counts that arrived while later actions were still applying.
          uiActions: applied.map((a, i) =>
            ticked[i] !== undefined ? { ...a, ticked: ticked[i] } : a,
          ),
        }))
      }

      /** Replace one turn of a thread, by id. */
      const patchTurn = (
        id: string,
        turnId: string,
        update: (turn: AssistantTurn) => AssistantTurn,
      ) =>
        set((s) => {
          const thread = s.threads[id]
          if (!thread) return s
          const turns = thread.turns.map((t) =>
            t.id === turnId ? update(t) : t,
          )
          return { threads: { ...s.threads, [id]: { ...thread, turns } } }
        })

      /** Change one offer, wherever in the thread it was made. */
      const setProposal = (
        id: string,
        proposalId: string,
        changes: Partial<AssistantProposal>,
      ) =>
        set((s) => {
          const thread = s.threads[id]
          if (!thread) return s
          const turns = thread.turns.map((t) =>
            t.proposals?.some((p) => p.id === proposalId)
              ? {
                  ...t,
                  proposals: t.proposals.map((p) =>
                    p.id === proposalId ? { ...p, ...changes } : p,
                  ),
                }
              : t,
          )
          return { threads: { ...s.threads, [id]: { ...thread, turns } } }
        })

      /** Settles one offer to how the server says it stands (CON-495). */
      const settleOffer = (id: string, offer: OfferState) =>
        set((s) => {
          const thread = s.threads[id]
          if (!thread) return s
          const turns = settleOfferIn(thread.turns, offer)
          return { threads: { ...s.threads, [id]: { ...thread, turns } } }
        })

      /** Replace the last turn of a thread — every stream event lands here. */
      const patchLastTurn = (
        id: string,
        update: (turn: AssistantTurn) => AssistantTurn,
      ) =>
        set((s) => {
          const thread = s.threads[id]
          if (!thread || thread.turns.length === 0) return s
          const turns = thread.turns.slice()
          turns[turns.length - 1] = update(turns[turns.length - 1])
          return { threads: { ...s.threads, [id]: { ...thread, turns } } }
        })

      /**
       * Runs one streamed turn into a thread: a typed instruction, or an offer
       * confirmed from its card (which has no user turn of its own — the
       * server records the answer). Owns the run's lifecycle: the reply turn,
       * the abort controller, the refresh, and the unread/toast bookkeeping.
       */
      const runTurn = async (
        threadId: string,
        userTurn: AssistantTurn | null,
        start: (
          onEvent: (event: AssistantStreamEvent) => void,
          signal: AbortSignal,
        ) => Promise<void>,
        onStreamError?: (
          status: number | undefined,
          message: string,
          reason?: string,
          offer?: OfferState,
          refusal?: PlanRefusal,
        ) => void,
      ): Promise<TurnOutcome | null> => {
        const thread = get().threads[threadId]
        if (!thread) return null
        const { subject } = thread
        const saveKey = saveKeyFor(subject)
        const startedAt = performance.now()
        const assistantTurnId = nextTurnId('assistant')
        const planStep: AssistantStep = {
          id: 'plan',
          kind: 'plan',
          startedAt,
          endedAt: null,
        }

        set((s) => {
          const current = s.threads[threadId]
          if (!current) return s
          return {
            threads: {
              ...s.threads,
              [threadId]: {
                ...current,
                status: 'running',
                runStartedAt: Date.now(),
                lastActiveAt: Date.now(),
                streamedPosts: [],
                turns: [
                  // A new turn moves past any offer still standing: it may
                  // still be live, but it is no longer the thing to answer.
                  ...supersede(current.turns),
                  ...(userTurn ? [userTurn] : []),
                  {
                    id: assistantTurnId,
                    role: 'assistant',
                    content: '',
                    steps: [planStep],
                    startedAt,
                    endedAt: null,
                    streaming: true,
                  },
                ],
              },
            },
          }
        })

        const controller = new AbortController()
        runners.set(threadId, controller)
        // The hub reports this turn's outcome too. This tab is streaming it
        // already and refreshes the subject itself below, so the broadcast
        // copy is muted for as long as the run is ours (CON-134).
        const endLocalRun = saveKey
          ? beginLocalRun('assistant', saveKey)
          : () => {}

        // A turn that lands while the user is elsewhere is "unread" — the
        // sidebar trigger carries the dot until they come back to it — and it
        // says so once, as it happens. The dot is a state and survives a
        // navigation; the toast is the event, and is the only thing that
        // reports *which* thread finished while the user was in another one.
        //
        // Nothing is raised for a cancelled turn: stopping is done from the
        // composer, so the person it would inform is the person who did it.
        const finish = (
          status: AssistantThread['status'],
          outcome: TurnOutcome,
        ) => {
          // The *resolved* panel, not the remembered one: the assistant can
          // be remembered as open while a post panel covers it, and nobody
          // reading a quality report is watching a turn finish.
          const watching =
            selectActivePanel(useSettingsStore.getState()) === 'assistant' &&
            get().activeThreadId === threadId
          patchThread(threadId, {
            status,
            runStartedAt: null,
            unread: !watching,
          })
          // An offer the server made while this ran (CON-484) is read now.
          if (pendingReloads.delete(threadId))
            void get().reloadHistory(threadId)
          // The turn moved this thread to the top of the workspace's list, or
          // put it there for the first time (CON-459).
          void queryClient.invalidateQueries({
            queryKey: ASSISTANT_THREADS_KEY,
          })

          if (watching || outcome === 'cancelled') return
          const thread = get().threads[threadId]
          if (!thread) return
          const description = threadName(thread)
          if (outcome === 'answered') {
            toast.info(i18next.t('assistant.finished'), { description })
          } else {
            toast.error(i18next.t('assistant.failed'), { description })
          }
        }

        // An application-level `error` event ends the turn but not the
        // stream — it closes normally afterwards, which would otherwise
        // report the turn as answered.
        let sawErrorEvent = false

        // What the turn says it changed. Null until `complete` arrives: a
        // turn that never got there refreshes its whole subject instead.
        let touched: Touched[] | null = null
        // Changes to the screen, in order, applied once the turn completes.
        let uiActions: UIAction[] = []
        // Drafts this turn streamed into campaigns other than its own
        // thread's, by campaign (CON-481): cleared with the turn, and only
        // these — another thread may be streaming into the same campaign.
        const elsewhere = new Map<string, Set<string>>()

        const onEvent = (event: AssistantStreamEvent) => {
          const now = performance.now()
          switch (event.type) {
            case 'explanation_delta':
              patchLastTurn(threadId, (t) => ({
                ...t,
                content: t.content + event.delta,
              }))
              break

            case 'content_delta':
              patchLastTurn(threadId, (t) => ({
                ...t,
                steps: withWritingStep(t.steps ?? [], now),
              }))
              break

            case 'pack_loaded':
              // The turn restarted with another pack's tools; whatever it
              // had said so far is void.
              patchLastTurn(threadId, (t) => ({ ...t, content: '' }))
              break

            case 'post_generated': {
              // Already persisted server-side — merged into its campaign's
              // post list so drafts appear on the calendar as they land. A
              // campaign thread's own; any other thread's, by the campaign the
              // event names (CON-481).
              // The draft's own campaign wins; the thread's only stands in
              // when the event names none.
              const campaign =
                event.post.campaign_id ??
                (subject.kind === 'campaign' ? subject.campaignId : undefined)
              // An undated draft waits in Not scheduled, marked on top for
              // the tab like one written from the Ideas list (CON-485).
              if (!event.post.scheduled_at)
                useJustWrittenStore.getState().add([event.post.id])
              if (!campaign) break
              if (
                subject.kind === 'campaign' &&
                subject.campaignId === campaign
              ) {
                set((s) => {
                  const current = s.threads[threadId]
                  if (!current) return s
                  return {
                    threads: {
                      ...s.threads,
                      [threadId]: {
                        ...current,
                        streamedPosts: upsertPost(
                          current.streamedPosts,
                          event.post,
                        ),
                      },
                    },
                  }
                })
              } else {
                const mine = elsewhere.get(campaign) ?? new Set<string>()
                mine.add(event.post.id)
                elsewhere.set(campaign, mine)
                set((s) => ({
                  streamedElsewhere: {
                    ...s.streamedElsewhere,
                    [campaign]: upsertPost(
                      s.streamedElsewhere[campaign] ?? [],
                      event.post,
                    ),
                  },
                }))
              }
              patchLastTurn(threadId, (t) => {
                const steps = (t.steps ?? []).slice()
                const idx = lastOpenToolIndex(steps)
                if (idx < 0) return t
                steps[idx] = {
                  ...steps[idx],
                  generated: (steps[idx].generated ?? 0) + 1,
                }
                return { ...t, steps }
              })
              break
            }

            case 'idea_draft_started':
              // What is being written now (CON-510), for the placeholder.
              patchLastTurn(threadId, (t) => {
                const live = t.liveDrafts ?? { posts: [], done: 0, total: 0 }
                return {
                  ...t,
                  liveDrafts: {
                    ...live,
                    done: Math.max(live.done, event.next.done),
                    total: Math.max(live.total, event.next.total),
                    next: event.next,
                    ended: false,
                  },
                }
              })
              break

            case 'idea_draft':
              // Drawn in the rail as it is written (CON-481), and the step
              // counts it against the plan: "Writing 4 drafts · 2 done".
              patchLastTurn(threadId, (t) => {
                const live = t.liveDrafts ?? { posts: [], done: 0, total: 0 }
                const steps = (t.steps ?? []).slice()
                const idx = lastOpenToolIndex(steps)
                if (idx >= 0 && event.total > 0)
                  steps[idx] = { ...steps[idx], planned: event.total }
                return {
                  ...t,
                  steps,
                  liveDrafts: {
                    posts: [
                      ...live.posts.filter(
                        (p) => p.postId !== event.draft.postId,
                      ),
                      event.draft,
                    ],
                    done: Math.max(live.done, event.done),
                    total: Math.max(live.total, event.total),
                    // Written: the next one waits for its own event.
                    next: undefined,
                    ended: false,
                  },
                }
              })
              break

            case 'tool_call':
              patchLastTurn(threadId, (t) => {
                const steps = (t.steps ?? []).map((s) =>
                  s.kind !== 'tool' && s.endedAt === null
                    ? { ...s, endedAt: now }
                    : s,
                )
                steps.push({
                  id: event.ref ?? `${event.name}-${steps.length}`,
                  kind: 'tool',
                  tool: event.name,
                  input: event.input,
                  ref: event.ref,
                  startedAt: now,
                  endedAt: null,
                })
                return { ...t, steps }
              })
              break

            case 'tool_result':
              patchLastTurn(threadId, (t) => ({
                ...t,
                steps: (t.steps ?? []).map((s) =>
                  s.kind === 'tool' && s.ref === event.ref && s.endedAt === null
                    ? {
                        ...s,
                        endedAt: now,
                        ...(event.ok ? {} : { failed: true }),
                        ...(event.detail ? { detail: event.detail } : {}),
                      }
                    : s,
                ),
                // The drafts tool finished, done or failed: nothing is being
                // written any more, so the placeholder goes (CON-510).
                ...(t.liveDrafts &&
                (t.steps ?? []).find((s) => s.ref === event.ref)?.tool ===
                  'draftIdeas'
                  ? {
                      liveDrafts: {
                        ...t.liveDrafts,
                        next: undefined,
                        ended: true,
                      },
                    }
                  : {}),
                // A refusal with a code gets a card of its own (CON-481).
                ...(event.code
                  ? {
                      refusals: [
                        ...(t.refusals ?? []),
                        {
                          tool:
                            (t.steps ?? []).find((s) => s.ref === event.ref)
                              ?.tool ?? '',
                          code: event.code,
                        },
                      ],
                    }
                  : {}),
              }))
              break

            case 'progress':
              patchLastTurn(threadId, (t) => {
                const steps = (t.steps ?? []).slice()
                const idx = lastOpenToolIndex(steps)
                if (idx < 0) return t
                steps[idx] = { ...steps[idx], progress: event.step }
                return { ...t, steps }
              })
              break

            // "Writing the adaptations · 2 of 4" (CON-642).
            case 'step_count':
              patchLastTurn(threadId, (t) => {
                const steps = (t.steps ?? []).slice()
                const idx = lastOpenToolIndex(steps)
                if (idx < 0) return t
                steps[idx] = {
                  ...steps[idx],
                  count: { done: event.done, total: event.total },
                }
                return { ...t, steps }
              })
              break

            case 'clone_complete':
              // The clone shares the source's campaign; pair the event's new
              // post id with the subject's campaign id so the reply can jump
              // straight to the clone's editor.
              if (subject.kind !== 'post') break
              patchLastTurn(threadId, (t) => ({
                ...t,
                clone: {
                  postId: event.newPostId,
                  campaignId: subject.campaignId,
                },
              }))
              break

            case 'complete':
              touched = event.result.touched
              noteCampaignTurn(subject, event.result)
              // Each was streamed just before `complete`; a stream that
              // dropped them still has the result's copy.
              if (uiActions.length === 0) uiActions = event.result.uiActions
              patchLastTurn(threadId, (t) => {
                const fields = turnFields(subject, event.result)
                return {
                  ...t,
                  ...fields,
                  // The cards were streamed as they were made; the result
                  // repeats them, and whichever came first keeps its state.
                  proposals: mergeProposals(t.proposals, fields.proposals),
                  content:
                    fields.content ||
                    t.content ||
                    i18next.t('assistant.reply.done'),
                  // The stream's clone event beats the result's, which only
                  // a reloaded turn has to rely on.
                  clone: t.clone ?? fields.clone,
                  // So does the streamed calendar check: the same findings,
                  // already on screen.
                  findings: t.findings ?? fields.findings,
                  steps: closeSteps(t.steps ?? [], now),
                  endedAt: now,
                  streaming: false,
                  messageId: event.result.messageId ?? t.messageId,
                }
              })
              break

            case 'calendar_findings':
              patchLastTurn(threadId, (t) => ({
                ...t,
                findings: event.findings,
              }))
              break

            case 'ui_action':
              uiActions = [...uiActions, event.action]
              break

            case 'proposal_created':
              patchLastTurn(threadId, (t) => ({
                ...t,
                proposals: upsertProposal(t.proposals, event.proposal),
              }))
              break

            case 'proposal_resolved':
              // A typed yes and the card's button resolve alike (CON-482): a
              // stale offer says what changed and which offer replaces it.
              setProposal(threadId, event.id, {
                status: event.status,
                chosen: event.chosen,
                ...(event.status === 'confirmed'
                  ? { answeredAt: new Date().toISOString() }
                  : {}),
                ...(event.status === 'stale'
                  ? { reasons: event.reasons, replacedBy: event.replacedBy }
                  : {}),
              })
              break

            case 'error':
              onStreamError?.(
                event.status,
                event.message,
                event.reason,
                event.offer,
                event.refusal,
              )
              sawErrorEvent = true
              patchLastTurn(threadId, (t) => ({
                ...t,
                // The AI spending limit, reached as the turn started
                // (CON-636): its own sentence, never the cap's arithmetic.
                content:
                  event.reason === 'usage_limit_exceeded'
                    ? i18next.t('assistant.adaptations.limit.writing')
                    : event.reason === 'entitlement_exceeded'
                      ? i18next.t('assistant.adaptations.limit.general')
                      : event.message,
                failed: true,
                steps: closeSteps(t.steps ?? [], now),
                endedAt: now,
                streaming: false,
              }))
              break
          }
        }

        try {
          await start(onEvent, controller.signal)
          if (!sawErrorEvent && uiActions.length > 0) {
            await applyUiActions(threadId, assistantTurnId, uiActions)
          }

          // The server writes the result itself — the payload describes what
          // it already saved. Never write it back; just refresh.
          await refreshTouched(queryClient, touched ?? subjectTouches(subject))
          const outcome = sawErrorEvent ? 'failed' : 'answered'
          finish('idle', outcome)
          return outcome
        } catch (err) {
          const aborted =
            err instanceof DOMException && err.name === 'AbortError'
          patchLastTurn(threadId, (t) => ({
            ...t,
            content: aborted ? cancelledText(subject) : errorText(err),
            failed: !aborted,
            cancelled: aborted,
            steps: closeSteps(t.steps ?? [], performance.now()),
            endedAt: performance.now(),
            streaming: false,
          }))
          // A stopped or failed turn may still have written posts, ideas or
          // a brief before it ended — the tools persist as they go — and
          // the finally below clears streamedPosts, so without a refresh
          // here those already-saved posts vanish from the calendar until
          // an unrelated refetch.
          await refreshTouched(queryClient, subjectTouches(subject))
          finish(aborted ? 'idle' : 'error', aborted ? 'cancelled' : 'failed')
          return aborted ? 'cancelled' : 'failed'
        } finally {
          runners.delete(threadId)
          endLocalRun()
          patchThread(threadId, { streamedPosts: [] })
          if (elsewhere.size > 0)
            set((s) => {
              const rest = { ...s.streamedElsewhere }
              for (const [campaign, ids] of elsewhere) {
                const left = (rest[campaign] ?? []).filter(
                  (p) => !ids.has(p.id),
                )
                if (left.length > 0) rest[campaign] = left
                else delete rest[campaign]
              }
              return { streamedElsewhere: rest }
            })
        }
      }

      return {
        threads: {},
        streamedElsewhere: {},
        activeThreadId: null,
        currentThreadId: null,
        prefillRequest: null,

        openThread: (subject, title, campaignTitle) => {
          const id = threadIdFor(subject)
          set((s) => {
            const existing = s.threads[id]
            const thread: AssistantThread = existing
              ? { ...existing, title, campaignTitle, unread: false }
              : {
                  id,
                  subject,
                  title,
                  campaignTitle,
                  turns: [],
                  status: 'idle',
                  runStartedAt: null,
                  lastActiveAt: null,
                  unread: false,
                  loaded: false,
                  streamedPosts: [],
                }
            return {
              threads: { ...s.threads, [id]: thread },
              activeThreadId: id,
              currentThreadId: id,
            }
          })
          return id
        },

        adoptThread: (subject, title, campaignTitle) => {
          const id = threadIdFor(subject)
          set((s) => ({
            threads: s.threads[id]
              ? s.threads
              : {
                  ...s.threads,
                  [id]: {
                    id,
                    subject,
                    title,
                    campaignTitle,
                    turns: [],
                    status: 'idle',
                    runStartedAt: null,
                    lastActiveAt: null,
                    unread: false,
                    loaded: false,
                    streamedPosts: [],
                  },
                },
            activeThreadId: id,
          }))
          patchThread(id, { unread: false })
          return id
        },

        renameThread: (threadId, title, campaignTitle) => {
          const current = get().threads[threadId]
          if (!current) return
          const sameTitle = current.title === title
          const sameCampaign =
            campaignTitle === undefined ||
            current.campaignTitle === campaignTitle
          if (sameTitle && sameCampaign) return
          patchThread(threadId, {
            title,
            ...(campaignTitle === undefined ? {} : { campaignTitle }),
          })
        },

        selectThread: (threadId) => {
          set({ activeThreadId: threadId })
          if (threadId) patchThread(threadId, { unread: false })
        },

        askFor: (threadId, text) => {
          set((s) => ({
            activeThreadId: threadId,
            prefillRequest: {
              threadId,
              text,
              token: (s.prefillRequest?.token ?? 0) + 1,
            },
          }))
          patchThread(threadId, { unread: false })
        },

        clearPrefillRequest: () => set({ prefillRequest: null }),

        markRead: (threadId) => patchThread(threadId, { unread: false }),

        reset: () => {
          resets += 1
          pendingReloads.clear()
          reloadSnapshots.clear()
          for (const controller of runners.values()) controller.abort()
          runners.clear()
          set({
            threads: {},
            streamedElsewhere: {},
            activeThreadId: null,
            currentThreadId: null,
            prefillRequest: null,
          })
        },

        reloadHistory: async (threadId) => {
          const thread = get().threads[threadId]
          if (!thread?.loaded) return
          // Not over a turn that is streaming: read it once the turn ends.
          if (thread.status === 'running') {
            pendingReloads.add(threadId)
            return
          }
          // The history replaces what is held; only a turn started while it
          // loads is kept after it.
          reloadSnapshots.set(threadId, new Set(thread.turns.map((t) => t.id)))
          patchThread(threadId, { loaded: false })
          await get().loadHistory(threadId)
        },

        loadHistory: async (threadId) => {
          const thread = get().threads[threadId]
          if (!thread || thread.loaded) return
          // Mark loaded up front so a re-render can't fire a second fetch.
          patchThread(threadId, { loaded: true })
          // Thread ids repeat across workspaces ("workspace" is in every one),
          // so an answer asked for before a reset is another one's history.
          const askedIn = resets
          try {
            const { subject } = thread
            const rows = await listThreadMessages(subject)
            if (askedIn !== resets) return

            // How each turn's offers stand now (CON-482), by turn.
            const offers = new Map(
              rows
                .filter((row) => row.offers && row.offers.length > 0)
                .map((row) => [row.id, row.offers!] as const),
            )
            const turns: AssistantTurn[] = rows.map((row) => {
              if (row.role === 'user') {
                return {
                  id: row.id,
                  role: 'user',
                  content: row.content,
                  view: storedView(row.view_context),
                  answer: answerOf(row.content),
                  at: row.created_at,
                }
              }
              return {
                id: row.id,
                role: 'assistant',
                messageId: row.id,
                ...turnFields(
                  subject,
                  parseHistoryResult(row.content, subject.kind),
                ),
              }
            })
            settleHistory(turns, Date.now(), offers)
            // A turn may have started while history was loading; keep it last.
            // A reload's history already holds what the thread held before.
            const held = reloadSnapshots.get(threadId)
            reloadSnapshots.delete(threadId)
            set((s) => {
              const current = s.threads[threadId]
              if (!current) return s
              const live = held
                ? current.turns.filter((t) => !held.has(t.id))
                : current.turns
              return {
                threads: {
                  ...s.threads,
                  [threadId]: { ...current, turns: [...turns, ...live] },
                },
              }
            })
          } catch {
            if (askedIn !== resets) return
            // History is a nicety — a failed load leaves the thread usable.
            reloadSnapshots.delete(threadId)
            patchThread(threadId, { loaded: true })
          }
        },

        send: async (threadId, instruction, from) => {
          const thread = get().threads[threadId]
          const text = instruction.trim()
          if (!thread || !text || thread.status === 'running') return
          const { subject } = thread

          // What the user is looking at when they sent it — read before the
          // flush below, which can wait on a write while they move on. A
          // dismissed chip sends the screen alone, once.
          const view = useViewContextStore.getState()
          const screen = buildViewContext(
            subject,
            view.location,
            view.page,
            view.dismissed,
          )
          if (view.dismissed) view.restore()
          // The server finds the finding by its key; the words stay here.
          const viewContext: ViewContext = from
            ? {
                ...screen,
                from: {
                  kind: from.kind,
                  campaignId: from.campaignId,
                  key: from.key,
                },
              }
            : screen

          // The assistant writes the post or campaign server-side, so any
          // queued autosave must land first or it would overwrite the edit a
          // moment later.
          const saveKey = saveKeyFor(subject)
          if (saveKey) await flushPendingSave(saveKey)

          await runTurn(
            threadId,
            {
              id: nextTurnId('user'),
              role: 'user',
              content: text,
              view: from ? { ...viewContext, from } : viewContext,
            },
            (onEvent, signal) =>
              streamAssistantTurn(
                { instruction: text, viewContext },
                onEvent,
                signal,
              ),
          )
        },

        confirmProposal: async (threadId, proposalId, optionId, input) => {
          const thread = get().threads[threadId]
          if (!thread || thread.status === 'running') return
          // An offer behind a finding's fix has no card of its own in the
          // thread; it runs all the same, with nothing to collapse.
          const found = findProposal(thread, proposalId)
          if (found && found.status !== 'pending') return
          if (found)
            setProposal(threadId, proposalId, {
              status: 'confirming',
              limit: undefined,
            })
          const saveKey = saveKeyFor(thread.subject)
          if (saveKey) await flushPendingSave(saveKey)
          // An offer answered elsewhere, or lapsed, comes back as it stands
          // (CON-495): the card settles from it, and the reply that carried
          // the refusal has nothing left to say.
          let settledFrom: OfferState | undefined
          let planLimited = false
          const outcome = await runTurn(
            threadId,
            null,
            (onEvent, signal) =>
              confirmProposalRequest(
                proposalId,
                optionId,
                onEvent,
                signal,
                input,
              ),
            (status, message, reason, offer, refusal) => {
              // The plan's limit (CON-670): the server reopened the offer, so
              // it stays open. A post's adapt or carry-over card says why
              // under its buttons and asks for the upgrade, so the reply has
              // nothing left to say; any other offer — a retry, a repair
              // plan, a fix run from its row, drawn by no card — keeps the
              // reply, which words the refusal.
              if (status === 402 && reason === 'entitlement_exceeded') {
                planLimited = isAdaptationsOffer(found?.card)
                setProposal(threadId, proposalId, {
                  status: 'pending',
                  limit: refusal ?? { feature: '' },
                })
                return
              }
              if (
                offer?.id === proposalId &&
                (reason === 'offer_answered' || reason === 'offer_expired')
              ) {
                settledFrom = offer
                settleOffer(threadId, offer)
                return
              }
              // Gone, already answered, expired, or refused because what it
              // was offered on changed: the card stops offering. The
              // conflict's `reason` says which (CON-482); a server before it
              // only opened a changed offer's message with fixed words.
              setProposal(
                threadId,
                proposalId,
                // An option picked without the value it asks for (CON-484):
                // the offer stays open, and the card asks for it.
                reason === 'input_required'
                  ? {
                      status: 'pending',
                      error: i18next.t('assistant.proposal.inputRequired'),
                    }
                  : reason === 'offer_expired'
                    ? { status: 'expired' }
                    : reason === 'offer_replaced'
                      ? { status: 'stale' }
                      : message.startsWith(CHANGED_SINCE)
                        ? {
                            status: 'stale',
                            reasons: [message.slice(CHANGED_SINCE.length)],
                          }
                        : {
                            status: 'closed',
                            error:
                              status === 404 || reason === 'offer_answered'
                                ? i18next.t(
                                    reason === 'offer_answered'
                                      ? 'assistant.proposal.answeredElsewhere'
                                      : 'assistant.proposal.gone',
                                  )
                                : message,
                          },
              )
            },
          )
          // The card carries what the refusal said, so the failed reply that
          // carried it has nothing left to say.
          if (settledFrom || planLimited) {
            const turns = get().threads[threadId]?.turns ?? []
            const reply = turns[turns.length - 1]
            if (reply?.role === 'assistant' && reply.failed)
              set((s) => {
                const current = s.threads[threadId]
                if (!current) return s
                const turns = current.turns.filter((t) => t.id !== reply.id)
                return {
                  threads: { ...s.threads, [threadId]: { ...current, turns } },
                }
              })
            return
          }
          // Only a turn that answered ran the offer. One that failed before or
          // during the stream, or was stopped, did not finish it — the card
          // says so rather than claim it was confirmed, and the reply below it
          // carries the reason. (An `error` event has closed it already.)
          const settled = get().threads[threadId]
          const after = findProposal(settled, proposalId)
          // A confirm that ran nothing because the offer's ground moved
          // answers with a fresh offer of what still holds (CON-467). The
          // stream's `proposal_resolved` has called it confirmed by then, as
          // the offer is answered either way, so this reads past that.
          const reply = settled?.turns[settled.turns.length - 1]
          const reoffered =
            outcome === 'answered' &&
            reply?.role === 'assistant' &&
            reply.answered?.reoffered === true
          if (
            reoffered &&
            (after?.status === 'confirming' || after?.status === 'confirmed')
          ) {
            setProposal(threadId, proposalId, { status: 'stale' })
            return
          }
          if (after?.status !== 'confirming') return
          setProposal(
            threadId,
            proposalId,
            outcome === 'answered'
              ? {
                  status: 'confirmed',
                  answeredAt: after.answeredAt ?? new Date().toISOString(),
                }
              : {
                  status: 'closed',
                  error: i18next.t(
                    outcome === 'cancelled'
                      ? 'assistant.proposal.stopped'
                      : 'assistant.proposal.failed',
                  ),
                },
          )
        },

        dismissProposal: async (threadId, proposalId) => {
          const thread = get().threads[threadId]
          const found = thread && findProposal(thread, proposalId)
          // An offer the thread doesn't hold — a finding's fix drawn from its
          // own card — is still dismissed on the server, as confirm does.
          if (found && found.status !== 'pending') return
          if (found) setProposal(threadId, proposalId, { status: 'dismissed' })
          try {
            await dismissProposalRequest(proposalId)
          } catch (err) {
            // Answered elsewhere or lapsed (CON-495): the body says how it
            // stands, and the card settles to that rather than an error.
            const offer =
              err instanceof ApiError ? offerState(err.body?.offer) : undefined
            if (offer?.id === proposalId) {
              settleOffer(threadId, offer)
              return
            }
            if (!found) return
            setProposal(threadId, proposalId, {
              status: 'closed',
              error:
                err instanceof ApiError && err.status === 404
                  ? i18next.t('assistant.proposal.gone')
                  : errorText(err),
            })
          }
        },

        undoUiAction: async (threadId, turnId, index) => {
          const turn = get().threads[threadId]?.turns.find(
            (t) => t.id === turnId,
          )
          const applied = turn?.uiActions?.[index]
          if (!applied?.before || applied.undone || !uiApplier) return
          await uiApplier.restore(applied.before, applied.action)
          if (applied.action.type === 'open_add_source')
            useAddSourceRequestStore.getState().clear()
          patchTurn(threadId, turnId, (t) => ({
            ...t,
            uiActions: t.uiActions?.map((a, i) =>
              i === index ? { ...a, undone: true } : a,
            ),
          }))
        },

        runUiAction: async (threadId, turnId, action) => {
          if (!uiApplier) return
          const before = await uiApplier.apply(action)
          patchTurn(threadId, turnId, (t) => ({
            ...t,
            uiActions: [...(t.uiActions ?? []), { action, before }],
          }))
        },

        ignoreFinding: async (threadId, turnId, campaignId, key) => {
          const mark = (on: boolean) =>
            patchTurn(threadId, turnId, (t) => {
              const rest = (t.ignored ?? []).filter((k) => k !== key)
              return { ...t, ignored: on ? [...rest, key] : rest }
            })
          // Drawn as ignored at once — in this turn, and through the
          // campaign's list in every other — and put back if the server
          // refused.
          mark(true)
          const listed = setDismissed(campaignId, key, true)
          try {
            await dismissCampaignFinding(campaignId, key)
            refreshDismissals(campaignId)
          } catch (error) {
            mark(false)
            if (listed) setDismissed(campaignId, key, false)
            toast.error(i18next.t('assistant.findings.ignoreFailed'), {
              description: error instanceof Error ? error.message : undefined,
            })
          }
        },

        restoreFinding: async (campaignId, key) => {
          // Back in every turn at once: the turns' own marks and the list.
          // The turns that held the mark are kept, to put it back if the
          // server refuses.
          const marked = new Set<string>()
          const setMarks = (on: boolean) =>
            set((s) => ({
              threads: Object.fromEntries(
                Object.entries(s.threads).map(([id, thread]) => [
                  id,
                  {
                    ...thread,
                    turns: thread.turns.map((t) => {
                      if (on) {
                        if (!marked.has(t.id)) return t
                        return { ...t, ignored: [...(t.ignored ?? []), key] }
                      }
                      if (!t.ignored?.includes(key)) return t
                      marked.add(t.id)
                      return {
                        ...t,
                        ignored: t.ignored.filter((k) => k !== key),
                      }
                    }),
                  },
                ]),
              ),
            }))
          setMarks(false)
          const listed = setDismissed(campaignId, key, false)
          try {
            await restoreCampaignFinding(campaignId, key)
            refreshDismissals(campaignId)
          } catch (error) {
            setMarks(true)
            if (listed) setDismissed(campaignId, key, true)
            toast.error(i18next.t('assistant.findings.restoreFailed'), {
              description: error instanceof Error ? error.message : undefined,
            })
          }
        },

        undo: async (threadId, turnId, undoId) => {
          const state = (value: UndoState) =>
            patchTurn(threadId, turnId, (t) => ({
              ...t,
              undo: { ...t.undo, [undoId]: value },
            }))
          const thread = get().threads[threadId]
          const turn = thread?.turns.find((t) => t.id === turnId)
          if (!turn || turn.undo?.[undoId]) return
          state('pending')
          try {
            const { kind } = await undoAssistantAction(undoId)
            state('undone')
            if (thread && thread.subject.kind !== 'workspace') {
              const { campaignId } = thread.subject
              // Those platforms are back, so Strategy stops striking them;
              // any other removal stays struck.
              if (kind === 'campaign_platforms')
                useAssistantRemovalStore.getState().clear(campaignId, undoId)
              // What a turn's starters and citation read may have moved too.
              void queryClient.invalidateQueries({
                queryKey: campaignAssistantStateKey(campaignId),
              })
            }
            await refreshTouched(queryClient, undoTouches(kind, thread))
          } catch (err) {
            const status = err instanceof ApiError ? err.status : 0
            // 404 is the server saying there is nothing left to undo and 409
            // that it was changed again since; both are final. Anything else —
            // a 500, a dropped connection — says nothing about the change, so
            // UNDO comes back to be tried again.
            if (status === 404) return state('gone')
            if (status === 409) {
              // Its reason says which (CON-482): already undone is done, and
              // changed since may say how many of how many.
              const code = err instanceof ApiError ? err.code : undefined
              if (code === 'already_undone') return state('undone')
              const body = err instanceof ApiError ? err.body : undefined
              const changed =
                typeof body?.changed === 'number' ? body.changed : 0
              const of = typeof body?.of === 'number' ? body.of : 0
              if (changed > 0 && of > 0)
                patchTurn(threadId, turnId, (t) => ({
                  ...t,
                  undoRefused: { ...t.undoRefused, [undoId]: { changed, of } },
                }))
              return state('changed')
            }
            patchTurn(threadId, turnId, (t) => {
              const rest = { ...t.undo }
              delete rest[undoId]
              return { ...t, undo: rest }
            })
            toast.error(i18next.t('assistant.undo.failed'), {
              description: errorText(err),
            })
          }
        },

        cancel: (threadId) => {
          runners.get(threadId)?.abort()
          runners.delete(threadId)
        },
      }
    },
    { name: 'assistant' },
  ),
)

/**
 * A stored user turn's view context. The server keeps what the client sent; a
 * row without one, or of a version this build can't read, draws no marker.
 */
function storedView(value: unknown): ViewContext | undefined {
  if (!value || typeof value !== 'object') return undefined
  const view = value as Partial<ViewContext>
  return view.version === 1 && typeof view.screen === 'string'
    ? (view as ViewContext)
    : undefined
}

/**
 * What a campaign turn leaves behind outside the rail (CON-483): the state
 * its starters read is re-read, and a removal is remembered — with what the
 * campaign targeted before — so Strategy can strike it through.
 */
function noteCampaignTurn(subject: ThreadSubject, result: AssistantTurnResult) {
  if (subject.kind === 'workspace') return
  const { campaignId } = subject
  void queryClient.invalidateQueries({
    queryKey: campaignAssistantStateKey(campaignId),
  })
  const platforms = result.details.platforms
  const before = queryClient.getQueryData<Campaign>(
    campaignKey(campaignId),
  )?.target_platforms
  if (platforms?.removed && before)
    useAssistantRemovalStore.getState().mark(campaignId, {
      before,
      removed: platforms.removed,
      undoId: platforms.undoId,
    })
}

/** The parts of a turn its result decides, for a live or a reloaded turn. */
function turnFields(
  subject: ThreadSubject,
  result: AssistantTurnResult,
): Pick<
  AssistantTurn,
  | 'content'
  | 'action'
  | 'details'
  | 'saveVersion'
  | 'versionNote'
  | 'clone'
  | 'proposals'
  | 'assets'
  | 'foundation'
  | 'findings'
  | 'repair'
  | 'postLines'
  | 'analytics'
  | 'workspace'
  | 'ideas'
  | 'answered'
  | 'resolved'
  | 'campaignState'
  | 'adaptations'
> {
  return {
    proposals: result.proposals.length > 0 ? result.proposals : undefined,
    adaptations: result.adaptations,
    assets: result.assets,
    foundation: result.foundation,
    findings: result.findings,
    repair: result.repair,
    postLines: result.postLines,
    analytics: result.analytics,
    workspace: result.workspace,
    ideas: result.ideas,
    answered: result.answered,
    resolved: result.resolved?.length ? result.resolved : undefined,
    campaignState: result.campaignState,
    content: result.explanation,
    action: result.action,
    details: result.details,
    saveVersion: result.saveVersion,
    versionNote: result.versionNote,
    clone:
      result.clonePostId && subject.kind === 'post'
        ? { postId: result.clonePostId, campaignId: subject.campaignId }
        : undefined,
  }
}

/** True while any thread has a turn in flight — drives the sidebar trigger. */
export function selectAnyRunning(state: AssistantState): boolean {
  return Object.values(state.threads).some((t) => t.status === 'running')
}

/** True when a thread finished while the user was looking somewhere else. */
export function selectAnyUnread(state: AssistantState): boolean {
  return Object.values(state.threads).some((t) => t.unread)
}

/** True while the campaign's own thread is working — freezes its editors. */
export function selectCampaignRunning(campaignId: string) {
  return (state: AssistantState): boolean =>
    state.threads[`campaign:${campaignId}`]?.status === 'running'
}

const NO_POSTS: StreamedPost[] = []

/** Both lists, merged once per pair of arrays so a read is stable. */
const merged = new WeakMap<
  StreamedPost[],
  WeakMap<StreamedPost[], StreamedPost[]>
>()

function mergePosts(
  own: StreamedPost[],
  other: StreamedPost[],
): StreamedPost[] {
  let byOther = merged.get(own)
  if (!byOther) {
    byOther = new WeakMap()
    merged.set(own, byOther)
  }
  let both = byOther.get(other)
  if (!both) {
    const seen = new Set(own.map((p) => p.id))
    both = [...own, ...other.filter((p) => !seen.has(p.id))]
    byOther.set(other, both)
  }
  return both
}

/**
 * Drafts running turns have persisted for the campaign but not yet
 * refetched: its own thread's, and other threads' that named it (CON-481).
 * The same array for the same lists, so a subscription sees no change.
 */
export function selectStreamedPosts(campaignId: string) {
  return (state: AssistantState): StreamedPost[] => {
    const own = state.threads[`campaign:${campaignId}`]?.streamedPosts
    const other = state.streamedElsewhere[campaignId]
    if (!other || other.length === 0) return own ?? NO_POSTS
    if (!own || own.length === 0) return other
    return mergePosts(own, other)
  }
}

function upsertPost(posts: StreamedPost[], post: StreamedPost): StreamedPost[] {
  const i = posts.findIndex((p) => p.id === post.id)
  if (i < 0) return [...posts, post]
  const next = posts.slice()
  next[i] = post
  return next
}

function lastOpenToolIndex(steps: AssistantStep[]): number {
  for (let i = steps.length - 1; i >= 0; i--) {
    if (steps[i].kind === 'tool' && steps[i].endedAt === null) return i
  }
  return -1
}

/**
 * The first content delta means the model has stopped planning and started
 * writing the post; close whatever was open and show that.
 */
function withWritingStep(steps: AssistantStep[], now: number): AssistantStep[] {
  if (steps.some((s) => s.kind === 'compose')) return steps
  const closed = steps.map((s) =>
    s.endedAt === null ? { ...s, endedAt: now } : s,
  )
  return [
    ...closed,
    {
      id: 'compose',
      kind: 'compose',
      startedAt: now,
      endedAt: null,
    },
  ]
}

function closeSteps(steps: AssistantStep[], now: number): AssistantStep[] {
  return steps.map((s) => (s.endedAt === null ? { ...s, endedAt: now } : s))
}

/**
 * A post turn writes once, at the end, so stopping it really does undo
 * nothing. Campaign flows persist as they go — say so rather than implying a
 * rollback that never happens.
 */
function cancelledText(subject: ThreadSubject): string {
  return subject.kind === 'post'
    ? i18next.t('assistant.reply.cancelledPost')
    : i18next.t('assistant.reply.cancelledCampaign')
}

function errorText(err: unknown): string {
  return err instanceof Error
    ? err.message
    : i18next.t('assistant.reply.failed')
}

function findProposal(
  thread: AssistantThread | undefined,
  proposalId: string,
): AssistantProposal | undefined {
  for (const turn of thread?.turns ?? []) {
    const found = turn.proposals?.find((p) => p.id === proposalId)
    if (found) return found
  }
  return undefined
}

function upsertProposal(
  list: AssistantProposal[] | undefined,
  proposal: AssistantProposal,
): AssistantProposal[] {
  const current = list ?? []
  return current.some((p) => p.id === proposal.id)
    ? current
    : [...current, proposal]
}

function mergeProposals(
  streamed: AssistantProposal[] | undefined,
  final: AssistantProposal[] | undefined,
): AssistantProposal[] | undefined {
  let out = streamed
  for (const p of final ?? []) out = upsertProposal(out, p)
  return out
}

/** Offers still standing when a new turn starts stop being the thing to answer. */
function supersede(turns: AssistantTurn[]): AssistantTurn[] {
  return turns.map((t) =>
    t.proposals?.some((p) => p.status === 'pending')
      ? {
          ...t,
          proposals: t.proposals.map((p) =>
            p.status === 'pending' ? { ...p, status: 'superseded' } : p,
          ),
        }
      : t,
  )
}

/** What an undo changed back, by the kind the server reports. */
function undoTouches(
  kind: string,
  thread: AssistantThread | undefined,
): Touched[] {
  if (
    kind === 'idea_verdict' ||
    kind === 'idea_verdicts' ||
    kind === 'idea_edit'
  )
    return [{ kind: 'idea' }]
  // A compiled post deleted again: the post lists, and its ideas' links.
  if (kind === 'post_created') return [{ kind: 'post' }, { kind: 'idea' }]
  if (kind === 'brand_fact') return [{ kind: 'fact' }]
  // A removed voice or audience comes back bound to what had it, so the
  // campaigns' and posts' pickers move too (CON-461).
  if (kind === 'brand_voice' || kind === 'brand_audience')
    return [{ kind: 'voice' }, { kind: 'campaign' }, { kind: 'post' }]
  if (kind === 'brand_guardrails') return [{ kind: 'guardrails' }]
  if (kind === 'series' || kind === 'campaign_series')
    return [{ kind: 'series' }, { kind: 'campaign' }]
  // Posts converted, given their dates back, rewritten or given another
  // voice: the post lists and editors, so the voice picker moves back too.
  if (
    kind === 'post_schedules' ||
    kind === 'post_types' ||
    kind === 'post_rewritten' ||
    kind === 'post_voice'
  )
    return [{ kind: 'post' }]
  if (kind === 'campaign_assets' || kind === 'campaign_created')
    return [{ kind: 'asset' }, { kind: 'campaign' }]
  if (kind === 'auto_publish') return [{ kind: 'auto_publish' }]
  if (kind === 'asset_tags') return [{ kind: 'asset' }]
  // Saved ideas deleted again (CON-483).
  if (kind === 'ideas_created') return [{ kind: 'idea' }]
  const campaignId =
    thread && thread.subject.kind !== 'workspace'
      ? thread.subject.campaignId
      : undefined
  return [{ kind: 'campaign', id: campaignId }]
}

/**
 * The server records an offer answered from its card as a user turn of its
 * own, in fixed words (`Confirmed: <summary>`, `Dismissed: <summary>`).
 */
const ANSWER_PREFIX = {
  confirmed: 'Confirmed: ',
  dismissed: 'Dismissed: ',
  // A yes that ran nothing, as the server records it (CON-482).
  stale: 'Stale: ',
  expired: 'Expired: ',
}

/** How the server ends a partial run's answer: " · 9 of 12 made". */
const MADE_SUFFIX = / · \d+ of \d+ made$/

/**
 * How the server opens why a confirmed offer ran nothing: what it was made on
 * changed while it waited (CON-467). Its fixed wording, like the answer
 * prefixes — the refusal carries no code of its own.
 */
const CHANGED_SINCE = 'Things changed since the offer: '

function answerOf(content: string): AssistantTurn['answer'] {
  for (const answer of ['confirmed', 'dismissed', 'stale', 'expired'] as const)
    if (content.startsWith(ANSWER_PREFIX[answer])) return answer
  return undefined
}

/**
 * Gives a reloaded thread's offers their state. Since CON-482 the server says
 * how each stands now (`offers`, by turn): pending, confirmed with what was
 * chosen and when, dismissed, expired — and a pending one another offer
 * replaced is stale. A server before it is read the old way: answered from
 * its card (a later answer turn names it by summary) — and, from the reply
 * under it, whether that confirm ran or found the offer stale — expired, or
 * moved past by a later turn. Only the last turn's open offer stays pending
 * that way. A thread holding both is read each way for its own offers.
 */
export function settleHistory(
  turns: AssistantTurn[],
  now: number,
  offers?: Map<string, OfferState[]>,
): void {
  // Offers the server states are settled by id; the rest — rows from before
  // CON-482 in the same thread — fall back to the summary pairing below.
  const states = new Map(
    [...(offers?.values() ?? [])].flat().map((o) => [o.id, o] as const),
  )
  if (states.size > 0) {
    for (const turn of turns) {
      // A finding's fix names an offer the turn needn't carry (CON-495): an
      // answered one is added from the fix, so the row settles as a live one
      // does. One still waiting needs nothing — a fix with no offer is live.
      for (const offer of answeredFixOffers(turn, states))
        turn.proposals = [...(turn.proposals ?? []), offer]
      if (!turn.proposals) continue
      turn.proposals = turn.proposals.map((p) => {
        const o = states.get(p.id)
        return o ? offerFromState(p, o) : p
      })
    }
  }
  const answered = new Map<
    string,
    Pick<AssistantProposal, 'status' | 'reasons' | 'answeredAt'>
  >()
  turns.forEach((turn, i) => {
    if (turn.role !== 'user' || !turn.answer) return
    const summary = turn.content
      .slice(ANSWER_PREFIX[turn.answer].length)
      .replace(MADE_SUFFIX, '')
    // The reply under a confirm says whether it ran: a fresh offer, or a
    // refusal opening with what changed, means nothing did.
    const reply = turns[i + 1]
    if (turn.answer === 'confirmed' && reply?.role === 'assistant') {
      if (reply.content.startsWith(CHANGED_SINCE)) {
        answered.set(summary, {
          status: 'stale',
          reasons: [reply.content.slice(CHANGED_SINCE.length)],
        })
        return
      }
      if (reply.answered?.reoffered) {
        answered.set(summary, { status: 'stale' })
        return
      }
    }
    answered.set(summary, {
      status: turn.answer,
      ...(turn.answer === 'confirmed' && turn.at
        ? { answeredAt: turn.at }
        : {}),
    })
  })
  const lastAssistant = [...turns].reverse().find((t) => t.role === 'assistant')
  for (const turn of turns) {
    if (!turn.proposals) continue
    turn.proposals = turn.proposals.map((p) => {
      if (states.has(p.id)) return p
      const answer = answered.get(p.summary)
      if (answer) return { ...p, ...answer }
      if (p.expiresAt && Date.parse(p.expiresAt) <= now)
        return { ...p, status: 'expired' }
      return turn === lastAssistant ? p : { ...p, status: 'superseded' }
    })
  }
}

/** An offer settled to how the server says it stands now (CON-482/495). */
function offerFromState(
  p: AssistantProposal,
  o: OfferState,
): AssistantProposal {
  const links = {
    replaces: o.replaces ?? p.replaces,
    retryOf: o.retry_of ?? p.retryOf,
  }
  if (o.status === 'pending')
    return o.replaced_by
      ? { ...p, ...links, status: 'stale', replacedBy: o.replaced_by }
      : { ...p, ...links }
  if (o.status === 'confirmed')
    return {
      ...p,
      ...links,
      status: 'confirmed',
      chosen: o.chosen,
      answeredAt: o.resolved_at,
      outcome: proposalOutcome(o.outcome),
    }
  if (o.status === 'dismissed' || o.status === 'expired')
    return { ...p, ...links, status: o.status }
  return { ...p, ...links }
}

/** Whether an offer the server holds is no longer waiting on the user. */
function isAnswered(o: OfferState): boolean {
  return o.status !== 'pending' || Boolean(o.replaced_by)
}

/**
 * The offers behind a turn's fixes that the server says were answered and the
 * turn doesn't carry, each drawn from its fix — once, however many findings
 * name it.
 */
function answeredFixOffers(
  turn: AssistantTurn,
  states: Map<string, OfferState>,
): AssistantProposal[] {
  const held = new Set(turn.proposals?.map((p) => p.id))
  const out: AssistantProposal[] = []
  for (const fix of turnFixes(turn)) {
    const id = fix.proposalId
    const o = id ? states.get(id) : undefined
    if (!id || !o || held.has(id) || !isAnswered(o)) continue
    held.add(id)
    out.push(fixOffer({ ...fix, proposalId: id }))
  }
  return out
}

/**
 * The thread's turns with one offer settled to how the server says it stands
 * (CON-495) — a 409 on an offer answered elsewhere, or lapsed, names it. An
 * offer behind a finding's fix that no turn carries joins the turn whose fix
 * names it, so the row stops offering it.
 */
function settleOfferIn(turns: AssistantTurn[], o: OfferState): AssistantTurn[] {
  if (turns.some((t) => t.proposals?.some((p) => p.id === o.id)))
    return turns.map((t) =>
      t.proposals?.some((p) => p.id === o.id)
        ? {
            ...t,
            proposals: t.proposals.map((p) =>
              p.id === o.id ? offerFromState(p, o) : p,
            ),
          }
        : t,
    )
  return turns.map((t) => {
    const fix = turnFixes(t).find((f) => f.proposalId === o.id)
    if (!fix) return t
    const offer = offerFromState(fixOffer({ ...fix, proposalId: o.id }), o)
    return { ...t, proposals: [...(t.proposals ?? []), offer] }
  })
}

/**
 * Re-reads what a dismissal changed once the server has it: the Overview's
 * problems, and the campaign's list — which also drops any read of the list
 * still in flight from before the write, so it can't land on top of it.
 */
function refreshDismissals(campaignId: string) {
  void queryClient.invalidateQueries({
    queryKey: campaignProblemsKey(campaignId),
  })
  void queryClient.invalidateQueries({
    queryKey: dismissedFindingsKey(campaignId),
  })
}

/**
 * Adds or takes a key out of the campaign's dismissed list, when that list is
 * read; true when it changed it. The list is what every turn reads.
 */
function setDismissed(campaignId: string, key: string, on: boolean): boolean {
  const queryKey = dismissedFindingsKey(campaignId)
  const keys = queryClient.getQueryData<string[]>(queryKey)
  if (!keys) return false
  const rest = keys.filter((k) => k !== key)
  queryClient.setQueryData(queryKey, on ? [...rest, key] : rest)
  return true
}
