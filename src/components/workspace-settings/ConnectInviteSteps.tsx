import { useEffect, useId, useState, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { TFunction } from 'i18next'
import { Trans, useTranslation } from 'react-i18next'
import {
  ArrowUpRightIcon,
  CheckCircleIcon,
  PaperPlaneTiltIcon,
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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Segmented } from '@/components/ui/segmented'
import { TextSelect } from '@/components/ui/text-select'
import { Textarea } from '@/components/ui/textarea'
import { UpgradeCallout } from '@/components/entitlements/UpgradeCallout'
import { useUpgradeGate } from '@/components/entitlements/useUpgradeGate'
import {
  useConnectInvites,
  useCreateConnectInvite,
  useResendConnectInvite,
} from '@/hooks/useConnectInvites'
import { useZernioAccounts } from '@/hooks/useZernio'
import { useWorkspace } from '@/hooks/useWorkspaces'
import { counted, formatDate } from '@/lib/intl'
import {
  connectedAccounts,
  getPlatformByZernioId,
  type PlatformView,
} from '@/lib/platformDictionary'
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
import {
  calendarDaysSince,
  firstName,
  inviteErrorMessage,
} from './connectLinks'

/**
 * The connect modal's link steps (CON-616): who signs in, the link's form, and
 * the link once it is made. `useConnectPlatform` owns which one is on screen.
 */

/** What the form starts from — Ask owner's account, or nothing. */
export type InviteDraft = {
  /** The account the link renews (Ask owner). */
  reconnect?: { id: string; name: string; avatarUrl?: string }
}

/** A note's counter shows once this few characters are left. */
const COUNTER_FROM = 100

/**
 * Who signs in to the platform: the owner now, or whoever has the account,
 * from a link. From a tile the platform is the tile's; from Sent links' "Send
 * a link" (`view` null) it is picked here first, out of the platforms a link
 * can be for — less any the plan locks, as their tiles are locked.
 */
export function WhoSignsIn({
  view,
  views,
  initialPlatform,
  onSelf,
  onLink,
  onCancel,
}: {
  view: PlatformView | null
  /** The platforms to pick from when `view` is null. */
  views: PlatformView[]
  /** The pick to start from, coming Back from the form. */
  initialPlatform?: string
  onSelf: (view: PlatformView) => void
  onLink: (view: PlatformView) => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const fieldId = useId()
  const [choice, setChoice] = useState<'self' | 'link'>(
    initialPlatform ? 'link' : 'self',
  )
  const [picked, setPicked] = useState(initialPlatform ?? '')
  const several = useUpgradeGate('multiple_accounts_per_platform')
  const pickable = views.filter(
    (v) => !(several.denied && connectedAccounts(v).length > 0),
  )
  const chosen = view ?? pickable.find((v) => v.info.zernioId === picked)
  const platform =
    chosen?.info.name ?? t('workspaceSettings.connectLinks.thePlatform')
  const workspace = useWorkspace()?.name ?? ''
  return (
    <div className="flex flex-col gap-5">
      {!view && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${fieldId}-platform`}>
            {t('workspaceSettings.connectLinks.chooser.platformLabel')}
          </Label>
          <TextSelect
            id={`${fieldId}-platform`}
            variant="default"
            size="default"
            value={picked}
            placeholder={t(
              'workspaceSettings.connectLinks.chooser.platformPlaceholder',
            )}
            onValueChange={setPicked}
            elements={pickable.map((v) => ({
              id: v.info.zernioId,
              displayValue: v.info.name,
            }))}
            className="w-full"
          />
        </div>
      )}
      <p className="text-sm">
        {chosen
          ? t('workspaceSettings.connectLinks.chooser.question', { platform })
          : t('workspaceSettings.connectLinks.chooser.questionAny')}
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
          body={t('workspaceSettings.connectLinks.chooser.linkBody', {
            workspace,
          })}
        />
      </div>
      {/* The step's own buttons, under what they act on: the main one black
          and first, the way out after it (CON-616 boards). */}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="defaultInverted"
          disabled={!chosen}
          onClick={() => {
            if (!chosen) return
            if (choice === 'self') onSelf(chosen)
            else onLink(chosen)
          }}
        >
          {t('workspaceSettings.connectLinks.chooser.continue')}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      </div>
    </div>
  )
}

/** The link form's fields, and the checks made before anything is sent. */
type InviteFields = {
  name: string
  email: string
  note: string
  days: ConnectInviteLifetime
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Built per render, for `t`; the server's checks still win. */
const inviteSchema = (t: TFunction) =>
  z.object({
    name: z.string().trim().max(120),
    email: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || EMAIL.test(v),
        t('workspaceSettings.connectLinks.form.emailInvalid'),
      ),
    note: z
      .string()
      .trim()
      .max(
        CONNECT_INVITE_NOTE_MAX,
        t('workspaceSettings.connectLinks.errors.noteTooLong'),
      ),
    days: z.number(),
  })

/**
 * The link's form: who it is for, a note, and how long it works.
 *
 * A reconnect's name and email start from the link that connected the
 * account, when the server knows it (`connectedVia`). That answer can land
 * after the form opened, so it fills the fields then — only those the owner
 * hasn't touched.
 */
export function InviteForm({
  draft,
  view,
  onBack,
  onCancel,
  onCreated,
  onUpgrade,
}: {
  draft: InviteDraft
  /** The platform the link is for. */
  view: PlatformView
  onBack?: () => void
  onCancel: () => void
  onCreated: (created: CreatedConnectInvite) => void
  onUpgrade: () => void
}) {
  const { t } = useTranslation()
  const fieldId = useId()
  const create = useCreateConnectInvite()
  const resend = useResendConnectInvite()
  const { data: links } = useConnectInvites(true)
  const accounts = useZernioAccounts()
  const form = useForm<InviteFields>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- zod's inferred number vs the lifetime union, as in FeedbackSheet
    resolver: zodResolver(inviteSchema(t) as any),
    defaultValues: {
      name: '',
      email: '',
      note: '',
      days: DEFAULT_CONNECT_INVITE_LIFETIME,
    },
  })

  const reconnect = draft.reconnect
  const via = reconnect
    ? accounts.data?.accounts.find((a) => a.id === reconnect.id)?.connectedVia
    : undefined
  // Which of the two the owner has touched — typed in, or emptied on purpose.
  // Not RHF's `dirtyFields`: a field cleared back to its default '' reads as
  // pristine there, and the pre-fill would put the old address back and
  // email a link the owner meant to copy.
  const [touched, setTouched] = useState({ name: false, email: false })
  const touch = (key: 'name' | 'email') => {
    if (!touched[key]) setTouched((t) => ({ ...t, [key]: true }))
  }
  useEffect(() => {
    if (!via) return
    if (!touched.name) form.setValue('name', via.recipientName)
    if (!touched.email) form.setValue('email', via.recipientEmail)
    // Once per link the server names; `form` is stable, and `touched` is
    // read as it stands when the answer lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [via?.inviteId])

  const [email, note, name] = useWatch({
    control: form.control,
    name: ['email', 'note', 'name'],
  })
  const prefilled =
    !!via &&
    !touched.name &&
    !touched.email &&
    !!(via.recipientName || via.recipientEmail)

  const platformName = view.info.name
  const workspaceName = useWorkspace()?.name ?? ''
  const trimmedEmail = email.trim()
  const who = name.trim() || trimmedEmail
  const left = CONNECT_INVITE_NOTE_MAX - note.length

  // The recipient's usable link for this platform, which the 409 names. It
  // is offered again only when it is the same link this one would be — the
  // same kind, for the same account; anything else is a different grant,
  // and sending it would not be what the owner asked for.
  const conflictId = pendingInviteId(create.error)
  const conflict = conflictId
    ? links?.find((l) => l.id === conflictId)
    : undefined
  const sameLink =
    !!conflict &&
    conflict.kind === (reconnect ? 'reconnect' : 'connect') &&
    (conflict.reconnectAccount?.id ?? null) === (reconnect?.id ?? null)

  // `replacing`: the link the owner was shown, and agreed to turn off. Named,
  // so a link that took its place meanwhile isn't revoked unseen — the server
  // answers 409 again for that one, and this shows it instead.
  const send = (replacing?: string) =>
    form.handleSubmit((fields) =>
      create.mutate(
        {
          platform: view.info.zernioId,
          reconnectAccountId: reconnect?.id,
          recipientName: fields.name || undefined,
          recipientEmail: fields.email || undefined,
          note: fields.note || undefined,
          expiresInDays: fields.days,
          replaceInviteId: replacing,
        },
        { onSuccess: onCreated },
      ),
    )()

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

  // A refusal is about what was sent: editing the address clears it, but
  // never while the request is out, which would lose its answer.
  const settle = () => {
    if (create.isError) create.reset()
  }

  return (
    <Form {...form}>
      <form
        className="flex flex-col gap-5"
        // The address is checked here, so the refusal is worded beside the
        // field rather than in the browser's own bubble.
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <fieldset
          disabled={create.isPending}
          className="flex min-w-0 flex-col gap-5"
        >
          {reconnect && (
            <div className="flex items-center gap-3 bg-secondary px-3 py-2.5">
              <AccountAvatar
                src={reconnect.avatarUrl}
                name={reconnect.name}
                platform={view.info}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{reconnect.name}</p>
                <p className="text-xs text-foreground">
                  {t('workspaceSettings.connectLinks.form.reconnectNote', {
                    platform: platformName,
                  })}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <div className="flex flex-col gap-x-4 gap-y-5 sm:flex-row">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="min-w-0 flex-1 gap-1.5">
                    <FormLabel>
                      {t('workspaceSettings.connectLinks.form.nameLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={120}
                        autoComplete="off"
                        placeholder={t(
                          'workspaceSettings.connectLinks.form.namePlaceholder',
                        )}
                        onChange={(e) => {
                          field.onChange(e)
                          touch('name')
                        }}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="min-w-0 flex-1 gap-1.5">
                    <FormLabel>
                      {t('workspaceSettings.connectLinks.form.emailLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        autoComplete="off"
                        placeholder={t(
                          'workspaceSettings.connectLinks.form.emailPlaceholder',
                        )}
                        onChange={(e) => {
                          field.onChange(e)
                          touch('email')
                          settle()
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <p className="text-xs text-tertiary-foreground">
              {prefilled && via?.connectedAt
                ? t('workspaceSettings.connectLinks.form.prefilled', {
                    name: firstName(via.recipientName) || via.recipientEmail,
                    date: formatDate(via.connectedAt, {
                      day: 'numeric',
                      month: 'short',
                    }),
                  })
                : t('workspaceSettings.connectLinks.form.emailHint')}
            </p>
          </div>

          <FormField
            control={form.control}
            name="note"
            render={({ field }) => (
              <FormItem className="gap-1.5">
                <FormLabel>
                  {t('workspaceSettings.connectLinks.form.noteLabel')}
                </FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    className="min-h-16"
                    maxLength={CONNECT_INVITE_NOTE_MAX}
                    placeholder={t(
                      'workspaceSettings.connectLinks.form.notePlaceholder',
                    )}
                  />
                </FormControl>
                {left <= COUNTER_FROM && (
                  <p className="text-right text-xs text-tertiary-foreground tabular-nums">
                    {t(
                      'workspaceSettings.connectLinks.form.noteLeft',
                      counted(left),
                    )}
                  </p>
                )}
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="days"
            render={({ field }) => (
              // A radio group, named by its heading: a <label> can't point
              // at a group, so this is not `FormLabel`.
              <FormItem className="gap-1.5">
                <span
                  id={`${fieldId}-days`}
                  className="text-xs text-tertiary-foreground"
                >
                  {t('workspaceSettings.connectLinks.form.lifetimeLabel')}
                </span>
                <Segmented
                  aria-labelledby={`${fieldId}-days`}
                  value={field.value}
                  onChange={field.onChange}
                  options={CONNECT_INVITE_LIFETIMES.map((d) => ({
                    value: d,
                    label: t(
                      'workspaceSettings.connectLinks.form.days',
                      counted(d),
                    ),
                  }))}
                />
              </FormItem>
            )}
          />
        </fieldset>

        <div className="flex gap-2 bg-secondary px-3 py-2.5 text-sm">
          <ShieldCheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            {t('workspaceSettings.connectLinks.form.shield', {
              platform: platformName,
              workspace: workspaceName,
            })}
          </p>
        </div>

        {conflictId ? (
          <div className="flex flex-col gap-3 bg-secondary px-3 py-2.5 text-sm">
            <p>
              {sameLink && conflict
                ? calendarDaysSince(conflict.createdAt) === 0
                  ? t('workspaceSettings.connectLinks.form.conflictToday', {
                      name: who,
                      platform: platformName,
                    })
                  : t('workspaceSettings.connectLinks.form.conflictAgo', {
                      name: who,
                      platform: platformName,
                      ...counted(calendarDaysSince(conflict.createdAt)),
                    })
                : conflict
                  ? t('workspaceSettings.connectLinks.form.conflictOther', {
                      name: who,
                      platform: platformName,
                    })
                  : t('workspaceSettings.connectLinks.form.conflict', {
                      name: who,
                      platform: platformName,
                    })}
            </p>
            <div className="flex flex-wrap gap-2">
              {sameLink && (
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
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={create.isPending}
                disabled={resend.isPending || create.isPending}
                onClick={() => send(conflictId)}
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

        <div className="flex gap-2">
          <Button
            type="submit"
            variant="defaultInverted"
            loading={create.isPending && !conflictId}
            disabled={create.isPending || !!conflictId}
          >
            <PaperPlaneTiltIcon />
            <span>
              {trimmedEmail
                ? t('workspaceSettings.connectLinks.form.submitEmail')
                : t('workspaceSettings.connectLinks.form.submit')}
            </span>
          </Button>
          <Button type="button" variant="ghost" onClick={onBack ?? onCancel}>
            {onBack
              ? t('workspaceSettings.connectLinks.form.back')
              : t('common.cancel')}
          </Button>
        </div>
      </form>
    </Form>
  )
}

/** The link, made: where it went, a way to copy it, and what happens next. */
export function LinkReady({
  created,
  onDone,
}: {
  created: CreatedConnectInvite
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { invite, url } = created
  const platform =
    getPlatformByZernioId(invite.platform)?.name ?? invite.platform
  const name = firstName(invite.recipientName)
  const until = formatDate(invite.expiresAt, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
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
          {/* The server's record of the send, not the address being there:
              an address the email wasn't queued for says copy it instead. */}
          {invite.emailStatus === 'sent' ? (
            <Trans
              i18nKey="workspaceSettings.connectLinks.ready.emailed"
              values={{ email: invite.recipientEmail }}
              components={{ b: <b className="font-medium" /> }}
            />
          ) : (
            t('workspaceSettings.connectLinks.ready.copy')
          )}
        </span>
      </p>
      <CopyField
        icon={
          <span className="flex size-8 shrink-0 items-center justify-center border border-border bg-primary">
            <LinkSimpleIcon className="size-4" aria-hidden />
          </span>
        }
        value={url}
        // Shown without its scheme, as an address is read aloud; copied whole.
        display={url.replace(/^https?:\/\//, '')}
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
              platform,
            })
          : t('workspaceSettings.connectLinks.ready.tellYouNoName', {
              platform,
            })}
      </p>
      <div className="flex gap-2">
        <Button type="button" variant="defaultInverted" onClick={onDone}>
          {t('common.done')}
        </Button>
        <Button asChild variant="outline">
          <a href={previewUrl(url)} target="_blank" rel="noreferrer">
            <span>{t('workspaceSettings.connectLinks.ready.preview')}</span>
            <ArrowUpRightIcon />
            <span className="sr-only">{t('common.opensInNewTab')}</span>
          </a>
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
