import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeftIcon,
  ArrowUUpLeftIcon,
  CalendarPlusIcon,
  CalendarXIcon,
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CheckCircleIcon,
  CopyIcon,
  DotsThreeVerticalIcon,
  DownloadSimpleIcon,
  ArrowSquareOutIcon,
  PaperPlaneTiltIcon,
  PencilSimpleIcon,
  TrashIcon,
  WarningCircleIcon,
  XCircleIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { SaveStatus } from '@/components/page-primitives/SaveStatus'
import { PostStatusBadge } from '@/components/posts/PostStatusBadge'
import { PostPublishStatus } from '@/components/posts/PostPublishStatus'
import { usePostsPlace } from '@/hooks/usePostsPlace'
import { usePostNeighbours } from '@/hooks/usePostNavigation'
import type { PostStatusAction } from '@/hooks/usePostStatusActions'
import type { PublishStatus } from '@/hooks/usePublishStatus'
import type { PostStatusBlocker } from '@/lib/postStatusMachine'
import { formatNumber } from '@/lib/intl'
import { cn } from '@/lib'
import type { PostStatus } from '@/types/posts'
import { DeletedFromTelegramTag } from '@/components/telegram/PostTelegram'
import { LanguageTag } from '@/components/language/LanguageTag'
import { untilLabel } from '@/lib/telegramPost'

/**
 * What a published Telegram post can still do in its chat (CON-592): edit
 * its text, open it, delete it within 48 hours — and, while an edit is open,
 * the bar's own Cancel and Update in place of every other move.
 */
export type TelegramBarActions = {
  /** Set when the platform takes live edits and the post is still there. */
  onEdit?: () => void
  /** The post in its chat, when the publish recorded one. */
  openUrl?: string
  /** Opens the delete confirmation; absent once the post is deleted. */
  onDelete?: () => void
  /** The last moment the delete is still possible; absent after it. */
  deleteUntil?: string
  /** Deleted from its chat — the tag, and no more live actions. */
  deleted: boolean
  /** A live edit is open. */
  editing: boolean
  onCancelEdit: () => void
  onUpdate: () => void
  updating: boolean
}

type Props = {
  campaignId: string
  postId: string
  /** The title as typed, so the bar follows the field without a save. */
  title: string
  status: PostStatus
  /** Autosave in flight — the pulsing cloud instead of the checkmark. */
  saving: boolean
  /** Labelled moves, primary last. Empty in terminal states. */
  buttons: PostStatusAction[]
  /** The one step back, if the post can also still move forward. */
  back: PostStatusAction | null
  /**
   * Copy this post into a new draft — offered on a published post only, once
   * per platform it can go to (CON-558).
   */
  duplicate: {
    targets: { key: string; label: string; run: () => void }[]
    running: boolean
  } | null
  /** What happens to the post next (CON-195), or null when nothing will. */
  publishStatus: PublishStatus | null
  /** A transition or a cancellation is in flight. */
  pending: boolean
  /**
   * Called instead of running an action when blockers stand in the way. The
   * button stays live: pressing it opens the tab where the fields are and
   * flashes them, which beats a tooltip explaining a dead control.
   */
  onBlocked: (blockers: PostStatusBlocker[]) => void
  onDownloadMarkdown: () => void
  onDeletePost: () => void
  /** A published Telegram post's live actions; absent everywhere else. */
  telegram?: TelegramBarActions
  /**
   * The post's language and its campaign's (CON-613), for the tag that marks
   * a post written in another one. Either absent, no tag.
   */
  language?: string
  campaignLanguage?: string
  /**
   * The post's message in the ⋮ menu (CON-639), after the status moves:
   * adapt, make the original, unlink.
   */
  messageItems?: ReactNode
}

/**
 * The post's own bar, over the writing column and level with the side
 * column's tabs — the same 48px, so the two make one line across the page.
 *
 * On the left, where you are: back to the posts you came from, which post this
 * is — by its title, since "Posts" said nothing the page did not — and the way
 * to the post before or after it without going back. On the right, what the
 * post can do: its status, when it goes out, the rest of its moves under the
 * ⋮, and last, in the corner, the one move forward at full strength.
 *
 * Not in the bar over the page: that one is the app's (the campaign, Ask
 * Ogen), and a post's commit beside Ask Ogen fought it for the corner. Not at
 * the foot of the page either, where it used to float on its own bar over a
 * fade — the post was the last screen keeping one.
 */
