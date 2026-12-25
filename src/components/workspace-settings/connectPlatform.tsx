import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from '@tanstack/react-router'
import type { TFunction } from 'i18next'
import { Button } from '@/components/ui/button'
import { UpgradeCallout } from '@/components/entitlements/UpgradeCallout'
import { EntitlementError } from '@/services/api/errors'
import { ModalContainer } from '@/components/ui/modal'
import { Spinner } from '@/components/ui/spinner'
import { useCreateConnectLink } from '@/hooks/useZernio'
import { ZernioError } from '@/types/integrations'
import type { PlatformView } from '@/lib/platformDictionary'
import { TelegramConnectDialog } from './TelegramConnectDialog'
import { rememberConnectPlatform } from '@/lib/connectReturn'
import { usePlatformViews } from '@/hooks/usePlatforms'
import { useWorkspace } from '@/hooks/useWorkspaces'
import { canManageWorkspace } from '@/types/workspace'
import type { PublisherAccount } from '@/types/campaigns'
import type { CreatedConnectInvite } from '@/types/connectInvites'
import {
  InviteForm,
  LinkReady,
  WhoSignsIn,
  type InviteDraft,
} from './ConnectInviteSteps'

/**
 * The OAuth hand-off, owned in one place because two sections start it: the
 * connect grid (a platform with no account yet) and a platform row whose
 * connection has gone bad and offers to Reconnect. Both mean the same thing to
 * Zernio — issue a connect link for the platform — so they share the mutation
 * and the modal.
 *
 * **This leaves the app** (CON-217). Since the connect became headless, the
 * authorization no longer ends at the platform: the backend brings the browser
 * back to `/workspace-settings`, either finished or on the picker route, and
 * it can only do that by redirecting whatever window it is driving. A
 * background tab would therefore be where the rest of the flow happened, while
 * the tab the user was looking at sat waiting for something it could never
 * see. So we hand the whole window over and let it come back.
 *
 * The mutation is fired from the click handler rather than an effect: effects
 * double-invoke under StrictMode and orphan an in-flight useMutation on the
 * simulated unmount, hanging it at isPending forever.
 *
 * A platform whose row says `telegram_bot` has no sign-in to hand off to
 * (CON-592): it opens the Telegram dialog instead, and stays on the page.
 * `fix` is the Fix on a chat whose bot has lost its admin rights: a public
 * chat's `@handle` goes in the username field, `null` (a private chat) opens
 * on the code path.
 */
