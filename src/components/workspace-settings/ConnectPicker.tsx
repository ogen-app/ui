import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from '@tanstack/react-router'
import { CaretLeftIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { PageContainer } from '@/components/page-primitives/PageContainer'
import { PageHeader } from '@/components/page-primitives/PageHeader'
import { Card } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { usePendingConnection, useSelectPendingTarget } from '@/hooks/useZernio'
import { getPlatformByZernioId } from '@/lib/platformDictionary'
import { ZernioError, type ConnectReturn } from '@/types/integrations'
import { connectErrorMessage } from './connectPlatform'
import { ConnectTargetList } from './ConnectTargetList'

/**
 * Which page or profile to connect (CON-217).
 *
 * A screen the user is *sent* to rather than one they open: the backend runs
 * the whole connect itself now, and only when an authorization turns out to
 * cover several publishable targets — a LinkedIn login administering three
 * company pages — does it need a person. It stashes the choice and redirects
 * here with an opaque id.
 *
 * That id is a capability, not a record. It is single-use, lives fifteen
 * minutes, and belongs to one workspace; every way of missing — expired,
 * spent, someone else's, never existed — comes back as the same 404, and all
 * of them mean the same thing to the reader, which is why there is one screen
 * for the lot of them.
 *
 * One target never reaches here. The backend attaches those itself, so the
 * common connect stays a single authorization with nothing else to click.
 *
 * A connect started from setup after signup goes back there, not to Settings:
 * the pending connection says so (`returnTo`), and so does the redirect's own
 * `?returnTo=`, which is what the way back reads before the pending one loads.
 */
export function ConnectPicker({
  connectionId,
  returnTo,
}: {
  connectionId: string
  returnTo?: ConnectReturn
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data, isPending, error } = usePendingConnection(connectionId)
  const select = useSelectPendingTarget(connectionId)
  const [chosen, setChosen] = useState<string | null>(null)
  const back: Back =
    (data?.returnTo ?? returnTo) === 'onboarding'
      ? '/onboarding'
      : '/workspace-settings'

  const platform = data ? getPlatformByZernioId(data.platform) : undefined
  const platformName = platform?.name ?? data?.platform ?? ''
  // Pinterest's step is a board, not a page (CON-591): the board picked is
  // where the account's pins go by default, so the screen says that.
  const boards =
    !!data?.options.length && data.options.every((o) => o.kind === 'board')
  const boardOwner = data?.options.find((o) => o.username)?.username

  const submit = () => {
    if (!chosen || !data) return
    select.mutate(chosen, {
      // Back by the same door every other connect uses: `?connected=` is
      // what shows the confirmation and waits for the account to be mirrored,
      // and this one has no more claim to a bespoke ending than the
      // zero-click case does.
      onSuccess: () =>
        void navigate({
          to: back,
          search: { connected: data.platform },
          replace: true,
        }),
    })
  }

  return (
    <PickerFrame
      title={
        boards
          ? t('pinterest.connect.title')
          : t('workspaceSettings.connect.picker.title')
      }
      back={back}
    >
      {isPending ? (
        // Deliberately not on a card, and wordless. A card is a container for
        // content and there is none yet; the word "Loading" under a title that
        // already says what is coming only fills the gap with reading. The bar
        // keeps its name for anyone who can't see it move.
        <div role="status" className="flex justify-center py-10">
          <Spinner tone="onSurface" className="w-40" />
          <span className="sr-only">{t('common.loading')}</span>
        </div>
      ) : error || isGone(select.error) ? (
        // A select that 404s means the same thing a list that 404s means: the
        // session went while the user was deciding. Answering it inline, under
        // a list of options that no longer exist, would invite a second click
        // on a dead choice.
        <Card title={t('workspaceSettings.connect.picker.nothingTitle')}>
          <PickerFailure error={error ?? select.error} back={back} />
        </Card>
      ) : !data || data.options.length === 0 ? (
        // Rare: the backend redirects `no_targets` to the accounts page before
        // it ever gets this far. Reachable only if the account's last page
        // disappeared between the list and this render.
        <Card title={t('workspaceSettings.connect.picker.nothingTitle')}>
          <Explanation
            body={t('workspaceSettings.connect.picker.empty')}
            back={back}
          />
        </Card>
      ) : (
        <Card
          title={
            boards
              ? boardOwner
                ? t('pinterest.connect.legend', { handle: boardOwner })
                : t('pinterest.connect.legendNoHandle')
              : t('workspaceSettings.connect.picker.legend', {
                  platform: platformName,
                })
          }
        >
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
          >
            <p className="text-sm">
              {boards
                ? t('pinterest.connect.body')
                : t('workspaceSettings.connect.picker.body', {
                    platform: platformName,
                  })}
            </p>

            <fieldset className="min-w-0" disabled={select.isPending}>
              <legend className="sr-only">
                {t('workspaceSettings.connect.picker.legend', {
                  platform: platformName,
                })}
              </legend>
              <ConnectTargetList
                options={data.options}
                platform={platform}
                platformName={platformName}
                chosen={chosen}
                onChoose={setChosen}
              />
            </fieldset>

            {select.isError && (
              <p role="alert" className="text-sm text-destructive">
                {connectErrorMessage(select.error, t)}
              </p>
            )}

            {/* The card's own buttons, under what they act on: the main one
                black and first, the way out white. */}
            <div className="flex gap-2">
              <Button
                type="submit"
                size="sm"
                variant="defaultInverted"
                disabled={!chosen || select.isPending}
                loading={select.isPending}
              >
                {boards
                  ? t('pinterest.connect.submit')
                  : t('workspaceSettings.connect.picker.submit', {
                      platform: platformName,
                    })}
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link to={back}>
                  {t('workspaceSettings.connect.picker.cancel')}
                </Link>
              </Button>
            </div>
          </form>
        </Card>
      )}
    </PickerFrame>
  )
}

/** Where the picker goes back to: Settings, or setup after signup. */
type Back = '/workspace-settings' | '/onboarding'

/**
 * Whether the connection is simply no longer there.
 *
 * Keyed on the **status**, not on the server's `connection_not_found` code.
 * Both say 404, but only one of them comes from the handler: an id that never
 * reaches a registered route — a deploy where the endpoint isn't live yet, a
 * proxy that swallows it — 404s without that body, and it would be perverse to
 * show the router's plumbing to someone whose connect merely timed out.
 */
function isGone(error: unknown): boolean {
  return error instanceof ZernioError && error.status === 404
}

/**
 * Why there is nothing to choose from.
 *
 * A 404 is the expected end of an abandoned connect, so it gets the plain
 * "start again" wording rather than an error's. Everything else — the
 * integration switched off mid-flow, a network failure — keeps the server's
 * own reason, which says more than a generic apology would.
 */
function PickerFailure({ error, back }: { error: unknown; back: Back }) {
  const { t } = useTranslation()
  return (
    <Explanation
      back={back}
      body={
        isGone(error)
          ? t('workspaceSettings.connect.picker.expired')
          : connectErrorMessage(error, t)
      }
    />
  )
}

function Explanation({ body, back }: { body: string; back: Back }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-sm">{body}</p>
      <Button size="sm" variant="outline" asChild>
        <Link to={back}>
          {t('workspaceSettings.connect.picker.backToAccounts')}
        </Link>
      </Button>
    </div>
  )
}

/**
 * The page chrome, shared by every state so nothing above the content moves.
 *
 * The question is the page header's title, beside the way back, and the
 * answer is a card under it at the column's full width — the app has no
 * centred columns.
 */
function PickerFrame({
  title,
  back,
  children,
}: {
  title: string
  back: Back
  children: React.ReactNode
}) {
  const { t } = useTranslation()
  return (
    <PageContainer variant="fullFlex">
      <div className="flex h-0 grow flex-col overflow-y-auto">
        <PageHeader
          title={title}
          back={
            <Button
              variant="headerIcon"
              size="excluded"
              asChild
              aria-label={t('workspaceSettings.connect.picker.back')}
            >
              <Link to={back}>
                <CaretLeftIcon className="size-5" />
              </Link>
            </Button>
          }
        />
        <div className="flex flex-col gap-3 px-3 pt-4 pb-6 lg:px-6">
          {children}
        </div>
      </div>
    </PageContainer>
  )
}
