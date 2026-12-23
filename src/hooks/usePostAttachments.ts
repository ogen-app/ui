import { useCallback, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  attachFromAsset,
  deleteAttachment,
  listAttachments,
  reorderAttachment,
  setAttachmentAltText,
  setAttachmentSegment,
  uploadAttachment,
  uploadVideoAttachment,
} from '@/services/api/attachments'
import {
  attachmentKind,
  type AttachmentListResponse,
  type PostAttachmentWithValidation,
} from '@/types/attachments'
import { awaiting } from '@/lib/fetched'
import { invalidateEntitlements } from '@/hooks/useEntitlements'
import { invalidatePostLists } from '@/lib/postCache'
import { PRESIGN_REFRESH_MS } from '@/lib/presignedUrls'
import { localWriteKey, postAttachmentsKey } from '@/lib/queryKeys'
import { refreshPostAdvice } from '@/lib/postAdvice'

/**
 * What an upload run produced. `ids` are the attachments the server created,
 * in the order the files were sent.
 */
export type UploadResult = {
  uploaded: number
  errors: string[]
  ids: string[]
}

export type PendingUpload = {
  // Local id — the server one doesn't exist until the upload lands.
  key: string
  name: string
  /**
   * `null` when there is no transfer to measure: an image attached from the
   * content bank is copied server-side, so the browser sends one small request
   * and waits.
   */
  percent: number | null
  error?: string
}

/** What attaching needs to know about a content-bank image. */
export type BankImage = { id: string; title: string }

/**
 * What an attach run produced. Failures keep the error itself rather than a
 * sentence: the refusals are typed (a plan limit, a locked post, an
 * image-service code) and wording them takes `t`, which a hook has no business
 * holding for a toast it does not raise.
 */
export type AttachResult = {
  attached: number
  failures: { title: string; error: unknown }[]
}

