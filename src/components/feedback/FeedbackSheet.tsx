import {
  useEffect,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { TFunction } from 'i18next'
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
import { Form, FormField } from '@/components/ui/form'
import { Segmented } from '@/components/ui/segmented'
import { useFeedbackConfig, useSendFeedback } from '@/hooks/useFeedback'
import {
  buildFeedbackContext,
  recentConsoleErrors,
} from '@/lib/feedbackContext'
import { formatDate } from '@/lib/intl'
import { ApiError } from '@/services/api/errors'
import type {
  FeedbackDetails,
  FeedbackType,
  NewFeedback,
} from '@/services/api/feedback'
import { useAuthStore } from '@/stores/authStore'
import {
  clearDraftIfUnchanged,
  currentSnapshot,
  draftMark,
  loadDraft,
  saveDraft,
  useFeedbackStore,
  type FeedbackDraft,
  type FeedbackOpener,
} from '@/stores/feedbackStore'
import { toast } from '@/stores/toastStore'
import { FEEDBACK_TYPE_ICON, FEEDBACK_TYPES } from './feedbackLook'
import {
  FeedbackTypeFields,
  MAX_EXPECTED_CHARS,
  MAX_MESSAGE_CHARS,
  type FeedbackFields,
} from './FeedbackTypeFields'
import { FeedbackUploads } from './FeedbackUploads'
import { useFeedbackUploads } from './useFeedbackUploads'
import { WhatsSent } from './WhatsSent'

type SendMutation = ReturnType<typeof useSendFeedback>

/**
 * Send feedback (CON-602, board 1): a right-side sheet over whatever screen
 * the tester is on. Not modal — the page behind keeps scrolling, and moving
 * to another screen leaves the sheet open — so the context it sends is read
 * at the moment of sending, not of opening.
 *
 * Mounted once, in the authenticated layout, and it owns the send: the form
 * inside remounts on every open, but a send it started finishes here — the
 * draft cleared, the sheet closed, the toast shown — even if the sheet was
 * closed or reopened while it ran.
 */
export function FeedbackSheet() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const open = useFeedbackStore((s) => s.open)
  const openCount = useFeedbackStore((s) => s.openCount)
  const closeSheet = useFeedbackStore((s) => s.closeSheet)
  const send = useSendFeedback()

  // Leaving the signed-in layout mid-send drops the send's callbacks with
  // this component: nothing is left saying a send runs, and an opener that
  // waited for it is not replayed for whoever signs in next.
  useEffect(
    () => () =>
      useFeedbackStore.setState({ sending: false, queuedOpener: null }),
    [],
  )

  const submit = (userId: string, input: NewFeedback) => {
    // The draft as sent: only that is cleared when the send succeeds.
    const sent = draftMark(userId)
    const store = useFeedbackStore.getState()
    store.setSending(true)
    send.mutate(input, {
      onSettled: () => {
        const { queuedOpener } = useFeedbackStore.getState()
        useFeedbackStore.setState({ sending: false, queuedOpener: null })
        // An opener that waited for the send: after a success it starts the
        // next message; after a failure it applies to this one.
        if (queuedOpener) {
          queueMicrotask(() =>
            useFeedbackStore.getState().openSheet(queuedOpener),
          )
        }
      },
      onSuccess: (created) => {
        clearDraftIfUnchanged(userId, sent)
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
    })
  }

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
        <FeedbackForm key={openCount} send={send} submit={submit} />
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

function failureOf(err: unknown, sentAt: number): SendFailure {
  if (!(err instanceof ApiError)) return { kind: 'network' }
  if (err.status === 429) {
    return {
      kind: 'rateLimited',
      until: err.retryAt ?? sentAt + 60_000,
    }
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

function detailsOf(values: FeedbackFields): FeedbackDetails | undefined {
  switch (values.type) {
    case 'bug':
      return values.expected.trim()
        ? { expected: values.expected.trim() }
        : undefined
    case 'idea':
      return values.impact ? { impact: values.impact } : undefined
    case 'praise':
      return values.quoteOk ? { quote_ok: true } : undefined
    default:
      return undefined
  }
}

/** The sheet's checks; the server's still win. Built per render, for `t`. */
const fieldsSchema = (t: TFunction) =>
  z.object({
    type: z.enum(['bug', 'idea', 'question', 'praise']),
    message: z
      .string()
      .refine((v) => v.trim().length > 0, t('feedback.sheet.error.message'))
      .refine(
        (v) => v.length <= MAX_MESSAGE_CHARS,
        t('feedback.sheet.tooLong', { max: MAX_MESSAGE_CHARS }),
      ),
    expected: z.string().max(MAX_EXPECTED_CHARS),
    impact: z.enum(['nice_to_have', 'saves_time', 'blocking']).nullable(),
    rating: z.number().int().min(1).max(5).nullable(),
    quoteOk: z.boolean(),
  })

function fieldsOf(draft: FeedbackDraft): FeedbackFields {
  const { type, message, expected, impact, rating, quoteOk } = draft
  return { type, message, expected, impact, rating, quoteOk }
}

/** An opener applied to the fields: its type, and its line at the start. */
function withOpener(
  fields: FeedbackFields,
  opener: FeedbackOpener | null,
): FeedbackFields {
  let next = fields
  if (opener?.type) next = { ...next, type: opener.type }
  if (opener?.prefill && !next.message.startsWith(opener.prefill)) {
    next = { ...next, message: opener.prefill + next.message }
  }
  return next
}

function FeedbackForm({
  send,
  submit,
}: {
  send: SendMutation
  submit: (userId: string, input: NewFeedback) => void
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.user?.id) ?? 'anonymous'
  const closeSheet = useFeedbackStore((s) => s.closeSheet)
  const [start] = useState(() => {
    const { draft, expired } = loadDraft(userId)
    return {
      draft,
      expired,
      fields: withOpener(fieldsOf(draft), useFeedbackStore.getState().opener),
    }
  })
  const form = useForm<FeedbackFields>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- zod's inferred enum types vs the API's unions, as in CampaignSettingsForm
    resolver: zodResolver(fieldsSchema(t) as any),
    defaultValues: start.fields,
    mode: 'onChange',
  })
  const [switches, setSwitches] = useState(start.draft.switches)
  const [view, setView] = useState<'form' | 'whatsSent'>('form')
  const { data: config } = useFeedbackConfig()
  const uploads = useFeedbackUploads(config, start.draft.attachments)
  const [type, message] = useWatch({
    control: form.control,
    name: ['type', 'message'],
  })
  // While a send runs nothing can change: what succeeds is what was sent,
  // and its success clears exactly that draft.
  const pending = send.isPending
  const failure = send.isError ? failureOf(send.error, send.submittedAt) : null

  // The server's refusal of the message is the field's error, so the field
  // says it is invalid and points at the text; the next edit revalidates it.
  useEffect(() => {
    if (failure?.kind !== 'message') return
    form.setError('message', {
      type: 'server',
      message: t('feedback.sheet.error.message'),
    })
  }, [failure?.kind, form, t])

  // A new open starts clean of the last attempt's error.
  useEffect(() => {
    if (!send.isPending) send.reset()
    // Once per mount: the form's key is the open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The draft follows every change, uploads and switches included. Never
  // while a send runs: the form is frozen then, so there is nothing of this
  // tab's to save, and a save could only write over a draft another tab
  // changed meanwhile.
  useEffect(() => {
    const save = () =>
      !useFeedbackStore.getState().sending &&
      saveDraft(userId, {
        ...form.getValues(),
        switches,
        attachments: uploads.attachments,
      })
    save()
    return form.subscribe({ formState: { values: true }, callback: save })
  }, [form, switches, uploads.attachments, userId])

  // An opener reaching the open sheet — "Send feedback" on an item page —
  // changes the fields in place rather than starting the form again.
  useEffect(
    () =>
      useFeedbackStore.subscribe((s, prev) => {
        if (s.openerSeq === prev.openerSeq || !s.opener) return
        const next = withOpener(form.getValues(), s.opener)
        form.setValue('type', next.type)
        form.setValue('message', next.message, { shouldValidate: true })
      }),
    [form],
  )

  const canSend =
    message.trim().length > 0 &&
    message.length <= MAX_MESSAGE_CHARS &&
    !uploads.uploading &&
    !pending

  const onSubmit = form.handleSubmit((fields) => {
    if (!canSend) return
    submit(userId, {
      type: fields.type,
      message: fields.message.trim(),
      details: detailsOf(fields),
      rating:
        fields.type === 'praise' && fields.rating ? fields.rating : undefined,
      attachmentIds: uploads.attachments.map((a) => a.id),
      context: buildFeedbackContext(
        currentSnapshot(),
        switches,
        recentConsoleErrors(),
      ),
      source: 'form',
    })
  })

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      if (view === 'form') void onSubmit()
    }
  }

  // ⌘V with an image on the clipboard attaches it, wherever the focus is.
  const onPaste = (e: ClipboardEvent) => {
    const images = Array.from(e.clipboardData.files).filter((f) =>
      f.type.startsWith('image/'),
    )
    if (images.length === 0 || !config || pending) return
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
    <Form {...form}>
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
              switches={switches}
              onBack={() => setView('form')}
              onDone={(next) => {
                setSwitches(next)
                setView('form')
              }}
            />
          ) : (
            <fieldset disabled={pending} className="contents">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <Segmented<FeedbackType>
                    value={field.value}
                    onChange={field.onChange}
                    options={typeOptions}
                    fill
                    aria-label={t('feedback.sheet.typeLabel')}
                  />
                )}
              />
              <FeedbackTypeFields type={type} />
              {config && (
                <FeedbackUploads
                  config={config}
                  tiles={uploads.tiles}
                  full={uploads.full}
                  disabled={pending}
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
            </fieldset>
          )}
        </div>

        {view === 'form' && (
          <div className="flex flex-col gap-3 border-t border-quaternary px-3 py-4 lg:px-8">
            {failure && failure.kind !== 'message' && (
              <FailureCard failure={failure} onRetry={() => void onSubmit()} />
            )}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="defaultInverted"
                size="sm"
                disabled={!canSend}
                onClick={() => void onSubmit()}
              >
                <PaperPlaneRightIcon />
                {type === 'question'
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
    </Form>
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
