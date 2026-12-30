import { useTranslation } from 'react-i18next'
import { LinkBreakIcon, StackIcon } from '@phosphor-icons/react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import type { PieceSummary } from '@/types/posts'
import type { MessageActions } from './useMessageActions'

/**
 * A post's message in a ⋮ menu (CON-639) — the bar's and a section row's:
 * adapt to other platforms, make this post the original (an adaptation
 * only), and unlink it, worded for which side of the message it is on.
 */
export function MessageMenuItems({
  postId,
  piece,
  actions,
  onAdaptMany,
}: {
  postId: string
  piece: PieceSummary | null | undefined
  actions: MessageActions
  /** Opens the several-platforms dialog; absent where it isn't offered. */
  onAdaptMany?: () => void
}) {
  const { t } = useTranslation()
  const original = piece?.original_post_id === postId
  return (
    <>
      {onAdaptMany && (
        <DropdownMenuItem onSelect={onAdaptMany}>
          <StackIcon />
          <span>{t('posts.adaptations.menu.adaptMany')}</span>
        </DropdownMenuItem>
      )}
      {piece && !original && (
        <DropdownMenuItem
          disabled={actions.busy}
          onSelect={() => actions.makeOriginal(postId)}
        >
          <StackIcon />
          <span>{t('posts.adaptations.menu.makeOriginal')}</span>
        </DropdownMenuItem>
      )}
      {piece && (
        <DropdownMenuItem
          disabled={actions.busy}
          onSelect={() => actions.unlink(postId)}
        >
          <LinkBreakIcon />
          <span>
            {t(
              original
                ? 'posts.adaptations.menu.unlinkOriginal'
                : 'posts.adaptations.menu.unlinkAdaptation',
            )}
          </span>
        </DropdownMenuItem>
      )}
    </>
  )
}