export function usePostAttachments(postId: string) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [pending, setPending] = useState<PendingUpload[]>([])
  /**
   * Which content-bank image each attachment made in this tab came from,
   * attachment id → asset id. The server keeps no link back (CON-290), and
   * attaching the same image twice makes two attachments, so this is what
   * lets the picker say an image is already on the post. Per session by
   * necessity: a reload forgets it, and the picker offers the image again.
   */
  const [assetOf, setAssetOf] = useState<ReadonlyMap<string, string>>(
    () => new Map(),
  )

  const query = useQuery({
    queryKey: postAttachmentsKey(postId),
    queryFn: () => listAttachments(postId),
    enabled: !!postId,
    refetchInterval: PRESIGN_REFRESH_MS,
    refetchIntervalInBackground: false,
  })

  /** Resolves once the attachment list has refetched. */
  const invalidate = useCallback(() => {
    const refetched = qc.invalidateQueries({
      queryKey: postAttachmentsKey(postId),
    })
    // These bytes are the whole of `media_storage_bytes`: the server's counter
    // is the sum of the workspace's post attachments and nothing else, so an
    // upload here spends the allowance and a removal gives it back (CON-295).
    invalidateEntitlements(qc)
    // The first drawable file is the post's `cover_url` on every list row,
    // and this hook holds only the post's id (CON-247).
    invalidatePostLists(qc)
    return refetched
  }, [qc, postId])

  /**
   * A batch is pending from the moment it is asked for until the list that
   * carries it has refetched — not one file at a time while each is in
   * flight. `pending` is what the card counts against the post type's cap
   * alongside the attachments, so a file still queued, or landed but not yet
   * listed, must already be in it: otherwise a pick made mid-upload sees room
   * that the rest of the batch is about to take.
   */
  const addPending = useCallback((entries: PendingUpload[]) => {
    setPending((p) => [...p, ...entries])
  }, [])
  const dropPending = useCallback((keys: readonly string[]) => {
    if (keys.length === 0) return
    const gone = new Set(keys)
    setPending((p) => p.filter((u) => !gone.has(u.key)))
  }, [])

  /**
   * Uploads sequentially: `CreateAtNextPosition` assigns positions on the
   * server, so parallel uploads would land in arrival order rather than the
   * order the user picked the files in.
   */
  const upload = useCallback(
    async (files: File[], segmentIndex?: number): Promise<UploadResult> => {
      const errors: string[] = []
      const ids: string[] = []
      const stamp = Date.now()
      const keys = files.map((file, i) => `${stamp}-${i}-${file.name}`)
      addPending(
        files.map((file, i) => ({ key: keys[i], name: file.name, percent: 0 })),
      )
      const landed: string[] = []
      for (const [i, file] of files.entries()) {
        const key = keys[i]
        try {
          // Video never passes through the API process — it goes presign →
          // direct PUT → finalize (CON-148). Everything else posts the bytes
          // to the upload endpoint as before.
          const send =
            attachmentKind(file.type) === 'video'
              ? uploadVideoAttachment
              : uploadAttachment
          const created = await send(postId, file, {
            segmentIndex,
            onProgress: (percent) =>
              setPending((p) =>
                p.map((u) => (u.key === key ? { ...u, percent } : u)),
              ),
          })
          ids.push(created.id)
          landed.push(key)
        } catch (err) {
          errors.push(
            err instanceof Error
              ? err.message
              : t('posts.media.uploadFailed', { name: file.name }),
          )
          dropPending([key])
        }
      }
      await invalidate()
      dropPending(landed)
      return { uploaded: ids.length, errors, ids }
    },
    [postId, invalidate, addPending, dropPending, t],
  )

  /**
   * Attaches content-bank images, one request each and in the order given:
   * the server places each at the next position as it lands, so issuing them
   * together would order the post by whichever copy finished first.
   */
  const attachFromAssets = useCallback(
    async (images: BankImage[]): Promise<AttachResult> => {
      const failures: AttachResult['failures'] = []
      let attached = 0
      const stamp = Date.now()
      const keys = images.map((image, i) => `${stamp}-${i}-${image.id}`)
      addPending(
        images.map((image, i) => ({
          key: keys[i],
          name: image.title,
          percent: null,
        })),
      )
      const landed: string[] = []
      for (const [i, image] of images.entries()) {
        const key = keys[i]
        try {
          const created = await attachFromAsset(postId, image.id)
          attached += 1
          landed.push(key)
          setAssetOf((prev) => new Map(prev).set(created.id, image.id))
        } catch (error) {
          failures.push({ title: image.title, error })
          dropPending([key])
        }
      }
      await invalidate()
      dropPending(landed)
      return { attached, failures }
    },
    [postId, invalidate, addPending, dropPending],
  )

  const attachments = query.data?.attachments

  /**
   * The bank images on the post right now, as far as this tab knows. Read off
   * the live list rather than kept as its own set, so removing the attachment
   * offers the image again.
   */
  const attachedAssetIds = useMemo(() => {
    const ids = new Set<string>()
    for (const att of attachments ?? []) {
      const assetId = assetOf.get(att.id)
      if (assetId) ids.add(assetId)
    }
    return ids
  }, [attachments, assetOf])

  /**
   * Marks the writes below as this tab's own, so a broadcast about the
   * same list waits for them rather than refetching mid-flight (CON-345) —
   * a reorder is n requests, and each will announce itself. The last of them
   * to settle refreshes the list, which is what the key promises.
   * Uploads deliberately go without: a file landing is worth showing as soon
   * as the server has it, even while the next one is still in the air.
   */
  const writeKey = useMemo(
    () => localWriteKey(postAttachmentsKey(postId)),
    [postId],
  )

  /**
   * Refreshes only once no other write on the list is still in flight. Two
   * quick moves overlap, and the first to land would otherwise refetch a list
   * that doesn't have the second yet and paint it over the second's
   * optimistic state. TanStack still counts the settling mutation as pending
   * inside `onSettled` — its status flips after the callbacks — so `1` means
   * this one is the last.
   */
  const invalidateAfterLastWrite = useCallback(() => {
    if (qc.isMutating({ mutationKey: writeKey, exact: true }) <= 1) {
      void invalidate()
    }
  }, [qc, writeKey, invalidate])

  const remove = useMutation({
    mutationKey: writeKey,
    // The user's word for it, and for the thing on screen — the API calls
    // this deleting an attachment.
    meta: { errorTitle: t('posts.media.removeFailed') },
    mutationFn: (attachmentId: string) =>
      deleteAttachment(postId, attachmentId),
    // Settled, not success: a broadcast skipped while this was in flight is
    // only caught up by this refresh, and a failed delete owes it too.
    onSettled: invalidateAfterLastWrite,
  })

  /**
   * Applies a whole new order.
   *
   * `post_attachments` has a `UNIQUE (post_id, position)` constraint and the
   * server updates one row at a time with no swap or re-pack, so renumbering
   * into 0..n-1 collides the moment a target position is still held by a
   * sibling — the API answers 500 (23505) and the move is lost.
   *
   * Renumbering into a fresh block above the current maximum sidesteps it:
   * every write lands on a position nobody holds, in any order, with no
   * temporary parking pass. Positions only have to be increasing (the list
   * endpoint sorts by them), never contiguous, and the list is capped at a
   * couple of dozen files, so the drift is harmless.
   *
   * FOLLOW-UP: a transactional bulk-reorder endpoint would make this one
   * atomic request instead of n — see CON-124.
   */
  const reorder = useMutation({
    mutationKey: writeKey,
    // "media" rather than the API's "attachment": this is the drag-and-drop
    // list, and the user is looking at their files.
    meta: { errorTitle: t('posts.media.reorderFailed') },
    mutationFn: async (ordered: PostAttachmentWithValidation[]) => {
      const base = Math.max(-1, ...ordered.map((a) => a.position)) + 1
      for (const [index, att] of ordered.entries()) {
        await reorderAttachment(postId, att.id, base + index)
      }
    },
    onMutate: async (ordered) => {
      await qc.cancelQueries({ queryKey: postAttachmentsKey(postId) })
      const previous = qc.getQueryData<AttachmentListResponse>(
        postAttachmentsKey(postId),
      )
      if (previous) {
        // Mirror the numbering the mutation writes, so a second drag landing
        // before the refetch computes its block from the same base.
        const base = Math.max(-1, ...ordered.map((a) => a.position)) + 1
        qc.setQueryData<AttachmentListResponse>(postAttachmentsKey(postId), {
          ...previous,
          attachments: ordered.map((a, index) => ({
            ...a,
            position: base + index,
          })),
        })
      }
      return { previous }
    },
    // The rollback only; the toast comes from `meta.errorTitle` above.
    onError: (_err, _ordered, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(postAttachmentsKey(postId), ctx.previous)
      }
    },
    onSettled: invalidateAfterLastWrite,
  })

  /**
   * Moves one file onto another message of a thread (CON-284).
   *
   * Optimistic, unlike `remove`: this is the media card's one-click picker, and
   * a thumbnail that stays put until the round-trip lands reads as a click that
   * missed. The rollback is the whole error path — the toast comes from
   * `meta.errorTitle`, as everywhere else here.
   */
  const assignSegment = useMutation({
    mutationKey: writeKey,
    meta: { errorTitle: t('posts.sequence.moveFailed') },
    mutationFn: ({
      attachmentId,
      segmentIndex,
    }: {
      attachmentId: string
      segmentIndex: number | null
    }) => setAttachmentSegment(postId, attachmentId, segmentIndex),
    onMutate: async ({ attachmentId, segmentIndex }) => {
      await qc.cancelQueries({ queryKey: postAttachmentsKey(postId) })
      const previous = qc.getQueryData<AttachmentListResponse>(
        postAttachmentsKey(postId),
      )
      if (previous) {
        qc.setQueryData<AttachmentListResponse>(postAttachmentsKey(postId), {
          ...previous,
          attachments: previous.attachments.map((a) =>
            a.id === attachmentId ? { ...a, segment_index: segmentIndex } : a,
          ),
        })
      }
      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(postAttachmentsKey(postId), ctx.previous)
      }
    },
    onSettled: invalidateAfterLastWrite,
  })

  /**
   * Saves one image's alt text. Optimistic like `assignSegment`: the editor
   * closes on save, and the tile's badge should already say what was written.
   * The optimistic row is marked as written by a person, which is what the
   * server records too — so a generated description never comes back over it.
   */
  const describe = useMutation({
    mutationKey: writeKey,
    meta: { errorTitle: t('posts.media.altText.saveFailed') },
    mutationFn: ({
      attachmentId,
      altText,
    }: {
      attachmentId: string
      altText: string
    }) => setAttachmentAltText(postId, attachmentId, altText),
    onMutate: async ({ attachmentId, altText }) => {
      await qc.cancelQueries({ queryKey: postAttachmentsKey(postId) })
      const previous = qc.getQueryData<AttachmentListResponse>(
        postAttachmentsKey(postId),
      )
      if (previous) {
        qc.setQueryData<AttachmentListResponse>(postAttachmentsKey(postId), {
          ...previous,
          attachments: previous.attachments.map((a) =>
            a.id === attachmentId
              ? {
                  ...a,
                  alt_text: altText.trim(),
                  alt_text_edited_by_user: true,
                }
              : a,
          ),
        })
      }
      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(postAttachmentsKey(postId), ctx.previous)
      }
    },
    // Advice is read off the server's attachments, so it is asked again once
    // the description is stored — the optimistic row alone can race it.
    onSuccess: () => refreshPostAdvice(qc, postId),
    onSettled: invalidateAfterLastWrite,
  })

  return {
    attachments: attachments ?? [],
    /** Post-level rule failures (count cap, image+PDF mix). */
    postValidation: query.data?.platform_validation ?? [],
    loading: awaiting(query),
    error: query.error ?? undefined,
    pending,
    upload,
    attachFromAssets,
    attachedAssetIds,
    remove: remove.mutateAsync,
    removing: remove.isPending,
    reorder: reorder.mutate,
    reordering: reorder.isPending,
    assignSegment: assignSegment.mutate,
    describe: describe.mutateAsync,
  }
}
