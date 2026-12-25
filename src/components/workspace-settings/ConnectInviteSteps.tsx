import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowSquareOutIcon,
  CheckCircleIcon,
  LinkSimpleIcon,
  ShieldCheckIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Button } from '@/components/ui/button'
import { ChoiceRow } from '@/components/ui/choice-row'
import { CopyField } from '@/components/ui/copy-button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Segmented } from '@/components/ui/segmented'
import { TextSelect } from '@/components/ui/text-select'
import { Textarea } from '@/components/ui/textarea'
import { UpgradeCallout } from '@/components/entitlements/UpgradeCallout'
import {
  useConnectInvites,
  useCreateConnectInvite,
  useResendConnectInvite,
} from '@/hooks/useConnectInvites'
import { useZernioAccounts } from '@/hooks/useZernio'
import { counted, formatDate } from '@/lib/intl'
import type { PlatformView } from '@/lib/platformDictionary'
import { EntitlementError } from '@/services/api/errors'
import { pendingInviteId } from '@/services/api/connectInvites'
import { toast } from '@/stores/toastStore'
import {
  CONNECT_INVITE_LIFETIMES,
  CONNECT_INVITE_NOTE_MAX,
  DEFAULT_CONNECT_INVITE_LIFETIME,
  type ConnectInviteLifetime,
  type CreatedConnectInvite,
} from '@/types/connectInvites'
import { daysUntil, inviteErrorMessage } from './connectLinks'

/**
 * The connect modal's link steps (CON-616): who signs in, the link's form, and
 * the link once it is made. `useConnectPlatform` owns which one is on screen.
 */

/** What the form starts from — a tile, Ask owner, Send again, or nothing. */
export type InviteDraft = {
  /** Zernio's platform id; null asks for one first (Send a link). */
  platform: string | null
  /** The account the link renews (Ask owner). */
  reconnect?: { id: string; name: string; avatarUrl?: string }
  recipientName?: string
  recipientEmail?: string
  note?: string
}

/** A note's counter shows once this few characters are left. */
const COUNTER_FROM = 100

/** Who signs in to the platform: the owner now, or whoever has the account, from a link. */
export function WhoSignsIn({
  view,
  onSelf,
  onLink,
  onCancel,
}: {
  view: PlatformView
  onSelf: () => void
  onLink: () => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const [choice, setChoice] = useState<'self' | 'link'>('self')
  const platform = view.info.name
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm">
        {t('workspaceSettings.connectLinks.chooser.question', { platform })}
      </p>
      <div role="radiogroup" className="flex flex-col gap-2">
        <ChoiceRow
          selected={choice === 'self'}
          onSelect={() => setChoice('self')}
          title={t('workspaceSettings.connectLinks.chooser.selfTitle')}
          body={t('workspaceSettings.connectLinks.chooser.selfBody', {
            platform,
          })}
        />
        <ChoiceRow
          selected={choice === 'link'}
          onSelect={() => setChoice('link')}
          title={t('workspaceSettings.connectLinks.chooser.linkTitle')}
          body={t('workspaceSettings.connectLinks.chooser.linkBody')}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        <Button
          type="button"
          variant="defaultInverted"
          onClick={choice === 'self' ? onSelf : onLink}
        >
          {t('workspaceSettings.connectLinks.chooser.continue')}
        </Button>
      </div>
    </div>
  )
}

/**
 * The link's form: who it is for, a note, and how long it works.
 *
 * Name, email and note start from the draft, and a reconnect's from the link
 * that connected the account, when the server knows it (`connectedVia`). A
 * field stays `null` until it is typed in, so a pre-fill that arrives after
 * the form opened still lands — and never over what the owner typed.
 */
