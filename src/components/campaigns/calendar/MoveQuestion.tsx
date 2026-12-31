import { useEffect } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { ArrowRightIcon, LockIcon } from '@phosphor-icons/react'
import { cn } from '@/lib'
import { ZIndex } from '@/config/zIndex'
import { counted, formatList, formatNumber } from '@/lib/intl'
import { viewerTimeZone } from '@/lib/assetFilter'
import { describeShift, type MoveQuestion } from '@/lib/pieceMove'
import { postStatusLabel } from '@/lib/postStatusLabel'
import { useShiftPiece } from '@/hooks/usePosts'
import { useShortcutHandlers } from '@/hooks/useShortcuts'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { useCalendarMoveStore } from '@/stores/calendarMoveStore'
import { toast } from '@/stores/toastStore'
import { Button } from '@/components/ui/button'
import { ModalContainer } from '@/components/ui/modal'
import { KeyCap } from '@/components/layout/KeyCap'
import { useKeyCap } from '@/components/layout/useKeyCap'
import type { PieceMember } from '@/types/posts'
import type { PlatformCatalog } from '@/hooks/usePlatforms'
import { PlatformMark, PostStatusIcon } from './marks'
import {
  formatPieceDay,
  formatPieceDayAfter,
  formatPieceWhen,
} from './pieceCopy'

/**
 * The calendar's question after an original moved (CON-638): whether its
 * adaptations should move by the same days. A bar over the grid's foot when
 * every dated adaptation can move; a short dialog saying who moves and who
 * stays when some can't. Rendered by the two calendar pages, in the slot the
 * selection bar uses; leaving the page drops the question.
 */
export function MoveQuestionSlot() {
  const question = useCalendarMoveStore((s) => s.question)
  const dismiss = useCalendarMoveStore((s) => s.dismiss)
  // Leaving the calendar — not paging it — drops the question.
  useEffect(() => dismiss, [dismiss])
  if (!question) return null
  return question.plan.stays.length > 0 ? (
    <MoveDialog question={question} />
  ) : (
    <MoveBar question={question} />
  )
}

/**
 * "a day later", "3 days earlier". Exactly one day says no number in every
 * language — Ukrainian's `_one` also covers 21 and 31, which keep theirs.
 */
function offset(t: TFunction, days: number) {
  if (days === 1) return t('calendar.move.laterSingle')
  if (days === -1) return t('calendar.move.earlierSingle')
  return days > 0
    ? t('calendar.move.later', counted(days))
    : t('calendar.move.earlier', counted(-days))
}

/**
 * A dated adaptation's name, as its row and the dialog's sentence say it:
 * the platform, with the account where two rows share one.
 */
function memberName(
  t: TFunction,
  catalog: PlatformCatalog,
  member: PieceMember,
  showAccount: boolean,
): string {
  const platform =
    catalog.resolve(member.platform_id)?.name ?? t('posts.noPlatform')
  const account = showAccount
    ? catalog.account(member.social_account_id)?.display_name
    : undefined
  return account
    ? t('calendar.adaptations.platformAccount', { platform, account })
    : platform
}

/**
 * Whether focus is on the calendar itself, where Enter can answer the bar: a
 * card or line (a list row), the grid, or nothing — and not inside a dialog,
 * which the peek is.
 */
function onTheCalendar(focused: Element | null): boolean {
  if (!focused || focused === document.body) return true
  if (focused.closest('[role="dialog"]')) return false
  return (
    focused.matches('[data-calendar-grid]') ||
    focused.closest('[data-list-row]') !== null
  )
}

/**
 * Moves the adaptations through the server's shift and says what it did,
 * from its answer rather than the prediction. The question stays open — and
 * the landing lines with it — until the moved rows have arrived.
 */
function useMoveAdaptations(question: MoveQuestion) {
  const { t } = useTranslation()
  const shift = useShiftPiece()
  const dismiss = useCalendarMoveStore((s) => s.dismiss)
  const setMoving = useCalendarMoveStore((s) => s.setMoving)
  const move = async () => {
    setMoving(true)
    try {
      const result = await shift.mutateAsync({
        pieceId: question.pieceId,
        campaignId: question.original.campaign_id,
        days: question.days,
        exceptPostId: question.original.id,
        tz: viewerTimeZone(),
        moves: question.plan.moves,
      })
      toast.success(describeShift(t, result))
    } catch {
      // The shared error toast says it (`meta.errorTitle`); the original
      // stays where it was dropped.
    } finally {
      // Only this question: a drag made while the request ran may have asked
      // a new one, which must not go with it (review on #375).
      if (useCalendarMoveStore.getState().question === question) dismiss()
    }
  }
  return { move, moving: shift.isPending }
}

