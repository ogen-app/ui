import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'

import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ModalContainer } from '@/components/ui/modal'
import {
  describeSkipped,
  handsOverOriginal,
  planClearDate,
  planDelete,
  planMoveToDraft,
  planSchedule,
  planSetDate,
  planSetTime,
  planUnlink,
  type BulkPlan,
  type StatusPlan,
} from '@/lib/bulkPostEdits'
import { counted } from '@/lib/intl'
import { getLocalTimezoneLabel } from '@/lib/postSchedule'
import type { Post } from '@/types/posts'

/**
 * What a selection can be put through. The calendar's bar offers the date
 * edits, the posts list's the status moves (CON-673); both Unlink and Delete.
 */
export type BulkAction =
  | 'date'
  | 'time'
  | 'unschedule'
  | 'schedule'
  | 'moveToDraft'
  | 'unlink'
  | 'delete'

type Props = {
  /** `null` closes the dialog. */
  action: BulkAction | null
  posts: Post[]
  onClose: () => void
  /** The date edits' — required where `date`, `time` or `unschedule` is offered. */
  onApply?: (plan: BulkPlan) => void
  /** Required where `schedule` is offered. */
  onSchedule?: (posts: Post[]) => void
  /** Required where `moveToDraft` is offered. */
  onMoveToDraft?: (posts: Post[]) => void
  onDelete: (posts: Post[]) => void
  onUnlink: (posts: Post[]) => void
  busy?: boolean
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

/**
 * What the action will do, said before it does it: how many posts it reaches
 * and how many it will refuse. The refusals are the point — a bulk action
 * that quietly skips half the selection is indistinguishable from one that
 * worked, so the count is on screen before the user commits.
 */
function planSummary(
  t: TFunction,
  plan: BulkPlan,
  verb: 'moved' | 'unscheduled',
): string {
  const n = plan.changes.length
  const head =
    n > 0
      ? t(`campaigns.bulk.dialog.${verb}`, counted(n))
      : t(
          verb === 'moved'
            ? 'campaigns.bulk.dialog.noneMoved'
            : 'campaigns.bulk.dialog.noneUnscheduled',
        )
  return withSkipped(t, head, plan.skipped)
}

/** The head, then the posts left alone, by why. */
function withSkipped(
  t: TFunction,
  head: string,
  skipped: BulkPlan['skipped'],
): string {
  if (skipped.length === 0) return head
  const reasons = describeSkipped(t, skipped)
  return `${head} ${t('campaigns.bulk.dialog.leftAlone', { reasons })}`
}

/** A status move's summary (CON-673): how many it moves, then what it leaves. */
function statusSummary(
  t: TFunction,
  plan: StatusPlan,
  verb: 'scheduled' | 'movedToDraft',
): string {
  const n = plan.posts.length
  const head =
    n > 0
      ? t(`campaigns.bulk.dialog.${verb}`, counted(n))
      : t(
          verb === 'scheduled'
            ? 'campaigns.bulk.dialog.noneScheduled'
            : 'campaigns.bulk.dialog.noneMovedToDraft',
        )
  return withSkipped(t, head, plan.skipped)
}

export function BulkActionDialog({
  action,
  posts,
  onClose,
  onApply,
  onSchedule,
  onMoveToDraft,
  onDelete,
  onUnlink,
  busy,
}: Props) {
  const { t } = useTranslation()
  const [date, setDate] = useState<string | null>(null)
  const [time, setTime] = useState('')
  const tzLabel = getLocalTimezoneLabel()

  if (!action) return null

  const close = () => {
    setDate(null)
    setTime('')
    onClose()
  }

  const apply = (plan: BulkPlan) => {
    onApply?.(plan)
    close()
  }

  const body = () => {
    switch (action) {
      case 'date': {
        const plan = date ? planSetDate(posts, date.slice(0, 10)) : null
        return (
          <>
            <div className="flex flex-col gap-2">
              <Label asChild>
                <span>{t('campaigns.bulk.dialog.date.field')}</span>
              </Label>
              <DatePicker
                value={date}
                onChange={setDate}
                placeholder={t('campaigns.bulk.dialog.date.placeholder')}
              />
              <p className="text-xs text-tertiary-foreground">
                {t('campaigns.bulk.dialog.date.help')}
              </p>
            </div>
            <Summary text={plan ? planSummary(t, plan, 'moved') : null} />
            <Actions
              confirmLabel={t('campaigns.bulk.changeDate')}
              disabled={!plan || plan.changes.length === 0}
              busy={busy}
              onCancel={close}
              onConfirm={() => plan && apply(plan)}
            />
          </>
        )
      }
      case 'time': {
        const plan = TIME_PATTERN.test(time) ? planSetTime(posts, time) : null
        return (
          <>
            <div className="flex flex-col gap-2">
              <Label asChild>
                <span>
                  {t('campaigns.bulk.dialog.time.field', { zone: tzLabel })}
                </span>
              </Label>
              <Input
                type="time"
                className="w-32"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
              <p className="text-xs text-tertiary-foreground">
                {t('campaigns.bulk.dialog.time.help')}
              </p>
            </div>
            <Summary text={plan ? planSummary(t, plan, 'moved') : null} />
            <Actions
              confirmLabel={t('campaigns.bulk.changeTime')}
              disabled={!plan || plan.changes.length === 0}
              busy={busy}
              onCancel={close}
              onConfirm={() => plan && apply(plan)}
            />
          </>
        )
      }
      case 'unschedule': {
        const plan = planClearDate(posts)
        return (
          <>
            <p className="text-sm text-secondary-foreground">
              {t('campaigns.bulk.dialog.unschedule.body')}
            </p>
            <Summary text={planSummary(t, plan, 'unscheduled')} />
            <Actions
              confirmLabel={t('campaigns.bulk.unschedule')}
              disabled={plan.changes.length === 0}
              busy={busy}
              onCancel={close}
              onConfirm={() => apply(plan)}
            />
          </>
        )
      }
      case 'schedule': {
        const plan = planSchedule(posts)
        return (
          <>
            <p className="text-sm text-secondary-foreground">
              {t('campaigns.bulk.dialog.schedule.body')}
            </p>
            <Summary text={statusSummary(t, plan, 'scheduled')} />
            <Actions
              confirmLabel={t('campaigns.bulk.schedule')}
              disabled={plan.posts.length === 0}
              busy={busy}
              onCancel={close}
              onConfirm={() => {
                onSchedule?.(plan.posts)
                close()
              }}
            />
          </>
        )
      }
      case 'moveToDraft': {
        const plan = planMoveToDraft(posts)
        return (
          <>
            <p className="text-sm text-secondary-foreground">
              {t('campaigns.bulk.dialog.moveToDraft.body')}
            </p>
            <Summary text={statusSummary(t, plan, 'movedToDraft')} />
            <Actions
              confirmLabel={t('campaigns.bulk.moveToDraft')}
              disabled={plan.posts.length === 0}
              busy={busy}
              onCancel={close}
              onConfirm={() => {
                onMoveToDraft?.(plan.posts)
                close()
              }}
            />
          </>
        )
      }
      case 'unlink': {
        const { linked, notLinked, original } = planUnlink(posts)
        return (
          <>
            <p className="text-sm text-secondary-foreground">
              {t('campaigns.bulk.dialog.unlink.body', counted(linked.length))}
            </p>
            <Summary
              text={[
                t('campaigns.bulk.dialog.unlinked', counted(linked.length)),
                notLinked > 0 &&
                  t(
                    'campaigns.bulk.dialog.unlinkNotLinked',
                    counted(notLinked),
                  ),
                original && t('campaigns.bulk.dialog.originalHandOver'),
              ]
                .filter(Boolean)
                .join(' ')}
            />
            <Actions
              confirmLabel={t('campaigns.bulk.unlink')}
              disabled={linked.length === 0}
              busy={busy}
              onCancel={close}
              onConfirm={() => {
                onUnlink(linked)
                close()
              }}
            />
          </>
        )
      }
      case 'delete': {
        const { deletable, blocked } = planDelete(posts)
        return (
          <>
            <p className="text-sm text-secondary-foreground">
              {t('campaigns.bulk.dialog.delete.body')}
            </p>
            <Summary
              text={[
                t('campaigns.bulk.dialog.deleted', counted(deletable.length)),
                blocked > 0 &&
                  t('campaigns.bulk.dialog.deleteBlocked', counted(blocked)),
                handsOverOriginal(deletable) &&
                  t('campaigns.bulk.dialog.deleteHandOver'),
              ]
                .filter(Boolean)
                .join(' ')}
            />
            <Actions
              confirmLabel={t('campaigns.bulk.dialog.delete.confirm')}
              destructive
              disabled={deletable.length === 0}
              busy={busy}
              onCancel={close}
              onConfirm={() => {
                onDelete(deletable)
                close()
              }}
            />
          </>
        )
      }
    }
  }

  return (
    <ModalContainer
      isOpen
      onClose={busy ? () => {} : close}
      title={
        action === 'unlink'
          ? t(
              'campaigns.bulk.dialog.unlink.title',
              counted(planUnlink(posts).linked.length),
            )
          : action === 'schedule' || action === 'moveToDraft'
            ? // The selection, counted: the summary says how many it moves.
              t(`campaigns.bulk.dialog.${action}.title`, counted(posts.length))
            : t(`campaigns.bulk.dialog.${action}.title`)
      }
      size="small"
      closeOnBackdropClick={!busy}
      closeOnEscape={!busy}
    >
      <div className="flex flex-col gap-4">{body()}</div>
    </ModalContainer>
  )
}

function Summary({ text }: { text: string | null }) {
  if (!text) return null
  return <p className="bg-secondary px-4 py-3 text-sm">{text}</p>
}

function Actions({
  confirmLabel,
  onCancel,
  onConfirm,
  disabled,
  busy,
  destructive = false,
}: {
  confirmLabel: string
  onCancel: () => void
  onConfirm: () => void
  disabled?: boolean
  busy?: boolean
  destructive?: boolean
}) {
  const { t } = useTranslation()
  return (
    <div className="flex justify-end gap-2">
      <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
        {t('common.cancel')}
      </Button>
      <Button
        type="button"
        variant={destructive ? 'destructiveInverted' : 'default'}
        onClick={onConfirm}
        disabled={disabled}
        loading={busy}
      >
        {confirmLabel}
      </Button>
    </div>
  )
}
