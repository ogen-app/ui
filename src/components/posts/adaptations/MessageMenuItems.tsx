import { useTranslation } from 'react-i18next'
import { LinkBreakIcon, StackIcon } from '@phosphor-icons/react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import type { PieceSummary } from '@/types/posts'
import type { MessageActions } from './useMessageActions'

/**
 * A post's message in a ⋮ menu (CON-639) — the bar's, where it leads, and a
 * section row's: make this post the original (an adaptation only), and
 * unlink it, worded for which side of the message it is on. Adapting to
 * other platforms is the Adapt menu's, the strip's and the section's, not
 * the ⋮'s (4.1-C, CON-674).
 */
export function MessageMenuItems({
  postId,
  piece,
  actions,
}: {
  postId: string
  piece: PieceSummary | null | undefined
  actions: MessageActions
}) {
  const { t } = useTranslation()
  const original = piece?.original_post_id === postId
  return (
    <>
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
