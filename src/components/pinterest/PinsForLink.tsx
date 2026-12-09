import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import {
  CalendarIcon,
  LinkSimpleIcon,
  SparkleIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { formatDate } from '@/lib/intl'
import { normalizeLink, pinterestOptions } from '@/lib/pinterest'
import { cn } from '@/lib'
import type { Post } from '@/types/posts'

/**
 * Pins for this link (CON-591 board 5 B): a card on the post's Overview, under
 * Health, listing the workspace's pins of the same page — several pins with
 * different pictures and titles for one page is how Pinterest is used — with
 * a way to make another, and a way to move this one clear of the rest.
 */
export function PinsForLink({
  doc,
  pins,
  spacedTo,
  onAnother,
  onSpaceOut,
}: {
  doc: Post
  pins: Post[]
  /** Where spacing would put this pin, or `null` when it is clear. */
  spacedTo: string | null
  onAnother?: () => void
  onSpaceOut: (iso: string) => void
}) {
  const { t } = useTranslation()
  if (pins.length < 2) return null
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="flex min-w-0 items-center gap-1.5 text-xs text-tertiary-foreground">
        <LinkSimpleIcon className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate font-mono">
          {normalizeLink(doc.cta_url).replace(/^https?:\/\//, '')}
        </span>
      </p>
      <ul className="flex flex-col divide-y divide-border">
        {pins.map((pin) => (
          <PinRow key={pin.id} pin={pin} current={pin.id === doc.id} />
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        {onAnother && (
          <Button type="button" size="sm" variant="outline" onClick={onAnother}>
            <SparkleIcon />
            <span>{t('pinterest.pins.another')}</span>
          </Button>
        )}
        {spacedTo && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onSpaceOut(spacedTo)}
          >
            <CalendarIcon />
            <span>{t('pinterest.pins.spaceOut')}</span>
          </Button>
        )}
      </div>
    </div>
  )
}

function PinRow({ pin, current }: { pin: Post; current: boolean }) {
  const { t } = useTranslation()
  const when = pin.published_at ?? pin.scheduled_at
  const date = when
    ? formatDate(when, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : t('pinterest.pins.noDate')
  const board = pinterestOptions(pin).board_name || t('pinterest.pins.noBoard')
  const status =
    pin.status === 'published'
      ? {
          label: t('pinterest.pins.status.published'),
          tone: 'positive' as const,
        }
      : pin.status === 'scheduled' ||
          pin.status === 'scheduled_for_manual_publishing'
        ? {
            label: t('pinterest.pins.status.scheduled'),
            tone: 'progress' as const,
          }
        : pin.status === 'planned'
          ? {
              label: t('pinterest.pins.status.planned'),
              tone: 'neutral' as const,
            }
          : pin.status === 'draft' || pin.status === 'ready_for_publish'
            ? {
                label: t('pinterest.pins.status.draft'),
                tone: 'neutral' as const,
              }
            : { label: t('pinterest.pins.status.other'), tone: 'warn' as const }
  const body = (
    <>
      <span className="flex h-12 w-8 shrink-0 items-center justify-center overflow-hidden bg-tertiary">
        {pin.cover_url && (
          <img
            src={pin.cover_url}
            alt=""
            className="size-full object-cover"
            loading="lazy"
          />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('truncate', current && 'font-medium')}>
          {pin.title.trim() || t('posts.editor.untitled')}
        </span>
        <span className="truncate text-xs text-tertiary-foreground">
          {current ? `${t('pinterest.pins.thisPin')} · ` : ''}
          {date} · {board}
        </span>
      </span>
      <StatusBadge
        tone={status.tone}
        label={status.label}
        className="shrink-0"
      />
    </>
  )
  return (
    <li className="py-2 first:pt-0 last:pb-0">
      {current ? (
        <span className="flex items-center gap-3">{body}</span>
      ) : (
        <Link
          to="/campaigns/$campaignId/posts/$postId"
          params={{ campaignId: pin.campaign_id, postId: pin.id }}
          className="flex items-center gap-3 rounded-button outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
        >
          {body}
        </Link>
      )}
    </li>
  )
}
