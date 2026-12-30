import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AdaptationsResults } from '@/components/assistant/AdaptationsResults'
import { ContextChip } from '@/components/assistant/ContextChip'
import { OfferOutcome } from '@/components/assistant/OfferOutcome'
import { ProposalCard } from '@/components/assistant/ProposalCard'
import { StarterChips } from '@/components/assistant/StarterChips'
import { ThinkingTimeline } from '@/components/assistant/ThinkingTimeline'
import { useAssistantStore } from '@/stores/assistantStore'
import { useViewContextStore } from '@/stores/viewContextStore'
import type { AssistantThread, ThreadSubject } from '@/types/assistant'
import {
  ADAPT_OFFER,
  CAMPAIGN_ID,
  CARRIED,
  CARRY_OFFER,
  MADE,
  MADE_PARTLY,
  RETRY,
  STATS,
  THREAD_ID,
  seed,
} from './-fixtures'

const SUBJECT: ThreadSubject = {
  kind: 'post',
  postId: 'li',
  campaignId: CAMPAIGN_ID,
}

function seededClient() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  seed(qc)
  useAssistantStore.setState({
    activeThreadId: THREAD_ID,
    threads: {
      [THREAD_ID]: {
        id: THREAD_ID,
        subject: SUBJECT,
        turns: [
          { id: 'r', role: 'assistant', content: '', proposals: [RETRY] },
        ],
        status: 'idle',
      } as unknown as AssistantThread,
    },
  })
  useViewContextStore.setState({
    location: { screen: 'post', focus: { kind: 'post', id: 'li' } },
    page: null,
    dismissed: false,
  })
  return qc
}

function Section({
  n,
  label,
  children,
}: {
  n: number
  label: string
  children: ReactNode
}) {
  return (
    <section data-section={n} className="flex flex-col gap-2">
      <h2 className="text-xs text-tertiary-foreground">
        {n}. {label}
      </h2>
      <div className="flex w-[440px] flex-col gap-3 border border-border bg-primary p-4">
        {children}
      </div>
    </section>
  )
}

function Prose({ children }: { children: ReactNode }) {
  return <p className="text-sm/[1.6] text-foreground">{children}</p>
}

/**
 * TEMPORARY — the CON-642 harness: the post pack's offers and results on a
 * post and its adaptations, from fixtures.
 */
export function AssistantAdaptationsHarness() {
  const [client] = useState(seededClient)
  const now = performance.now()
  return (
    <QueryClientProvider client={client}>
      <div className="flex min-h-screen flex-wrap items-start gap-10 bg-secondary p-8">
        <Section n={1} label="The chip and the starters on the original">
          <ContextChip subject={SUBJECT} firstRun={false} />
          <StarterChips kind="post" onPick={() => {}} placement="footer" />
        </Section>
        <Section n={2} label="Writing the adaptations">
          <ThinkingTimeline
            streaming
            startedAt={now - 14_000}
            endedAt={null}
            steps={[
              {
                id: 's1',
                kind: 'tool',
                tool: 'adaptPost',
                startedAt: now - 12_000,
                endedAt: null,
                count: { done: 2, total: 3 },
              },
            ]}
          />
        </Section>
        <Section n={3} label="The adapt offer">
          <Prose>
            Facebook already has its version, so that leaves three. I wrote each
            one for its platform and spread them after the original.
          </Prose>
          <ProposalCard
            threadId={THREAD_ID}
            proposal={ADAPT_OFFER}
            disabled={false}
          />
        </Section>
        <Section n={4} label="Drafts made, one not">
          <AdaptationsResults results={MADE} subject={SUBJECT} />
          <OfferOutcome
            threadId={THREAD_ID}
            turnId="r"
            outcome={MADE_PARTLY}
            retry={RETRY}
            undoStates={{}}
            disabled={false}
          />
        </Section>
        <Section n={5} label="How did this post do everywhere?">
          <Prose>
            Across all five posts it got 1,833 interactions. It worked best on
            LinkedIn, about twice LinkedIn’s usual rate; X is the weak spot.
          </Prose>
          <AdaptationsResults results={STATS} subject={SUBJECT} />
        </Section>
        <Section n={6} label="The carry-over offer">
          <Prose>
            Two of them still say the old thing. Facebook is out and Instagram
            is set to go, so I left them alone.
          </Prose>
          <ProposalCard
            threadId={THREAD_ID}
            proposal={CARRY_OFFER}
            disabled={false}
          />
        </Section>
        <Section n={7} label="Posts updated">
          <AdaptationsResults results={CARRIED} subject={SUBJECT} />
        </Section>
      </div>
    </QueryClientProvider>
  )
}