function MoveBar({ question }: { question: MoveQuestion }) {
  const { t, i18n } = useTranslation()
  const cap = useKeyCap()
  const dismiss = useCalendarMoveStore((s) => s.dismiss)
  const { move, moving } = useMoveAdaptations(question)
  const count = question.plan.moves.length
  // Whenever the grid draws one: every landing day on screen has its line,
  // a busy month cell included (CON-672).
  const previewed = useCalendarMoveStore((s) => s.drawn > 0)
  const day = formatPieceDay(question.day.toISOString(), i18n.language)
  const by = offset(t, question.days)
  // Esc means "only this post" and Enter "move them", before the list's Esc
  // clears the ticks and its Enter opens a card. Enter is the bar's only on
  // the calendar itself — a card or line, the grid, or nothing focused — and
  // stays with whatever else has focus: one of the bar's own buttons, the
  // peek's rows, any other control (review on #381). While the shift runs it
  // is still the bar's, and does nothing: a second Enter must not open the
  // card under the cursor before the bar has closed.
  useShortcutHandlers('dialog', {
    'move.dismiss': moving ? undefined : dismiss,
    'move.confirm': () => {
      if (!onTheCalendar(document.activeElement)) return false
      // The store's flag, set as the move starts: a second press can come
      // before the bar has re-rendered with the mutation pending.
      if (!useCalendarMoveStore.getState().moving) void move()
    },
  })
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center"
      style={{ zIndex: ZIndex.pageActionBar }}
    >
      <div
        className={cn(
          'pointer-events-auto flex min-h-12 items-center gap-6 bg-primary px-4 py-2 shadow-lg',
          'motion-safe:animate-in motion-safe:fade-in-0',
        )}
      >
        {/* Announced after the drop, without taking focus from where the
            pointer left it. */}
        <div role="status" aria-live="polite" className="flex flex-col">
          <span className="text-sm font-medium text-foreground">
            {count === 1
              ? t('calendar.move.ask_single', { day, by })
              : t('calendar.move.ask', { ...counted(count), day, by })}
          </span>
          <span className="text-xs text-tertiary-foreground">
            {t('calendar.move.keepsTime')}
            {previewed && <> {t('calendar.move.previewHint')}</>}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="bar"
            onClick={dismiss}
            disabled={moving}
          >
            {t('calendar.move.onlyThis')}
            <KeyCap size="sm">{cap('Escape')}</KeyCap>
          </Button>
          <Button
            variant="defaultInverted"
            size="bar"
            onClick={() => void move()}
            loading={moving}
          >
            {t('calendar.move.moveAll', counted(count))}
            <KeyCap size="sm">{cap('Enter')}</KeyCap>
          </Button>
        </div>
      </div>
    </div>
  )
}

