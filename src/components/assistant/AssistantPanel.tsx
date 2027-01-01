import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { ListBulletsIcon } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { RailPanel } from '@/components/page-primitives/RailPanel'
import { UpgradeDialog } from '@/components/entitlements/UpgradeDialog'
import { useUpgradeGate } from '@/components/entitlements/useUpgradeGate'
import { Logo } from '@/components/Logo'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/styles'
import { formatDate } from '@/lib/intl'
import { useAssistantStore } from '@/stores/assistantStore'
import { selectActivePanel, useSettingsStore } from '@/stores/settingsStore'
import { AssistantComposer } from './AssistantComposer'
import { AssistantReply } from './AssistantReply'
import { ContextChip, ContextChipHelper } from './ContextChip'
import { ScreenMarker } from './ScreenMarker'
import { ResolvedLine } from './blocks'
import { turnMarkers } from '@/lib/assistantView'
import { StarterChips } from './StarterChips'
import { useMarkerDetail } from './useMarkerDetail'
import { ThreadStatusSummary } from './ThreadStatusSummary'
import { ThreadEmptyState } from './ThreadEmptyState'
import { ThreadList } from './ThreadList'
import { UserMessage } from './UserMessage'
import { FromReview } from './FromReview'
import { reviewFindingOf } from '@/lib/viewContext'
import type { AssistantThread } from '@/types/assistant'

/**
 * How the server records a waiting request coming back once its source is
 * read (CON-484) — its fixed wording, like the answer prefixes; change both
 * ends together.
 */
const SOURCE_READY = /^Source ready: “(.*)”$/

/** How far off the bottom still counts as reading the newest turn, in px. */
const FOLLOW_WITHIN = 48

/**
 * The assistant, hosted in the right sidebar. It shows either the list of open
 * threads or one thread's conversation; a thread is started from its subject's
 * page but stays reachable — and keeps running — from anywhere.
 *
 * The panel stays mounted while the sidebar shows something else, so the
 * thread and the draft survive panel switches.
 */
