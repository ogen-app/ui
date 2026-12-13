import { Link, useParams } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import {
  ArrowLeftIcon,
  FileIcon,
  FilmStripIcon,
  PaperPlaneRightIcon,
} from '@phosphor-icons/react'
import { PageContainer } from '@/components/page-primitives/PageContainer'
import { PageHeader } from '@/components/page-primitives/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useFeedbackItem } from '@/hooks/useFeedback'
import { formatBytes } from '@/lib/assetStatus'
import { formatDate } from '@/lib/intl'
import { ApiError } from '@/services/api/errors'
import type {
  FeedbackAttachment,
  FeedbackDetail,
  FeedbackTimelineEntry,
} from '@/services/api/feedback'
import { useFeedbackStore } from '@/stores/feedbackStore'
import { FEEDBACK_TYPE_ICON, faceOf } from './feedbackLook'
import { FeedbackStatusBadge } from './FeedbackStatusBadge'

const DATE: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }
const DATE_TIME: Intl.DateTimeFormatOptions = {
  dateStyle: 'medium',
  timeStyle: 'short',
}

/**
 * One item (CON-602, board 4B): the tester's own message, their files, and
 * the read-only timeline of status changes and the team's replies. No reply
 * box — to add something they send new feedback, which the footer starts
 * with a `Re: FB-n` line. Opening it marks it seen (the API does).
 */
export function FeedbackItemPage() {
  const { feedbackId } = useParams({
    from: '/_authenticated/feedback/$feedbackId',
  })
  return <ItemScreen key={feedbackId} id={feedbackId} />
}

function ItemScreen({ id }: { id: string }) {
  const { t } = useTranslation()
  const { data: item, isPending, error } = useFeedbackItem(id)

  const back = (
    <Button asChild variant="ghost" size="smIcon">
      <Link to="/feedback" aria-label={t('feedback.item.back')}>
        <ArrowLeftIcon />
      </Link>
    </Button>
  )

  return (
    <PageContainer variant="fullFlex" className="page-content-motion">
      <div className="flex h-0 grow flex-col overflow-y-auto">
        <PageHeader
          back={back}
          title={item ? item.displayId : t('feedback.list.title')}
          actions={item && <SendAbout item={item} />}
        />
        <div className="flex flex-col gap-4 px-3 pb-10 pt-4 lg:px-6">
          {isPending ? (
            <Skeleton className="h-40 w-full max-w-185" />
          ) : error ? (
            <p className="text-sm text-tertiary-foreground">
              {error instanceof ApiError && error.status === 404
                ? t('feedback.item.notFound')
                : t('feedback.list.failed')}
            </p>
          ) : (
            <Item item={item} />
          )}
        </div>
      </div>
    </PageContainer>
  )
}

function SendAbout({ item }: { item: FeedbackDetail }) {
  const { t } = useTranslation()
  return (
    <Button
      size="sm"
      variant="defaultInverted"
      onClick={() =>
        useFeedbackStore.getState().openSheet({
          prefill: t('feedback.item.prefill', { id: item.displayId }),
        })
      }
    >
      <PaperPlaneRightIcon />
      {t('feedback.list.send')}
    </Button>
  )
}