function MoveDialog({ question }: { question: MoveQuestion }) {
  const { t, i18n } = useTranslation()
  const catalog = usePlatformCatalog()
  const dismiss = useCalendarMoveStore((s) => s.dismiss)
  const { move, moving } = useMoveAdaptations(question)
  const { moves, stays } = question.plan
  // Every dated adaptation, in member order.
  const rows = (question.original.piece?.members ?? []).filter(
    (m) => moves.includes(m) || stays.includes(m),
  )
  const onPlatform = new Map<string, number>()
  for (const m of rows) {
    onPlatform.set(m.platform_id, (onPlatform.get(m.platform_id) ?? 0) + 1)
  }
  const showAccount = (m: PieceMember) =>
    (onPlatform.get(m.platform_id) ?? 0) > 1
  return (
    <ModalContainer
      isOpen
      // Esc, × and the backdrop all mean "only the original".
      onClose={moving ? () => {} : dismiss}
      title={t('calendar.move.dialog.title')}
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-secondary-foreground">
          {moveSentence(t, i18n.language, catalog, question, showAccount)}
        </p>
        <ul className="flex flex-col border-t border-border">
          {rows.map((member) => (
            <MoveRow
              key={member.post_id}
              member={member}
              days={question.days}
              stays={stays.includes(member)}
              showAccount={showAccount(member)}
            />
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={dismiss} disabled={moving}>
            {t('calendar.move.dialog.onlyOriginal')}
          </Button>
          <Button
            variant="defaultInverted"
            onClick={() => void move()}
            loading={moving}
            autoFocus
          >
            {t('calendar.move.dialog.move', counted(moves.length))}
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}

/** One dated adaptation: where it is, what it is, and whether it moves. */
function MoveRow({
  member,
  days,
  stays,
  showAccount,
}: {
  member: PieceMember
  days: number
  stays: boolean
  /** Another row is on the same platform, so the account tells them apart. */
  showAccount: boolean
}) {
  const { t, i18n } = useTranslation()
  const catalog = usePlatformCatalog()
  const name = memberName(t, catalog, member, showAccount)
  const when = formatPieceWhen(member.scheduled_at!, i18n.language)
  const status = postStatusLabel(t, member.status)
  const outcome = stays ? t('calendar.move.dialog.stays') : offset(t, days)
  return (
    <li className="flex items-center gap-3 border-b border-border py-3">
      <span className="sr-only">
        {t('calendar.move.dialog.rowLabel', {
          platform: name,
          when,
          status,
          outcome,
        })}
      </span>
      <span aria-hidden className="contents">
        <PlatformMark platformId={member.platform_id} className="size-4" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium text-foreground">
            {name}
          </span>
          <span className="text-xs text-tertiary-foreground">{when}</span>
        </span>
        <span className="flex w-36 shrink-0 items-center gap-1.5 text-sm text-foreground">
          {/* Manual publish is the mockup's orange clock here only; the
              cards keep the app's status colour (CON-672). */}
          <PostStatusIcon
            status={member.status}
            className={cn(
              'size-3.5',
              member.status === 'scheduled_for_manual_publishing' &&
                'text-warning',
            )}
          />
          {status}
        </span>
        <span
          className={cn(
            'flex w-32 shrink-0 items-center justify-end gap-1.5 text-sm',
            stays ? 'text-tertiary-foreground' : 'text-foreground',
          )}
        >
          {stays ? (
            <LockIcon className="size-3.5" />
          ) : (
            <ArrowRightIcon className="size-3.5" />
          )}
          {outcome}
        </span>
      </span>
    </li>
  )
}

/**
 * The dialog's sentence (CON-672): the original's move, said from where it
 * was, then each post that stays, by name and by why — "Facebook is already
 * published and Threads is scheduled, so those two stay where they are;
 * unschedule Threads to move it." Two whole sentences, each one catalogue
 * entry, so no language has to build one from fragments.
 */
function moveSentence(
  t: TFunction,
  locale: string,
  catalog: PlatformCatalog,
  question: MoveQuestion,
  showAccount: (member: PieceMember) => boolean,
): string {
  const lead = t(
    question.fromStatus === 'failed'
      ? 'calendar.move.dialog.leadFailed'
      : 'calendar.move.dialog.lead',
    {
      platform:
        catalog.resolve(question.original.platform_id)?.name ??
        t('posts.noPlatform'),
      from: formatPieceDay(question.from.toISOString(), locale),
      day: formatPieceDayAfter(question.day, question.from, locale),
    },
  )
  const names = (members: PieceMember[]) =>
    formatList(
      members.map((m) => memberName(t, catalog, m, showAccount(m))),
      'conjunction',
      locale,
    )
  const { stays } = question.plan
  const published = stays.filter((m) => m.status === 'published')
  const scheduled = stays.filter((m) => m.status !== 'published')
  const those =
    stays.length === 2
      ? t('calendar.move.dialog.two')
      : formatNumber(stays.length, {}, locale)
  let rest: string
  // Exactly one has its own sentence in every language: Ukrainian's `_one`
  // also serves 21 and 31, which keep their number (review on #381).
  if (scheduled.length === 0) {
    rest =
      published.length === 1
        ? t('calendar.move.dialog.staysPublishedSingle', {
            published: names(published),
          })
        : t('calendar.move.dialog.staysPublished', {
            count: published.length,
            published: names(published),
            those,
          })
  } else if (published.length === 0) {
    rest =
      scheduled.length === 1
        ? t('calendar.move.dialog.staysScheduledSingle', {
            scheduled: names(scheduled),
          })
        : t('calendar.move.dialog.staysScheduled', {
            count: scheduled.length,
            scheduled: names(scheduled),
            those,
          })
  } else {
    rest = t('calendar.move.dialog.staysMixed', {
      count: stays.length,
      those,
      publishedClause: t('calendar.move.dialog.publishedClause', {
        count: published.length,
        names: names(published),
      }),
      scheduledClause: t('calendar.move.dialog.scheduledClause', {
        count: scheduled.length,
        names: names(scheduled),
      }),
      unschedule:
        scheduled.length === 1
          ? t('calendar.move.dialog.unscheduleSingle', {
              names: names(scheduled),
            })
          : t('calendar.move.dialog.unschedule', {
              count: scheduled.length,
              names: names(scheduled),
            }),
    })
  }
  return `${lead} ${rest}`
}
