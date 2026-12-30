import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { ModalContainer } from '@/components/ui/modal'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import type { PieceSummary } from '@/types/posts'
import { heirOf } from './messageRules'

/**
 * Asks before a post is unlinked from its message (CON-639): it stays a
 * post on its own, and — when it is the original of two or more — names
 * the post that becomes the original.
 */
export function UnlinkDialog({
  piece,
  postId,
  busy,
  onConfirm,
  onClose,
}: {
  piece: PieceSummary
  postId: string
  busy: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  const heir = heirOf(piece, postId)
  return (
    <ModalContainer
      isOpen
      onClose={busy ? () => {} : onClose}
      title={t('posts.adaptations.unlink.title')}
      size="small"
      closeOnBackdropClick={!busy}
      closeOnEscape={!busy}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 text-sm text-secondary-foreground">
          <p>{t('posts.adaptations.unlink.body')}</p>
          {heir && (
            <p>
              {t('posts.adaptations.unlink.handover', {
                platform:
                  catalog.resolve(heir.platform_id)?.name ??
                  t('posts.noPlatform'),
              })}
            </p>
          )}
        </div>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={busy}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            variant="defaultInverted"
            onClick={onConfirm}
            loading={busy}
          >
            {t('posts.adaptations.unlink.confirm')}
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}