export function useConnectPlatform(): {
  start: (view: PlatformView, fix?: string | null) => void
  /**
   * A platform tile (CON-616): an owner is asked who signs in first — they
   * can send the account's owner a link instead. A member, and Telegram,
   * which has no sign-in to hand over, go straight to `start`.
   */
  choose: (view: PlatformView) => void
  /** A link that renews `account`, for whoever owns it to sign in. */
  askOwner: (view: PlatformView, account: PublisherAccount) => void
  /**
   * Sent links' "Send a link": the chooser, with the platform picked on it
   * first.
   */
  sendLink: () => void
  /** "Link ready" for a link made elsewhere — Sent links' Send again. */
  showReady: (created: CreatedConnectInvite) => void
  /** Render this somewhere in the section that calls `start`. */
  modal: ReactNode
} {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [connecting, setConnecting] = useState<PlatformView | null>(null)
  const [telegram, setTelegram] = useState<{ chat: string | null } | null>(null)
  const [flow, setFlow] = useState<InviteFlow | null>(null)
  const connectLink = useCreateConnectLink()
  const workspace = useWorkspace()
  const owner = workspace ? canManageWorkspace(workspace.role) : false
  const views = usePlatformViews()
  // A link is a sign-in handed to someone else, so a platform with no
  // sign-in — Telegram's bot — has none to hand.
  const linkable = views.filter(
    (v) => v.platform.connect_mode !== 'telegram_bot',
  )

  const start = (view: PlatformView, fix?: string | null) => {
    setFlow(null)
    if (view.platform.connect_mode === 'telegram_bot') {
      setTelegram({ chat: fix === undefined ? '' : fix })
      return
    }
    connectLink.reset()
    connectLink.mutate(view.info.zernioId, {
      // `assign`, not `replace`: the settings page stays in history, so a user
      // who thinks better of it on the platform's consent screen can press
      // Back and be where they started.
      onSuccess: (r) => {
        rememberConnectPlatform(view.info.zernioId)
        window.location.assign(r.connectUrl)
      },
    })
    setConnecting(view)
  }

  const choose = (view: PlatformView) => {
    if (!owner || view.platform.connect_mode === 'telegram_bot') {
      start(view)
      return
    }
    setFlow({ step: 'choose', view })
  }

  const askOwner = (view: PlatformView, account: PublisherAccount) =>
    setFlow({
      step: 'form',
      view,
      draft: {
        reconnect: {
          id: account.id,
          name: account.display_name || account.username,
          avatarUrl: account.avatar_url,
        },
      },
    })

  const sendLink = () => setFlow({ step: 'choose', view: null })

  const showReady = (created: CreatedConnectInvite) => {
    const view = views.find((v) => v.info.zernioId === created.invite.platform)
    if (view) setFlow({ step: 'ready', created, view })
  }

  const close = () => setFlow(null)

  const modal = connecting ? (
    <ConnectPlatformModal
      view={connecting}
      error={connectLink.error}
      isPending={connectLink.isPending}
      onRetry={() => start(connecting)}
      onClose={() => {
        setConnecting(null)
        connectLink.reset()
      }}
    />
  ) : telegram ? (
    <TelegramConnectDialog
      // Keyed by the chat so a Fix on another chat starts the dialog afresh.
      key={telegram.chat ?? 'private'}
      open
      initialChat={telegram.chat ?? ''}
      initialMode={telegram.chat === null ? 'private' : 'public'}
      onClose={() => setTelegram(null)}
    />
  ) : flow ? (
    <ModalContainer
      isOpen
      onClose={close}
      title={flowTitle(t, flow)}
      size="default"
    >
      {flow.step === 'choose' ? (
        <WhoSignsIn
          // A new chooser for a new pick: Back lands on the one it left.
          key={flow.picked ?? 'fresh'}
          view={flow.view}
          views={linkable}
          initialPlatform={flow.picked}
          onSelf={(view) => start(view)}
          onLink={(view) =>
            setFlow({
              step: 'form',
              view,
              draft: {},
              back: { view: flow.view, picked: view.info.zernioId },
            })
          }
          onCancel={close}
        />
      ) : flow.step === 'form' ? (
        <InviteForm
          draft={flow.draft}
          view={flow.view}
          onBack={
            flow.back
              ? () => {
                  const back = flow.back as ChooserReturn
                  // Back where it was: the platform picked, and the link.
                  setFlow({
                    step: 'choose',
                    view: back.view,
                    picked: back.picked,
                  })
                }
              : undefined
          }
          onCancel={close}
          onCreated={(created) =>
            setFlow({ step: 'ready', created, view: flow.view })
          }
          onUpgrade={() => {
            close()
            void navigate({ to: '/plans' })
          }}
        />
      ) : (
        <LinkReady created={flow.created} view={flow.view} onDone={close} />
      )}
    </ModalContainer>
  ) : null

  return { start, choose, askOwner, sendLink, showReady, modal }
}

/** The chooser a form came from, for its Back button. */
type ChooserReturn = { view: PlatformView | null; picked?: string }

/** Which link step the modal is on. */
type InviteFlow =
  /** `view` null: Send a link, which picks the platform on the chooser. */
  | { step: 'choose'; view: PlatformView | null; picked?: string }
  | {
      step: 'form'
      view: PlatformView
      draft: InviteDraft
      back?: ChooserReturn
    }
  | { step: 'ready'; created: CreatedConnectInvite; view: PlatformView }

