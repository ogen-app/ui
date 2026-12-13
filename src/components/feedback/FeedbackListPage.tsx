import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { ChatCircleTextIcon, PaperPlaneRightIcon } from '@phosphor-icons/react'
import { PageContainer } from '@/components/page-primitives/PageContainer'
import { PageHeader } from '@/components/page-primitives/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ChipButton } from '@/components/ui/chip'
import { Skeleton } from '@/components/ui/skeleton'
import { useFeedbackList } from '@/hooks/useFeedback'
import { LIST_ROW_LINK, useListKeys } from '@/hooks/useListKeys'
import { cn } from '@/lib'
import { relativeTime } from '@/lib/relativeTime'
import { counted } from '@/lib/intl'
import type { FeedbackState, FeedbackSummary } from '@/services/api/feedback'
import { useFeedbackStore } from '@/stores/feedbackStore'
import { FeedbackStatusBadge } from './FeedbackStatusBadge'
import { FEEDBACK_TYPE_ICON } from './feedbackLook'

const STATES: readonly FeedbackState[] = ['all', 'open', 'closed']

/** The list's clock: the times age while the page stays open. */
function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  return now
}

/**
 * Your feedback (CON-602, board 4A): everything the tester has sent from this
 * workspace, newest activity first, with the team's status in its own words.
 * Read-only: replies are one-way, and a new message is new feedback.
 */
export function FeedbackListPage() {
  const { t } = useTranslation()
  const [state, setState] = useState<FeedbackState>('all')
  const list = useFeedbackList(state)
  const listRef = useRef<HTMLUListElement>(null)
  const now = useMinuteClock()
  useListKeys(listRef, { selectable: false })

  const first = list.data?.pages[0]
  const items = list.data?.pages.flatMap((p) => p.items) ?? []
  const openSheet = () => useFeedbackStore.getState().openSheet()

  return (
    <PageContainer variant="fullFlex" className="page-content-motion">
      <div className="flex h-0 grow flex-col overflow-y-auto">
        <PageHeader
          title={t('feedback.list.title')}
          actions={
            <Button size="sm" variant="defaultInverted" onClick={openSheet}>
              <PaperPlaneRightIcon />
              {t('feedback.list.send')}
            </Button>
          }
        />
        <div className="flex flex-col gap-4 px-3 pb-10 pt-4 lg:px-6">
          <p className="max-w-150 text-sm text-tertiary-foreground">
            {t('feedback.list.intro')}
          </p>
          <Card title={t('feedback.list.cardTitle')} capped>
            {first && first.counts.all > 0 && (
              <div
                role="group"
                aria-label={t('feedback.list.filterLabel')}
                className="flex flex-wrap gap-2"
              >
                {STATES.map((s) => (
                  <ChipButton
                    key={s}
                    pressed={state === s}
                    aria-pressed={state === s}
                    onClick={() => setState(s)}
                  >
                    {t(`feedback.list.filter.${s}`, counted(first.counts[s]))}
                  </ChipButton>
                ))}
              </div>
            )}

            {list.isPending ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : list.isError ? (
              <div className="flex items-center gap-3">
                <p className="text-sm text-negative">
                  {t('feedback.list.failed')}
                </p>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => void list.refetch()}
                >
                  {t('feedback.list.retry')}
                </Button>
              </div>
            ) : items.length === 0 ? (
              first && first.counts.all > 0 ? (
                <p className="text-sm text-tertiary-foreground">
                  {t('feedback.list.emptyFiltered')}
                </p>
              ) : (
                <div className="flex flex-col items-start gap-3 py-4">
                  <p className="text-sm text-tertiary-foreground">
                    {t('feedback.list.empty')}
                  </p>
                  <Button size="sm" variant="outline" onClick={openSheet}>
                    <PaperPlaneRightIcon />
                    {t('feedback.list.send')}
                  </Button>
                </div>
              )
            ) : (
              <ul
                ref={listRef}
                className="-mx-2 flex flex-col divide-y divide-quaternary"
              >
                {items.map((item) => (
                  <li key={item.id}>
                    <Row item={item} now={now} />
                  </li>
                ))}
              </ul>
            )}

            {list.hasNextPage && (
              <div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={list.isFetchingNextPage}
                  onClick={() => void list.fetchNextPage()}
                >
                  {t('feedback.list.more')}
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </PageContainer>
  )
}

function Row({ item, now }: { item: FeedbackSummary; now: number }) {
  const { t, i18n } = useTranslation()
  const TypeIcon = FEEDBACK_TYPE_ICON[item.type]
  // Activity newer than the clock's last tick is "just now", never "in a
  // minute".
  const at = new Date(Math.max(now, Date.parse(item.updatedAt) || 0))

  return (
    <Link
      {...LIST_ROW_LINK}
      to="/feedback/$feedbackId"
      params={{ feedbackId: item.id }}
      className="flex items-center gap-3 rounded-md px-2 py-3 outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        aria-label={item.unread ? t('feedback.list.unread') : undefined}
        className={cn(
          'size-2 shrink-0 rounded-full',
          item.unread ? 'bg-notification' : 'bg-transparent',
        )}
      />
      <div className="flex w-24 shrink-0 flex-col gap-0.5">
        <span className="flex items-center gap-1.5 text-xs text-secondary-foreground">
          <TypeIcon className="size-4" />
          {t(`feedback.type.${item.type}`)}
        </span>
        <span className="font-mono text-xs text-tertiary-foreground">
          {item.displayId}
        </span>
      </div>
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-sm',
          item.unread && 'font-semibold',
        )}
      >
        {item.title}
      </span>
      <FeedbackStatusBadge status={item.status} label={item.statusLabel} />
      <span className="hidden w-28 shrink-0 items-center justify-end gap-3 text-xs text-tertiary-foreground sm:flex">
        {item.replyCount > 0 && (
          <span
            className="flex items-center gap-1"
            aria-label={t('feedback.list.replies', counted(item.replyCount))}
          >
            <ChatCircleTextIcon className="size-3.5" />
            {item.replyCount}
          </span>
        )}
        <span>
          {relativeTime(
            item.updatedAt,
            at,
            i18n.language,
            t('feedback.list.justNow'),
          )}
        </span>
      </span>
    </Link>
  )
}
