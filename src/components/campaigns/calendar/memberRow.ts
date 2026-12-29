import { useTranslation } from 'react-i18next'
import { formatTitle } from '@/lib'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { usePublishingAccount } from '@/hooks/usePublishingAccount'
import { LIST_ROW_LINK } from '@/hooks/useListKeys'
import { postStatusLabel } from '@/lib/postStatusLabel'
import { hasVisibleProblem } from '@/lib/postValidation'
import { INSET_CURSOR } from '@/components/page-primitives/listCards'
import type { Post } from '@/types/posts'
import { useCalendarSelection } from './calendarSelection'
import { formatPieceTime } from './pieceCopy'

/**
 * Who a calendar row is, for the keys that move within a message (CON-637):
 * `n` / `p` find the next member by `data-post-row`, Space the message by
 * `data-piece-id`. On whichever element is the list row — the link, or the
 * box holding it and its tick.
 */
export function rowData(post: Post) {
  return {
    'data-post-row': post.id,
    ...(post.piece && { 'data-piece-id': post.piece.id }),
  }
}

/**
 * A member's own link, as a list row: with no ticking on the calendar the
 * link is the row, and draws the cursor itself.
 */
export function useRowLink(post: Post) {
  const selection = useCalendarSelection()
  return {
    /** The link is the list row itself — nothing on this calendar ticks. */
    isRow: !selection,
    rowProps: selection ? {} : { ...LIST_ROW_LINK, ...rowData(post) },
    cursor: selection ? undefined : INSET_CURSOR,
    ticked: selection?.ticked.has(post.id) ?? false,
  }
}

/**
 * What a folded or slim line says about its post: the platform, the time and
 * the status — the warning in its place where the post can't publish, by the
 * same rule as the card — and the line's whole accessible name, which says
 * everything the line shows: the account where it tells two posts on one
 * platform apart, and the warning the icon is hidden from a screen reader for.
 */
export function useMemberFacts(
  post: Post,
  {
    showAccount = false,
  }: {
    /** Another member is on the same platform, so the line names its account. */
    showAccount?: boolean
  } = {},
) {
  const { t, i18n } = useTranslation()
  const platform = usePlatformCatalog().resolve(post.platform_id)
  const account = usePublishingAccount(
    post.platform_id,
    post.social_account_id,
    post.social_account,
  )
  const problem = hasVisibleProblem(post, account, platform)
  const time = post.scheduled_at
    ? formatPieceTime(post.scheduled_at, i18n.language)
    : null
  const status = postStatusLabel(t, post.status)
  const title = formatTitle(post.title, t('posts.editor.untitled'))
  const platformName = platform?.name ?? t('posts.noPlatform')
  const named =
    showAccount && account.name
      ? t('calendar.adaptations.platformAccount', {
          platform: platformName,
          account: account.name,
        })
      : platformName
  return {
    /** The platform as the line prints it, with the account when it is shown. */
    platformName: named,
    problem,
    time,
    title,
    label: t('calendar.adaptations.lineLabel', {
      platform: named,
      time: time ?? t('calendar.adaptations.notScheduled'),
      status: problem
        ? t('calendar.adaptations.statusProblem', {
            status,
            problem: t('posts.hasProblem'),
          })
        : status,
      title,
    }),
  }
}
