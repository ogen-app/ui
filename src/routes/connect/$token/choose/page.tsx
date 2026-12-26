import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { AppAuth } from '@/components/layout/AppAuth'
import { Button } from '@/components/ui/button'
import {
  DeadLinkPage,
  Footnote,
  LinkEyebrow,
  LoadFailedPage,
  LoadingPage,
} from '@/components/connectLink/ConnectLinkParts'
import { ConnectTargetList } from '@/components/workspace-settings/ConnectTargetList'
import {
  useConnectInviteResult,
  useConnectInvitePreview,
  usePublicPending,
  useSelectPublicPending,
} from '@/hooks/usePublicConnect'
import { useNoReferrer } from '@/hooks/useNoReferrer'
import { getPlatformByZernioId } from '@/lib/platformDictionary'
import { ApiError } from '@/services/api/errors'
import {
  isLinkUnavailable,
  publicConnectCode,
} from '@/services/api/publicConnect'

/**
 * A connect link's picker (CON-616): the sign-in reached more than one page,
 * and the account's owner picks the one the workspace gets. Pages the
 * workspace already has are listed and can't be picked.
 *
 * The choice is a single-use session that lasts fifteen minutes; every way of
 * missing it — expired, spent — is the same 404, and the page offers to start
 * again from the link. A dead link is the 410 page, as everywhere here. Any
 * other failure to read the choice is the network's, and offers to try again
 * rather than to sign in again.
 *
 * A pick whose answer never arrived may still have connected: the session is
 * then spent (404) and the link closed (410) — whether the page learns it
 * from the pick or from a reload's read. So before saying either, it asks how
 * the link's last sign-in ended, and goes to the done page if it connected.
 * Only a definite answer (410, 404) makes the dead or expired page; a failed
 * read of it is the network's, and offers to ask again.
 */
function ConnectLinkChoosePage() {
  const { t } = useTranslation()
  // The token is in the path, and on the picker the session is in the
  // query: no request from here carries either (the Caddyfile covers the
  // document's own load).
  useNoReferrer()
  const navigate = useNavigate()
  const { token } = useParams({ from: '/connect/$token/choose/' })
  const { c: sessionId = '' } = useSearch({ from: '/connect/$token/choose/' })
  const pending = usePublicPending(token, sessionId)
  // For the workspace's name; the page works without it.
  const preview = useConnectInvitePreview(token)
  const select = useSelectPublicPending(token, sessionId)
  const [chosen, setChosen] = useState<string | null>(null)
  /** A pick the server refused as spent (404) or closed (410). */
  const [refused, setRefused] = useState<Lost | null>(null)
  const lost = refused ?? lostBy(pending.error)
  const result = useConnectInviteResult(token, !!lost)
  const connected = !!result.data

  useEffect(() => {
    if (connected) {
      void navigate({
        to: '/connect/$token/done',
        params: { token },
        replace: true,
      })
    }
  }, [connected, navigate, token])

  if (lost) {
    if (result.isPending || connected) return <LoadingPage />
    if (!isDefinite(result.error)) {
      return <LoadFailedPage onRetry={() => void result.refetch()} />
    }
    if (lost === 'dead') return <DeadLinkPage />
  }

  const data = pending.data
  const info = data ? getPlatformByZernioId(data.platform) : undefined
  const platform = info?.name ?? data?.platform ?? ''
  const workspace = preview.data?.workspaceName

  const startAgain = (
    <Link
      to="/connect/$token"
      params={{ token }}
      className="font-medium text-primary-foreground"
    />
  )

  // No session in the address, or one that is spent or out of time.
  if (!sessionId || lost === 'expired') {
    return (
      <AppAuth
        eyebrow={<LinkEyebrow platform={info} />}
        title={t('connectLink.choose.expiredTitle')}
        subtitle={t('connectLink.choose.expiredSubtitle')}
        form={
          <Button asChild variant="defaultInverted" className="w-full">
            <Link to="/connect/$token" params={{ token }}>
              {t('connectLink.choose.startAgainButton')}
            </Link>
          </Button>
        }
        bottomNav={undefined}
      />
    )
  }

  if (pending.isError && !data) {
    return <LoadFailedPage onRetry={() => void pending.refetch()} />
  }
  if (pending.isPending || !data) return <LoadingPage />

  const unavailable = new Map(
    data.options
      .filter((o) => o.alreadyConnected)
      .map((o) => [
        o.id,
        workspace
          ? t('connectLink.choose.alreadyIn', { workspace })
          : t('connectLink.choose.already'),
      ]),
  )
  const pick = data.options.find((o) => o.id === chosen)

  const toDone = () =>
    void navigate({
      to: '/connect/$token/done',
      params: { token },
      replace: true,
    })

  const submit = () => {
    if (!chosen) return
    select.mutate(chosen, {
      onSuccess: toDone,
      onError: (err) => setRefused(lostBy(err)),
    })
  }

  return (
    <AppAuth
      eyebrow={<LinkEyebrow platform={info} />}
      title={t('connectLink.choose.title')}
      subtitle={
        workspace
          ? t('connectLink.choose.subtitle', { platform, workspace })
          : t('connectLink.choose.subtitleNoWorkspace', { platform })
      }
      form={
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <fieldset className="min-w-0" disabled={select.isPending}>
            <legend className="sr-only">
              {t('connectLink.choose.legend', { platform })}
            </legend>
            <ConnectTargetList
              options={data.options}
              platform={info}
              platformName={platform}
              chosen={chosen}
              onChoose={setChosen}
              unavailable={unavailable}
            />
          </fieldset>
          {select.error && (
            <p role="alert" className="text-sm text-destructive">
              {selectError(t, select.error, platform, workspace)}
            </p>
          )}
          <Button
            type="submit"
            variant="defaultInverted"
            className="w-full"
            disabled={!pick || select.isPending}
            loading={select.isPending}
          >
            {pick
              ? t('connectLink.choose.submit', { name: pick.name })
              : t('connectLink.choose.submitNone')}
          </Button>
          <Footnote>
            {data.signedInAs
              ? t('connectLink.choose.signedInAs', {
                  platform,
                  name: data.signedInAs.name,
                })
              : t('connectLink.choose.staysOpen')}
          </Footnote>
        </form>
      }
      bottomNav={
        <Trans
          i18nKey="connectLink.choose.wrongAccount"
          values={{ platform }}
          components={{ start: startAgain }}
        />
      }
    />
  )
}

/** How a pick can be over: the link closed, or its session spent. */
type Lost = 'dead' | 'expired'

/** The 410 or the 404 a read or a pick answers once it is over; else null. */
function lostBy(error: unknown): Lost | null {
  if (isLinkUnavailable(error)) return 'dead'
  if (error instanceof ApiError && error.status === 404) return 'expired'
  return null
}

/** An answer about the result, rather than a failure to get one. */
function isDefinite(error: unknown): boolean {
  return lostBy(error) !== null
}

function selectError(
  t: TFunction,
  error: Error,
  platform: string,
  workspace: string | undefined,
): string {
  switch (publicConnectCode(error)) {
    case 'already_connected':
      return workspace
        ? t('connectLink.choose.alreadyError', { workspace })
        : t('connectLink.choose.alreadyErrorNoWorkspace')
    case 'limit_reached':
      return t('connectLink.choose.limitError')
    case 'invalid_target':
      return t('connectLink.choose.invalidTarget')
    case 'sign_in_busy':
      return t('connectLink.errors.busy')
    default:
      return t('connectLink.errors.upstream', { platform })
  }
}

export default ConnectLinkChoosePage
