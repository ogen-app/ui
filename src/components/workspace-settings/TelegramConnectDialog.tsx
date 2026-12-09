import { useEffect, useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowSquareOutIcon,
  ArrowsClockwiseIcon,
  CheckIcon,
  CopyIcon,
  InfoIcon,
  TelegramLogoIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ModalContainer } from '@/components/ui/modal'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import {
  useConnectTelegramChat,
  useStartTelegramCode,
  useTelegramCodeState,
  useTelegramConnectInfo,
} from '@/hooks/useTelegram'
import { cn } from '@/lib'
import { EntitlementError } from '@/services/api/errors'
import { toast } from '@/stores/toastStore'
import { ZernioError, type TelegramAccount } from '@/types/integrations'
import { connectErrorMessage } from './connectPlatform'

/**
 * Connecting a Telegram channel or group (CON-592). Telegram has no sign-in:
 * the workspace makes Zernio's bot an admin of the chat, then tells Ogen which
 * chat it is — by its public @username, which connects at once, or, for a
 * private chat, by sending the bot a one-time code from Telegram while this
 * dialog waits for it.
 *
 * A dialog and not a page because the work happens in Telegram: the steps
 * have to stay in view while the user is in the other app. Opened from the
 * Connect tile, a chat's Fix, "Add a channel or group" and onboarding — every
 * place a sign-in link would have been asked for.
 */
