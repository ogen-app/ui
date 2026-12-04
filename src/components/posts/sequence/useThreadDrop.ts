import { useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { UploadResult } from '@/hooks/usePostAttachments'
import type { MediaPolicy } from '@/lib/postMedia'
import { SEQUENCE_SLUG } from '@/lib/threadSequence'
import type { Post } from '@/types/posts'
import { uploadToPost } from '../uploadToPost'

/** The save that made an automatic post a thread, and how it went. */
type Pin = {
  saved: Promise<boolean>
  state: 'pending' | 'saved' | 'failed'
}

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
 * second drop that already sees `thread` in the cache. A save that failed is
 * tried again by the next indexed drop rather than trusted: until the server's
 * copy comes back, the cache still shows the `thread` it never took. And a pin
 * is dropped the moment the type is anything else, pending or not — the
 * author chose Auto again, so the next indexed drop pins afresh, and a drop
 * still waiting uploads its files without an index rather than onto a post
 * the server will not hold.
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
  const pinned = useRef<Pin | null>(null)

  useEffect(() => {
    if (storedType !== SEQUENCE_SLUG) pinned.current = null
  }, [storedType])

  return useCallback(
    async (files: File[], index: number) => {
      let segmentIndex: number | undefined = index > 0 ? index : undefined
      if (segmentIndex !== undefined) {
        let pin = pinned.current
        if ((storedType !== SEQUENCE_SLUG && !pin) || pin?.state === 'failed') {
          changeDoc((d) => {
            d.platform_post_type = SEQUENCE_SLUG
          })
          const next: Pin = { saved: saveNow(), state: 'pending' }
          void next.saved.then((ok) => {
            next.state = ok ? 'saved' : 'failed'
          })
          pinned.current = pin = next
        }
        if (pin) {
          // Failed: nothing goes up, and the next indexed drop tries again.
          if (!(await pin.saved)) return
          // The type changed while this waited: no post to put the files on.
          if (pinned.current !== pin) segmentIndex = undefined
        } else if (!(await saveNow())) {
          // Thread as the cache has it, perhaps picked by hand a moment ago
          // and still on its way: the upload waits for that save to land
          // (`saveNow` waits on one already in flight too), and goes nowhere
          // if it failed.
          return
        }
      }
      await uploadToPost(t, files, {
        policy,
        room: null,
        upload: (within) => upload(within, segmentIndex),
      })
    },
    [t, storedType, changeDoc, saveNow, policy, upload],
  )
}
