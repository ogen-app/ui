import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { TrashIcon } from '@phosphor-icons/react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib'
import { SelectionLine } from '@/components/page-primitives/SelectionLine'
import { BulkActionDialog, type BulkAction } from './BulkActionDialog'
import { describeResult, type BulkPlan } from '@/lib/bulkPostEdits'
import { counted } from '@/lib/intl'
import { toast } from '@/stores/toastStore'
import { ZIndex } from '@/config/zIndex'
import type { Post } from '@/types/posts'

type Shared = {
  /** The selected posts themselves, not their ids — every action reads status. */
  posts: Post[]
  /** Resolves with the number of deletions that failed. */
  onDelete: (posts: Post[]) => Promise<number>
  /** Resolves with the number of posts that couldn't be unlinked (CON-640). */
  onUnlink: (posts: Post[]) => Promise<number>
  busy?: boolean
}

type Props = Shared & {
  onClear: () => void
  /** Resolves with the number of changes that failed, for honest reporting. */
  onApply: (plan: BulkPlan) => Promise<number>
  /**
   * Every post the filter matches is ticked (CON-482): the line says so, as
   * the Ideas and Assets heads do, because that is what the assistant hears.
   */
  allMatching?: boolean
}

type ListProps = Shared & {
  /** Resolves with the number of posts that couldn't be scheduled (CON-673). */
  onSchedule: (posts: Post[]) => Promise<number>
  /** Resolves with the number of posts that couldn't be moved to draft. */
  onMoveToDraft: (posts: Post[]) => Promise<number>
}

/**
 * The dialog behind every action, and the toasts after it. Success is claimed
 * only for what succeeded, and only once it has: the requests fan out and any
 * of them can fail. Failures raise their own error toasts through the
 * mutations, so the count here just stays truthful.
 */
function useBulkDialog({
  posts,
  onApply,
  onSchedule,
  onMoveToDraft,
  onDelete,
  onUnlink,
  busy,
}: Shared & {
  onApply?: (plan: BulkPlan) => Promise<number>
  onSchedule?: (posts: Post[]) => Promise<number>
  onMoveToDraft?: (posts: Post[]) => Promise<number>
}) {
  const { t } = useTranslation()
  const [action, setAction] = useState<BulkAction | null>(null)

  const done = (
    targets: number,
    run: Promise<number> | undefined,
    say: (n: number) => string,
  ) =>
    void run?.then((failed) => {
      const succeeded = targets - failed
      if (succeeded > 0) toast.success(say(succeeded))
    })

  const dialog = (
    <BulkActionDialog
      action={action}
      posts={posts}
      onClose={() => setAction(null)}
      onApply={(plan) =>
        done(plan.changes.length, onApply?.(plan), (n) =>
          describeResult(t, n, plan.skipped),
        )
      }
      onSchedule={(targets) =>
        done(targets.length, onSchedule?.(targets), (n) =>
          t('campaigns.bulk.scheduled', counted(n)),
        )
      }
      onMoveToDraft={(targets) =>
        done(targets.length, onMoveToDraft?.(targets), (n) =>
          t('campaigns.bulk.movedToDraft', counted(n)),
        )
      }
      onDelete={(targets) =>
        done(targets.length, onDelete(targets), (n) =>
          t('campaigns.bulk.deleted', counted(n)),
        )
      }
      onUnlink={(targets) =>
        done(targets.length, onUnlink(targets), (n) =>
          t('campaigns.bulk.unlinked', counted(n)),
        )
      }
      busy={busy}
    />
  )
  return { open: setAction, dialog }
}

/** An action's words. */
const ACTION_LABEL = {
  date: 'campaigns.bulk.changeDate',
  time: 'campaigns.bulk.changeTime',
  unschedule: 'campaigns.bulk.unschedule',
  schedule: 'campaigns.bulk.schedule',
  moveToDraft: 'campaigns.bulk.moveToDraft',
  unlink: 'campaigns.bulk.unlink',
  delete: 'campaigns.bulk.delete',
} as const satisfies Record<BulkAction, string>

/**
 * The actions a bar offers, in its order — Unlink only where some ticked post
 * is an original or an adaptation.
 */
