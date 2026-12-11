import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import {
  ArrowsClockwiseIcon,
  CheckIcon,
  CircleDashedIcon,
  CircleIcon,
  FileDashedIcon,
  NotePencilIcon,
  TargetIcon,
  FileXIcon,
  LightbulbIcon,
  LockSimpleIcon,
  WarningIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib'
import {
  hasMeetingNotes,
  isLensWaiting,
  type InsightState,
} from '@/lib/assetAnalysis'
import type { SheetSummary } from '@/lib/sheetChunks'
import type { AssetAnalysis } from '@/types/assetAnalysis'
import { AssetIdeaList } from './AssetIdeaList'
import { ReadingSummary } from './ReadingSummary'
import { Separator } from '@/components/ui/separator'
import { MeetingNotes } from './MeetingNotes'

/**
 * `InsightState`, plus the two answers only the page can give: the analyses
 * could not be read at all, and an asset that settled before analysis existed
 * and so has no lens to show.
 */
export type PanelState = InsightState | 'loadFailed' | 'none' | 'empty'

type Props = {
  state: PanelState
  /** Which half of a ready reading this card shows: its ideas, or the rest. */
  part: 'ideas' | 'summary'
  lens: AssetAnalysis | undefined
  onRetry: () => void
  retrying: boolean
  /**
   * A spreadsheet's sheets as far as they are loaded — present only on a
   * spreadsheet, whose ideas carry a footnote to check the figures (§5.4).
   */
  sheets?: SheetSummary[]
  /**
   * A note or Markdown file — written here, not ingested. Its empty and
   * not-yet-analysed states point at writing rather than at the file.
   */
  authored?: boolean
  /** Goes to the note's own card — the empty note's way to start writing. */
  onOpenSource?: () => void
  /**
   * The asset's ideas are off (CON-539): a ready reading keeps its ideas but
   * offers no more.
   */
  ideasOff?: boolean
  /** Turns the asset's ideas back on — absent while the switch is not built. */
  onIdeasOn?: () => void
  /** The switch's save is on its way. */
  switchingIdeas?: boolean
}

/**
 * The reading for one lens (CON-366), in the asset page's cards — the reading itself once it is
 * there, and an honest sentence for every way it is not: the file still being
 * read, the analysis on its way, a failure that can be retried, and the two
 * plan gates, which are not errors and are not worded as ones.
 */
export function InsightsPanel({
  state,
  part,
  lens,
  onRetry,
  retrying,
  sheets,
  authored = false,
  onOpenSource,
  ideasOff = false,
  onIdeasOn,
  switchingIdeas = false,
}: Props) {
  const { t } = useTranslation()
  const lensName =
    lens?.campaign_id && lens.campaign_name
      ? lens.campaign_name
      : t('assetInsights.lens.theWorkspace')

  switch (state) {
    case 'reading':
      return (
        <Waiting
          step="extract"
          title={t('assetInsights.state.reading')}
          body={t('assetInsights.state.readingBody')}
        />
      )
    case 'analysing':
      return (
        <Waiting
          step="analyse"
          title={t('assetInsights.state.analysing', { lens: lensName })}
          body={t('assetInsights.state.analysingBody')}
        />
      )
    case 'loadFailed':
      return (
        <Notice
          icon={<WarningIcon className="size-5 text-destructive" />}
          title={t('assetInsights.state.loadFailed')}
          body={t('assetInsights.state.loadFailedBody')}
        />
      )
    case 'none':
      return (
        <Notice
          icon={<FileXIcon className="size-5 text-tertiary-foreground" />}
          title={t('assetInsights.state.none')}
          body={
            authored
              ? t('assetInsights.state.noneNoteBody')
              : t('assetInsights.state.noneBody')
          }
        >
          {/* Starts the missing lens through the retry endpoint, which
              creates it when there is none (CON-367). */}
          <Button variant="outline" onClick={onRetry} loading={retrying}>
            <ArrowsClockwiseIcon />
            <span>{t('assetInsights.state.analyseNow')}</span>
          </Button>
        </Notice>
      )
    case 'empty':
      return authored ? (
        <Notice
          icon={<NotePencilIcon className="size-5 text-tertiary-foreground" />}
          title={t('assetInsights.state.emptyNote')}
          body={t('assetInsights.state.emptyNoteBody')}
        >
          {onOpenSource && (
            <Button variant="outline" onClick={onOpenSource}>
              {t('assetInsights.state.startWriting')}
            </Button>
          )}
        </Notice>
      ) : (
        <Notice
          icon={<FileDashedIcon className="size-5 text-tertiary-foreground" />}
          title={t('assetInsights.state.emptySource')}
          body={t('assetInsights.state.emptySourceBody')}
        />
      )
    case 'assetFailed':
      return (
        <Notice
          icon={<FileXIcon className="size-5 text-tertiary-foreground" />}
          title={t('assetInsights.state.assetFailed')}
          body={t('assetInsights.state.assetFailedBody')}
        />
      )
    case 'failed':
      return (
        <Notice
          icon={<WarningIcon className="size-5 text-destructive" />}
          title={t('assetInsights.state.failed')}
          body={t(`assetInsights.failure.${lens?.failure_code || 'unknown'}`, {
            defaultValue: t('assetInsights.failure.unknown'),
          })}
        >
          <RetryButton onRetry={onRetry} retrying={retrying} />
        </Notice>
      )
    case 'notInPlan':
      return (
        <Notice
          icon={<LockSimpleIcon className="size-5 text-tertiary-foreground" />}
          title={t('assetInsights.state.notInPlan')}
          body={t('assetInsights.state.notInPlanBody')}
        >
          <PlansButton />
        </Notice>
      )
    case 'limitReached':
      return (
        <Notice
          icon={<LockSimpleIcon className="size-5 text-tertiary-foreground" />}
          title={t('assetInsights.state.limitReached')}
          body={t('assetInsights.state.limitReachedBody')}
        >
          <PlansButton />
          <RetryButton onRetry={onRetry} retrying={retrying} />
        </Notice>
      )
    case 'ideasOff':
      // The owner's choice, not a gate: no lock and no plans, and the way
      // back is the switch itself.
      return (
        <Notice
          icon={<LightbulbIcon className="size-5 text-tertiary-foreground" />}
          title={t('assetInsights.state.ideasOff')}
          body={t('assetInsights.state.ideasOffBody')}
        >
          {onIdeasOn && (
            <Button
              variant="outline"
              onClick={onIdeasOn}
              loading={switchingIdeas}
            >
              <LightbulbIcon />
              <span>{t('assetInsights.state.turnIdeasOn')}</span>
            </Button>
          )}
        </Notice>
      )
    case 'ready':
      return lens ? (
        <Reading lens={lens} sheets={sheets} part={part} ideasOff={ideasOff} />
      ) : null
  }
}

/**
 * A ready reading, one half per card. **Ideas** is the list and the way to
 * ask for more. **Summary** is the rest: why it fits the campaign, the
 * summary, and a recording's meeting notes under a pale rule. What it covers
 * is the side column's — it is about the asset, not something to act on.
 */
function Reading({
  lens,
  sheets,
  part,
  ideasOff,
}: {
  lens: AssetAnalysis
  sheets?: SheetSummary[]
  part: 'ideas' | 'summary'
  ideasOff: boolean
}) {
  const { t } = useTranslation()
  const lensName =
    lens.campaign_id && lens.campaign_name
      ? lens.campaign_name
      : t('assetInsights.lens.theWorkspace')

  return (
    <div className="flex flex-col gap-8 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150">
      {isLensWaiting(lens) && !ideasOff && (
        // A re-read in flight (a brief edit, a retry): the reading below
        // stays until the new one replaces it. With ideas off the server
        // skips it, so there is nothing on its way to say.
        <p className="-mb-4 flex items-center gap-2 text-xs text-secondary-foreground">
          <CircleDashedIcon className="size-4 animate-spin" aria-hidden />
          {t('assetInsights.state.refreshing', { lens: lensName })}
        </p>
      )}

      {part === 'ideas' ? (
        <AssetIdeaList
          lens={lens}
          spreadsheet={sheets !== undefined}
          ideasOff={ideasOff}
        />
      ) : (
        <>
          {lens.campaign_id && lens.relevance && (
            // A tinted panel with a leading mark — not a coloured side stripe.
            <div className="flex items-start gap-3 rounded-md bg-accent/10 px-4 py-3">
              <TargetIcon
                className="mt-0.5 size-5 shrink-0 text-accent"
                aria-hidden
              />
              <div className="flex flex-col gap-0.5">
                <p className="text-sm font-semibold text-foreground">
                  {/* The campaign is named in the bar's picker, over this. */}
                  {t('assetInsights.relevance.title')}
                </p>
                <p className="text-sm text-secondary-foreground">
                  {lens.relevance.why}
                </p>
              </div>
            </div>
          )}

          <ReadingSummary lens={lens} />

          {hasMeetingNotes(lens) && (
            <>
              <Separator className="bg-quaternary" />
              {/* Laid out by the column's width, not the window's. */}
              <div className="@container flex flex-col gap-8">
                <MeetingNotes lens={lens} />
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}

const STEPS = ['upload', 'extract', 'analyse', 'ideas'] as const

/**
 * Where the reading has got to, as four steps. Illustrative rather than a
 * progress bar: only a recording reports real progress (the status line has
 * it), and analysing and distilling ideas are one step on the server, so they
 * light together.
 */
function StepTracker({ step }: { step: 'extract' | 'analyse' }) {
  const { t } = useTranslation()
  const active = step === 'extract' ? ['extract'] : ['analyse', 'ideas']
  const done = step === 'extract' ? ['upload'] : ['upload', 'extract']
  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
      {STEPS.map((name, i) => (
        <li key={name} className="flex items-center gap-3">
          {i > 0 && <span aria-hidden className="h-px w-6 bg-quaternary" />}
          <span
            className={cn(
              'flex items-center gap-1.5',
              done.includes(name)
                ? 'text-foreground'
                : active.includes(name)
                  ? 'font-medium text-accent'
                  : 'text-secondary-foreground',
            )}
          >
            {done.includes(name) ? (
              <CheckIcon weight="bold" className="size-3.5" aria-hidden />
            ) : active.includes(name) ? (
              <CircleDashedIcon className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <CircleIcon className="size-3.5" aria-hidden />
            )}
            {t(`assetInsights.steps.${name}`)}
          </span>
        </li>
      ))}
    </ol>
  )
}

/**
 * Something is on its way: a line saying what, and how far it has got. Short,
 * so the asset itself — the card under this one — is on the first screen
 * while there is nothing else to read.
 */
function Waiting({
  step,
  title,
  body,
}: {
  step: 'extract' | 'analyse'
  title: string
  body: string
}) {
  return (
    <div aria-busy>
      <div className="flex flex-col gap-4 rounded-md bg-accent/5 px-5 py-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium text-foreground">{title}</p>
          <p className="text-sm text-secondary-foreground">{body}</p>
        </div>
        <StepTracker step={step} />
      </div>
    </div>
  )
}

function Notice({
  icon,
  title,
  body,
  children,
}: {
  icon: ReactNode
  title: string
  body: string
  children?: ReactNode
}) {
  return (
    <div className="flex items-start gap-3 py-2">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium text-foreground">{title}</p>
          <p className="text-sm text-secondary-foreground">{body}</p>
        </div>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  )
}

function RetryButton({
  onRetry,
  retrying,
}: {
  onRetry: () => void
  retrying: boolean
}) {
  const { t } = useTranslation()
  return (
    <Button variant="outline" onClick={onRetry} loading={retrying}>
      <ArrowsClockwiseIcon />
      <span>{t('assetInsights.retry')}</span>
    </Button>
  )
}

function PlansButton() {
  const { t } = useTranslation()
  return (
    <Button variant="defaultInverted" asChild>
      <Link to="/workspace-settings">{t('assetInsights.seePlans')}</Link>
    </Button>
  )
}
