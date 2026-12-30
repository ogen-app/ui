import { Fragment } from 'react'
import { ArrowRightIcon, WarningIcon } from '@phosphor-icons/react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import type { TFunction } from 'i18next'
import { parseAssistantMarkup, type InlineSpan } from '@/lib/assistantMarkup'
import { turnFixes } from '@/lib/assistantFindings'
import { ThinkingTimeline } from './ThinkingTimeline'
import { hasResultCard, ResultCard } from './ResultCard'
import { OfferOutcome } from './OfferOutcome'
import { AdaptationsResults } from './AdaptationsResults'
import { SourcesCard, StateCitation } from './CampaignStateLines'
import { ProposalCard } from './ProposalCard'
import { UiActionRows } from './UiActionRows'
import { FindingsBlock } from './FindingsBlock'
import { AnalyticsResults } from './AnalyticsResults'
import { AssetsResults } from './AssetsResults'
import { WorkspaceResults } from './WorkspaceResults'
import { IdeaReadOnly, IdeasResults, LiveDrafts } from './IdeasResults'
import { FoundationResults } from './FoundationResults'
import { RepairResults } from './RepairResults'
import { LineDiff } from '@/components/ui/line-diff'
import { AssistantThumbs } from '@/components/feedback/AssistantThumbs'
import { useAssistantStore } from '@/stores/assistantStore'
import { postKey } from '@/hooks/usePost'
import { SEQUENCE_SLUG } from '@/lib/threadSequence'
import { getPost } from '@/services/api/posts'
import { cn } from '@/lib'
import { counted } from '@/lib/intl'
import {
  subjectCampaignId,
  type AssistantAction,
  type AssistantTurn,
} from '@/types/assistant'

function Inline({ spans }: { spans: InlineSpan[] }) {
  return (
    <>
      {spans.map((span, i) => (
        <Fragment key={i}>
          {span.bold ? (
            <strong className="font-semibold">{span.text}</strong>
          ) : (
            span.text
          )}
        </Fragment>
      ))}
    </>
  )
}

/**
 * An assistant turn. Replies are plain reading text — no bubble, no avatar —
 * so the panel reads as a document the assistant is writing into, and the
 * user's own bubbles are the only punctuation in the column.
 */