function offered(
  actions: readonly BulkAction[],
  posts: readonly Post[],
): BulkAction[] {
  const linked = posts.some((p) => p.piece)
  return actions.filter((a) => a !== 'unlink' || linked)
}

/** The calendar's set (CON-486). */
const CALENDAR_ACTIONS: readonly BulkAction[] = [
  'date',
  'time',
  'unschedule',
  'unlink',
  'delete',
]

/** The posts list's set, as 6.1-C draws it (CON-673). */
const LIST_ACTIONS: readonly BulkAction[] = [
  'schedule',
  'moveToDraft',
  'unlink',
  'delete',
]

/**
 * A campaign's ticked posts in a `SelectionLine`: how many, the way out, and
 * what can be done to them (`actions`, the caller's set) — each a button of
 * its own rather than a menu of menus, the way the other lists offer theirs.
 * Each is plain text but Delete, which is red in its icon; the dialog behind
 * every one of them says what will happen before it does.
 */
export function PostSelectionLine({
  actions,
  onClear,
  allMatching = false,
  ...run
}: Props & { actions: readonly BulkAction[] }) {
  const { t } = useTranslation()
  const { open, dialog } = useBulkDialog(run)
  const { posts, busy = false } = run

  return (
    <>
      <SelectionLine
        status={
          allMatching
            ? t('campaigns.bulk.allMatching', counted(posts.length))
            : t('campaigns.bulk.selected', counted(posts.length))
        }
        clear={{
          label: t('campaigns.bulk.clear'),
          onClick: onClear,
          disabled: busy,
        }}
      >
        {offered(actions, posts).map((id) => (
          <Button
            key={id}
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => open(id)}
          >
            {id === 'delete' && <TrashIcon className="text-destructive" />}
            <span>{t(ACTION_LABEL[id])}</span>
          </Button>
        ))}
      </SelectionLine>
      {dialog}
    </>
  )
}

/**
 * The bar a selection floats in, over the foot of what it was ticked on:
 * where `align` says, a card's surface lifted by its shadow.
 */
function FloatingBar({
  align,
  children,
}: {
  align: 'center' | 'start'
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-x-0 bottom-4 flex',
        align === 'center' ? 'justify-center' : 'justify-start',
      )}
      style={{ zIndex: ZIndex.pageActionBar }}
    >
      <div className="pointer-events-auto flex h-12 items-center bg-primary px-4 shadow-lg">
        {children}
      </div>
    </div>
  )
}

/**
 * The selection line on the calendar, floated over the grid's foot (CON-486):
 * the calendar has no list head — its header is the week's navigation and its
 * search, which a selection is no reason to take away — so the line comes to
 * rest where the ticked cards are.
 */
export function CalendarSelectionBar(props: Props) {
  return (
    <FloatingBar align="center">
      <PostSelectionLine {...props} actions={CALENDAR_ACTIONS} />
    </FloatingBar>
  )
}

/**
 * A campaign's ticked posts on its posts list (CON-673, 6.1-C): a bar floated
 * under the table's foot, on its left edge, while the filter line stays —
 * how many, a rule, then Schedule, Move to draft, Unlink and Delete, plain
 * text all four. There is no Clear: Esc clears, as does unticking.
 */
export function PostsListSelectionBar(props: ListProps) {
  const { t } = useTranslation()
  const { open, dialog } = useBulkDialog(props)
  const { posts, busy = false } = props
  return (
    <>
      <FloatingBar align="start">
        <span
          role="status"
          aria-live="polite"
          className="shrink-0 text-sm font-medium whitespace-nowrap tabular-nums"
        >
          {t('campaigns.bulk.selected', counted(posts.length))}
        </span>
        <span aria-hidden className="mx-3 h-5 w-px shrink-0 bg-border" />
        <div className="flex items-center gap-1">
          {offered(LIST_ACTIONS, posts).map((id) => (
            <Button
              key={id}
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => open(id)}
            >
              {t(ACTION_LABEL[id])}
            </Button>
          ))}
        </div>
      </FloatingBar>
      {dialog}
    </>
  )
}
