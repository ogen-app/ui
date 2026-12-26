import { useEffect, useRef, useState } from 'react'
import { useParams, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { CheckIcon, InfoIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { AppAuth } from '@/components/layout/AppAuth'
import { Button } from '@/components/ui/button'
import {
  AccountChip,
  DeadLinkPage,
  Footnote,
  LinkEyebrow,
  LoadFailedPage,
  LoadingPage,
  NoteFigure,
} from '@/components/connectLink/ConnectLinkParts'
import {
  useConnectInvitePreview,
  useMarkConnectInviteOpened,
  useStartConnectInvite,
} from '@/hooks/usePublicConnect'
import { counted, formatDate } from '@/lib/intl'
import { useNoReferrer } from '@/hooks/useNoReferrer'
import { getPlatformByZernioId } from '@/lib/platformDictionary'
import {
  isLinkUnavailable,
  publicConnectCode,
} from '@/services/api/publicConnect'
import type { PublicConnectInvite } from '@/types/connectInvites'

/**
 * A connect link's page (CON-616): who sent it, from which workspace, what
 * connecting lets them do, and the one button that starts the platform's
 * sign-in. The server's callback brings a failed sign-in back here with
 * `?error=`, and the page says what went wrong and offers to try again.
 *
 * Opened is recorded once the page has rendered, never by the read — chat
 * apps fetch a link to draw its preview — and never for the sender's own
 * look at it (`?preview=1`).
 */
function ConnectLinkLandingPage() {
  const { t } = useTranslation()
  // The token is in the path, and on the picker the session is in the
  // query: no request from here carries either (the Caddyfile covers the
  // document's own load).
  useNoReferrer()
  const { token } = useParams({ from: '/connect/$token/' })
  const { error: errorCode, preview } = useSearch({ from: '/connect/$token/' })
  const previewing = !!preview
  const { data, isPending, error, refetch } = useConnectInvitePreview(token)
  const opened = useMarkConnectInviteOpened()
  const start = useStartConnectInvite()
  const [gone, setGone] = useState(false)
  const marked = useRef(false)

  useEffect(() => {
    if (!data || previewing || marked.current) return
    marked.current = true
    opened.mutate(token)
    // Once per page: the ref holds it through StrictMode's second run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, previewing, token])

  if (gone || isLinkUnavailable(error) || isLinkUnavailable(start.error)) {
    return <DeadLinkPage />
  }
  if (error) return <LoadFailedPage onRetry={() => void refetch()} />
  if (isPending || !data) return <LoadingPage />

  const info = getPlatformByZernioId(data.platform)
  const platform = info?.name ?? data.platform

  const go = () =>
    start.mutate(token, {
      onSuccess: (url) => window.location.assign(url),
      onError: (err) => {
        if (isLinkUnavailable(err)) setGone(true)
      },
    })

  // Back from a failed sign-in: what went wrong, and usually another go.
  if (errorCode) {
    const failure = failureCopy(t, errorCode, data, platform)
    return (
      <AppAuth
        eyebrow={<LinkEyebrow platform={info} />}
        title={failure.title}
        subtitle={failure.subtitle}
        form={
          failure.retry ? (
            <div className="flex flex-col gap-3">
              <StartButton
                label={t('common.tryAgain')}
                pending={start.isPending}
                onClick={go}
                disabled={previewing}
              />
              <StartError
                error={start.error}
                invite={data}
                platform={platform}
              />
            </div>
          ) : null
        }
        bottomNav={t('connectLink.closePage')}
      />
    )
  }

  const reconnect =
    data.kind === 'reconnect' ? data.reconnectAccount : undefined
  const until =
    formatDate(data.expiresAt, { day: 'numeric', month: 'long' }) ?? ''

  return (
    <AppAuth
      eyebrow={<LinkEyebrow platform={info} />}
      title={
        data.kind === 'reconnect'
          ? t('connectLink.landing.reconnectTitle', {
              platform,
              workspace: data.workspaceName,
            })
          : t('connectLink.landing.title', {
              platform,
              workspace: data.workspaceName,
            })
      }
      subtitle={
        data.kind === 'reconnect'
          ? t('connectLink.landing.reconnectSubtitle', {
              sender: data.senderName || t('connectLink.someone'),
              platform,
            })
          : t('connectLink.landing.subtitle', {
              sender: data.senderName || t('connectLink.someone'),
              platform,
            })
      }
      form={
        <div className="flex flex-col gap-5">
          {previewing && (
            <p className="flex gap-2 bg-secondary px-3 py-2.5 text-sm">
              <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{t('connectLink.landing.previewNote')}</span>
            </p>
          )}
          {reconnect && (
            <>
              <AccountChip
                name={reconnect.name}
                avatarUrl={reconnect.avatarUrl}
                platform={info}
                extra={
                  reconnect.waitingPosts > 0
                    ? t('connectLink.landing.waitingPosts', {
                        ...counted(reconnect.waitingPosts),
                      })
                    : undefined
                }
              />
              <p className="flex gap-2 text-sm">
                <WarningCircleIcon
                  className="mt-0.5 size-4 shrink-0 text-warning-ink"
                  aria-hidden
                />
                <span>
                  {t('connectLink.landing.sameAccount', {
                    platform,
                    account: reconnect.name,
                  })}
                </span>
              </p>
            </>
          )}
          {data.note && (
            <NoteFigure
              note={data.note}
              sender={data.senderName || t('connectLink.someone')}
            />
          )}
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">
              {t('connectLink.landing.ableTo', {
                workspace: data.workspaceName,
              })}
            </p>
            <ul className="flex flex-col gap-1.5 text-sm">
              {[
                t('connectLink.landing.canPublish'),
                t('connectLink.landing.canMeasure'),
                t('connectLink.landing.noPassword', { platform }),
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-3">
            <StartButton
              label={t('connectLink.landing.continue', { platform })}
              pending={start.isPending}
              onClick={go}
              disabled={previewing}
            />
            <StartError error={start.error} invite={data} platform={platform} />
            <Footnote>
              {t('connectLink.landing.footnote', { date: until })}
            </Footnote>
          </div>
        </div>
      }
      bottomNav={t('connectLink.landing.notExpecting')}
    />
  )
}

function StartButton({
  label,
  pending,
  disabled,
  onClick,
}: {
  label: string
  pending: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant="defaultInverted"
      className="w-full"
      loading={pending}
      disabled={pending || disabled}
      onClick={onClick}
    >
      {label}
    </Button>
  )
}

/** Why starting the sign-in was refused — anything but the 410, which is its own page. */
function StartError({
  error,
  invite,
  platform,
}: {
  error: Error | null
  invite: PublicConnectInvite
  platform: string
}) {
  const { t } = useTranslation()
  if (!error) return null
  let message: string
  switch (publicConnectCode(error)) {
    case 'limit_reached':
      message = t('connectLink.errors.limitReached', {
        workspace: invite.workspaceName,
        sender: invite.senderName || t('connectLink.someone'),
      })
      break
    case 'sign_in_busy':
      message = t('connectLink.errors.busy')
      break
    case 'rate_limited':
      message = t('connectLink.errors.rateLimited')
      break
    default:
      message = t('connectLink.errors.upstream', { platform })
  }
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  )
}

/**
 * A failed sign-in's code, in words: a title, a line under it, and whether
 * trying again could help. A code this build doesn't know reads as the
 * platform being out of reach — never as the code.
 */
function failureCopy(
  t: TFunction,
  code: string,
  invite: PublicConnectInvite,
  platform: string,
): { title: string; subtitle: string; retry: boolean } {
  const sender = invite.senderName || t('connectLink.someone')
  switch (code) {
    case 'permission':
    case 'no_targets':
      return {
        title: t('connectLink.failure.noPageTitle', { platform }),
        subtitle: t('connectLink.failure.noPageSubtitle', { platform }),
        retry: true,
      }
    case 'wrong_account':
      return {
        title: t('connectLink.failure.wrongAccountTitle', { platform }),
        subtitle: t('connectLink.failure.wrongAccountSubtitle', {
          platform,
          account: invite.reconnectAccount?.name ?? platform,
        }),
        retry: true,
      }
    case 'limit_reached':
      return {
        title: t('connectLink.failure.limitTitle'),
        subtitle: t('connectLink.errors.limitReached', {
          workspace: invite.workspaceName,
          sender,
        }),
        retry: false,
      }
    case 'cancelled':
      return {
        title: t('connectLink.failure.upstreamTitle', { platform }),
        subtitle: t('connectLink.failure.cancelledSubtitle', { platform }),
        retry: true,
      }
    default:
      return {
        title: t('connectLink.failure.upstreamTitle', { platform }),
        subtitle: t('connectLink.failure.upstreamSubtitle'),
        retry: true,
      }
  }
}

export default ConnectLinkLandingPage
