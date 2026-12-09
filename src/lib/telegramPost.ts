import type { TFunction } from 'i18next'
import { formatDate, formatNumber } from '@/lib/intl'
import { chatHandle, isGroupChat } from '@/lib/telegramText'
import { ApiError } from '@/services/api/errors'
import type { PublisherAccount } from '@/types/campaigns'
import type { PlatformOptions, Post } from '@/types/posts'

/**
 * The words and small rules Telegram's screens share (CON-592): how a chat is
 * named, how a refused live edit or delete reads, the spoiler a selection
 * becomes, and the options a post keeps for its chat.
 */

/**
 * The line under a chat's name: its `@handle` or "private", and in a group,
 * who members see as the sender.
 */
export function chatSubline(
  account: Pick<PublisherAccount, 'username' | 'chat_type'>,
  t: TFunction,
): string {
  const handle = chatHandle(account.username) ?? t('telegram.private')
  return isGroupChat(account.chat_type)
    ? `${handle} · ${t('telegram.postsAsBot')}`
    : handle
}

/** A chat's name to put in a sentence: display name, else its handle. */
export function chatName(
  account: Pick<PublisherAccount, 'username' | 'display_name'>,
): string {
  return (
    account.display_name ||
    chatHandle(account.username) ||
    account.username ||
    ''
  )
}

/** "Dec 9, 14:30" — when a post can still be deleted until. */
export function untilLabel(iso: string): string {
  return (
    formatDate(iso, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }) ?? ''
  )
}

/** A refused live edit, worded for the notice under the bar. */
export function liveEditErrorMessage(err: unknown, t: TFunction): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case 'live_edit_unchanged':
        return t('telegram.live.unchanged')
      case 'live_edit_empty':
        return t('telegram.live.empty')
      case 'max_content_chars': {
        const limit = Number(err.body?.limit)
        const length = Number(err.body?.length)
        return Number.isFinite(limit) && Number.isFinite(length)
          ? t('telegram.live.tooLong', { over: formatNumber(length - limit) })
          : err.message
      }
      case 'post_changed':
        return t('telegram.live.moved')
      case 'live_edit_failed':
        return t('telegram.live.failed', { reason: err.message })
    }
    return err.message
  }
  return err instanceof Error ? err.message : t('common.somethingWentWrong')
}

/** A refused delete, worded for its toast. */
export function unpublishErrorMessage(err: unknown, t: TFunction): string {
  if (err instanceof ApiError && err.code === 'unpublish_window_passed') {
    return t('telegram.live.windowPassed')
  }
  return t('telegram.live.deleteFailed', {
    reason: err instanceof Error ? err.message : '',
  })
}

/**
 * The selection as a spoiler, its edge spaces kept outside the bars. Line by
 * line: Telegram's formatting never spans a line break, so bars around a
 * selection of two paragraphs would hide neither.
 */
export function wrapSpoiler(text: string): string {
  return text.split('\n').map(wrapLine).join('\n')
}

function wrapLine(line: string): string {
  const lead = /^\s*/.exec(line)?.[0] ?? ''
  const trail = /\s*$/.exec(line)?.[0] ?? ''
  const inner = line.slice(lead.length, line.length - trail.length)
  return inner ? `${lead}||${inner}||${trail}` : line
}

/** Sets one of a post's platform options, or clears it with `undefined`. */
export function setOption<K extends keyof PlatformOptions>(
  d: Post,
  key: K,
  value: PlatformOptions[K] | undefined,
) {
  const next: PlatformOptions = { ...d.platform_options }
  if (value === undefined) delete next[key]
  else next[key] = value
  d.platform_options = next
}

/** Clears the topic, for an account change — topics belong to their chat. */
export function clearTopic(d: Post) {
  if (!d.platform_options) return
  setOption(d, 'message_thread_id', undefined)
  setOption(d, 'message_thread_name', undefined)
}
