import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AcrossPlatformsCard } from '@/components/analytics/AcrossPlatformsCard'
import {
  MessagePerformersView,
  PerformersShow,
  type PerformersGroup,
} from '@/components/analytics/MessagePerformers'
import { MessagesGridView } from '@/components/analytics/MessagesGrid'
import { WorkspacePerformersView } from '@/components/analytics/WorkspacePerformers'
import { buildPerformersView } from '@/lib/analyticsPerformersView'
import {
  BRIEFS_POST,
  CAMPAIGN_ID,
  FAILING_POST,
  GRID,
  MESSAGE_BOARD,
  POST_BOARD,
  TWO_POST,
  WAITING_POST,
  seed,
} from './-fixtures'

function seededClient() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  seed(qc)
  return qc
}

const SETTLED = {
  isPending: false,
  isError: false,
  isUnavailable: false,
  isEmpty: false,
  platforms: [] as readonly string[],
}

function Section({
  n,
  label,
  width,
  children,
}: {
  n: number
  label: string
  width: number
  children: ReactNode
}) {
  return (
    <section data-section={n} className="flex flex-col gap-2">
      <h2 className="text-xs text-tertiary-foreground">
        {n}. {label}
      </h2>
      <div style={{ width }} className="bg-secondary p-4">
        {children}
      </div>
    </section>
  )
}

/** The board as the dashboard holds it: the switch moves between the two. */
function Board({ start }: { start: PerformersGroup }) {
  const { t } = useTranslation()
  const [group, setGroup] = useState(start)
  const show = <PerformersShow value={group} onChange={setGroup} />
  return group === 'message' ? (
    <MessagePerformersView
      result={{ ...SETTLED, data: MESSAGE_BOARD }}
      show={show}
    />
  ) : (
    <WorkspacePerformersView
      result={{ ...SETTLED, view: buildPerformersView(t, POST_BOARD) }}
      by="against_typical"
      onChangeBasis={() => {}}
      show={show}
    />
  )
}

/**
 * TEMPORARY — the CON-641 harness: every state of the three message
 * analytics surfaces, from fixtures.
 */
export function AnalyticsAcrossHarness() {
  const [client] = useState(seededClient)
  return (
    <QueryClientProvider client={client}>
      <div className="flex min-h-screen flex-col gap-10 bg-primary p-8">
        <Section
          n={1}
          label="Across platforms — from the Facebook post"
          width={860}
        >
          <AcrossPlatformsCard post={BRIEFS_POST} campaignId={CAMPAIGN_ID} />
        </Section>
        <Section
          n={2}
          label="Two LinkedIn accounts, a short history, best still below usual"
          width={860}
        >
          <AcrossPlatformsCard post={TWO_POST} campaignId={CAMPAIGN_ID} />
        </Section>
        <Section n={3} label="None of the others has reported" width={860}>
          <AcrossPlatformsCard post={WAITING_POST} campaignId={CAMPAIGN_ID} />
        </Section>
        <Section n={4} label="The read failed" width={860}>
          <AcrossPlatformsCard post={FAILING_POST} campaignId={CAMPAIGN_ID} />
        </Section>
        <Section n={5} label="Performers — each post" width={640}>
          <Board start="post" />
        </Section>
        <Section n={6} label="Performers — each message" width={640}>
          <Board start="message" />
        </Section>
        <Section n={7} label="Each message, nothing to rank" width={640}>
          <MessagePerformersView
            result={{ ...SETTLED, isEmpty: true }}
            show={<PerformersShow value="message" onChange={() => {}} />}
          />
        </Section>
        <Section
          n={8}
          label="Where each message worked — platform filter on"
          width={1100}
        >
          <MessagesGridView
            result={{ ...SETTLED, data: GRID }}
            campaignId={CAMPAIGN_ID}
            platformsNarrowed
          />
        </Section>
        <Section n={9} label="Where each message worked — narrow" width={560}>
          <MessagesGridView
            result={{ ...SETTLED, data: GRID }}
            campaignId={CAMPAIGN_ID}
            platformsNarrowed={false}
          />
        </Section>
        <Section
          n={10}
          label="Where each message worked — nothing out"
          width={1100}
        >
          <MessagesGridView
            result={{ ...SETTLED, isEmpty: true }}
            campaignId={CAMPAIGN_ID}
            platformsNarrowed={false}
          />
        </Section>
      </div>
    </QueryClientProvider>
  )
}