function flowTitle(t: TFunction, flow: InviteFlow): string {
  if (flow.step === 'choose') {
    return flow.view
      ? t('workspaceSettings.connect.modalTitle', {
          platform: flow.view.info.name,
        })
      : t('workspaceSettings.connectLinks.chooser.titleAny')
  }
  if (flow.step === 'ready')
    return t('workspaceSettings.connectLinks.ready.title')
  if (flow.draft.reconnect)
    return t('workspaceSettings.connectLinks.form.reconnectTitle')
  return t('workspaceSettings.connectLinks.form.title', {
    platform: flow.view.info.name,
  })
}

/**
 * Covers the gap between the click and the redirect.
 *
 * Two states only, because there is no third outcome to render: either the
 * link arrives and the browser leaves this page, or it doesn't and the reason
 * belongs on screen. Everything the old modal did after that — the fallback
 * link, the expiry countdown, polling for the account — now happens on the
 * page the user is redirected back to.
 */
function ConnectPlatformModal({
  view,
  error,
  isPending,
  onRetry,
  onClose,
}: {
  view: PlatformView
  error: Error | null
  isPending: boolean
  onRetry: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { info } = view

  // The plan's cap on connected accounts, answered by the server at the moment
  // the link is asked for (CON-324). The gate on the tile normally catches it
  // first (`useUpgradeGate`); this is the refusal arriving anyway — a tally
  // this tab had not refreshed, or an account connected in another tab.
  if (error instanceof EntitlementError) {
    return (
      <ModalContainer
        isOpen
        onClose={onClose}
        title={t('workspaceSettings.connect.modalTitle', {
          platform: info.name,
        })}
        size="default"
      >
        <UpgradeCallout
          entitlement={
            error.reason === 'tier'
              ? { state: 'denied', reason: 'tier' }
              : {
                  state: 'denied',
                  reason: 'limit',
                  usage: {
                    limit: error.limit,
                    used: error.current,
                    reset: 'standing',
                    resetsAt: null,
                  },
                }
          }
          onUpgrade={() => {
            onClose()
            void navigate({ to: '/plans' })
          }}
        />
      </ModalContainer>
    )
  }

  return (
    <ModalContainer
      isOpen
      onClose={onClose}
      title={t('workspaceSettings.connect.modalTitle', { platform: info.name })}
      size="default"
    >
      {error ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-destructive">
            {connectErrorMessage(error, t)}
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="button" onClick={onRetry}>
              {t('common.tryAgain')}
            </Button>
          </div>
        </div>
      ) : (
        // Also the state after the link arrives: the mutation has settled but
        // the browser is still tearing the page down, and a modal that flicked
        // to something else in that moment would only be noise.
        <div className="flex items-center gap-3 py-2 text-sm text-tertiary-foreground">
          <Spinner tone="onSurface" className="w-10" />
          {isPending
            ? t('workspaceSettings.connect.preparing')
            : t('workspaceSettings.connect.redirecting', {
                platform: info.name,
              })}
        </div>
      )}
    </ModalContainer>
  )
}

/** Maps typed Zernio errors (rate limit, disabled, degraded) to friendly copy. */
export function connectErrorMessage(err: unknown, t: TFunction): string {
  if (err instanceof ZernioError) {
    switch (err.code) {
      case 'rate_limited':
        return err.retryAfterSeconds
          ? t('integration.rateLimitedIn', { seconds: err.retryAfterSeconds })
          : t('integration.rateLimited')
      case 'integration_disabled':
        return t('integration.disabled')
      case 'integration_degraded':
        return t('integration.degraded')
      case 'invalid_target':
        return t('workspaceSettings.connect.picker.invalidTarget')
      default:
        // The server's own prose, which we cannot translate — better than
        // replacing a specific reason with a generic one.
        return err.message
    }
  }
  return err instanceof Error ? err.message : t('common.somethingWentWrong')
}
