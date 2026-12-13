import {
  useEffect,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import {
  InfoIcon,
  PaperPlaneRightIcon,
  WarningIcon,
} from '@phosphor-icons/react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { useFeedbackConfig, useSendFeedback } from '@/hooks/useFeedback'
import {
  buildFeedbackContext,
  recentConsoleErrors,
} from '@/lib/feedbackContext'
import { formatDate } from '@/lib/intl'
import { ApiError } from '@/services/api/errors'
import type { FeedbackDetails, FeedbackType } from '@/services/api/feedback'
import { useAuthStore } from '@/stores/authStore'
import {
  clearDraft,
  currentSnapshot,
  loadDraft,
  saveDraft,
  useFeedbackStore,
  type FeedbackDraft,
} from '@/stores/feedbackStore'
import { toast } from '@/stores/toastStore'
import { FEEDBACK_TYPE_ICON, FEEDBACK_TYPES } from './feedbackLook'
import { FeedbackTypeFields, MAX_MESSAGE_CHARS } from './FeedbackTypeFields'
import { FeedbackUploads } from './FeedbackUploads'
import { useFeedbackUploads } from './useFeedbackUploads'
import { WhatsSent } from './WhatsSent'

/**
 * Send feedback (CON-602, board 1): a right-side sheet over whatever screen
 * the tester is on. Not modal — the page behind keeps scrolling, and moving
 * to another screen leaves the sheet open — so the context it sends is read
 * at the moment of sending, not of opening.
 *
 * Mounted once, in the authenticated layout. The form inside remounts on
 * every open, so it starts from the saved draft and whatever the opener asked
 * for (a type, a `Re: FB-n` line).
 */
export function FeedbackSheet() {
  const { t } = useTranslation()
  const open = useFeedbackStore((s) => s.open)
  const openCount = useFeedbackStore((s) => s.openCount)
  const closeSheet = useFeedbackStore((s) => s.closeSheet)

  return (
    <Sheet
      open={open}
      modal={false}
      onOpenChange={(next) => {
        if (!next) closeSheet()
      }}
    >
      <SheetContent
        ariaTitle={t('feedback.sheet.title')}
        // Clicking the page behind — another screen, the sidebar — is what a
        // non-modal sheet is for; only Esc, × and Cancel close it.
        onInteractOutside={(e) => e.preventDefault()}
        className="border-l border-quaternary shadow-lg"
      >
        <FeedbackForm key={openCount} />
      </SheetContent>
    </Sheet>
  )
}

/** Why the last send failed, for the card above the footer. */
type SendFailure =
  | { kind: 'network' }
  | { kind: 'rateLimited'; until: number }
  | { kind: 'message' }
  | { kind: 'invalid' }
  | { kind: 'attachment' }
  | { kind: 'contextTooLarge' }

function failureOf(err: unknown, now: number): SendFailure {
  if (!(err instanceof ApiError)) return { kind: 'network' }
  if (err.status === 429) {
    return { kind: 'rateLimited', until: now + (err.retryAfter ?? 60) * 1000 }
  }
  if (err.code === 'attachment_invalid') return { kind: 'attachment' }
  if (err.code === 'context_too_large') return { kind: 'contextTooLarge' }
  if (err.code === 'invalid_feedback') {
    return err.body?.field === 'message'
      ? { kind: 'message' }
      : { kind: 'invalid' }
  }
  return { kind: 'network' }
}

function detailsOf(draft: FeedbackDraft): FeedbackDetails | undefined {
  switch (draft.type) {
    case 'bug':
      return draft.expected.trim()
        ? { expected: draft.expected.trim() }
        : undefined
    case 'idea':
      return draft.impact ? { impact: draft.impact } : undefined
    case 'praise':
      return draft.quoteOk ? { quote_ok: true } : undefined
    default:
      return undefined
  }
}

function FeedbackForm() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.user?.id) ?? 'anonymous'
  const closeSheet = useFeedbackStore((s) => s.closeSheet)
  const [start] = useState(() => {
    const { opener } = useFeedbackStore.getState()
    const { draft, expired } = loadDraft(userId)
    let next = draft
    if (opener?.type) next = { ...next, type: opener.type }
    if (opener?.prefill && !next.message.startsWith(opener.prefill)) {
      next = { ...next, message: opener.prefill + next.message }
    }
    return { draft: next, expired }
  })
  const [draft, setDraft] = useState(start.draft)
  const [view, setView] = useState<'form' | 'whatsSent'>('form')
  const [failure, setFailure] = useState<SendFailure | null>(null)
  const { data: config } = useFeedbackConfig()
  const uploads = useFeedbackUploads(config, start.draft.attachments)
  const send = useSendFeedback()

  // The draft follows every change, uploads included, until a send clears it.
  useEffect(() => {
    saveDraft(userId, { ...draft, attachments: uploads.attachments })
  }, [draft, uploads.attachments, userId])

  const patch = (next: Partial<FeedbackDraft>) => {
    setDraft((d) => ({ ...d, ...next }))
    if (failure?.kind === 'message' || failure?.kind === 'invalid') {
      setFailure(null)
    }
  }

  const message = draft.message.trim()
  const canSend =
    message.length > 0 &&
    draft.message.length <= MAX_MESSAGE_CHARS &&
    !uploads.uploading &&
    !send.isPending

  const submit = () => {
    if (!canSend) return
    setFailure(null)
    send.mutate(
      {
        type: draft.type,
        message,
        details: detailsOf(draft),
        rating:
          draft.type === 'praise' && draft.rating ? draft.rating : undefined,
        attachmentIds: uploads.attachments.map((a) => a.id),
        context: buildFeedbackContext(
          currentSnapshot(),
          draft.switches,
          recentConsoleErrors(),
        ),
        source: 'form',
      },
      {
        onSuccess: (created) => {
          clearDraft(userId)
          closeSheet()
          toast.success(t('feedback.sheet.sent', { id: created.displayId }), {
            description: t('feedback.sheet.sentBody'),
            action: {
              label: t('feedback.sheet.view'),
              onClick: () =>
                void navigate({
                  to: '/feedback/$feedbackId',
                  params: { feedbackId: created.id },
                }),
            },
          })
        },
        onError: (err) => setFailure(failureOf(err, Date.now())),
      },
    )
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      submit()
    }
  }

  // ⌘V with an image on the clipboard attaches it, wherever the focus is.
  const onPaste = (e: ClipboardEvent) => {
    const images = Array.from(e.clipboardData.files).filter((f) =>
      f.type.startsWith('image/'),
    )
    if (images.length === 0 || !config) return
    e.preventDefault()
    const stamp = formatDate(new Date(), {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).replace(/[/:]/g, '.')
    uploads.add(
      images.map((image) =>
        image.type === 'image/png'
          ? new File(
              [image],
              t('feedback.uploads.screenshotName', { date: stamp }),
              { type: image.type },
            )
          : image,
      ),
    )
  }

  const typeOptions = FEEDBACK_TYPES.map((type) => {
    const TypeIcon = FEEDBACK_TYPE_ICON[type]
    return {
      value: type,
      label: t(`feedback.type.${type}`),
      icon: <TypeIcon />,
    }
  })

  return (
    <div
      className="flex h-full min-h-0 flex-col"
      onKeyDown={onKeyDown}
      onPaste={onPaste}
    >
      <SheetHeader className="pr-14 lg:pr-20">
        <SheetTitle>{t('feedback.sheet.title')}</SheetTitle>
        <SheetDescription>
          <Trans
            i18nKey="feedback.sheet.subtitle"
            components={{
              mine: (
                <button
                  type="button"
                  className="font-medium text-foreground underline underline-offset-2"
                  onClick={() => {
                    closeSheet()
                    void navigate({ to: '/feedback' })
                  }}
                />
              ),
            }}
          />
        </SheetDescription>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-3 pb-6 lg:px-8">
        {view === 'whatsSent' ? (
          <WhatsSent
            switches={draft.switches}
            onBack={() => setView('form')}
            onDone={(switches) => {
              patch({ switches })
              setView('form')
            }}
          />
        ) : (
          <>
            <Segmented<FeedbackType>
              value={draft.type}
              onChange={(type) => patch({ type })}
              options={typeOptions}
              fill
              aria-label={t('feedback.sheet.typeLabel')}
            />
            <FeedbackTypeFields
              fields={draft}
              onChange={patch}
              messageError={
                failure?.kind === 'message'
                  ? t('feedback.sheet.error.message')
                  : undefined
              }
            />
            {config && (
              <FeedbackUploads
                config={config}
                tiles={uploads.tiles}
                full={uploads.full}
                onFiles={uploads.add}
                onRemove={uploads.remove}
                onRetry={uploads.retry}
              />
            )}
            {start.expired && (
              <p role="status" className="text-xs text-warning">
                {t('feedback.sheet.draftExpired')}
              </p>
            )}
            <p className="flex gap-2 text-xs text-tertiary-foreground">
              <InfoIcon className="mt-px size-4 shrink-0" />
              <span>
                <Trans
                  i18nKey="feedback.sheet.sentWith"
                  components={{
                    more: (
                      <button
                        type="button"
                        className="font-medium text-foreground underline underline-offset-2"
                        onClick={() => setView('whatsSent')}
                      />
                    ),
                  }}
                />
              </span>
            </p>
          </>
        )}
      </div>

      {view === 'form' && (
        <div className="flex flex-col gap-3 border-t border-quaternary px-3 py-4 lg:px-8">
          {failure && failure.kind !== 'message' && (
            <FailureCard failure={failure} onRetry={submit} />
          )}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="defaultInverted"
              size="sm"
              disabled={!canSend}
              onClick={submit}
            >
              <PaperPlaneRightIcon />
              {draft.type === 'question'
                ? t('feedback.sheet.sendQuestion')
                : t('feedback.sheet.send')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={closeSheet}
            >
              {t('feedback.sheet.cancel')}
            </Button>
            <span className="ml-auto text-xs text-tertiary-foreground">
              {t('feedback.sheet.sendHint')}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

function FailureCard({
  failure,
  onRetry,
}: {
  failure: SendFailure
  onRetry: () => void
}) {
  const { t } = useTranslation()
  const text =
    failure.kind === 'rateLimited'
      ? t('feedback.sheet.error.rateLimited', {
          time: formatDate(failure.until, {
            hour: '2-digit',
            minute: '2-digit',
          }),
        })
      : failure.kind === 'attachment'
        ? t('feedback.sheet.error.attachment')
        : failure.kind === 'contextTooLarge'
          ? t('feedback.sheet.error.contextTooLarge')
          : failure.kind === 'invalid'
            ? t('feedback.sheet.error.invalid')
            : t('feedback.sheet.error.body')

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2.5"
    >
      <WarningIcon className="mt-0.5 size-5 shrink-0 text-warning" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm font-medium">{t('feedback.sheet.error.title')}</p>
        <p className="text-xs text-secondary-foreground">{text}</p>
      </div>
      {failure.kind === 'network' && (
        <Button type="button" size="xs" variant="outline" onClick={onRetry}>
          {t('feedback.sheet.error.retry')}
        </Button>
      )}
    </div>
  )
}