export function AssistantReply({
  turn,
  threadId,
  running = false,
}: {
  turn: AssistantTurn
  threadId: string
  /** A turn is in flight in this thread: offers can't be answered meanwhile. */
  running?: boolean
}) {
  const { t } = useTranslation()
  const undo = useAssistantStore((s) => s.undo)
  const blocks = parseAssistantMarkup(turn.content)
  const steps = turn.steps ?? []
  const settled = !turn.streaming && !turn.failed
  // The retry offer is drawn as OfferOutcome's RETRY, which shows only under
  // what was left undone; without that list it keeps its own card.
  const retryId = turn.answered?.notMade.length
    ? turn.answered.retryProposalId
    : undefined
  const subject = useAssistantStore((s) => s.threads[threadId]?.subject)
  // The screen the question came from: the nearest user turn before this one.
  const askedFrom = useAssistantStore((s) => {
    const turns = s.threads[threadId]?.turns ?? []
    const at = turns.findIndex((x) => x.id === turn.id)
    for (let i = at - 1; i >= 0; i--) {
      if (turns[i].role === 'user' && turns[i].view) return turns[i].view
    }
    return undefined
  })
  const showCard = settled && hasResultCard(turn.details)
  const campaignId = subject ? subjectCampaignId(subject) : undefined
  const drawnElsewhere = offersDrawnInPlace(turn)
  // A retry's run, summed with the run it retried (CON-482): the first run's
  // total, found through the offer this turn answered and its `retryOf`.
  const retriedTotal = useAssistantStore((s) => {
    const turns = s.threads[threadId]?.turns ?? []
    const answered = new Set((turn.resolved ?? []).map((r) => r.id))
    if (answered.size === 0) return 0
    const offers = turns.flatMap((x) => x.proposals ?? [])
    const retried = offers.find((p) => answered.has(p.id) && p.retryOf)
    if (!retried?.retryOf) return 0
    const first = turns.find((x) =>
      x.resolved?.some((r) => r.id === retried.retryOf),
    )
    return first?.answered?.total ?? 0
  })
  // A fresh offer made for a stale one is drawn under it (CON-482), so its
  // own turn leaves it out.
  const staleIds = useAssistantStore(
    useShallow((s) =>
      (s.threads[threadId]?.turns ?? []).flatMap((x) =>
        (x.proposals ?? [])
          .filter((p) => p.status === 'stale')
          .map((p) => p.id),
      ),
    ),
  )
  const footer = !showCard && turn.action ? actionLabel(t, turn.action) : null

  return (
    <div className="flex flex-col gap-3">
      {steps.length > 0 && (
        <ThinkingTimeline
          steps={steps}
          streaming={turn.streaming === true}
          startedAt={turn.startedAt ?? 0}
          endedAt={turn.endedAt ?? null}
        />
      )}

      {turn.failed ? (
        <p className="flex items-start gap-2 text-sm/[1.6] text-destructive">
          <WarningIcon className="mt-1 size-4 shrink-0" />
          <span>{turn.content}</span>
        </p>
      ) : (
        <div className="flex flex-col gap-4 text-sm/[1.6] text-foreground">
          {blocks.map((block, i) =>
            block.kind === 'paragraph' ? (
              <p key={i}>
                <Inline spans={block.spans} />
              </p>
            ) : (
              <ListBlock key={i} ordered={block.ordered} items={block.items} />
            ),
          )}
        </div>
      )}

      {/* The structured result behind the action — campaign turns only. A
          replace's drafts are its REPLACED card's, not a card of their own
          (CON-483). */}
      {showCard && turn.details && (
        <ResultCard
          campaignId={campaignId}
          details={
            turn.answered?.replaced
              ? { ...turn.details, draftedPosts: undefined }
              : turn.details
          }
          undo={{
            states: turn.undo ?? {},
            onUndo: (undoId) => void undo(threadId, turn.id, undoId),
          }}
        />
      )}

      {/* A calendar check's findings, each with its fixes. */}
      {settled && turn.findings && (
        <FindingsBlock
          threadId={threadId}
          turnId={turn.id}
          findings={turn.findings}
          ignored={turn.ignored}
          proposals={turn.proposals}
          disabled={running}
        />
      )}

      {/* The review, the optimise plan and the post fixes (CON-462). */}
      {settled && turn.repair && (
        <RepairResults
          threadId={threadId}
          turnId={turn.id}
          results={turn.repair}
          ignored={turn.ignored}
          proposals={turn.proposals}
          undoStates={turn.undo ?? {}}
          disabled={running}
        />
      )}

      {/* The lines a post edit rewrote (CON-495). */}
      {settled && turn.postLines && <LineDiff runs={turn.postLines} />}

      {/* What the assets pack's tools found (CON-460). */}
      {settled && turn.assets && subject && (
        <AssetsResults
          threadId={threadId}
          turnId={turn.id}
          subject={subject}
          results={turn.assets}
          undoStates={turn.undo ?? {}}
          disabled={running}
        />
      )}

      {/* What the brand tools did (CON-461). */}
      {settled && turn.foundation && (
        <FoundationResults
          threadId={threadId}
          turnId={turn.id}
          results={turn.foundation}
          undoStates={turn.undo ?? {}}
          ignored={turn.ignored}
          proposals={turn.proposals}
          view={askedFrom}
          disabled={running}
        />
      )}

      {/* What the analytics tools read, each citing its filters (CON-463). */}
      {settled && turn.analytics && (
        <AnalyticsResults results={turn.analytics} />
      )}

      {/* What the workspace pack read or changed (CON-464). */}
      {settled && turn.workspace && (
        <WorkspaceResults
          threadId={threadId}
          turnId={turn.id}
          results={turn.workspace}
          undoStates={turn.undo ?? {}}
        />
      )}

      {/* Drafts from ideas as they are written (CON-481), until the turn's
          summary replaces them. */}
      {turn.streaming && turn.liveDrafts && (
        <LiveDrafts drafts={turn.liveDrafts} />
      )}

      {/* A refusal the server named: an analysed idea's words (CON-481). */}
      {settled && turn.refusals?.some((r) => r.code === 'idea_read_only') && (
        <IdeaReadOnly />
      )}

      {/* What the ideas pack read or changed (CON-465/466). */}
      {settled && turn.ideas && (
        <IdeasResults
          threadId={threadId}
          turnId={turn.id}
          campaignId={subject ? subjectCampaignId(subject) : undefined}
          findFilter={findFilter(turn)}
          results={turn.ideas}
          undoStates={turn.undo ?? {}}
        />
      )}

      {/* What the turn did to the screen behind the rail. */}
      {settled && turn.uiActions && turn.uiActions.length > 0 && (
        <UiActionRows
          threadId={threadId}
          turnId={turn.id}
          actions={turn.uiActions}
        />
      )}

      {/* How an offer answered from its card went: what it left undone,
          with RETRY, and a tagging's UNDO (CON-467). */}
      {settled && turn.answered && (
        <OfferOutcome
          threadId={threadId}
          turnId={turn.id}
          outcome={turn.answered}
          retry={turn.proposals?.find((p) => p.id === retryId)}
          retriedTotal={retriedTotal || undefined}
          undoStates={turn.undo ?? {}}
          undoRefused={turn.undoRefused}
          draftWarnings={turn.details?.draftedPosts?.warnings}
          disabled={running}
        />
      )}

      {/* Offers this turn made, waiting for a yes — or answered since. A
          waiting retry is the RETRY above rather than a card of its own, and
          a lapsed one is the ASK AGAIN there. */}
      {settled &&
        turn.proposals
          ?.filter(
            (p) =>
              p.id !== retryId ||
              (p.status !== 'pending' && p.status !== 'expired'),
          )
          // A finding's fix and the optimise plan draw their own offers, in
          // the row or the plan; a second card would answer the same offer.
          .filter((p) => !drawnElsewhere.has(p.id))
          .filter((p) => !p.replaces || !staleIds.includes(p.replaces))
          .map((proposal) => (
            <ProposalCard
              key={proposal.id}
              threadId={threadId}
              proposal={proposal}
              disabled={running}
            />
          ))}

      {/* What the reply says it relied on (CON-511): the campaign's sources
          when it cites them, and one quiet line citing the figures. */}
      {settled && turn.campaignState?.cites && (
        <>
          {turn.campaignState.cites.includes('sources') && (
            <SourcesCard
              state={turn.campaignState.state}
              campaignId={campaignId}
            />
          )}
          <StateCitation
            state={turn.campaignState.state}
            cites={turn.campaignState.cites}
          />
        </>
      )}

      {/* A clone the turn created — an opt-in jump to the new post's editor
          (CON-59). The source thread stays put; the user chooses to switch. */}
      {settled && turn.clone && <CloneCard clone={turn.clone} />}

      {/* A post and its adaptations (CON-642): the drafts made, the posts a
          carry-over updated, how the post did on every platform. */}
      {settled && turn.adaptations && (
        <AdaptationsResults results={turn.adaptations} subject={subject} />
      )}

      {/* What the turn did to its subject, once it's settled. */}
      {settled && (footer || turn.saveVersion) && (
        <p className="text-xs text-tertiary-foreground">
          {footer}
          {turn.saveVersion && (
            <>
              {' · '}
              <span className="text-foreground">
                {t('assistant.footer.versionSaved')}
              </span>
              {turn.versionNote && `: ${turn.versionNote}`}
            </>
          )}
        </p>
      )}

      {/* Was it a good answer? Model replies that were stored only — a
          rating targets the stored message (CON-602). */}
      {settled && turn.messageId && (
        <AssistantThumbs messageId={turn.messageId} />
      )}
    </div>
  )
}

