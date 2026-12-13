import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { XIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useSidebar } from '@/components/ui/sidebar'
import { ZIndex } from '@/config/zIndex'
import { useFeedbackConfig, useSendFeedback } from '@/hooks/useFeedback'
import {
  buildFeedbackContext,
  DEFAULT_SWITCHES,
  recentConsoleErrors,
} from '@/lib/feedbackContext'
import {
  dismissFeedbackPrompt,
  getFeedbackPrompt,
  markFeedbackPromptShown,
  type FeedbackPrompt,
} from '@/services/api/feedback'
import { currentSnapshot } from '@/stores/feedbackStore'
import { selectActivePanel, useSettingsStore } from '@/stores/settingsStore'
import { cn } from '@/lib'
import { useToastStore } from '@/stores/toastStore'
import { FaceRating } from './FaceRating'

/** How long after the first screen settles the prompt is asked for. */
const ASK_AFTER_MS = 4_000
/** How long the thanks stays before the card goes. */
const THANKS_MS = 2_500

/** Once per page load, however often the layout remounts. */
let askedThisSession = false

const toastShowing = () => useToastStore.getState().toasts.some((t) => t.open)

/** Resolves once no toast is on screen: the card never covers one. */
function noToast(): Promise<void> {
  if (!toastShowing()) return Promise.resolve()
  return new Promise((resolve) => {
    const stop = useToastStore.subscribe(() => {
      if (toastShowing()) return
      stop()
      resolve()
    })
  })
}

/**
 * The milestone prompt (CON-602, board 3A): after the first screen settles,
 * the app asks once whether a prompt is due — first post, first campaign, two
 * weeks in — and shows it bottom-right, never over a toast and never twice in
 * a session. Send answers it as feedback; Not now or × dismisses it for good.
 */
export function FeedbackPromptCard() {
  const { t } = useTranslation()
  const id = useId()
  const { data: config } = useFeedbackConfig()
  const [prompt, setPrompt] = useState<FeedbackPrompt | null>(null)
  const [rating, setRating] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const [phase, setPhase] = useState<'asking' | 'thanks' | 'gone'>('asking')
  const send = useSendFeedback()
  // Beside the rail when it is open (it is `w-120`) and the window is wide
  // enough for both; narrower, the card stays on screen over the rail.
  const railOpen = useSettingsStore(selectActivePanel) !== null
  // The mobile menu sits below this layer: the card steps aside for it.
  const { isMobile, openMobile } = useSidebar()
  const menuCovers = isMobile && openMobile
  const recorded = useRef(false)

  useEffect(() => {
    if (!config?.prompts || askedThisSession) return
    let cancelled = false
    // Marked when the ask goes out, not when it is scheduled: a remount
    // (Strict Mode's included) cancels the timer before it has asked.
    const timer = setTimeout(() => {
      if (askedThisSession) return
      askedThisSession = true
      void (async () => {
        const due = await getFeedbackPrompt().catch(() => null)
        if (!due || cancelled) return
        await noToast()
        if (cancelled) return
        setPrompt(due)
      })()
    }, ASK_AFTER_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [config?.prompts])

  // Shown means seen: recorded once the card is first on screen, not when
  // it arrives while the mobile menu covers it.
  const visible = prompt !== null && phase !== 'gone' && !menuCovers
  useEffect(() => {
    if (!visible || !prompt || recorded.current) return
    recorded.current = true
    markFeedbackPromptShown(prompt.key).catch(() => undefined)
  }, [visible, prompt])

  useEffect(() => {
    if (phase !== 'thanks') return
    const timer = setTimeout(() => setPhase('gone'), THANKS_MS)
    return () => clearTimeout(timer)
  }, [phase])

  if (!prompt || !visible) return null

  const dismiss = () => {
    setPhase('gone')
    dismissFeedbackPrompt(prompt.key).catch(() => undefined)
  }

  const faces = prompt.answer === 'faces'
  const canSend = faces ? rating !== null : comment.trim().length > 0

  const submit = () => {
    if (!canSend || send.isPending) return
    send.mutate(
      {
        // The server sets the type from the answer: a faces rating of 4 or 5
        // is praise, lower a bug, and a text answer an idea.
        type: faces ? 'bug' : 'idea',
        message: comment.trim(),
        rating: faces ? (rating ?? undefined) : undefined,
        context: buildFeedbackContext(
          currentSnapshot(),
          DEFAULT_SWITCHES,
          recentConsoleErrors(),
        ),
        source: 'prompt',
        promptKey: prompt.key,
      },
      {
        onSuccess: () => setPhase((now) => (now === 'gone' ? now : 'thanks')),
      },
    )
  }

  return (
    <section
      aria-labelledby={`${id}-question`}
      className={cn(
        'fixed bottom-20 flex w-80 max-w-[calc(100vw-2rem)]',
        railOpen ? 'right-4 min-[56rem]:right-124' : 'right-4',
        'flex-col gap-3 rounded-xl border border-quaternary bg-popover p-4 shadow-lg animate-in fade-in-0 slide-in-from-bottom-2',
      )}
      style={{ zIndex: ZIndex.feedbackPrompt }}
    >
      {phase === 'thanks' ? (
        <p role="status" className="text-sm">
          {t('feedback.prompt.thanks')}
        </p>
      ) : (
        <>
          <div className="flex items-start gap-2">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-xs text-tertiary-foreground">
                {t('feedback.prompt.label')}
              </span>
              <h2 id={`${id}-question`} className="text-sm font-medium">
                {prompt.question}
              </h2>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="xsIcon"
              onClick={dismiss}
              aria-label={t('feedback.prompt.close')}
            >
              <XIcon />
            </Button>
          </div>
          {faces && (
            <FaceRating
              value={rating}
              onChange={setRating}
              label={prompt.question}
            />
          )}
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="min-h-16"
            placeholder={
              faces ? t('feedback.prompt.comment') : t('feedback.prompt.answer')
            }
            aria-label={
              faces ? t('feedback.prompt.comment') : t('feedback.prompt.answer')
            }
          />
          {send.isError && (
            <p role="alert" className="text-xs text-negative">
              {t('feedback.prompt.failed')}
            </p>
          )}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="defaultInverted"
              disabled={!canSend || send.isPending}
              onClick={submit}
            >
              {t('feedback.prompt.send')}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={dismiss}>
              {t('feedback.prompt.notNow')}
            </Button>
            <span className="ml-auto text-xs text-tertiary-foreground">
              {t('feedback.prompt.askedOnce')}
            </span>
          </div>
        </>
      )}
    </section>
  )
}
