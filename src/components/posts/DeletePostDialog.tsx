import { useNavigate } from '@tanstack/react-router'
import type { TFunction } from 'i18next'
import { Trans, useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { ModalContainer } from '@/components/ui/modal'
import { formatAnchor } from '@/components/campaigns/calendar/date'
import { formatDate } from '@/lib/intl'
import { useDeletePost } from '@/hooks/usePosts'
import { toast } from '@/stores/toastStore'
import type { Post, PostStatus } from '@/types/posts'

type Props = {
  post: Post
  isOpen: boolean
  onClose: () => void
  /**
   * Where to go once the post is gone. Defaults to the campaign calendar —
   * the post details route would 404 on the deleted id.
   */
  onDeleted?: () => void
}

function formatWhen(iso: string | null): string | null {
  return formatDate(iso, { dateStyle: 'medium', timeStyle: 'short' })
}

/**
 * Status-aware copy. Deleting only ever removes the post from Ogen, but
 * what that means to the user differs per status: a published post keeps
 * living on the social network, a scheduled one loses a pending publish,
 * and a draft is just gone.
 */
function warningFor(t: TFunction, status: PostStatus, when: string | null) {
  switch (status) {
    case 'published':
      return {
        confirmLabel: t('posts.delete.published.confirm'),
        body: (
          <>
            <p>
              <Trans
                t={t}
                i18nKey="posts.delete.published.body"
                components={{ strong: <strong /> }}
              />
            </p>
            <p>{t('posts.delete.published.loses')}</p>
          </>
        ),
      }
    case 'scheduled':
    case 'scheduled_for_manual_publishing':
      return {
        confirmLabel: t('posts.delete.scheduled.confirm'),
        body: (
          <>
            <p>
              {when ? (
                <Trans
                  t={t}
                  i18nKey="posts.delete.scheduled.body"
                  values={{ when }}
                  components={{ strong: <strong /> }}
                />
              ) : (
                <Trans
                  t={t}
                  i18nKey="posts.delete.scheduled.bodyNoDate"
                  components={{ strong: <strong /> }}
                />
              )}
            </p>
            <p>{t('posts.delete.scheduled.sure')}</p>
          </>
        ),
      }
    default:
      return {
        confirmLabel: t('posts.editor.delete'),
        body: <p>{t('posts.delete.body')}</p>,
      }
  }
}

export function DeletePostDialog({ post, isOpen, onClose, onDeleted }: Props) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { mutate: deletePost, isPending: deleting } = useDeletePost(
    post.campaign_id,
  )

  const title = post.title.trim()
  const { confirmLabel, body } = warningFor(
    t,
    post.status,
    formatWhen(post.scheduled_at),
  )

  const handleConfirm = () => {
    deletePost(post.id, {
      onSuccess: () => {
        toast.success(t('posts.delete.done'))
        onClose()
        if (onDeleted) {
          onDeleted()
          return
        }
        // Back to the calendar, on the week the post was going out — the
        // gap it left is the thing the user wants to see, and landing on
        // the current week instead makes a deletion weeks out look like it
        // did nothing. An unscheduled post has no week of its own, so it
        // falls back to today's.
        const scheduled = post.scheduled_at ? new Date(post.scheduled_at) : null
        const anchor =
          scheduled && !isNaN(scheduled.getTime()) ? scheduled : new Date()
        void navigate({
          to: '/campaigns/$campaignId/calendar/$anchor/$view',
          params: {
            campaignId: post.campaign_id,
            anchor: formatAnchor(anchor),
            view: 'week',
          },
        })
      },
      // No onError: `useDeletePost` carries the same wording as
      // `meta.errorTitle`, and the mutation-cache default raises the toast.
    })
  }

  return (
    <ModalContainer
      isOpen={isOpen}
      onClose={deleting ? () => {} : onClose}
      title={
        title
          ? t('posts.delete.title', { title })
          : t('posts.delete.titleUntitled')
      }
      size="small"
      closeOnBackdropClick={!deleting}
      closeOnEscape={!deleting}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 text-sm text-secondary-foreground">
          {body}
        </div>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={deleting}
          >
            {t('posts.delete.keep')}
          </Button>
          <Button
            type="button"
            variant="destructiveInverted"
            onClick={handleConfirm}
            loading={deleting}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}
