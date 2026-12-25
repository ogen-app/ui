import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AppAuth } from '@/components/layout/AppAuth'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Button } from '@/components/ui/button'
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
  /** A line under the name — the posts waiting on a reconnect. */
  extra?: string
}) {
  return (
    <div className="flex items-center gap-3 bg-secondary px-3 py-2.5">
      <AccountAvatar src={avatarUrl} name={name} platform={platform} />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{name}</p>
        {(extra || username) && (
          <p className="truncate text-xs text-foreground">
            {extra ?? `@${username}`}
          </p>
        )}
      </div>
    </div>
  )
}

/** The sender's note, as a quote with their initials beside it. */
export function NoteFigure({ note, sender }: { note: string; sender: string }) {
  return (
    <figure className="flex gap-3">
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tertiary text-xs font-medium"
      >
        {initials(sender)}
      </span>
      <div className="min-w-0 flex-1">
        <blockquote className="text-sm break-words whitespace-pre-line">
          {note}
        </blockquote>
        <figcaption className="pt-1 text-xs text-tertiary-foreground">
          {sender}
        </figcaption>
      </div>
    </figure>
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
      title={t('connectLink.dead.title')}
      subtitle={t('connectLink.dead.subtitle')}
      form={null}
      bottomNav={t('connectLink.closePage')}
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
