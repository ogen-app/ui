import { useState } from 'react'
import { useMakeOriginal, useUnlinkPost } from '@/hooks/useAdaptations'
import type { Post } from '@/types/posts'
import { UnlinkDialog } from './UnlinkDialog'

/**
 * What the post screen can do to its post's message (CON-639), for every
 * place that offers it — the strip, the Overview section and the bar's ⋮ —
 * and the dialogs they share, which the screen renders once (`dialogs`).
 * Actions name the post they act on: a section row acts on its own post.
 */
export function useMessageActions(post: Post | undefined, campaignId: string) {
  const scope = { campaignId, piece: post?.piece, openPostId: post?.id }
  const makeOriginal = useMakeOriginal(scope)
  const unlink = useUnlinkPost(scope)
  const [unlinking, setUnlinking] = useState<string | null>(null)

  const piece = post?.piece
  const dialogs = (
    <>
      {unlinking && piece && (
        <UnlinkDialog
          piece={piece}
          postId={unlinking}
          busy={unlink.isPending}
          onClose={() => setUnlinking(null)}
          onConfirm={() =>
            unlink.mutate(unlinking, { onSettled: () => setUnlinking(null) })
          }
        />
      )}
    </>
  )

  return {
    makeOriginal: (id: string) => makeOriginal.mutate(id),
    /** Asks first: the dialog says what unlinking leaves. */
    unlink: (id: string) => setUnlinking(id),
    busy: makeOriginal.isPending || unlink.isPending,
    dialogs,
  }
}

export type MessageActions = ReturnType<typeof useMessageActions>
