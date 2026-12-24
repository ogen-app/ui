import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { distillRunKey } from '@/hooks/useBrandDistill'
import { isRunOpen } from '@/lib/brandDistill'
import { getDistillRun } from '@/services/api/brandDistill'
import type { DistillRun } from '@/types/brandDistill'

const POLL_MS = 5000

/**
 * How often setup asks for its run again: while it reads, and while answers
 * are writing a newer one from it, so the run turning `superseded` is seen.
 *
 * Polled rather than heard: `/onboarding` is outside `_authenticated`, so the
 * event stream (and `brand.distill.updated`) never runs here, and opening it
 * would bring its toasts and reconciling to a page that wants one run.
 */
export function setupPollInterval(run: DistillRun | undefined): number | false {
  if (!run) return false
  const refining = run.status === 'ready' && run.childRunId !== null
  return isRunOpen(run.status) || refining ? POLL_MS : false
}

/**
 * The brand read setup shows. Once answers supersede it — answers given
 * here, in another tab or on Foundation — `onFollow` moves setup to the
 * newer run, once per child.
 *
 * A settled run is not polled, so it is asked again whenever the tab comes
 * back into focus, however recently it was read: that is how answers given in
 * another tab are found. Answers from another browser are found by the save,
 * which the server refuses with the newer run's id.
 */
export function useSetupRun(
  runId: string | null,
  onFollow: (from: string, to: string) => void,
) {
  const run = useQuery({
    queryKey: distillRunKey(runId ?? ''),
    queryFn: () => getDistillRun(runId as string),
    enabled: runId !== null,
    refetchInterval: (query) => setupPollInterval(query.state.data),
    refetchOnWindowFocus: 'always',
  })

  const child = run.data?.status === 'superseded' ? run.data.childRunId : null
  useEffect(() => {
    if (!child || !runId) return
    onFollow(runId, child)
    // Once per child; the rest is the state it was found in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [child])

  return run
}