export function PostBar({
  campaignId,
  postId,
  title,
  status,
  saving,
  buttons,
  back,
  duplicate,
  publishStatus,
  pending,
  onBlocked,
  onDownloadMarkdown,
  onDeletePost,
  telegram,
  language,
  campaignLanguage,
  messageItems,
}: Props) {
  const { t } = useTranslation()
  // Primary last — `usePostStatusActions` orders `buttons` so the most
  // prominent move ends the row.
  const primary: PostStatusAction | undefined = buttons[buttons.length - 1]
  const others = [...(back ? [back] : []), ...buttons.slice(0, -1)]
  const blocker = primary?.blockers[0]?.message

  return (
    // pl-4, like the bar over the page: with the back link 30px wide, the
    // arrow sits on the campaign dot's centre and the title starts where the
    // campaign's name does, so the two bars read as one column.
    <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border bg-primary pr-3 pl-4 lg:pr-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <BackToPosts campaignId={campaignId} />
        <PostTitle title={title} />
        <PostStepper campaignId={campaignId} postId={postId} />
        <SaveStatus saving={saving} />
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {telegram?.editing ? (
          <TelegramEditing telegram={telegram} />
        ) : (
          <>
            {telegram?.deleted && <DeletedFromTelegramTag />}
            {publishStatus && (
              <span className="hidden text-sm text-secondary-foreground xl:inline">
                <PostPublishStatus text={publishStatus.full} />
              </span>
            )}
            <LanguageTag
              language={language}
              campaignLanguage={campaignLanguage}
            />
            <PostStatusBadge
              status={status}
              className="text-sm text-primary-foreground"
            />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="smIcon"
                  className="size-8 border-border"
                  aria-label={t('posts.editor.more')}
                >
                  <DotsThreeVerticalIcon weight="bold" className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {telegram && !telegram.deleted && (
                  <TelegramItems telegram={telegram} />
                )}
                {others.map((action) => (
                  <DropdownMenuItem
                    key={action.next}
                    disabled={pending}
                    variant={
                      action.intent === 'destructive'
                        ? 'destructive'
                        : undefined
                    }
                    onSelect={() => runOrReport(action, onBlocked)}
                  >
                    {iconFor(action)}
                    <span>{action.label}</span>
                  </DropdownMenuItem>
                ))}
                {others.length > 0 && <DropdownMenuSeparator />}
                {messageItems && (
                  <>
                    {messageItems}
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem onSelect={onDownloadMarkdown}>
                  <DownloadSimpleIcon />
                  <span>{t('posts.editor.downloadMarkdown')}</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={onDeletePost}>
                  <TrashIcon />
                  <span>{t('posts.editor.delete')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {primary ? (
              <PrimaryAction
                action={primary}
                blocker={blocker}
                pending={pending}
                onBlocked={onBlocked}
              />
            ) : (
              duplicate && <DuplicateMenu duplicate={duplicate} />
            )}
          </>
        )}
      </div>
    </div>
  )
}

/** The live items at the head of the ⋮ menu. */
function TelegramItems({ telegram }: { telegram: TelegramBarActions }) {
  const { t } = useTranslation()
  return (
    <>
      {telegram.onEdit && (
        <DropdownMenuItem onSelect={telegram.onEdit}>
          <PencilSimpleIcon />
          <span className="flex flex-col">
            <span>{t('telegram.live.edit')}</span>
            <span className="text-xs text-tertiary-foreground">
              {t('telegram.live.editSub')}
            </span>
          </span>
        </DropdownMenuItem>
      )}
      {telegram.openUrl && (
        <DropdownMenuItem asChild>
          <a href={telegram.openUrl} target="_blank" rel="noreferrer">
            <ArrowSquareOutIcon />
            <span>{t('telegram.live.open')}</span>
          </a>
        </DropdownMenuItem>
      )}
      {telegram.onDelete && (
        <DropdownMenuItem
          variant="destructive"
          disabled={!telegram.deleteUntil}
          onSelect={telegram.onDelete}
        >
          <TrashIcon />
          <span className="flex flex-col">
            <span>{t('telegram.live.delete')}</span>
            <span className="text-xs text-tertiary-foreground">
              {telegram.deleteUntil
                ? t('telegram.live.deleteSub', {
                    time: untilLabel(telegram.deleteUntil),
                  })
                : t('telegram.live.deleteLate')}
            </span>
          </span>
        </DropdownMenuItem>
      )}
      <DropdownMenuSeparator />
    </>
  )
}

/** The bar while a live edit is open: the badge, Cancel, Update. */
function TelegramEditing({ telegram }: { telegram: TelegramBarActions }) {
  const { t } = useTranslation()
  return (
    <>
      <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-accent/10 px-2.5 text-xs font-medium text-foreground">
        <PencilSimpleIcon className="size-3.5" aria-hidden />
        {t('telegram.live.badge')}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8"
        disabled={telegram.updating}
        onClick={telegram.onCancelEdit}
      >
        {t('telegram.live.cancel')}
      </Button>
      <Button
        type="button"
        variant="defaultInverted"
        size="sm"
        className="h-8"
        loading={telegram.updating}
        onClick={telegram.onUpdate}
      >
        <PaperPlaneTiltIcon />
        <span>{t('telegram.live.update')}</span>
      </Button>
    </>
  )
}

/**
 * "Duplicate into draft", and where to: this platform first, then the
 * campaign's others — each as it is, or split into a thread on the way when
 * it is too long for one post there (CON-558). A menu even with one entry, so
 * the button always says where the copy lands before it is made.
 */
function DuplicateMenu({
  duplicate,
}: {
  duplicate: NonNullable<Props['duplicate']>
}) {
  const { t } = useTranslation()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="defaultInverted"
          size="sm"
          className="h-8"
          disabled={duplicate.running}
          loading={duplicate.running}
        >
          <CopyIcon />
          <span>{t('posts.duplicate.action')}</span>
          <CaretDownIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t('posts.duplicate.action')}</DropdownMenuLabel>
        {duplicate.targets.map((target) => (
          <DropdownMenuItem key={target.key} onSelect={target.run}>
            <span>{target.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The one move forward, filled, and always the last thing in the bar. When
 * something blocks it the button still presses — that opens Settings on the
 * field to fix — and carries the warning mark, with the reason on hover. The
 * mark is drawn in the button's own ink: the orange is too dark to read on
 * the black fill, and an orange button would be white text on orange, which
 * is not legible either.
 */
function PrimaryAction({
  action,
  blocker,
  pending,
  onBlocked,
}: {
  action: PostStatusAction
  blocker: string | undefined
  pending: boolean
  onBlocked: (blockers: PostStatusBlocker[]) => void
}) {
  const button = (
    <Button
      type="button"
      variant={
        action.intent === 'destructive'
          ? 'destructiveInverted'
          : 'defaultInverted'
      }
      size="sm"
      className="h-8"
      disabled={pending}
      loading={action.running}
      aria-disabled={blocker ? true : undefined}
      onClick={() => runOrReport(action, onBlocked)}
    >
      {blocker ? <WarningCircleIcon weight="fill" /> : iconFor(action)}
      <span>{action.label}</span>
    </Button>
  )
  if (!blocker) return button
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-[280px]">
        {blocker}
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * ← back to wherever the user was last reading this campaign's posts — the
 * week or month they had navigated to, or the table.
 *
 * Two branches because that is two different routes, and a `<Link>` gets its
 * param types from a literal `to`. A real anchor rather than `history.back()`,
 * so it middle-clicks like any other link and still goes somewhere when the
 * post was opened from a pasted URL.
 */
function BackToPosts({ campaignId }: { campaignId: string }) {
  const { t } = useTranslation()
  const place = usePostsPlace(campaignId)
  // Drawn like the campaign switcher above it (`CHROME_ROW`): a 3.5 glyph in
  // the tertiary ink, the tertiary fill on hover.
  const className =
    '-mr-2.5 flex h-9 w-[30px] shrink-0 items-center justify-center rounded-button text-tertiary-foreground outline-none transition-colors hover:bg-tertiary hover:text-primary-foreground focus-visible:inset-ring-2 focus-visible:inset-ring-ring'
  const label = t('posts.editor.back')
  const icon = <ArrowLeftIcon className="size-3.5" />
  const link =
    place.view === 'list' ? (
      <Link
        to="/campaigns/$campaignId/list"
        params={{ campaignId }}
        aria-label={label}
        className={className}
      >
        {icon}
      </Link>
    ) : (
      <Link
        to="/campaigns/$campaignId/calendar/$anchor/$view"
        params={{ campaignId, anchor: place.anchor, view: place.view }}
        aria-label={label}
        className={className}
      >
        {icon}
      </Link>
    )
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  )
}

/**
 * Which post this is, cut to one line. The field below is the one to edit it
 * in; this is the name to recognise it by while the field is scrolled away.
 */
function PostTitle({ title }: { title: string }) {
  const { t } = useTranslation()
  const text = title.trim()
  return (
    <span
      className={cn(
        'min-w-0 truncate text-sm font-medium',
        text ? 'text-primary-foreground' : 'text-tertiary-foreground',
      )}
      title={text || undefined}
    >
      {text || t('posts.editor.untitled')}
    </span>
  )
}

/**
 * ‹ 3 of 21 › — the post's place in the campaign's timeline, and the way to
 * either neighbour. The same order as ← and →, which still work.
 */
function PostStepper({
  campaignId,
  postId,
}: {
  campaignId: string
  postId: string
}) {
  const { t } = useTranslation()
  const { previous, next, position, total } = usePostNeighbours(
    campaignId,
    postId,
  )
  if (!position) return null
  return (
    <span className="flex shrink-0 items-center text-sm text-tertiary-foreground">
      <StepLink
        campaignId={campaignId}
        postId={previous?.id}
        label={t('posts.editor.previous')}
      >
        <CaretLeftIcon className="size-3.5" />
      </StepLink>
      <span className="px-0.5 tabular-nums">
        {t('posts.editor.position', {
          position: formatNumber(position),
          total: formatNumber(total),
        })}
      </span>
      <StepLink
        campaignId={campaignId}
        postId={next?.id}
        label={t('posts.editor.next')}
      >
        <CaretRightIcon className="size-3.5" />
      </StepLink>
    </span>
  )
}

function StepLink({
  campaignId,
  postId,
  label,
  children,
}: {
  campaignId: string
  postId: string | undefined
  label: string
  children: ReactNode
}) {
  const className =
    'flex size-6 items-center justify-center rounded-button outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-ring'
  if (!postId)
    return (
      <span aria-hidden className={cn(className, 'opacity-40')}>
        {children}
      </span>
    )
  return (
    <Link
      to="/campaigns/$campaignId/posts/$postId"
      params={{ campaignId, postId }}
      aria-label={label}
      title={label}
      className={cn(
        className,
        'transition-colors hover:bg-tertiary hover:text-primary-foreground',
      )}
    >
      {children}
    </Link>
  )
}

/**
 * An icon per edge, keyed off where the action lands rather than off its
 * label, so a copy change can't silently drop one. Mechanism wins over
 * destination: cancelling a schedule and scheduling both end at a date, and
 * only the direction tells them apart.
 */
function iconFor(action: PostStatusAction): ReactNode {
  if (action.mechanism === 'cancel') return <CalendarXIcon />
  if (action.mechanism === 'schedule') return <CalendarPlusIcon />
  if (action.reverse) return <ArrowUUpLeftIcon />
  switch (action.next) {
    case 'scheduled':
    case 'scheduled_for_manual_publishing':
      return <CalendarPlusIcon />
    case 'published':
      return <CheckCircleIcon />
    case 'ready_for_publish':
      return <PaperPlaneTiltIcon />
    case 'not_published':
    case 'failed':
      return <XCircleIcon />
    case 'draft':
    case 'planned':
      return <ArrowUUpLeftIcon />
  }
}

function runOrReport(
  action: PostStatusAction,
  onBlocked: (blockers: PostStatusBlocker[]) => void,
) {
  if (action.blockers.length > 0) {
    onBlocked(action.blockers)
    return
  }
  void action.run()
}
