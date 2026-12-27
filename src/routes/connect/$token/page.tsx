import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useParams, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  ArrowsClockwiseIcon,
  CheckIcon,
  InfoIcon,
  WarningCircleIcon,
  XIcon,
} from '@phosphor-icons/react'
import { AppAuth } from '@/components/layout/AppAuth'
import { SmallHeading } from '@/components/page-primitives/SmallHeading'
import { cn } from '@/lib'
import {
  AccountChip,
  DeadLinkPage,
  Footnote,
  GoButton,
  LinkEyebrow,
  LoadFailedPage,
  LoadingPage,
  NoteFigure,
  StateMark,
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

  const until =
    formatDate(data.expiresAt, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }) ?? ''
  const sender = data.senderName || t('connectLink.someone')

  // Back from a failed sign-in: what went wrong, and usually another go.
  if (errorCode) {
    const failure = failureCopy(t, errorCode, data, platform, until)
    return (
      <AppAuth
        eyebrow={failure.mark}
        title={failure.title}
        subtitle={failure.subtitle}
        form={
          failure.retry ? (
            <div className="flex flex-col gap-3">
              <GoButton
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
        bottomNav={failure.footnote}
      />
    )
  }

  const reconnect =
    data.kind === 'reconnect' ? data.reconnectAccount : undefined

  return (
    <AppAuth
      eyebrow={<LinkEyebrow platform={info} />}
      title={
        reconnect
          ? t('connectLink.landing.reconnectTitle', { account: reconnect.name })
          : t('connectLink.landing.title', {
              platform,
              workspace: data.workspaceName,
            })
      }
      subtitle={
        reconnect
          ? t('connectLink.landing.reconnectSubtitle', {
              sender,
              workspace: data.workspaceName,
              platform,
            })
          : t('connectLink.landing.subtitle', {
              sender,
              workspace: data.workspaceName,
              platform,
            })
      }
      form={
        <div className="flex flex-col gap-6">
          {previewing && (
            <p className="flex gap-2 bg-secondary px-3 py-2.5 text-sm">
              <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{t('connectLink.landing.previewNote')}</span>
            </p>
          )}
          {reconnect && (
            // A reconnect names the account and what waits on it, so they
            // sign in with the right one (board 6B).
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
              <p className="flex gap-2 bg-secondary px-4 py-3 text-sm">
                <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  {t('connectLink.landing.sameAccount', {
                    platform,
                    account: reconnect.name,
                    workspace: data.workspaceName,
                  })}
                </span>
              </p>
            </>
          )}
          {data.note && (
            <NoteFigure
              note={data.note}
              sender={sender}
              caption={t('connectLink.landing.noteBy', {
                sender,
                workspace: data.workspaceName,
              })}
            />
          )}
          {/* A renewal grants nothing new, so only a new connect says what
              the workspace will be able to do (boards 5 and 6B). */}
          {!reconnect && (
            <div className="flex flex-col gap-3">
              <SmallHeading as="h2">
                {t('connectLink.landing.ableTo', {
                  workspace: data.workspaceName,
                })}
              </SmallHeading>
              <ul className="flex flex-col gap-2.5 text-sm">
                <Ability can>{t('connectLink.landing.canPublish')}</Ability>
                <Ability can>{t('connectLink.landing.canMeasure')}</Ability>
                <Ability can={false}>
                  {t('connectLink.landing.noPassword')}
                </Ability>
              </ul>
            </div>
          )}
          <div className="flex flex-col gap-3">
            <GoButton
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

/** One line of what the workspace will — or will never — be able to do. */
function Ability({ can, children }: { can: boolean; children: string }) {
  return (
    <li
      className={cn(
        'flex items-center gap-2.5',
        !can && 'text-secondary-foreground',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'flex size-5 shrink-0 items-center justify-center [&_svg]:size-3.5',
          can ? 'bg-positive/10 text-positive' : 'bg-secondary',
        )}
      >
        {can ? <CheckIcon weight="bold" /> : <XIcon weight="bold" />}
      </span>
      <span>{children}</span>
    </li>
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
  until: string,
): {
  mark: ReactNode
  title: string
  subtitle: string
  retry: boolean
  footnote: string
} {
  const sender = invite.senderName || t('connectLink.someone')
  const account = invite.reconnectAccount?.name ?? platform
  const failed = (
    <StateMark tone="negative">
      <WarningCircleIcon weight="fill" />
    </StateMark>
  )
  switch (code) {
    case 'permission':
    case 'no_targets':
      return {
        mark: failed,
        title: t('connectLink.failure.noPageTitle', { platform }),
        subtitle: t('connectLink.failure.noPageSubtitle', { platform }),
        retry: true,
        // The sender hears of a failure the recipient can fix (CON-621).
        footnote: t('connectLink.failure.stillWorksTold', {
          date: until,
          sender,
        }),
      }
    case 'wrong_account':
      return {
        mark: (
          <StateMark tone="warn">
            <ArrowsClockwiseIcon />
          </StateMark>
        ),
        title: t('connectLink.failure.wrongAccountTitle', { platform }),
        subtitle: t('connectLink.failure.wrongAccountSubtitle', {
          platform,
          account,
        }),
        retry: true,
        footnote: t('connectLink.failure.unchanged', { account }),
      }
    case 'limit_reached':
      return {
        mark: (
          <StateMark tone="neutral">
            <WarningCircleIcon />
          </StateMark>
        ),
        title: t('connectLink.failure.limitTitle'),
        subtitle: t('connectLink.errors.limitReached', {
          workspace: invite.workspaceName,
          sender,
        }),
        retry: false,
        footnote: t('connectLink.closePage'),
      }
    case 'cancelled':
      return {
        mark: failed,
        title: t('connectLink.failure.upstreamTitle', { platform }),
        subtitle: t('connectLink.failure.cancelledSubtitle', { platform }),
        retry: true,
        footnote: t('connectLink.failure.stillWorks', { date: until }),
      }
    default:
      return {
        mark: failed,
        title: t('connectLink.failure.upstreamTitle', { platform }),
        subtitle: t('connectLink.failure.upstreamSubtitle'),
        retry: true,
        footnote: t('connectLink.failure.stillWorks', { date: until }),
      }
  }
}

export default ConnectLinkLandingPage