function Item({ item }: { item: FeedbackDetail }) {
  const { t } = useTranslation()
  const TypeIcon = FEEDBACK_TYPE_ICON[item.type]
  const [title, ...rest] = item.message.split('\n')
  const more = rest.join('\n').trim()
  const face = item.rating ? faceOf(item.rating) : null

  return (
    <Card
      title={title}
      capped
      aside={
        <FeedbackStatusBadge status={item.status} label={item.statusLabel} />
      }
    >
      <p className="flex items-center gap-1.5 text-xs text-tertiary-foreground">
        <TypeIcon className="size-4" />
        {t(`feedback.type.${item.type}`)}
        <span aria-hidden>·</span>
        <span>
          <Trans
            i18nKey="feedback.item.sent"
            values={{
              id: item.displayId,
              date: formatDate(item.createdAt, DATE),
            }}
            components={{ id: <span className="font-mono" /> }}
          />
        </span>
      </p>

      {item.mergedInto && (
        <p className="text-sm text-secondary-foreground">
          {t('feedback.item.merged')}
        </p>
      )}

      <ol className="flex flex-col gap-4">
        <li className="flex flex-col gap-1.5 rounded-lg bg-secondary px-3 py-2.5">
          <span className="text-xs font-medium text-secondary-foreground">
            {t('feedback.item.you')} · {formatDate(item.createdAt, DATE_TIME)}
          </span>
          {more && <p className="whitespace-pre-wrap text-sm">{more}</p>}
          {item.details.expected && (
            <p className="whitespace-pre-wrap text-sm text-secondary-foreground">
              {t('feedback.item.expected', { text: item.details.expected })}
            </p>
          )}
          {item.details.impact && (
            <p className="text-sm text-secondary-foreground">
              {t('feedback.item.impact', {
                impact: t(`feedback.sheet.impact.${item.details.impact}`),
              })}
            </p>
          )}
          {face && (
            <p className="text-sm text-secondary-foreground">
              {t('feedback.item.rating', {
                face: t(`feedback.sheet.faces.${face}`),
              })}
            </p>
          )}
          {item.details.quote_ok && (
            <p className="text-xs text-tertiary-foreground">
              {t('feedback.item.quoteOk')}
            </p>
          )}
          {item.attachments.length > 0 && (
            <ul className="mt-1 flex flex-wrap gap-2">
              {item.attachments.map((a) => (
                <AttachmentTile key={a.id} attachment={a} />
              ))}
            </ul>
          )}
        </li>
        {item.timeline.map((entry, i) => (
          <TimelineEntry key={`${entry.at}-${i}`} entry={entry} />
        ))}
      </ol>

      <p className="border-t border-quaternary pt-3 text-xs text-tertiary-foreground">
        {t('feedback.item.footer', { id: item.displayId })}
      </p>
    </Card>
  )
}

function TimelineEntry({ entry }: { entry: FeedbackTimelineEntry }) {
  const { t } = useTranslation()
  const at = formatDate(entry.at, DATE_TIME)
  if (entry.kind === 'status') {
    return (
      <li className="px-3 text-xs text-tertiary-foreground">
        {[
          entry.fromLabel && entry.toLabel
            ? t('feedback.item.statusChange', {
                from: entry.fromLabel,
                to: entry.toLabel,
              })
            : entry.toLabel,
          entry.reasonLabel,
          at,
        ]
          .filter(Boolean)
          .join(' · ')}
      </li>
    )
  }
  return (
    <li className="flex flex-col gap-1.5 rounded-lg border border-quaternary px-3 py-2.5">
      <span className="text-xs font-medium text-secondary-foreground">
        {entry.authorLabel} · {at}
      </span>
      <p className="whitespace-pre-wrap text-sm">{entry.body}</p>
    </li>
  )
}

function AttachmentTile({ attachment }: { attachment: FeedbackAttachment }) {
  const { t } = useTranslation()
  const KindIcon = attachment.kind === 'video' ? FilmStripIcon : FileIcon
  const body = (
    <>
      <span className="flex h-18 items-center justify-center bg-tertiary">
        {attachment.kind === 'image' && attachment.url ? (
          <img src={attachment.url} alt="" className="size-full object-cover" />
        ) : (
          <KindIcon className="size-6 text-tertiary-foreground" />
        )}
      </span>
      <span className="flex flex-col gap-0.5 px-2 py-1.5">
        <span className="truncate text-xs font-medium">{attachment.name}</span>
        <span className="truncate text-xs text-tertiary-foreground">
          {attachment.purged
            ? t('feedback.item.purged')
            : formatBytes(attachment.size)}
        </span>
      </span>
    </>
  )
  const tile =
    'flex w-31 flex-col overflow-hidden rounded-lg border border-quaternary bg-background'
  return (
    <li>
      {attachment.url && !attachment.purged ? (
        <a
          href={attachment.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('feedback.item.openFile', { name: attachment.name })}
          className={`${tile} outline-none hover:border-tertiary-foreground focus-visible:ring-2 focus-visible:ring-ring`}
        >
          {body}
        </a>
      ) : (
        <div className={`${tile} opacity-70`}>{body}</div>
      )}
    </li>
  )
}