export function TelegramConnectDialog({
  open,
  onClose,
  initialChat = '',
  initialMode = 'public',
  onConnected,
}: {
  open: boolean
  onClose: () => void
  /** A chat to put in the username field — a Fix on a public chat. */
  initialChat?: string
  /** Which way to name the chat: `private` for a Fix on a private chat. */
  initialMode?: 'public' | 'private'
  /** After a chat has connected, before the dialog closes. */
  onConnected?: (account: TelegramAccount) => void
}) {
  const { t } = useTranslation()
  const info = useTelegramConnectInfo(open)
  // Only ever the server's: a guessed name would send people to make some
  // other account an admin of their chat.
  const bot = info.data?.bot_username ? `@${info.data.bot_username}` : null
  const [mode, setMode] = useState(initialMode)
  const [chat, setChat] = useState(initialChat)
  const [codeId, setCodeId] = useState<string | null>(null)
  const direct = useConnectTelegramChat()
  const start = useStartTelegramCode()

  const close = () => {
    setCodeId(null)
    direct.reset()
    start.reset()
    onClose()
  }

  const connected = (account: TelegramAccount) => {
    toast.success(
      t('telegram.connect.connected', {
        chat: account.display_name || `@${account.username}`,
      }),
    )
    onConnected?.(account)
    close()
  }

  const submit = () => {
    if (mode === 'private') {
      start.mutate(undefined, { onSuccess: (code) => setCodeId(code.id) })
      return
    }
    direct.mutate(chat, { onSuccess: connected })
  }

  return (
    <ModalContainer
      isOpen={open}
      onClose={close}
      title={
        codeId ? t('telegram.connect.code.title') : t('telegram.connect.title')
      }
      size="default"
    >
      {codeId ? (
        <CodeStep
          id={codeId}
          // The code names its own bot; the lookup is the fallback.
          bot={start.data?.bot_username ? `@${start.data.bot_username}` : bot}
          code={start.data?.code ?? ''}
          onConnected={connected}
          onBack={() => setCodeId(null)}
          onRestart={() => {
            setCodeId(null)
            start.mutate(undefined, { onSuccess: (code) => setCodeId(code.id) })
          }}
          onClose={close}
        />
      ) : (
        <div className="flex flex-col gap-5">
          <p className="text-sm text-tertiary-foreground">
            {t('telegram.connect.intro')}
          </p>
          <Step n={1} title={t('telegram.connect.step1')}>
            {bot ? (
              <BotChip bot={bot} />
            ) : info.isError ? (
              <div className="flex flex-wrap items-center gap-3">
                <ErrorLine>{t('telegram.connect.botFailed')}</ErrorLine>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void info.refetch()}
                >
                  <ArrowsClockwiseIcon />
                  <span>{t('telegram.connect.retry')}</span>
                </Button>
              </div>
            ) : (
              <Skeleton className="h-16 w-full" />
            )}
            <p className="text-sm">{t('telegram.connect.rights')}</p>
            {bot && (
              <div>
                <Button asChild variant="outline" size="sm">
                  <a
                    href={`https://t.me/${bot.slice(1)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ArrowSquareOutIcon />
                    <span>{t('telegram.connect.openTelegram')}</span>
                  </a>
                </Button>
              </div>
            )}
          </Step>
          <Step n={2} title={t('telegram.connect.step2')}>
            <div role="radiogroup" className="flex flex-col gap-2">
              <Choice
                selected={mode === 'public'}
                onSelect={() => setMode('public')}
                title={t('telegram.connect.publicTitle')}
                body={t('telegram.connect.publicBody')}
              >
                {mode === 'public' && (
                  <UsernameField
                    value={chat}
                    onChange={(v) => {
                      setChat(v)
                      direct.reset()
                    }}
                    onSubmit={submit}
                    error={direct.error}
                    bot={bot ?? ''}
                  />
                )}
              </Choice>
              <Choice
                selected={mode === 'private'}
                onSelect={() => setMode('private')}
                title={t('telegram.connect.privateTitle')}
                body={t('telegram.connect.privateBody')}
              />
            </div>
          </Step>
          {start.error && (
            <ErrorLine>
              {start.error instanceof EntitlementError
                ? start.error.message
                : t('telegram.connect.code.failed')}
            </ErrorLine>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={close}>
              {t('telegram.connect.cancel')}
            </Button>
            <Button
              type="button"
              variant="defaultInverted"
              onClick={submit}
              loading={direct.isPending || start.isPending}
              disabled={
                direct.isPending ||
                start.isPending ||
                (mode === 'public' && !chat.trim())
              }
            >
              {mode === 'public'
                ? t('telegram.connect.submit')
                : t('telegram.connect.next')}
            </Button>
          </div>
        </div>
      )}
    </ModalContainer>
  )
}

/** A numbered step: the mark, its title, and what to do under it. */
function Step({
  n,
  title,
  done = false,
  children,
}: {
  n: number
  title: string
  done?: boolean
  children?: ReactNode
}) {
  return (
    <section className="flex gap-3">
      <span
        aria-hidden
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-full border text-mark',
          done
            ? 'border-foreground bg-primary-foreground text-primary'
            : 'border-quaternary',
        )}
      >
        {done ? <CheckIcon weight="bold" /> : n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h3 className="text-sm leading-6 font-medium">{title}</h3>
        {children}
      </div>
    </section>
  )
}

/** The bot to add, its warning about lookalikes, and a way to copy its name. */
function BotChip({ bot }: { bot: string }) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-3 bg-secondary px-3 py-2.5">
      <TelegramLogoIcon
        weight="fill"
        className="size-8 shrink-0"
        style={{ color: '#229ED9' }}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="font-mono text-sm font-medium">{bot}</p>
        <p className="text-xs text-tertiary-foreground">
          {t('telegram.connect.lookalike')}
        </p>
      </div>
      <CopyButton
        text={bot}
        label={t('telegram.connect.copyBot')}
        aria={t('telegram.connect.copyBotLabel')}
      />
    </div>
  )
}

function CopyButton({
  text,
  label,
  aria,
}: {
  text: string
  label: string
  aria?: string
}) {
  const { t } = useTranslation()
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="shrink-0"
      aria-label={aria}
      onClick={() => {
        void navigator.clipboard
          ?.writeText(text)
          .then(() => toast.success(t('telegram.connect.copied')))
      }}
    >
      <CopyIcon />
      <span>{label}</span>
    </Button>
  )
}

/** One of the two ways to name the chat, as a radio row. */
function Choice({
  selected,
  onSelect,
  title,
  body,
  children,
}: {
  selected: boolean
  onSelect: () => void
  title: string
  body: string
  children?: ReactNode
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-md border px-4 py-3',
        selected ? 'border-accent bg-secondary' : 'border-border bg-primary',
      )}
    >
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onSelect}
        className="flex cursor-pointer items-start gap-3 text-left"
      >
        <span
          aria-hidden
          className={cn(
            'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border',
            selected ? 'border-foreground' : 'border-quaternary',
          )}
        >
          {selected && <span className="size-2 rounded-full bg-foreground" />}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-medium">{title}</span>
          <span className="block text-xs text-tertiary-foreground">{body}</span>
        </span>
      </button>
      {children}
    </div>
  )
}

/**
 * The @username field, and under it what went wrong: a name that isn't one,
 * or a chat the bot can't reach — which comes with how to fix it in Telegram.
 */
function UsernameField({
  value,
  onChange,
  onSubmit,
  error,
  bot,
}: {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  error: Error | null
  bot: string
}) {
  const { t } = useTranslation()
  const id = useId()
  const code = error instanceof ZernioError ? error.code : undefined
  const message =
    code === 'telegram_bot_not_admin'
      ? t('telegram.connect.notAdmin', { chat: value.trim() })
      : code === 'invalid_chat'
        ? t('telegram.connect.invalidChat')
        : error
          ? error instanceof EntitlementError
            ? error.message
            : connectErrorMessage(error, t)
          : null
  return (
    <div className="flex flex-col gap-2 pl-7">
      <label htmlFor={id} className="text-xs text-tertiary-foreground">
        {t('telegram.connect.usernameLabel')}
      </label>
      <Input
        id={id}
        value={value}
        autoFocus
        placeholder={t('telegram.connect.usernamePlaceholder')}
        aria-invalid={!!message}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && value.trim()) onSubmit()
        }}
      />
      {message && <ErrorLine>{message}</ErrorLine>}
      {code === 'telegram_bot_not_admin' && (
        <div className="flex gap-2 bg-secondary px-3 py-2.5 text-sm">
          <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="font-medium">{t('telegram.connect.fixTitle')}</p>
            <p>{t('telegram.connect.fixBody', { bot })}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function ErrorLine({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-xs text-destructive">
      <WarningCircleIcon
        weight="fill"
        className="mt-px size-3.5 shrink-0"
        aria-hidden
      />
      <span>{children}</span>
    </p>
  )
}

/**
 * The private-chat step: the code, how to send it, and the wait. Polls until
 * the bot has the code or its 15 minutes run out.
 */
function CodeStep({
  id,
  bot,
  code,
  onConnected,
  onBack,
  onRestart,
  onClose,
}: {
  id: string
  bot: string | null
  code: string
  onConnected: (account: TelegramAccount) => void
  onBack: () => void
  onRestart: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const state = useTelegramCodeState(id)
  const expired =
    (state.error instanceof ZernioError &&
      state.error.code === 'telegram_code_expired') ||
    state.data?.status === 'expired'
  const left = useCountdown(state.data?.expires_at)

  const account =
    state.data?.status === 'connected' ? state.data.account : undefined
  useEffect(() => {
    if (account) onConnected(account)
    // Once per connected answer; the dialog closes on it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id])

  if (expired) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex gap-2 bg-secondary px-3 py-2.5 text-sm">
          <WarningCircleIcon
            weight="fill"
            className="mt-0.5 size-4 shrink-0 text-warning"
            aria-hidden
          />
          <div className="flex flex-col gap-2">
            <p className="font-medium">
              {t('telegram.connect.code.expiredTitle')}
            </p>
            <p>{t('telegram.connect.code.expiredBody')}</p>
            <div>
              <Button
                type="button"
                variant="defaultInverted"
                size="sm"
                onClick={onRestart}
              >
                <ArrowsClockwiseIcon />
                <span>{t('telegram.connect.code.newCode')}</span>
              </Button>
            </div>
          </div>
        </div>
        <div className="flex justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('telegram.connect.cancel')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <Step n={1} done title={t('telegram.connect.code.botAdded')}>
        <p className="text-xs text-tertiary-foreground">
          {t('telegram.connect.code.botAddedNote')}
        </p>
      </Step>
      <Step n={2} title={t('telegram.connect.code.send')}>
        <div className="flex items-center gap-3 bg-secondary p-4">
          <span className="flex-1 font-mono text-3xl font-medium tracking-wider">
            {code}
          </span>
          <CopyButton text={code} label={t('telegram.connect.code.copy')} />
        </div>
        <ol className="list-decimal pl-5 text-sm">
          <li>
            {t('telegram.connect.code.howOpen', {
              bot: bot ?? t('telegram.preview.botName'),
            })}
          </li>
          <li>{t('telegram.connect.code.howForward')}</li>
          <li>{t('telegram.connect.code.howSend')}</li>
        </ol>
        {bot && (
          <div>
            <Button asChild variant="defaultInverted" size="sm">
              <a
                href={`https://t.me/${bot.slice(1)}`}
                target="_blank"
                rel="noreferrer"
              >
                <TelegramLogoIcon weight="fill" />
                <span>{t('telegram.connect.code.open', { bot })}</span>
              </a>
            </Button>
          </div>
        )}
      </Step>
      <div className="flex items-center gap-3 text-sm" role="status">
        <Spinner tone="onSurface" className="w-5" />
        <span className="flex-1">{t('telegram.connect.code.waiting')}</span>
        {left && (
          <span className="font-mono text-xs text-tertiary-foreground">
            {t('telegram.connect.code.left', { time: left })}
          </span>
        )}
      </div>
      {/* Polling keeps going through a failed check (the hook retries), so
          this is a note with a way to ask now, not the end of the wait. */}
      {state.error && !expired && (
        <div className="flex flex-wrap items-center gap-3">
          <ErrorLine>
            {t('telegram.connect.code.checkFailed', {
              reason: connectErrorMessage(state.error, t),
            })}
          </ErrorLine>
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={state.isFetching}
            onClick={() => void state.refetch()}
          >
            <ArrowsClockwiseIcon />
            <span>{t('telegram.connect.code.checkAgain')}</span>
          </Button>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onBack}>
          {t('telegram.connect.back')}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          {t('telegram.connect.cancel')}
        </Button>
      </div>
    </div>
  )
}

/** "12:41" until `until`, ticking every second; null without a time. */
function useCountdown(until: string | undefined): string | null {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!until) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [until])
  if (!until) return null
  const ms = Math.max(0, new Date(until).getTime() - now)
  const minutes = Math.floor(ms / 60_000)
  const seconds = Math.floor((ms % 60_000) / 1000)
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}
