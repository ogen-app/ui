import { useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { UploadResult } from '@/hooks/usePostAttachments'
import type { MediaPolicy } from '@/lib/postMedia'
import { SEQUENCE_SLUG } from '@/lib/threadSequence'
import type { Post } from '@/types/posts'
import { uploadToPost } from '../uploadToPost'

/**
 * Files dropped on a post of a thread in the editor (CON-557): uploaded onto
 * that post, through the same checks as the media card's own drop.
 *
 * The server takes a `segment_index` only on a post it already holds as a
 * `thread`, and an automatic post (a draft, its type unset) is a thread only
 * on this screen. So a drop on any post but the first pins the type and saves
 * it before the upload goes: placing a file on post 2 is something only a
 * thread can mean, so it is the author choosing one. A drop on post 1 needs no
 * index at all — none is the root — and pins nothing.
 *
 * The type is on screen the moment it is pinned and on the server only once
 * its save lands, so every indexed drop waits on that one save — including a
 * second drop that already sees `thread` in the cache — and none goes on if it
 * failed (the save's own toast says why). Kept per pin: once the type is
 * something else again, the next indexed drop pins afresh.
 */
export function useThreadDrop({
  storedType,
  changeDoc,
  saveNow,
  policy,
  upload,
}: {
  /** The post's type as the editor holds it — `''` while automatic. */
  storedType: string
  changeDoc: (fn: (post: Post) => void) => void
  /** Writes the pending edit now; `false` when the save failed. */
  saveNow: () => Promise<boolean>
  policy: MediaPolicy
  upload: (files: File[], segmentIndex?: number) => Promise<UploadResult>
}) {
  const { t } = useTranslation()
  const pinned = useRef<{ saved: Promise<boolean>; settled: boolean } | null>(
    null,
  )

  useEffect(() => {
    if (storedType !== SEQUENCE_SLUG && pinned.current?.settled) {
      pinned.current = null
    }
  }, [storedType])

  return useCallback(
    async (files: File[], index: number) => {
      if (index > 0) {
        if (storedType !== SEQUENCE_SLUG && !pinned.current) {
          changeDoc((d) => {
            d.platform_post_type = SEQUENCE_SLUG
          })
          const pin = { saved: saveNow(), settled: false }
          void pin.saved.then(() => {
            pin.settled = true
          })
          pinned.current = pin
        }
        const pin = pinned.current
        if (pin && !(await pin.saved)) {
          if (pinned.current === pin) pinned.current = null
          return
        }
      }
      await uploadToPost(t, files, {
        policy,
        room: null,
        upload: (within) => upload(within, index > 0 ? index : undefined),
      })
    },
    [t, storedType, changeDoc, saveNow, policy, upload],
  )
}
