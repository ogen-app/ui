import { useState } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import type { Post, PostStatus } from '@/types/posts'
import {
  getActionMeta,
  getAllowedNextStatuses,
  getTransitionBlockers,
  isPublishMethodEdge,
  isTerminalStatus,
  PUBLISH_METHOD_TARGET,
  type PostStatusActionIntent,
  type PostStatusActionKind,
  type PostStatusActionMechanism,
  type PostStatusBlocker,
  type PublishMethod,
  type TransitionContext,
} from '@/lib/postStatusMachine'
import type { TransitionStatusResult } from '@/hooks/usePost'
import type { CancelTarget } from '@/services/api/posts'
import { toast } from '@/stores/toastStore'

export type PostStatusAction = {
  next: PostStatus
  label: string
  intent: PostStatusActionIntent
  kind: PostStatusActionKind
  mechanism: PostStatusActionMechanism
  /** The single step back from the current status; see ActionMeta.reverse. */
  reverse: boolean
  disabled: boolean
  /**
   * This action, specifically, is the one waiting on the server — not merely
   * "something is in flight". Nothing flips ahead of the response any more
   * (see `usePost.transitionStatus`), so the spinner is the whole of the
   * feedback, and putting it on a button the user didn't press would report
   * the wrong move as running.
   */
  running: boolean
  blockers: PostStatusBlocker[]
  run: () => Promise<TransitionStatusResult>
}

type UsePostStatusActionsOptions = {
  post: Post
  transitionStatus: (next: PostStatus) => Promise<TransitionStatusResult>
  schedule: () => Promise<TransitionStatusResult>
  cancelScheduled: (target: CancelTarget) => Promise<TransitionStatusResult>
  // Opens the dialog that asks for the published post's URL. The 'verify'
  // edge is the one action that doesn't call the API from here: the dialog
  // owns POST /:id/verify-external, because the move can fail in ways only
  // it can answer (no post at that URL → retry) and can be opted out of
  // (no link to hand → plain status PUT).
  requestVerification: () => void
  // True while a cancellation is in flight (see usePost.cancelling).
  // Disables every action so a second cancel job can't be enqueued.
  cancelling?: boolean
  // Resolves the `ready_for_publish` fork: only the matching edge is
  // offered, so Schedule is a single action rather than two same-named ones.
  publishMethod: PublishMethod
  // Server state the blockers need but the post doesn't carry — currently
  // just which account it publishes as (CON-150).
  context: TransitionContext
}

type UsePostStatusActionsResult = {
  current: PostStatus
  isTerminal: boolean
  // All transitions defined in the machine for the current status,
  // including system-driven ones and both sides of the publish-method fork.
  actions: PostStatusAction[]
  // What the user may actually do right now: system edges dropped, the
  // publish-method fork resolved, most-prominent first.
  userActions: PostStatusAction[]
  // The labelled header buttons, primary last (it sits nearest the back
  // button and the icon cluster).
  buttons: PostStatusAction[]
  // The step back, rendered as an icon button. Null when the post can only
  // go backwards — then the retreat is a labelled button in `buttons`
  // instead, because a lone icon is too quiet to be the only action.
  back: PostStatusAction | null
  // True while any transition is in flight; gates concurrent clicks
  // since the underlying mutation owns the cache and only one PUT
  // should be in flight at a time.
  pending: boolean
}

const INTENT_RANK: Record<PostStatusActionIntent, number> = {
  primary: 0,
  secondary: 1,
  destructive: 2,
}

