import { useParams } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { CheckIcon } from '@phosphor-icons/react'
import { AppAuth } from '@/components/layout/AppAuth'
import {
  AccountChip,
  DeadLinkPage,
  LoadFailedPage,
  LoadingPage,
  StateMark,
} from '@/components/connectLink/ConnectLinkParts'
import { useConnectInviteResult } from '@/hooks/usePublicConnect'
import { formatList } from '@/lib/intl'
import { useNoReferrer } from '@/hooks/useNoReferrer'
import { getPlatformByZernioId } from '@/lib/platformDictionary'
import { isLinkUnavailable } from '@/services/api/publicConnect'

/**
 * Where a connect link ends (CON-616): the account it connected, by name, or
 * — when every page the sign-in reached was in the workspace already — those
 * pages, with a grey tick rather than a green one, since nothing changed.
 *
 * The server keeps that answer for fifteen minutes after the sign-in; after
 * that this is the same 410 every spent link gets.
 */
function ConnectLinkDonePage() {
  const { t } = useTranslation()
  // The token is in the path, and on the picker the session is in the
  // query: no request from here carries either (the Caddyfile covers the
  // document's own load).
  useNoReferrer()
  const { token } = useParams({ from: '/connect/$token/done/' })
  const { data, isPending, error, refetch } = useConnectInviteResult(token)

  if (isLinkUnavailable(error)) return <DeadLinkPage />
  if (error) return <LoadFailedPage onRetry={() => void refetch()} />
  if (isPending || !data) return <LoadingPage />

  const info = getPlatformByZernioId(data.platform)
  const platform = info?.name ?? data.platform
  // The server's record decides, never the address: a page that told someone
  // nothing changed when it had would be wrong about what they authorised.
  const alreadyThere = data.status === 'already_connected'
  const names = data.accounts.map((a) => a.name).filter(Boolean)
  const account = names.length
    ? formatList(names)
    : t('connectLink.done.yourAccount', { platform })

  return (
    <AppAuth
      // A green tick for a new account, a grey one for one already there:
      // nothing changed (board 7).
      eyebrow={
        <StateMark tone={alreadyThere ? 'neutral' : 'positive'}>
          <CheckIcon weight="bold" />
        </StateMark>
      }
      title={
        alreadyThere
          ? t('connectLink.done.alreadyTitle', { account })
          : t('connectLink.done.title', { account })
      }
      subtitle={
        alreadyThere
          ? t('connectLink.done.alreadySubtitle', {
              account,
              workspace: data.workspaceName,
            })
          : t('connectLink.done.subtitle', {
              workspace: data.workspaceName,
              platform,
            })
      }
      form={
        <div className="flex flex-col gap-3">
          {data.accounts.map((a) => (
            <AccountChip
              key={`${a.name}:${a.username ?? ''}`}
              name={a.name}
              username={a.username}
              avatarUrl={a.avatarUrl}
              platform={info}
            />
          ))}
        </div>
      }
      bottomNav={
        alreadyThere
          ? t('connectLink.done.nothingMore')
          : t('connectLink.done.takeAway', {
              platform,
              workspace: data.workspaceName,
            })
      }
    />
  )
}

export default ConnectLinkDonePage
