import { LockIcon } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/lib/intl'
import { isSubmitted } from '@/lib/postStatusMachine'
import type { PostStatus } from '@/types/posts'

/**
 * The time, as the scheduling line in the quick bar writes it — the two sit
 * on one screen and name the same moment, so they must not word it apart.
 */
const SCHEDULED_AT_FORMAT: Intl.DateTimeFormatOptions = {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
}

/**
 * Why the post below is read-only — said once, for the whole screen (CON-251).
 *
 * Deliberately one line rather than a padlock on every card. The lock is a fact
 * about the post, not about its sources or its media, so repeating it per card
 * would make five statements out of one and still explain none of them. The
 * cards simply stop offering their controls; this is the sentence that says why.
 *
 * The two locked statuses get different sentences because they differ by
 * reversibility rather than by permission. A scheduled post's lock has a way
 * out and has to name it, or the screen reads as broken. A published post's has
 * none, and offering one would be a lie about what editing here would do.
 *
 * A scheduled post also says when (CON-585): the lock lasts until then, and
 * it is the one fact that tells the author whether unscheduling is worth it.
 * Every post type, not only a thread, so no post is the only one that says.
 *
 * Sits between the quick-settings bar and the checks — above everything it
 * describes, and below the status badge that is the reason for it.
 */
export function PostLockNotice({
  status,
  scheduledAt,
}: {
  status: PostStatus
  scheduledAt: string | null
}) {
  const { t } = useTranslation()
  if (!isSubmitted(status)) return null
  const when =
    status === 'scheduled' && scheduledAt
      ? formatDate(scheduledAt, SCHEDULED_AT_FORMAT)
      : null
  return (
    <p
      className="flex items-center gap-2 px-10 text-xs text-secondary-foreground"
      role="status"
    >
      <LockIcon weight="bold" className="size-3.5 shrink-0" />
      <span>
        {status === 'published'
          ? t('posts.locked.published')
          : when
            ? t('posts.locked.scheduledAt', { when })
            : t('posts.locked.scheduled')}
      </span>
    </p>
  )
}