export function AssistantPanel({ onClose }: { onClose?: () => void }) {
  const activeId = useAssistantStore((s) => s.activeThreadId)
  const thread = useAssistantStore((s) =>
    s.activeThreadId ? s.threads[s.activeThreadId] : undefined,
  )
  const loadHistory = useAssistantStore((s) => s.loadHistory)
  const selectThread = useAssistantStore((s) => s.selectThread)
  const send = useAssistantStore((s) => s.send)
  const cancel = useAssistantStore((s) => s.cancel)
  const { t } = useTranslation()
  const scrollRef = useRef<HTMLDivElement>(null)
  // Gated on the send, not on opening the panel. The assistant is the rail's
  // floor — it is open before anyone decides to use it — so "opened it" is not
  // a moment of intent here the way it is for a button. Sending is.
  const gate = useUpgradeGate('assistant_multiplier')

  // A starter fills the composer rather than sending: every campaign
  // capability except the reviews writes, so the user gets the last word.
  const [prefill, setPrefill] = useState<{ text: string; token: number }>()
  const [suggesting, setSuggesting] = useState(false)
  const prefillToken = useRef(0)
  const pick = useCallback((text: string) => {
    prefillToken.current += 1
    setPrefill({ text, token: prefillToken.current })
    // The draft is now the suggestion — leaving the list open would only push
    // the thread up while the user edits it.
    setSuggesting(false)
  }, [])
  const prefilled = useCallback(() => setPrefill(undefined), [])

  useEffect(() => {
    if (activeId) void loadHistory(activeId)
  }, [activeId, loadHistory])

  // Looking at a thread is what marks it read — not opening the rail, and not
  // being the thread that happens to be selected. The panel stays mounted
  // behind every other panel and keeps its thread selected across navigation,
  // so without the resolved-panel check a turn could finish "read" while a
  // quality report covered it. This is also the only path in: reopening the
  // rail onto the thread you were already in never goes through `selectThread`,
  // which is where the other half of the marking lives.
  const panelShowing = useSettingsStore(selectActivePanel) === 'assistant'
  const markRead = useAssistantStore((s) => s.markRead)
  const unread = thread?.unread
  useEffect(() => {
    if (panelShowing && activeId && unread) markRead(activeId)
  }, [panelShowing, activeId, unread, markRead])

  // A draft asked for from elsewhere in the app (an overview CTA) lands in the
  // composer exactly like a starter chip — filled in, never sent.
  const prefillRequest = useAssistantStore((s) => s.prefillRequest)
  const clearPrefillRequest = useAssistantStore((s) => s.clearPrefillRequest)
  useEffect(() => {
    if (!prefillRequest || prefillRequest.threadId !== activeId) return
    pick(prefillRequest.text)
    clearPrefillRequest()
  }, [prefillRequest, activeId, pick, clearPrefillRequest])

  // Whether the reader is at the newest turn. Kept from their scrolling rather
  // than measured as a turn grows, when the bottom has already moved away.
  const following = useRef(true)
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onScroll = () => {
      following.current =
        el.scrollHeight - el.scrollTop - el.clientHeight <= FOLLOW_WITHIN
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  // Pin to the newest turn. Streaming grows the last turn rather than adding
  // one, so this tracks its length too — but only while the reader is at the
  // bottom: a reply can take a minute, and one who has scrolled up to an
  // earlier turn is left there. Opening a thread and starting a turn in it
  // both go to the bottom regardless.
  //
  // Layout, not passive: a thread's history arrives all at once, and a passive
  // effect runs *after* the browser has painted it — so the panel showed the
  // top of the conversation for a frame and then snapped to the bottom. Moving
  // the write before paint means the newest turn is simply where the panel
  // opens.
  const turns = thread?.turns
  const streamLength =
    turns && turns.length > 0 ? turns[turns.length - 1].content.length : 0
  const turnCount = turns?.length ?? 0
  const running = thread?.status === 'running'
  const shown = useRef({ activeId, running })
  useLayoutEffect(() => {
    const before = shown.current
    shown.current = { activeId, running }
    const opened = before.activeId !== activeId
    // The run starting, not a turn being added: history that loads late adds
    // turns too, above a reply the reader may have scrolled away from.
    const started = running && !before.running
    if (opened || started) following.current = true
    const el = scrollRef.current
    if (el && following.current) el.scrollTop = el.scrollHeight
  }, [activeId, running, turnCount, streamLength])

  // An unused thread *is* the starter menu, so the lightbulb starts lit and
  // keeps owning the chips — it just toggles them where they already are.
  const isEmpty = Boolean(thread?.loaded && thread.turns.length === 0)
  const chipsInFooter = suggesting && !isEmpty
  useEffect(() => {
    setSuggesting(isEmpty)
  }, [activeId, isEmpty])

  return (
    <RailPanel
      title={t('assistant.panel.title')}
      onClose={onClose}
      className="h-full"
      bodyClassName="flex-1 gap-6"
      scrollRef={scrollRef}
      actions={<ThreadStatusSummary />}
      // What goes with the next message, beside the title (8.1-A).
      context={thread && <ContextChip subject={thread.subject} />}
      // The panel's square, and the one place the rail says what the title
      // beside it heads: a list of conversations. As tall as the title's line,
      // since the header is one line in the 56px band.
      leading={
        <span
          aria-hidden
          className={cn(
            'flex size-7 shrink-0 items-center justify-center',
            // Its own fill, unlike the type beside it: the mark is an object,
            // and a thread scrolling through the inside of a bordered square
            // reads as a hole in the header rather than as translucency.
            'bg-primary border border-border text-tertiary-foreground transition-colors',
            // Only lights up when the block is a way back to the list — on the
            // list itself there is nowhere to go and it is just the mark.
            'group-hover/title:border-foreground group-hover/title:text-foreground',
          )}
        >
          <ListBulletsIcon className="size-4" />
        </span>
      }
      // Only inside a thread does the header have somewhere to go; on the list
      // itself it is just a heading.
      onTitleClick={thread ? () => selectThread(null) : undefined}
      titleLabel={thread ? t('assistant.panel.back') : undefined}
      // The composer is its own 56px row — the header's band, at the foot —
      // so the section adds no padding above or below it, and 8px at the
      // sides: the field's focused fill runs to the section's edges, and the
      // buttons sit just inside them.
      footerClassName="px-2 py-0 lg:px-2"
      footer={
        thread && (
          // Keyed by thread: openThread can swap the active thread without
          // unmounting the panel, and the composer's local draft must not
          // follow into the next conversation.
          <div
            key={thread.id}
            className={cn('flex flex-col gap-2', chipsInFooter && 'pt-3')}
          >
            {/* In an empty thread the chips are the body's, not the footer's. */}
            {chipsInFooter && (
              // In from the section's 8px to the thread's own edge.
              <div className="px-4">
                <StarterChips
                  kind={thread.subject.kind}
                  onPick={pick}
                  disabled={running}
                  placement="footer"
                />
              </div>
            )}
            <ContextChipHelper
              subject={thread.subject}
              firstRun={thread.loaded && thread.turns.length === 0}
            />
            <AssistantComposer
              onSend={(text) =>
                gate.intent(() => {
                  void send(thread.id, text)
                })()
              }
              running={running}
              onCancel={() => cancel(thread.id)}
              placeholder={
                hasLiveOffer(thread)
                  ? t('assistant.proposal.placeholder')
                  : t(PLACEHOLDER[thread.subject.kind])
              }
              prefill={prefill}
              onPrefilled={prefilled}
              onToggleSuggestions={() => setSuggesting((s) => !s)}
              suggestionsOpen={suggesting}
            />
            <UpgradeDialog gate={gate} />
          </div>
        )
      }
    >
      {thread ? (
        <ThreadView thread={thread} onPick={pick} showStarters={suggesting} />
      ) : (
        <ThreadList />
      )}
    </RailPanel>
  )
}

/** An offer is waiting on the user, so a typed "yes" would run it. */
function hasLiveOffer(thread: AssistantThread): boolean {
  return thread.turns.some((turn) =>
    turn.proposals?.some((p) => p.status === 'pending'),
  )
}

const PLACEHOLDER = {
  campaign: 'assistant.panel.placeholderCampaign',
  post: 'assistant.panel.placeholderPost',
  workspace: 'assistant.panel.placeholderWorkspace',
} as const satisfies Record<AssistantThread['subject']['kind'], string>

function ThreadView({
  thread,
  onPick,
  showStarters,
}: {
  thread: AssistantThread
  onPick: (text: string) => void
  showStarters: boolean
}) {
  const { t } = useTranslation()
  const markerDetail = useMarkerDetail()
  if (!thread.loaded) {
    return (
      <div className="flex flex-col gap-3" aria-busy>
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    )
  }

  if (thread.turns.length === 0) {
    return (
      <ThreadEmptyState
        kind={thread.subject.kind}
        onPick={onPick}
        showStarters={showStarters}
      />
    )
  }

  // Where the screen changed between turns, a quiet line says so — from each
  // turn's stored view context, so a reloaded thread draws the same markers.
  const markers = turnMarkers(t, thread.turns, markerDetail)
  const rows = thread.turns.map((turn) => {
    if (turn.role !== 'user') {
      return (
        <AssistantReply
          key={turn.id}
          turn={turn}
          threadId={thread.id}
          running={thread.status === 'running'}
        />
      )
    }
    // The server's record of an offer answered from its card is not something
    // the user typed: it reads as the line the card collapsed into.
    if (turn.answer) {
      const summary = turn.content.replace(
        /^(Confirmed|Dismissed|Stale|Expired): /,
        '',
      )
      const time =
        turn.answer === 'confirmed'
          ? formatDate(turn.at, { hour: 'numeric', minute: '2-digit' })
          : null
      return (
        <ResolvedLine key={turn.id} ran={turn.answer === 'confirmed'}>
          {time
            ? t('assistant.proposal.confirmedAt', { summary, time })
            : t(`assistant.proposal.${turn.answer}`, { summary })}
        </ResolvedLine>
      )
    }
    // A request that waited on a source, offered again once it is read
    // (CON-484): the server records the moment as a turn of its own, which
    // nobody typed, so it reads as a divider before the fresh offer.
    const ready = SOURCE_READY.exec(turn.content)
    if (ready)
      return (
        <ScreenMarker
          key={turn.id}
          text={t('assistant.proposal.sourceReady', { title: ready[1] })}
        />
      )
    const marker = markers.get(turn.id)
    // A message sent from a review finding quotes the finding (CON-495).
    const finding = reviewFindingOf(turn.view)
    return (
      <Fragment key={turn.id}>
        {marker && <ScreenMarker text={marker} />}
        {finding ? (
          <FromReview finding={finding} />
        ) : (
          <UserMessage content={turn.content} />
        )}
      </Fragment>
    )
  })

  return (
    <>
      {rows}
      {thread.status === 'running' && (
        <Logo variant="mark" loading className="size-8 shrink-0 text-accent" />
      )}
    </>
  )
}