/**
 * The one-line footer under a reply. It only appears when no result card
 * did — the card always says it better — which in practice means turns
 * restored from history, whose result payload the server doesn't persist.
 */
function actionLabel(t: TFunction, action: AssistantAction): string | null {
  // A plain answer needs no footer: the prose is the whole of what happened.
  // `noted` gets its own line rather than "post updated" — the body was
  // deliberately left alone (CON-188), so the note is all that changed.
  if (action === 'answered') return null
  return t(`assistant.footer.${action}`)
}

/**
 * A jump to a clone the turn just created. Non-hijacking by design: the source
 * thread stays active, and following the link lands on the clone's editor —
 * which, on arrival, binds the assistant to the clone's own thread. The rail is
 * left open, same as the thread list's "open the post" affordance: you asked to
 * see the clone, not to dismiss the assistant that made it.
 */
function CloneCard({ clone }: { clone: NonNullable<AssistantTurn['clone']> }) {
  const { t } = useTranslation()
  // A long post adapted for X or Threads comes back as a thread (CON-554).
  // The result says only that it is one, so how many posts it came to is read
  // off the copy itself — the editor's own entry, which opening it reuses.
  const { data: copy } = useQuery({
    queryKey: postKey(clone.postId),
    queryFn: () => getPost(clone.postId),
  })
  const posts =
    copy?.platform_post_type === SEQUENCE_SLUG ? copy.thread_segments.length : 0
  return (
    <Link
      to="/campaigns/$campaignId/posts/$postId"
      params={{ campaignId: clone.campaignId, postId: clone.postId }}
      className="group flex items-center gap-2 border-y border-border py-2.5"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        {posts > 1 && copy?.platform && (
          <span className="text-sm text-foreground">
            {t('assistant.reply.adaptedAsThread', {
              platform: copy.platform.name,
              ...counted(posts),
            })}
          </span>
        )}
        <span className="truncate text-sm font-medium text-foreground">
          {t('assistant.reply.openClone')}
        </span>
      </span>
      <ArrowRightIcon
        aria-hidden
        className="size-4 shrink-0 text-tertiary-foreground transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  )
}

function ListBlock({
  ordered,
  items,
}: {
  ordered: boolean
  items: InlineSpan[][]
}) {
  const List = ordered ? 'ol' : 'ul'
  return (
    <List
      className={cn(
        'flex flex-col gap-2 pl-6',
        ordered ? 'list-decimal' : 'list-disc',
        'marker:text-tertiary-foreground',
      )}
    >
      {items.map((spans, i) => (
        <li key={i} className="pl-1">
          <Inline spans={spans} />
        </li>
      ))}
    </List>
  )
}

/**
 * The offers a turn's findings and plan draw in place (CON-478): every fix
 * of the calendar check, the reviews and the brand check, and the optimise
 * plan's own offer.
 */
function offersDrawnInPlace(turn: AssistantTurn): Set<string> {
  const ids = new Set(
    turnFixes(turn).flatMap((f) => (f.proposalId ? [f.proposalId] : [])),
  )
  if (turn.repair?.plan?.proposalId) ids.add(turn.repair.plan.proposalId)
  return ids
}

/** What the turn's last `findIdeas` was asked, for SHOW ON SCREEN (CON-481). */
function findFilter(turn: AssistantTurn): string | undefined {
  const step = [...(turn.steps ?? [])]
    .reverse()
    .find((s) => s.tool === 'findIdeas')
  const filter = step?.input?.filter
  return typeof filter === 'string' ? filter : undefined
}
