import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowUpRightIcon, ClockIcon } from '@phosphor-icons/react'
import { AppAuth } from '@/components/layout/AppAuth'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib'
import type { PlatformInfo } from '@/lib/platformDictionary'

/**
 * The pieces a connect link's public pages share (CON-616). Those pages are
 * for whoever owns a social account, who has no Ogen login and may never have
 * heard of Ogen: they sit on the auth screens' card (`AppAuth`), say who sent
 * the link and why, and never name anyone a dead link was meant for.
 */

/** "Connect request", with the platform's mark — what kind of page this is. */
export function LinkEyebrow({ platform }: { platform?: PlatformInfo }) {
  const { t } = useTranslation()
  const Icon = platform?.icon
  return (
    <>
      {Icon && (
        <Icon
          weight="fill"
          className="size-4 shrink-0"
          style={{ color: platform.color }}
          aria-hidden
        />
      )}
      <span>{t('connectLink.eyebrow')}</span>
    </>
  )
}

/** An account, the way the platform draws it, with a line beside it. */
export function AccountChip({
  name,
  username,
  avatarUrl,
  platform,
  extra,
}: {
  name: string
  username?: string
  avatarUrl?: string
  platform?: PlatformInfo
  /** A line under the name — the posts waiting on a reconnect, in warning ink. */
  extra?: string
}) {
  return (
    <div className="flex items-center gap-3 border border-border bg-primary px-4 py-3">
      <AccountAvatar src={avatarUrl} name={name} platform={platform} />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{name}</p>
        {extra ? (
          <p className="truncate text-xs text-warning-ink">{extra}</p>
        ) : (
          username && (
            <p className="truncate text-xs text-foreground">@{username}</p>
          )
        )}
      </div>
    </div>
  )
}

/** The sender's note, as a quote with their initials beside it. */
export function NoteFigure({
  note,
  sender,
  caption,
}: {
  note: string
  sender: string
  /** Under the note: who wrote it, and from where. */
  caption: string
}) {
  return (
    <figure className="m-0 flex gap-3 bg-secondary px-4 py-3.5">
      <span
        aria-hidden
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-foreground text-mark font-semibold text-primary"
      >
        {initials(sender)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <blockquote className="m-0 text-sm break-words whitespace-pre-line">
          {note}
        </blockquote>
        <figcaption className="text-xs text-tertiary-foreground">
          {caption}
        </figcaption>
      </div>
    </figure>
  )
}

/**
 * The mark above an end state's title (board 7): a tile in the colour of
 * how it ended, with what happened drawn in it.
 */
export function StateMark({
  tone,
  children,
}: {
  tone: 'positive' | 'neutral' | 'negative' | 'warn'
  children: ReactNode
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-9 items-center justify-center [&_svg]:size-5',
        tone === 'positive' && 'bg-positive/10 text-positive',
        tone === 'neutral' && 'bg-secondary text-tertiary-foreground',
        tone === 'negative' && 'bg-destructive/10 text-destructive',
        tone === 'warn' && 'bg-warning/10 text-warning-ink',
      )}
    >
      {children}
    </span>
  )
}

/**
 * A page's one button: full width, black, with the ↗ at its end that says
 * it leaves for the platform (boards 5–7).
 */
export function GoButton({
  label,
  pending,
  disabled,
  onClick,
  type = 'button',
}: {
  label: string
  pending?: boolean
  disabled?: boolean
  onClick?: () => void
  type?: 'button' | 'submit'
}) {
  return (
    <Button
      type={type}
      variant="defaultInverted"
      className="w-full justify-between"
      loading={pending}
      disabled={pending || disabled}
      onClick={onClick}
    >
      <span>{label}</span>
      <ArrowUpRightIcon />
    </Button>
  )
}

/** "Dana Reyes" → "DR"; one name → its first two letters. */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return '?'
}

/**
 * Every link that can't be used, whatever the reason — expired, revoked,
 * used, a workspace that's gone. The server gives them all the same 410 so a
 * token can't be probed, and this page says the same thing back and names no
 * one.
 */
export function DeadLinkPage() {
  const { t } = useTranslation()
  return (
    <AppAuth
      eyebrow={
        <StateMark tone="neutral">
          <ClockIcon />
        </StateMark>
      }
      title={t('connectLink.dead.title')}
      subtitle={t('connectLink.dead.subtitle')}
      form={null}
      bottomNav={t('connectLink.dead.footnote')}
    />
  )
}

/** Anything but the 410 — a network drop, a 500 — says nothing about the link. */
export function LoadFailedPage({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <AppAuth
      title={t('connectLink.loadFailed.title')}
      subtitle={t('connectLink.loadFailed.subtitle')}
      form={
        <Button variant="outline" className="w-full" onClick={onRetry}>
          {t('common.tryAgain')}
        </Button>
      }
      bottomNav={undefined}
    />
  )
}

export function LoadingPage() {
  const { t } = useTranslation()
  return (
    <AppAuth
      title={t('connectLink.loading')}
      form={null}
      bottomNav={undefined}
    />
  )
}

/** A footnote under a page's main button. */
export function Footnote({ children }: { children: ReactNode }) {
  return <p className="text-xs text-tertiary-foreground">{children}</p>
}
