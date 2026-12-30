import { Trans, useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import type { Post } from '@/types/posts'

/**
 * Under an adaptation's title (CON-639): "Adapted from the LinkedIn
 * original", the platform a link to the original. The title itself stays the
 * post's own — an adaptation made by Adapt keeps the original's, so the two
 * read the same anyway.
 */
export function AdaptedFrom({
  post,
  campaignId,
}: {
  post: Post
  campaignId: string
}) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  const piece = post.piece
  if (!piece || piece.is_original) return null
  const original = piece.members.find(
    (m) => m.post_id === piece.original_post_id,
  )
  if (!original) return null
  return (
    <p className="mt-1 text-xs text-tertiary-foreground">
      <Trans
        t={t}
        i18nKey="posts.adaptations.adaptedFrom"
        values={{
          platform:
            catalog.resolve(original.platform_id)?.name ??
            t('posts.noPlatform'),
        }}
        components={{
          link: (
            <Link
              to="/campaigns/$campaignId/posts/$postId"
              params={{ campaignId, postId: original.post_id }}
              className="underline underline-offset-2 hover:text-foreground"
            />
          ),
        }}
      />
    </p>
  )
}