export function InviteForm({
  draft,
  views,
  onBack,
  onCancel,
  onCreated,
  onUpgrade,
}: {
  draft: InviteDraft
  /** The platforms a link can be for, when the draft names none. */
  views: PlatformView[]
  onBack?: () => void
  onCancel: () => void
  onCreated: (created: CreatedConnectInvite, view: PlatformView) => void
  onUpgrade: () => void
}) {
  const { t } = useTranslation()
  const fieldId = useId()
  const [platform, setPlatform] = useState<string | null>(draft.platform)
  const [name, setName] = useState<string | null>(draft.recipientName ?? null)
  const [email, setEmail] = useState<string | null>(
    draft.recipientEmail ?? null,
  )
  const [note, setNote] = useState(draft.note ?? '')
  const [days, setDays] = useState<ConnectInviteLifetime>(
    DEFAULT_CONNECT_INVITE_LIFETIME,
  )
  const [badEmail, setBadEmail] = useState(false)
  const create = useCreateConnectInvite()
  const resend = useResendConnectInvite()
  const { data: links } = useConnectInvites(true)
  const accounts = useZernioAccounts()

  const reconnect = draft.reconnect
  const via = reconnect
    ? accounts.data?.accounts.find((a) => a.id === reconnect.id)?.connectedVia
    : undefined
  const nameValue = name ?? via?.recipientName ?? ''
  const emailValue = email ?? via?.recipientEmail ?? ''
  const prefilled =
    !!via &&
    name === null &&
    email === null &&
    !!(via.recipientName || via.recipientEmail)

  const view = views.find((v) => v.info.zernioId === platform)
  const platformName = view?.info.name ?? ''
  const trimmedEmail = emailValue.trim()
  const conflictId = pendingInviteId(create.error)
  const conflict = conflictId
    ? links?.find((l) => l.id === conflictId)
    : undefined

  const submit = (replace = false) => {
    if (!view) return
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setBadEmail(true)
      return
    }
    create.mutate(
      {
        platform: view.info.zernioId,
        reconnectAccountId: reconnect?.id,
        recipientName: nameValue.trim() || undefined,
        recipientEmail: trimmedEmail || undefined,
        note: note.trim() || undefined,
        expiresInDays: days,
        replace: replace || undefined,
      },
      { onSuccess: (created) => onCreated(created, view) },
    )
  }

  if (create.error instanceof EntitlementError) {
    return (
      <UpgradeCallout
        entitlement={
          create.error.reason === 'tier'
            ? { state: 'denied', reason: 'tier' }
            : {
                state: 'denied',
                reason: 'limit',
                usage: {
                  limit: create.error.limit,
                  used: create.error.current,
                  reset: 'standing',
                  resetsAt: null,
                },
              }
        }
        onUpgrade={onUpgrade}
      />
    )
  }

  const who = nameValue.trim() || trimmedEmail
  const left = CONNECT_INVITE_NOTE_MAX - note.length

  return (
    <form
      className="flex flex-col gap-5"
      // The address is checked here, so the refusal is worded beside the
      // field rather than in the browser's own bubble.
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      {draft.platform === null && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${fieldId}-platform`}>
            {t('workspaceSettings.connectLinks.form.platformLabel')}
          </Label>
          <TextSelect
            id={`${fieldId}-platform`}
            variant="default"
            size="default"
            value={platform ?? ''}
            placeholder={t(
              'workspaceSettings.connectLinks.form.platformPlaceholder',
            )}
            onValueChange={(p) => {
              setPlatform(p)
              create.reset()
            }}
            elements={views.map((v) => ({
              id: v.info.zernioId,
              displayValue: v.info.name,
            }))}
            className="w-full"
          />
        </div>
      )}

      {reconnect && (
        <div className="flex items-center gap-3 bg-secondary px-3 py-2.5">
          <AccountAvatar
            src={reconnect.avatarUrl}
            name={reconnect.name}
            platform={view?.info}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{reconnect.name}</p>
            <p className="text-xs text-foreground">
              {t('workspaceSettings.connectLinks.form.reconnectNote')}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="flex flex-col gap-x-4 gap-y-5 sm:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Label htmlFor={`${fieldId}-name`}>
              {t('workspaceSettings.connectLinks.form.nameLabel')}
            </Label>
            <Input
              id={`${fieldId}-name`}
              value={nameValue}
              maxLength={120}
              autoComplete="off"
              placeholder={t(
                'workspaceSettings.connectLinks.form.namePlaceholder',
              )}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Label htmlFor={`${fieldId}-email`}>
              {t('workspaceSettings.connectLinks.form.emailLabel')}
            </Label>
            <Input
              id={`${fieldId}-email`}
              type="email"
              value={emailValue}
              autoComplete="off"
              aria-invalid={badEmail}
              placeholder={t(
                'workspaceSettings.connectLinks.form.emailPlaceholder',
              )}
              onChange={(e) => {
                setEmail(e.target.value)
                setBadEmail(false)
                create.reset()
              }}
            />
          </div>
        </div>
        {badEmail && (
          <ErrorLine>
            {t('workspaceSettings.connectLinks.form.emailInvalid')}
          </ErrorLine>
        )}
        <p className="text-xs text-tertiary-foreground">
          {prefilled && via?.connectedAt
            ? t('workspaceSettings.connectLinks.form.prefilled', {
                name: via.recipientName || via.recipientEmail,
                date: formatDate(via.connectedAt, {
                  day: 'numeric',
                  month: 'short',
                }),
              })
            : t('workspaceSettings.connectLinks.form.emailHint')}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${fieldId}-note`}>
          {t('workspaceSettings.connectLinks.form.noteLabel')}
        </Label>
        <Textarea
          id={`${fieldId}-note`}
          className="min-h-16"
          value={note}
          maxLength={CONNECT_INVITE_NOTE_MAX}
          placeholder={t('workspaceSettings.connectLinks.form.notePlaceholder')}
          onChange={(e) => setNote(e.target.value)}
        />
        {left <= COUNTER_FROM && (
          <p className="text-right text-xs text-tertiary-foreground tabular-nums">
            {t('workspaceSettings.connectLinks.form.noteLeft', counted(left))}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <span
          id={`${fieldId}-days`}
          className="text-xs text-tertiary-foreground"
        >
          {t('workspaceSettings.connectLinks.form.lifetimeLabel')}
        </span>
        <Segmented
          aria-labelledby={`${fieldId}-days`}
          value={days}
          onChange={setDays}
          options={CONNECT_INVITE_LIFETIMES.map((d) => ({
            value: d,
            label: t('workspaceSettings.connectLinks.form.days', counted(d)),
          }))}
        />
      </div>

      <div className="flex gap-2 bg-secondary px-3 py-2.5 text-sm">
        <ShieldCheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          {t('workspaceSettings.connectLinks.form.shield', {
            platform:
              platformName || t('workspaceSettings.connectLinks.thePlatform'),
          })}
        </p>
      </div>

      {conflictId ? (
        <div className="flex flex-col gap-3 bg-secondary px-3 py-2.5 text-sm">
          <p>
            {conflict
              ? t('workspaceSettings.connectLinks.form.conflictAgo', {
                  name: who,
                  platform: platformName,
                  ...counted(Math.max(0, -daysUntil(conflict.createdAt))),
                })
              : t('workspaceSettings.connectLinks.form.conflict', {
                  name: who,
                  platform: platformName,
                })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={resend.isPending}
              disabled={resend.isPending || create.isPending}
              onClick={() =>
                resend.mutate(conflictId, {
                  onSuccess: () => {
                    toast.success(
                      t('workspaceSettings.connectLinks.toast.resent', {
                        email: trimmedEmail,
                      }),
                    )
                    onCancel()
                  },
                  onError: (err) =>
                    toast.error(inviteErrorMessage(t, err, platformName)),
                })
              }
            >
              {t('workspaceSettings.connectLinks.form.sendThatAgain')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={create.isPending}
              disabled={resend.isPending || create.isPending}
              onClick={() => submit(true)}
            >
              {t('workspaceSettings.connectLinks.form.createNew')}
            </Button>
          </div>
        </div>
      ) : (
        create.error && (
          <ErrorLine>
            {inviteErrorMessage(t, create.error, platformName)}
          </ErrorLine>
        )
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onBack ?? onCancel}>
          {onBack
            ? t('workspaceSettings.connectLinks.form.back')
            : t('common.cancel')}
        </Button>
        <Button
          type="submit"
          variant="defaultInverted"
          loading={create.isPending && !conflictId}
          disabled={!view || create.isPending || !!conflictId}
        >
          {trimmedEmail
            ? t('workspaceSettings.connectLinks.form.submitEmail')
            : t('workspaceSettings.connectLinks.form.submit')}
        </Button>
      </div>
    </form>
  )
}

/** The link, made: where it went, a way to copy it, and what happens next. */
export function LinkReady({
  created,
  view,
  onDone,
}: {
  created: CreatedConnectInvite
  view: PlatformView
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { invite, url } = created
  const name = invite.recipientName
  const until = formatDate(invite.expiresAt, {
    day: 'numeric',
    month: 'short',
  })
  return (
    <div className="flex flex-col gap-5">
      <p className="flex items-start gap-2 text-sm">
        <CheckCircleIcon
          weight="fill"
          className="mt-0.5 size-4 shrink-0 text-positive"
          aria-hidden
        />
        <span>
          {invite.recipientEmail
            ? t('workspaceSettings.connectLinks.ready.emailed', {
                email: invite.recipientEmail,
              })
            : t('workspaceSettings.connectLinks.ready.copy')}
        </span>
      </p>
      <CopyField
        icon={
          <LinkSimpleIcon
            className="size-5 shrink-0 text-tertiary-foreground"
            aria-hidden
          />
        }
        value={url}
        note={t('workspaceSettings.connectLinks.ready.worksOnce', {
          date: until,
        })}
        copyLabel={t('workspaceSettings.connectLinks.ready.copyButton')}
        copyAria={t('workspaceSettings.connectLinks.ready.copyAria')}
      />
      <p className="text-sm">
        {name
          ? t('workspaceSettings.connectLinks.ready.tellYou', {
              name,
              platform: view.info.name,
            })
          : t('workspaceSettings.connectLinks.ready.tellYouNoName', {
              platform: view.info.name,
            })}
      </p>
      <div className="flex justify-end gap-2">
        <Button asChild variant="outline">
          <a href={previewUrl(url)} target="_blank" rel="noreferrer">
            <ArrowSquareOutIcon />
            <span>{t('workspaceSettings.connectLinks.ready.preview')}</span>
            <span className="sr-only">{t('common.opensInNewTab')}</span>
          </a>
        </Button>
        <Button type="button" variant="defaultInverted" onClick={onDone}>
          {t('common.done')}
        </Button>
      </div>
    </div>
  )
}

/** The recipient's page as they will see it, without counting as their visit. */
function previewUrl(url: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}preview=1`
}

function ErrorLine({ children }: { children: ReactNode }) {
  return (
    <p
      className="flex items-start gap-1.5 text-xs text-destructive"
      role="alert"
    >
      <WarningCircleIcon
        weight="fill"
        className="mt-px size-3.5 shrink-0"
        aria-hidden
      />
      <span>{children}</span>
    </p>
  )
}
