import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  childRunOf,
  distillRunKey,
  refreshAfterCommit,
  useCommitDistill,
} from '@/hooks/useBrandDistill'
import { buildCommit, commitIsEmpty } from '@/lib/brandDistill'
import { ApiError } from '@/services/api/errors'
import {
  useBrandDistillStore,
  useDistillReview,
} from '@/stores/brandDistillStore'
import type { DistillRun } from '@/types/brandDistill'
import { Button } from '@/components/ui/button'
import { StepCard, StepFooter } from './OnboardingFrame'
import { BrandStep } from './steps/BrandStep'

/**
 * Setup's brand step: the read's review, saved by Keep.
 *
 * Answers to the gap questions stay here: the run they make is shown in this
 * step, through `onFollow`, rather than on Foundation's read page.
 *
 * A refused save answers itself, without the app-wide toast. When the
 * proposal moved to a newer run (`run_superseded`, or `distill_in_progress`
 * while that run is still written), the step follows it. A run saved already
 * — perhaps with another tab's choices — or with no proposal any more is
 * asked for again, so the step shows what it became; the draft is kept.
 * Anything else is the step's own note.
 */
export function SetupBrand({
  run,
  name,
  siteName,
  onName,
  onBack,
  onDone,
  onFollow,
}: {
  run: DistillRun
  name: string
  /** What the website calls the business, once its homepage is read. */
  siteName?: string
  onName: (name: string) => void
  onBack: () => void
  onDone: () => void
  /** Shows the newer run `to` in place of `from`. */
  onFollow: (from: string, to: string) => void
}) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const review = useDistillReview(run.id)
  const forgetReview = useBrandDistillStore((s) => s.forgetReview)
  const commit = useCommitDistill(run.id, { errorToast: false })
  // The run whose save failed: the note is about it, not about the newer run
  // the step may follow next.
  const [failedRun, setFailedRun] = useState<string | null>(null)

  const refused = (err: Error) => {
    const child = childRunOf(err)
    if (child) {
      onFollow(run.id, child)
      return
    }
    switch (err instanceof ApiError ? err.code : undefined) {
      // Saved already, but not necessarily with these choices — another tab
      // may have saved its own. So this is no save of this draft: the draft
      // stays, nothing moves on, and the brand, the run and the list are
      // read again. The run comes back committed, and the step says the read
      // is over, with its own way on.
      case 'run_committed':
        refreshAfterCommit(qc, run.id)
        return
      // A server that does not name the newer run: the run, asked again, is
      // superseded (and followed), still has a refine in flight (and is
      // polled until it is), or is closed (and says so).
      case 'run_superseded':
      case 'distill_in_progress':
      case 'run_not_ready':
        void qc.invalidateQueries({ queryKey: distillRunKey(run.id) })
        return
    }
    setFailedRun(run.id)
  }

  const save = () => {
    if (run.status !== 'ready' || !run.proposal) {
      onDone()
      return
    }
    const body = buildCommit(run.proposal, review)
    if (commitIsEmpty(body)) {
      onDone()
      return
    }
    setFailedRun(null)
    commit.mutate(body, {
      onSuccess: () => {
        forgetReview(run.id)
        onDone()
      },
      onError: refused,
    })
  }

  return (
    <BrandStep
      run={run}
      name={name}
      nameFrom={null}
      siteName={siteName}
      onName={onName}
      onBack={onBack}
      onSave={save}
      onAnswered={(child) => onFollow(run.id, child.id)}
      saving={commit.isPending}
      error={
        failedRun === run.id ? t('onboarding.brand.saveFailed') : undefined
      }
    />
  )
}

/**
 * The brand step when its run could not be read — the newer run a refused
 * save named, or the saved one after a reload — instead of a loader that
 * never ends.
 */
export function SetupBrandUnloaded({
  onRetry,
  retrying,
  onBack,
}: {
  onRetry: () => void
  retrying: boolean
  onBack: () => void
}) {
  const { t } = useTranslation()
  return (
    <StepCard
      title={t('onboarding.brand.loadFailedTitle')}
      lead={t('onboarding.brand.loadFailedLead')}
      footer={
        <StepFooter
          onBack={onBack}
          next={
            <Button variant="accent" loading={retrying} onClick={onRetry}>
              {t('common.tryAgain')}
            </Button>
          }
        />
      }
    />
  )
}
