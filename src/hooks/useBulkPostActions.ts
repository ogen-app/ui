import {
  useCallback,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  refreshAfterDelete,
  useCancelToDraft,
  useDeletePost,
  useDetachPost,
  useSchedulePost,
  useUpdatePost,
} from '@/hooks/usePosts'
import { postKey } from '@/hooks/usePost'
import { getActiveWorkspaceId } from '@/lib/activeWorkspace'
import { moveToDraftBy, unlinkRuns, type BulkPlan } from '@/lib/bulkPostEdits'
import { memberIdsOf, messageMatesOf } from '@/lib/adaptationsCache'
import { invalidateCampaignPosts } from '@/lib/postCache'
import { postToPayload } from '@/services/api/posts'
import type { Post } from '@/types/posts'

/**
 * What `BulkActionsBar` runs over a selection of a campaign's posts, on the
 * posts list and the calendar alike (CON-472).
 *
 * Every action resolves with the number of requests that failed, so the bar
 * can report what actually happened instead of announcing success the moment
 * the requests leave. Each failure also raises its own error toast through
 * the mutation's `meta`. Only the posts that were deleted leave the selection:
 * anything refused stays ticked, still there to act on.
 */
export function useBulkPostActions(
  campaignId: string,
  setSelectedIds: Dispatch<SetStateAction<Set<string>>>,
) {
  const qc = useQueryClient()
  // The bar's own delete dialog, for one post.
  const { mutateAsync: deletePost, isPending: deleting } =
    useDeletePost(campaignId)
  const { mutateAsync: deleteOne } = useDeletePost(campaignId, {
    partOfSweep: true,
  })
  const { mutateAsync: detach } = useDetachPost()
  const { mutateAsync: schedule } = useSchedulePost()
  const { mutateAsync: cancelToDraft } = useCancelToDraft()
  const { mutateAsync: updatePost, isPending: applying } = useUpdatePost(
    campaignId,
    { partOfSweep: true },
  )
  // The mutations' own pending flags follow the latest call only, so one that
  // finishes before an earlier one would free the bar mid-sweep. Each sweep
  // counts itself in and out instead.
  const [sweeps, setSweeps] = useState(0)
  const sweep = useCallback(async <T>(run: () => Promise<T>) => {
    setSweeps((n) => n + 1)
    try {
      return await run()
    } finally {
      setSweeps((n) => n - 1)
    }
  }, [])

  const applyPlan = useCallback(
    (plan: BulkPlan) =>
      sweep(async () => {
        const results = await Promise.allSettled(
          plan.changes.map(({ post, scheduled_at }) =>
            updatePost({
              id: post.id,
              payload: { ...postToPayload(post), scheduled_at },
            }),
          ),
        )
        invalidateCampaignPosts(qc, campaignId)
        return results.filter((r) => r.status === 'rejected').length
      }),
    [updatePost, sweep, qc, campaignId],
  )

  const deletePosts = useCallback(
    (targets: Post[]) =>
      sweep(async () => {
        const mates = messageMatesOf(
          qc,
          targets.map((p) => p.id),
        )
        const results = await Promise.allSettled(
          targets.map((post) => deleteOne(post.id)),
        )
        refreshAfterDelete(qc, campaignId, mates)
        const deleted = targets.filter(
          (_, i) => results[i].status === 'fulfilled',
        )
        setSelectedIds((prev) => {
          const next = new Set(prev)
          for (const post of deleted) next.delete(post.id)
          return next
        })
        return targets.length - deleted.length
      }),
    [deleteOne, setSelectedIds, sweep, qc, campaignId],
  )

  // Unlink (CON-640): one detach at a time within a message, the messages side
  // by side (`unlinkRuns`). A refused detach stops nothing after it — each
  // post's answer is its own. The ticks stay, as after any edit. Every detach
  // names the workspace the sweep started in: the later ones go out after
  // the earlier answer, by when the tab may have switched.
  const unlinkPosts = useCallback(
    (targets: Post[]) =>
      sweep(async () => {
        const workspaceId = getActiveWorkspaceId() ?? undefined
        let failed = 0
        await Promise.all(
          unlinkRuns(targets).map(async (run) => {
            for (const post of run)
              await detach({ id: post.id, workspaceId }).catch(() => {
                failed += 1
              })
          }),
        )
        invalidateCampaignPosts(qc, campaignId)
        // The editor's copy of every post of those messages carries them too.
        const touched = new Set(
          targets.flatMap((p) => [p.id, ...memberIdsOf(p.piece)]),
        )
        for (const id of touched)
          void qc.invalidateQueries({ queryKey: postKey(id), exact: true })
        return failed
      }),
    [detach, sweep, qc, campaignId],
  )

  // The lists, and the editor's copy of each post — a status move changes
  // what the editor offers, and an open one would write the old status back.
  const refreshPosts = useCallback(
    (targets: readonly Post[]) => {
      invalidateCampaignPosts(qc, campaignId)
      for (const post of targets)
        void qc.invalidateQueries({ queryKey: postKey(post.id), exact: true })
    },
    [qc, campaignId],
  )

  // Schedule (CON-673): each post at the date it holds, a draft promoted on
  // the way. A refusal — the pre-publish checks' 422, a date gone by — is
  // that post's alone.
  const schedulePosts = useCallback(
    (targets: Post[]) =>
      sweep(async () => {
        const results = await Promise.allSettled(
          targets.map((post) =>
            schedule({ id: post.id, scheduledAt: post.scheduled_at! }),
          ),
        )
        refreshPosts(targets)
        return results.filter((r) => r.status === 'rejected').length
      }),
    [schedule, sweep, refreshPosts],
  )

  // Move to draft (CON-673), along each post's own edge (`moveToDraftBy`).
  // A cancel waits for the worker, by when the tab may have switched, so it
  // and its polls name the workspace the sweep started in.
  const moveToDraft = useCallback(
    (targets: Post[]) =>
      sweep(async () => {
        const workspaceId = getActiveWorkspaceId() ?? undefined
        const results = await Promise.allSettled(
          targets.map((post) =>
            moveToDraftBy(post) === 'cancel'
              ? cancelToDraft({ id: post.id, workspaceId })
              : updatePost({
                  id: post.id,
                  payload: { ...postToPayload(post), status: 'draft' },
                }),
          ),
        )
        refreshPosts(targets)
        return results.filter((r) => r.status === 'rejected').length
      }),
    [cancelToDraft, updatePost, sweep, refreshPosts],
  )

  // A delete sweep in flight must hold the bar just like an update sweep, or
  // a second action can race the first.
  return {
    applyPlan,
    schedulePosts,
    moveToDraft,
    deletePosts,
    unlinkPosts,
    busy: sweeps > 0 || applying || deleting,
    deletePost,
  }
}