export function usePostStatusActions({
  post,
  transitionStatus,
  schedule,
  cancelScheduled,
  requestVerification,
  cancelling = false,
  publishMethod,
  context,
}: UsePostStatusActionsOptions): UsePostStatusActionsResult {
  const { t } = useTranslation()
  // Which edge is in flight, rather than a bare boolean: the buttons need to
  // know *which* of them is waiting, and "none" is the idle state.
  const [running, setRunning] = useState<PostStatus | null>(null)
  const pending = running !== null

  const actions: PostStatusAction[] = getAllowedNextStatuses(
    post.status,
  ).flatMap((next) => {
    const meta = getActionMeta(post.status, next)
    if (!meta) return []
    const mechanism: PostStatusActionMechanism = meta.mechanism ?? 'transition'
    const blockers = getTransitionBlockers(t, post, next, context)
    return [
      {
        next,
        label: t(meta.label),
        intent: meta.intent,
        kind: meta.kind,
        mechanism,
        reverse: meta.reverse ?? false,
        disabled: blockers.length > 0 || pending || cancelling,
        // A cancellation's answer isn't its 202 — the post stays
        // `scheduled` until the worker lands the flip, and `cancelling`
        // spans exactly that. So the unschedule button keeps waiting after
        // its request resolves, which is the truth of what is happening.
        running: running === next || (cancelling && mechanism === 'cancel'),
        blockers,
        run: async () => {
          if (blockers.length > 0) {
            const message = blockers.map((b) => b.message).join('; ')
            toast.error(t('posts.transition.notReady'), {
              description: message,
            })
            return { ok: false, error: message }
          }
          // Verification asks a question before it moves anything, so
          // the action's job is to open the dialog and stop. Nothing is
          // in flight yet — setting `pending` here would disable the
          // header while the user types the URL.
          if (mechanism === 'verify') {
            requestVerification()
            return { ok: true, post }
          }
          setRunning(next)
          // Route by mechanism so a schedule or user-cancel never
          // executes as a plain status PUT — see
          // PostStatusActionMechanism.
          const result =
            mechanism === 'cancel'
              ? await cancelScheduled(next as CancelTarget)
              : mechanism === 'schedule'
                ? await schedule()
                : await transitionStatus(next)
          setRunning(null)
          reportActionResult(t, mechanism, result)
          return result
        },
      },
    ]
  })

  // Hide system-driven transitions (e.g. the publisher worker marking
  // `scheduled` → `published`) — the user shouldn't trigger those — and keep
  // only the side of the publish-method fork the picker selected.
  const userActions = actions
    .filter((a) => a.kind === 'user')
    .filter(
      (a) =>
        !isPublishMethodEdge(post.status, a.next) ||
        a.next === PUBLISH_METHOD_TARGET[publishMethod],
    )
    .sort((a, b) => INTENT_RANK[a.intent] - INTENT_RANK[b.intent])

  const reverse = userActions.find((a) => a.reverse) ?? null
  const forward = userActions.filter((a) => !a.reverse)

  return {
    current: post.status,
    isTerminal: isTerminalStatus(post.status),
    actions,
    userActions,
    // `scheduled` can only be retreated from, so Unschedule becomes the
    // labelled button there rather than a bare icon.
    // reverse() puts the primary last: the header lays buttons out left to
    // right and the most prominent one belongs nearest the icon cluster.
    buttons: (forward.length > 0
      ? forward
      : reverse
        ? [reverse]
        : []
    ).reverse(),
    back: forward.length > 0 ? reverse : null,
    pending,
  }
}

// Surfaces the outcome of a status action as a toast. Errors always
// notify; on success we only toast for scheduling — it's the one action
// with a non-obvious outcome (async, and the allowlist may route it to
// manual publishing). Other transitions flip the badge visibly, so a
// success toast there would just be noise.
function reportActionResult(
  t: TFunction,
  mechanism: PostStatusActionMechanism,
  result: TransitionStatusResult,
) {
  if (!result.ok) {
    if (result.handled) return
    toast.error(t('errors.generic.title'), { description: result.error })
    return
  }
  if (mechanism !== 'schedule') return
  if (result.notice) {
    toast.info(t('posts.transition.scheduledManual'), {
      description: result.notice,
    })
  } else {
    toast.success(t('posts.transition.scheduled'))
  }
}
