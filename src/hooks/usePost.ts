import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  cancelPost,
  getPost,
  postErrorCode,
  postToPayload,
  schedulePost,
  updatePost,
  verifyExternalPost,
  VERSION_NOT_OF_ORIGINAL,
  type CancelTarget,
} from '@/services/api/posts'
import { registerOpenPostEdit, withChange } from '@/lib/openPostEdits'
import { registerPendingSave } from '@/lib/pendingSaves'
import { refusedRules } from '@/services/api/errors'
import {
  cachedPostFromList,
  landPolledPost,
  landSavedPost,
  withHeldSources,
} from '@/lib/postCache'
import type { Post, PostPayload, PostStatus } from '@/types/posts'
import { awaiting } from '@/lib/fetched'

const SAVE_DEBOUNCE_MS = 600

// How often to refetch a `scheduled` post. While scheduled, the backend
// changes the status on its own (publisher auto-publish, or a cancel job
// landing an unschedule), so we poll to surface those without a reload.
const SCHEDULED_POLL_MS = 5_000

// How often to refetch a published post whose first comment is still waiting
// out its delay (CON-360). The worker writes the outcome and broadcasts
// nothing on the events bus, so the poll is what moves `pending` to `posted`
// without a reload. Slower than the schedule poll: the delay is minutes long,
// and the line it updates reads "~N min".
const FIRST_COMMENT_POLL_MS = 15_000

/**
 * The editor's copy of a post, and only the editor's.
 *
 * The calendar and the list read the same post from a different namespace
 * (`campaignPostsKey`), and neither key invalidates the other. So every write
 * in this hook lands twice: `setQueryData` here, `landSavedPost` there. Skip
 * the second and the post keeps its old title everywhere outside the editor
 * for the next 30 seconds — the `staleTime` — which is longer than it takes to
 * rename a post and press Back.
 */
export const postKey = (id: string) => ['post', id] as const

/**
 * Fields a status move may carry alongside the status itself.
 *
 * One field, and deliberately not `Partial<Post>`: this is the seam for values
 * that are *part of the move* rather than part of the document, and widening it
 * would make it a second way to edit a post that skips the debounce, the
 * generation guard and the editor entirely.
 *
 * `published_url` qualifies because a manual publish Zernio cannot verify is
 * the only chance we get at the permalink (CON-165) — the user has it in their
 * hand, and the alternative is publishing unlinked, which is invisible to
 * analytics forever. Recording it in the same PUT that publishes is what keeps
 * the two from being separately losable.
 */
export type TransitionExtras = { published_url?: string }

export type TransitionStatusResult =
  // `notice` is informational feedback about a successful action the user
  // should still be told about — e.g. the server routed a schedule request
  // somewhere other than where the button implied.
  | { ok: true; post: Post; notice?: string }
  | {
      ok: false
      error: string
      /**
       * The publish-gate rules a 422 named (`platform_validation[].rule`), so
       * the screen can put a refusal where its fix is rather than in a toast.
       */
      rules?: string[]
      /** The caller has told the user already; no generic toast after it. */
      handled?: boolean
    }

/**
 * Outcome of handing the server a manually-published post's URL. `not_found`
 * is deliberately its own case rather than an error: the platform having no
 * post at that URL is the expected result of a typo, and the dialog answers
 * it with a retry instead of a failure.
 */
export type VerifyExternalResult =
  | { ok: true; post: Post }
  | { ok: false; reason: 'not_found' }
  | { ok: false; reason: 'error'; error: string }

/**
 * The post's PUT, carrying a carry-over's catch-up when one rides on it
 * (CON-639). An original that moved on again since (422
 * `version_not_of_original`) saves the words without it: the post just stays
 * behind, and its notice says so on the next read.
 */
async function putPost(
  id: string,
  payload: PostPayload,
  catchUp: string | undefined,
): Promise<Post> {
  if (!catchUp) return updatePost(id, payload)
  try {
    return await updatePost(id, {
      ...payload,
      caught_up_to_version_id: catchUp,
    })
  } catch (err) {
    if (postErrorCode(err) === VERSION_NOT_OF_ORIGINAL)
      return updatePost(id, payload)
    throw err
  }
}

