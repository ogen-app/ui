import { useState } from 'react'
import { useMakeOriginal, useUnlinkPost } from '@/hooks/useAdaptations'
import type { Post } from '@/types/posts'
import { AdaptDialog } from './AdaptDialog'
import { LinkPostDialog } from './LinkPostDialog'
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
  const [adapting, setAdapting] = useState(false)
  const [linking, setLinking] = useState(false)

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
      {adapting && post && (
        <AdaptDialog
          // Every Adapt starts from the original, whichever post it is on.
          originalPostId={piece?.original_post_id ?? post.id}
          campaignId={campaignId}
          openPostId={post.id}
          onClose={() => setAdapting(false)}
        />
      )}
      {linking && post && (
        <LinkPostDialog
          post={post}
          campaignId={campaignId}
          onClose={() => setLinking(false)}
        />
      )}
    </>
  )

  return {
    makeOriginal: (id: string) => makeOriginal.mutate(id),
    /** Asks first: the dialog says what unlinking leaves. */
    unlink: (id: string) => setUnlinking(id),
    /** Opens "Adapt to other platforms". */
    adaptMany: () => setAdapting(true),
    /** Opens "Link a post". */
    linkPosts: () => setLinking(true),
    busy: makeOriginal.isPending || unlink.isPending,
    dialogs,
  }
}

export type MessageActions = ReturnType<typeof useMessageActions>
