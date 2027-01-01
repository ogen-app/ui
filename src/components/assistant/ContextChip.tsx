import { StackIcon, XIcon } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAsset } from '@/hooks/useContent'
import { postKey } from '@/hooks/usePost'
import { cn } from '@/lib'
import { counted } from '@/lib/intl'
import { cachedListRow } from '@/lib/postCache'
import { getPost } from '@/services/api/posts'
import { chipText } from '@/lib/assistantView'
import { useViewContextStore } from '@/stores/viewContextStore'
import { useWindowWords } from './useWindowWords'
import type { ThreadSubject } from '@/types/assistant'
import { Button } from '@/components/ui/button'

/** The chip's words, and whether its × is still to hand. */
function useContextChip(subject: ThreadSubject) {
  const { t } = useTranslation()
  const location = useViewContextStore((s) => s.location)
  const page = useViewContextStore((s) => s.page)
  const dismissed = useViewContextStore((s) => s.dismissed)
  const dismiss = useViewContextStore((s) => s.dismiss)
  // The open asset by name, once its screen has loaded it (CON-476).
  const focusedAsset = useAsset(
    location.focus?.kind === 'asset' ? location.focus.id : '',
  )
  const words = useWindowWords()
  const message = useMessageChip(subject)
  const text = chipText(
    t,
    subject,
    location,
    page,
    focusedAsset.data?.title,
    page?.window ? words.line(page.window) : null,
  )
  return { text, message, dismissed, dismiss }
}

/** The chip's tag: a grey rounded rectangle, as 8.1-A draws it. */
const CHIP =
  'flex min-w-0 items-center gap-1.5 rounded-sm bg-secondary px-2 py-1 text-xs text-secondary-foreground'

/**
 * What goes with the next message (CON-451): the selection, or the detail
 * screen that is open — in the panel's header, beside "Assistant", for every
 * thread (CON-676). Dismissing it sends that one message with the screen
 * alone; the chip comes back with the next change to the selection.
 */
export function ContextChip({ subject }: { subject: ThreadSubject }) {
  const { t } = useTranslation()
  const { text, message, dismissed, dismiss } = useContextChip(subject)
  // A post's thread on its own post says nothing — unless the post is one of
  // a message's, which the turn reads with it (CON-642): the chip names it,
  // with the stacked layers, and has no ×, since the server reads the message
  // off the post itself.
  if (!text && message)
    return (
      <span className={CHIP}>
        <StackIcon aria-hidden className="size-3.5 shrink-0" />
        <span className="min-w-0 truncate">{message}</span>
      </span>
    )
  if (!text || dismissed) return null
  return (
    <span className={cn(CHIP, 'pr-0.5')}>
      <span className="min-w-0 truncate">{text}</span>
      <Button
        variant="ghost"
        size="xsIcon"
        className="shrink-0"
        onClick={dismiss}
        aria-label={t('assistant.chip.dismiss')}
      >
        <XIcon className="size-3" weight="bold" />
      </Button>
    </span>
  )
}

/**
 * The helper sentence the chip used to carry beside it: teaching, so only on
 * a thread not used yet, and only while the chip has something to say. Over
 * the composer, since the header has no room for a sentence.
 */
export function ContextChipHelper({
  subject,
  firstRun,
}: {
  subject: ThreadSubject
  firstRun: boolean
}) {
  const { t } = useTranslation()
  const { text, dismissed } = useContextChip(subject)
  if (!firstRun || !text || dismissed) return null
  return (
    <p className="truncate px-4 text-xs text-tertiary-foreground">
      {t('assistant.chip.helper')}
    </p>
  )
}

/**
 * "Why we stopped writing briefs · 5 posts": the open post's message, by its
 * original's title — off the cached list, as the post screen's strip finds it
 * — and how many posts it has. Null for a post in no message.
 */
function useMessageChip(subject: ThreadSubject): string | null {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const postId = subject.kind === 'post' ? subject.postId : ''
  // The editor's copy, read as it changes; never fetched from here.
  const { data: post } = useQuery({
    queryKey: postKey(postId),
    queryFn: () => getPost(postId),
    enabled: false,
  })
  const piece = post?.piece
  if (!post || !piece || piece.size < 2) return null
  const title =
    piece.original_post_id === post.id
      ? post.title
      : (cachedListRow(qc, piece.original_post_id)?.title ?? post.title)
  return t('assistant.adaptations.chip', { ...counted(piece.size), title })
}