type UsePostResult = {
  doc: Post | undefined
  changeDoc: (fn: (p: Post) => void) => void
  transitionStatus: (
    next: PostStatus,
    extra?: TransitionExtras,
  ) => Promise<TransitionStatusResult>
  // Completes a manual publish by verifying the URL the user published at
  // (POST /api/posts/:id/verify-external). The server owns the transition
  // here — it marks the post published only if the URL really resolves to
  // one — so unlike transitionStatus there is no optimistic flip.
  verifyExternal: (url: string) => Promise<VerifyExternalResult>
  // Schedules a ready_for_publish post via POST /api/posts/:id/schedule
  // (NOT a status PUT — that path skips the server's date validation).
  // The returned post carries the allowlist-routed status: `scheduled`
  // or `scheduled_for_manual_publishing`.
  schedule: () => Promise<TransitionStatusResult>
  // Requests cancellation of a Scheduled post via the cancel endpoint. The
  // status doesn't change synchronously — the poll above picks up the flip
  // once the worker confirms. Kept separate from transitionStatus so a
  // user-cancel is never executed as a plain status PUT (which would leave
  // the Zernio job running).
  cancelScheduled: (target: CancelTarget) => Promise<TransitionStatusResult>
  // True from the moment a cancellation is requested until the post
  // actually leaves `scheduled` (worker confirmed, or it published in the
  // race). Drives the "Unscheduling…" indicator and disables actions so a
  // second cancel job isn't enqueued while the first is in flight.
  cancelling: boolean
  // True while an autosave is pending (debounce running or PUT in flight).
  // Drives the sync-status indicator in the post header.
  saving: boolean
  // Writes any pending edit now rather than after the debounce, for an action
  // that needs the server to hold it first — an upload onto a thread's post
  // needs the stored type to be `thread` already (CON-557). Resolves `false`
  // when the save failed, so the action can stop rather than go on without it.
  saveNow: () => Promise<boolean>
  // Where the body editor leaves the way to its last keystrokes, which it
  // holds for a moment before they reach `changeDoc`. Every write here takes
  // them first, or "flush, then act" would miss the end of the sentence.
  draftRef: DraftRef
  // A write the server makes to fields it owns, around this editor's
  // autosave — see `serverWrite` below.
  serverWrite: ServerWrite
  // The version of the original the next save says this adaptation now
  // matches (CON-634): set by a carry-over, put back by its Undo, `null` to
  // drop it. Sent on that one save only — see `catchUpRef`.
  catchUpOnNextSave: (versionId: string | null) => void
  // Whether that version is still waiting for its save — not yet sent. Once
  // sent, the save may already have marked the post in step.
  catchUpQueued: () => boolean
  loading: boolean
  error: Error | undefined
}

export type DraftRef = MutableRefObject<(() => void) | null>

/** What scheduling decides: the server routes the status and keeps the date. */
const SCHEDULE_OWNS = ['status', 'scheduled_at'] as const

/** What verifying a manual publish writes: that it went out, when, and where. */
const VERIFY_OWNS = [
  'status',
  'published_at',
  'published_url',
  'publisher_post_id',
] as const

/**
 * Runs a write the server makes to fields of the post it owns — a split into
 * a thread (CON-558) rewrites the body and the type — and lands the post it
 * answers with. Resolves `null`, having written nothing, when the edit
 * pending before it could not be saved.
 */
export type ServerWrite = <T>(
  write: () => Promise<T>,
  postOf: (result: T) => Post,
  owned: readonly (keyof Post)[],
) => Promise<T | null>

export function usePost(postId: string): UsePostResult {
  const { t } = useTranslation()
  const qc = useQueryClient()
  // Opening a post the campaign list already holds costs no round trip and,
  // more visibly, no loading state: the route unmounts the whole editor while
  // `isLoading` is true, which takes the right sidebar's panel scope with it —
  // so an uncached post used to slide the rail shut and open again on arrival,
  // while a cached one didn't. Only consulted when `['post', id]` is empty;
  // Query ignores `initialData` for a key it already has.
  const seed = useMemo(() => cachedPostFromList(qc, postId), [qc, postId])
  const query = useQuery({
    queryKey: postKey(postId),
    queryFn: () => getPost(postId),
    enabled: !!postId,
    initialData: seed?.post,
    // The list's age, not this moment's — a seed older than the 30s staleTime
    // refetches straight away instead of passing for fresh.
    initialDataUpdatedAt: seed?.updatedAt,
    refetchInterval: (q) =>
      q.state.data?.status === 'scheduled'
        ? SCHEDULED_POLL_MS
        : q.state.data?.first_comment_status === 'pending'
          ? FIRST_COMMENT_POLL_MS
          : false,
  })

  const [cancelling, setCancelling] = useState(false)
  const [saving, setSaving] = useState(false)
  const pendingRef = useRef<Post | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const genRef = useRef(0)
  const draftRef = useRef<(() => void) | null>(null)
  // The posts a server write is out for (`serverWrite`), by id. While one
  // is, that post's debounce holds its PUT rather than send fields the write
  // is replacing. Per post: a split on A and another on B overlap when the
  // author moves between them, and A ending must not release B.
  const heldRef = useRef(new Set<string>())
  // Held edits left behind by a post switch during their post's write, by
  // id: the pending slot is shared by every post this hook visits, so each
  // waits here. It is still that post's latest edit — coming back and
  // editing builds on it (`changeDoc`) — and the write settles it either way
  // it ends.
  const strandedRef = useRef(new Map<string, Post>())
  // The post the editor is on *now*, readable from a flush that outlived a
  // post switch — `postId` in that closure is the post the flush was armed
  // for, which is exactly the comparison `flush` needs to make.
  const postIdRef = useRef(postId)
  postIdRef.current = postId
  /**
   * The status a transition has asked the server for, while the answer is in
   * flight. An edit made during that window clones the cache, which still
   * carries the *old* status — and its later flush would PUT the transition
   * away again. Stamping the requested status onto the clone keeps the
   * autosave and the transition agreeing; if the server refuses the move, the
   * catch's invalidate restores the truth either way.
   */
  const transitionRef = useRef<PostStatus | null>(null)

  /**
   * The autosave PUT, and the only call in this hook that goes through a
   * mutation.
   *
   * It has to, because it is the one write with nobody to report it: the
   * deliberate actions below all hand a `{ ok: false, error }` back to a
   * caller that raises its own toast, while an autosave has no caller — it
   * fires off a debounce. Its failure path invalidates, which pulls the
   * server's copy back over what the user typed, so without a toast the
   * editor silently discards their words (CON-164 §2, the `useUpdatePost`
   * pathology in a hook that isn't one).
   *
   * Routing the others through here too would make them toast twice.
   *
   * Only `mutateAsync` is used; the mutation's own state is ignored, since
   * `saving` below tracks the debounce as well as the request.
   */
  const { mutateAsync: saveDoc } = useMutation({
    meta: { errorTitle: t('posts.editor.saveFailed') },
    // The id travels with the doc, not in the closure: `mutateAsync` resolves
    // `mutationFn` from the *latest* render's options, so after an arrow-key
    // post switch a flush of post A's pending edit would otherwise PUT it to
    // post B — overwriting B wholesale with A's content (CON-195 review).
    mutationFn: ({
      id,
      next,
      catchUp,
    }: {
      id: string
      next: Post
      catchUp?: string
    }) => putPost(id, postToPayload(next), catchUp),
  })

  // The version a carried-over text catches up to (`catchUpOnNextSave`), for
  // the post it was carried onto. Taken by whichever save of that post sends
  // the pending text next — the autosave's flush, or a transition's, a
  // schedule's or a verify's own PUT — and never restated: the autosave sends
  // every field each time, and this one is a fact about one edit.
  const catchUpRef = useRef<{ postId: string; versionId: string } | null>(null)
  const catchUpOnNextSave = useCallback(
    (versionId: string | null) => {
      catchUpRef.current = versionId ? { postId, versionId } : null
    },
    [postId],
  )
  const catchUpQueued = useCallback(
    () => catchUpRef.current?.postId === postId,
    [postId],
  )
  /** The queued catch-up, taken: the save about to go out sends it. */
  const takeCatchUp = useCallback((): string | undefined => {
    const queued = catchUpRef.current
    if (queued?.postId !== postId) return undefined
    catchUpRef.current = null
    return queued.versionId
  }, [postId])

  // Resolves `true` when nothing is left unsaved — the edit landed, or there
  // was none (after any PUT already in flight lands) — and `false` when the
  // PUT failed, for the callers that must not
  // go on without it (`saveNow`). The autosave itself ignores the answer: its
  // failure is toasted, and the server's copy put back, either way.
  // The PUT a flush has in flight, for `saveNow` to wait on: an edit already
  // sent is no longer pending, but it is not saved until its answer lands.
  // Kept per post: arrow-key navigation keeps this hook mounted across posts,
  // and one post's failed save must not hold up — or fail — another's.
  const inflightRef = useRef(new Map<string, Promise<boolean>>())

  const flush = useCallback((): Promise<boolean> => {
    const next = pendingRef.current
    const inflight = inflightRef.current
    if (!next) return inflight.get(postId) ?? Promise.resolve(true)
    const run = (async (): Promise<boolean> => {
      timerRef.current = null
      pendingRef.current = null
      const genAtFlush = genRef.current
      const catchUp = takeCatchUp()
      try {
        // `postId` here is the closure's — the post this flush was armed for.
        // The sources come off the cache rather than the response: this PUT no
        // longer sends `used_asset_ids` (CON-233), so its answer carries the set
        // as the server read it *before* an attach that may have landed since.
        const saved = withHeldSources(
          await saveDoc({ id: postId, next, catchUp }),
          qc.getQueryData<Post>(postKey(postId)),
        )
        if (genRef.current === genAtFlush) {
          qc.setQueryData(postKey(postId), saved)
          // The same row, in the list the calendar reads. Gen-guarded with the
          // write above so two overlapping flushes can't land out of order —
          // the newer one follows within a debounce either way.
          await landSavedPost(qc, saved)
        } else if (postId !== postIdRef.current) {
          // The gen counter moved because the editor switched posts and typing
          // resumed — a *different* post's words, so the ordering concern above
          // doesn't apply, and no later flush for this post is coming. The row
          // is keyed by its own id, so land it; only the editor-key write is
          // skipped (that cache already holds this optimistic copy).
          await landSavedPost(qc, saved)
        }
        return true
      } catch {
        // Toasted by the mutation-cache default under the `errorTitle` above.
        // The invalidate is what makes that toast necessary: it replaces the
        // user's unsaved edit with the server's copy.
        qc.invalidateQueries({ queryKey: postKey(postId) })
        return false
      } finally {
        // A new edit may have queued another debounce while the PUT was in
        // flight — only report "saved" when nothing is left to persist.
        if (pendingRef.current === null && timerRef.current === null) {
          setSaving(false)
        }
      }
    })()
    // Saved only when every PUT still out has landed, this one and any
    // before it.
    const earlier = inflight.get(postId)
    const all = earlier
      ? Promise.all([earlier, run]).then((done) => done.every(Boolean))
      : run
    inflight.set(postId, all)
    void all.finally(() => {
      if (inflight.get(postId) === all) inflight.delete(postId)
    })
    return all
  }, [postId, qc, saveDoc, takeCatchUp])

  const changeDoc = useCallback(
    (fn: (p: Post) => void) => {
      // Back on a post whose edit was set aside mid-write: that edit is the
      // newest copy, and this one goes on top of it, not beside it.
      const stranded = pendingRef.current
        ? undefined
        : strandedRef.current.get(postId)
      if (stranded) strandedRef.current.delete(postId)
      const base =
        pendingRef.current ?? stranded ?? qc.getQueryData<Post>(postKey(postId))
      if (!base) return
      const next = structuredClone(base)
      fn(next)
      if (transitionRef.current) next.status = transitionRef.current
      pendingRef.current = next
      genRef.current += 1
      setSaving(true)
      qc.setQueryData(postKey(postId), next)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        // A server write is out: this edit was built on the post before it,
        // so it waits to be carried onto the answer (`serverWrite`).
        if (heldRef.current.has(postId)) return
        void flush()
      }, SAVE_DEBOUNCE_MS)
    },
    [postId, qc, flush],
  )

  // A change made to this post outside the editor, onto the edit it holds.
  useEffect(
    () =>
      registerOpenPostEdit(postId, (from, to) => {
        const edit = postIdRef.current === postId ? pendingRef.current : null
        if (!edit) return false
        const next = withChange(edit, from, to)
        pendingRef.current = next
        genRef.current += 1
        qc.setQueryData(postKey(postId), next)
        return true
      }),
    [postId, qc],
  )

  // The keystrokes the body editor is still holding, into the pending edit.
  // Only while the editor is on this post: after a switch the ref is the next
  // post's.
  const takeDraft = useCallback(() => {
    if (postIdRef.current === postId) draftRef.current?.()
  }, [postId])

  // Cancel the debounce and write immediately. Exposed to the assistant store
  // (which edits this post server-side) so a queued PUT can't land afterwards
  // and overwrite the assistant's edit with pre-edit content.
  const flushNow = useCallback(async () => {
    takeDraft()
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    return flush()
  }, [flush, takeDraft])

  // Saves what is pending, then runs the server's write and lands its post.
  // An edit made meanwhile — the first comment, a setting — was built on the
  // post as it was before, and its PUT would write the old body and type back
  // over the answer. So the debounce holds it, and once the answer is in it
  // is carried onto it: the server's word on the fields it `owned`, the
  // author's on the rest. Then it saves as any edit does.
  const serverWrite = useCallback<ServerWrite>(
    async (write, postOf, owned) => {
      // Not the post the editor is on — an Undo pressed after moving to
      // another one. The pending slot is that other post's, so it is left
      // alone, and only this post's entry takes the answer.
      if (postIdRef.current !== postId) {
        const result = await write()
        qc.setQueryData(postKey(postId), postOf(result))
        return result
      }
      // The platform the write is about, as the author last had it.
      const platformBefore = (
        pendingRef.current ?? qc.getQueryData<Post>(postKey(postId))
      )?.platform_id
      // Held from the start, the save before the write included: an edit
      // made, or a post left, while that save is out must wait too.
      heldRef.current.add(postId)
      let saved: Post | null = null
      try {
        if (!(await flushNow())) return null
        const result = await write()
        saved = postOf(result)
        return result
      } finally {
        heldRef.current.delete(postId)
        settleHeld(saved, owned, platformBefore)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- settleHeld reads refs
    [flushNow, postId, qc],
  )

  // Ends a server write's hold on its post, successful (`saved`) or not.
  //
  // The edit made meanwhile is the post's newest: the pending one if the
  // editor is on the post, or the one set aside when it left. A successful
  // write is carried onto it — the server's word on the fields it `owned`,
  // the author's on the rest — and a failed one leaves it as it was. Then it
  // saves like any edit: through the debounce on the open post, or straight
  // to its own post when the editor has moved on.
  function settleHeld(
    saved: Post | null,
    owned: readonly (keyof Post)[],
    platformBefore: string | undefined,
  ) {
    const open = postIdRef.current === postId
    const stranded = strandedRef.current.get(postId) ?? null
    strandedRef.current.delete(postId)
    // On the post, the pending edit was built on any set-aside one (see
    // `changeDoc`), so it is the newer of the two.
    const edit = (open ? pendingRef.current : null) ?? stranded

    const carry = (from: Post, onto: Post): Post => {
      const rebased: Post = { ...onto }
      for (const key of owned) {
        // A type belongs to its platform: an edit that moved the post to
        // another keeps the type chosen with it, not the write's.
        if (
          key === 'platform_post_type' &&
          onto.platform_id !== platformBefore
        ) {
          continue
        }
        Object.assign(rebased, { [key]: from[key] })
      }
      return rebased
    }

    if (!edit) {
      if (saved) qc.setQueryData(postKey(postId), saved)
      return
    }
    const next = saved ? carry(saved, edit) : edit
    if (open) {
      pendingRef.current = next
      genRef.current += 1
      qc.setQueryData(postKey(postId), next)
      if (timerRef.current === null) void flush()
      return
    }
    // The editor is on another post, so the pending slot is not this one's.
    qc.setQueryData(postKey(postId), next)
    void saveDoc({ id: postId, next }).then(
      (response) => {
        // Back on the post and editing again: that newer edit, built on
        // `next`, is what the entry should show, and it saves itself.
        if (postIdRef.current === postId && pendingRef.current) return
        const landed = withHeldSources(
          response,
          qc.getQueryData<Post>(postKey(postId)),
        )
        qc.setQueryData(postKey(postId), landed)
        return landSavedPost(qc, landed)
      },
      // Toasted by the mutation cache; the server's copy stands.
      () => qc.invalidateQueries({ queryKey: postKey(postId) }),
    )
  }

  // After a refused move, the server's copy, unless an edit made meanwhile is
  // waiting to be saved: the refetch would paint over it.
  function refetchUnlessHeld() {
    const edit = postIdRef.current === postId ? pendingRef.current : null
    if (edit || strandedRef.current.has(postId)) return
    qc.invalidateQueries({ queryKey: postKey(postId) })
  }

  useEffect(
    () =>
      registerPendingSave(postId, async () => {
        await flushNow()
      }),
    [postId, flushNow],
  )

  // Status transitions skip the autosave debounce: they're committed
  // user actions, the server enforces a transition graph, and we want
  // to surface failures (invalid edge, missing platform) immediately.
  // We merge any pending autosave changes into the same PUT so a
  // half-typed title isn't lost when the user clicks "Schedule".
  //
  // The new status is sent but never written to the cache ahead of the
  // response — the badge is what the *server* says the post is. A status is
  // not a field like a title, where showing the typed value early is simply
  // showing what the user did: it is a claim about what the system will now
  // do to the post, and the server can refuse (invalid edge, missing
  // platform, a publisher that won't take it). Every other action here —
  // `schedule`, `cancelScheduled`, `verifyExternal` — already waits for that
  // answer; this one no longer pretends. The caller's `pending` flag is what
  // covers the wait, not a badge that might have to be taken back.
  const transitionStatus = useCallback(
    async (
      next: PostStatus,
      extra?: TransitionExtras,
    ): Promise<TransitionStatusResult> => {
      takeDraft()
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      const base = pendingRef.current ?? qc.getQueryData<Post>(postKey(postId))
      if (!base)
        return { ok: false, error: t('posts.transition.failed.notLoaded') }
      pendingRef.current = null
      setSaving(false)
      // The payload, not a cache entry: `base` already carries the user's
      // typed edits (changeDoc writes them through), so the editor keeps
      // showing their words while only the status waits.
      const requested = structuredClone(base)
      requested.status = next
      if (extra?.published_url !== undefined) {
        requested.published_url = extra.published_url
      }
      genRef.current += 1
      const genAtStart = genRef.current
      transitionRef.current = next
      try {
        const saved = withHeldSources(
          await putPost(postId, postToPayload(requested), takeCatchUp()),
          qc.getQueryData<Post>(postKey(postId)),
        )
        // Gen-guarded like `flush`: an edit made during the round-trip has
        // already written its clone (carrying the requested status, via
        // `transitionRef`) into the cache, and the server's copy must not
        // stomp the user's newer words.
        if (genRef.current === genAtStart) {
          qc.setQueryData(postKey(postId), saved)
        }
        // Unguarded, unlike the cache write: the gen counter is about whose
        // *words* are newer, and a status is not something the user can have
        // typed past. The list must show the status the server just confirmed.
        await landSavedPost(qc, saved)
        return { ok: true, post: saved }
      } catch (err) {
        // The server refused the move, so any edit stamped with the requested
        // status while the answer was in flight must stop asking for it — its
        // flush would otherwise re-send the refused transition as a plain
        // status PUT (and, for `scheduled`, dodge the schedule endpoint's
        // date validation).
        // The cast undoes control-flow narrowing: TS still sees the `= null`
        // above and can't know `changeDoc` may have refilled the ref during
        // the await.
        const pendingEdit = pendingRef.current as Post | null
        if (pendingEdit && pendingEdit.status === next) {
          pendingEdit.status = base.status
        }
        qc.invalidateQueries({ queryKey: postKey(postId) })
        const message =
          err instanceof Error
            ? err.message
            : t('posts.transition.failed.update')
        return { ok: false, error: message, rules: refusedRules(err) }
      } finally {
        transitionRef.current = null
      }
    },
    [postId, qc, t, takeDraft, takeCatchUp],
  )

  // Scheduling goes through the dedicated endpoint so the server validates
  // the date (required, in the future) and routes auto- vs manual-publish
  // via the allowlist. No optimistic status flip: the routed status is the
  // server's decision, so we wait for the response. Pending autosave edits
  // are persisted first — the schedule must capture what the user sees,
  // and the schedule endpoint's body carries only the date.
  //
  // An edit made while the answer is out was built on the post before it, and
  // its PUT would carry the old status back. It is held, like one under a
  // `serverWrite`, and goes on top of the answer.
  const schedule = useCallback(async (): Promise<TransitionStatusResult> => {
    takeDraft()
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    const pending = pendingRef.current
    pendingRef.current = null
    setSaving(false)
    const base = pending ?? qc.getQueryData<Post>(postKey(postId))
    if (!base)
      return { ok: false, error: t('posts.transition.failed.notLoaded') }
    if (!base.scheduled_at)
      return { ok: false, error: t('posts.transition.blockers.date') }
    genRef.current += 1
    heldRef.current.add(postId)
    let landed: Post | null = null
    try {
      if (pending) {
        await putPost(postId, postToPayload(pending), takeCatchUp())
      }
      const result = await schedulePost(postId, base.scheduled_at)
      // Same as `flush`: the schedule endpoint reads the post to validate it,
      // so its copy of the sources is as old as that read.
      const scheduled = withHeldSources(
        result.post,
        qc.getQueryData<Post>(postKey(postId)),
      )
      landed = scheduled
      await landSavedPost(qc, scheduled)
      // The user clicked "Schedule" expecting auto-publish, but the
      // allowlist routed the post to manual publishing. The badge flips
      // silently, so attach a notice explaining what happened.
      if (scheduled.status === 'scheduled_for_manual_publishing') {
        return {
          ok: true,
          post: scheduled,
          notice: t('posts.transition.scheduledManualBody'),
        }
      }
      return { ok: true, post: scheduled }
    } catch (err) {
      refetchUnlessHeld()
      const message =
        err instanceof Error
          ? err.message
          : t('posts.transition.failed.schedule')
      return { ok: false, error: message, rules: refusedRules(err) }
    } finally {
      heldRef.current.delete(postId)
      settleHeld(landed, SCHEDULE_OWNS, base.platform_id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- settleHeld and refetchUnlessHeld read refs
  }, [postId, qc, t, takeDraft, takeCatchUp])

  // Cancellation is asynchronous on the server: it enqueues a Zernio
  // cancel job and the post stays `scheduled` until the worker confirms,
  // then transitions to `target`. We don't optimistically flip the status
  // — the scheduled poll lands the real change. We do drop any pending
  // autosave so a debounced PUT can't race the cancel.
  const cancelScheduled = useCallback(
    async (target: CancelTarget): Promise<TransitionStatusResult> => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      pendingRef.current = null
      setSaving(false)
      genRef.current += 1
      setCancelling(true)
      try {
        await cancelPost(postId, target)
        const fresh = await getPost(postId)
        qc.setQueryData(postKey(postId), fresh)
        await landSavedPost(qc, fresh)
        // Stay `cancelling`: fresh is still `scheduled` and the worker
        // hasn't landed the transition yet. The effect below clears it
        // once the status actually changes.
        return { ok: true, post: fresh }
      } catch (err) {
        setCancelling(false)
        const message =
          err instanceof Error
            ? err.message
            : t('posts.transition.failed.unschedule')
        return { ok: false, error: message }
      }
    },
    [postId, qc, t],
  )

  // Completing a manual publish: the user published by hand and hands us the
  // URL, the server matches it through Zernio and only then marks the post
  // published. No optimistic flip — "did this actually go out?" is precisely
  // the question being asked, so showing `published` before the answer
  // arrives would assert what we're checking.
  const verifyExternal = useCallback(
    async (url: string): Promise<VerifyExternalResult> => {
      takeDraft()
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      const pending = pendingRef.current
      pendingRef.current = null
      setSaving(false)
      genRef.current += 1
      const platformBefore = (pending ?? qc.getQueryData<Post>(postKey(postId)))
        ?.platform_id
      // Held for the same reason as under `schedule`.
      heldRef.current.add(postId)
      let landed: Post | null = null
      try {
        // Persist queued edits first. Verification moves the status
        // server-side, so a debounced PUT landing afterwards would carry the
        // pre-publish status in its payload and quietly undo the publish.
        if (pending) {
          await putPost(postId, postToPayload(pending), takeCatchUp())
        }
        const result = await verifyExternalPost(postId, { url })
        if (!result.found) return { ok: false, reason: 'not_found' }
        // The response carries only the publisher linkage, so the status,
        // published_at and publisher the server just wrote come from a
        // refetch rather than being reconstructed here.
        const fresh = await getPost(postId)
        landed = fresh
        await landSavedPost(qc, fresh)
        return { ok: true, post: fresh }
      } catch (err) {
        refetchUnlessHeld()
        const message =
          err instanceof Error
            ? err.message
            : t('posts.transition.failed.verify')
        return { ok: false, reason: 'error', error: message }
      } finally {
        heldRef.current.delete(postId)
        settleHeld(landed, VERIFY_OWNS, platformBefore)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- settleHeld and refetchUnlessHeld read refs
    [postId, qc, t, takeDraft, takeCatchUp],
  )

  // This hook survives a post switch (arrow-key navigation swaps the route
  // param without unmounting `PostPage`), so per-post state has to be walked
  // back by hand. Left alone, post A's `cancelling` would hold post B's bar
  // in "busy" forever — B being `scheduled` too means the clearing effect
  // below never fires — and A's `saving` would show over B. The pending-edit
  // refs need no reset here: the flush-on-change cleanup at the bottom
  // drains them to A before this runs.
  useEffect(() => {
    setCancelling(false)
    setSaving(false)
  }, [postId])

  // Clear the unscheduling indicator once the post leaves `scheduled` —
  // either the cancel job landed the target status, or it published in the
  // race. Until then the poll keeps the badge on `scheduled`.
  const status = query.data?.status
  useEffect(() => {
    if (cancelling && status !== undefined && status !== 'scheduled') {
      setCancelling(false)
    }
  }, [cancelling, status])

  // Worker-driven flips arrive through the poll, not through any write in
  // this hook — the one path "land every post write" would otherwise miss.
  // Keyed on the two fields a worker can change, so an unschedule the user
  // watched complete doesn't leave the calendar showing `scheduled` for the
  // list's staleTime. Every hook-side write already lands itself; landing
  // again on those changes is an idempotent re-patch of the same row.
  // When it was read travels with it: a copy from the cache, landed on mount,
  // must not carry its message's old count over a sibling's newer one.
  const polled = query.data
  const scheduledAt = polled?.scheduled_at
  useEffect(() => {
    if (polled) void landPolledPost(qc, polled, query.dataUpdatedAt)
  }, [qc, status, scheduledAt]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // The same Set and Map for the hook's life; only their contents change.
    const held = heldRef.current
    const stranded = strandedRef.current
    return () => {
      // Leaving a post whose server write is still out: its edit cannot be
      // sent yet — it holds fields the write is replacing — so it is set
      // aside for that write to carry and save (`serverWrite`).
      if (held.has(postId) && pendingRef.current) {
        if (timerRef.current) clearTimeout(timerRef.current)
        timerRef.current = null
        stranded.set(postId, pendingRef.current)
        pendingRef.current = null
        return
      }
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
        void flush()
      }
    }
  }, [flush, postId])

  return {
    doc: query.data,
    changeDoc,
    transitionStatus,
    verifyExternal,
    schedule,
    cancelScheduled,
    cancelling,
    saving,
    saveNow: flushNow,
    draftRef,
    serverWrite,
    catchUpOnNextSave,
    catchUpQueued,
    loading: awaiting(query),
    error: query.error ?? undefined,
  }
}
