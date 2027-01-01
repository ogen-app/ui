/**
 * Human-readable labels for the assistant's tools, in running and completed
 * tense, for the thinking timeline. Mirrors the CON-42 prototype's vocabulary.
 *
 * Labels are worded at render time from the step's tool and input, never
 * stored: a label baked into the store would freeze whichever language the
 * turn ran in.
 */
import { periodLabel, windowDay } from '@/lib/analyticsCitation'
import type { TFunction } from 'i18next'
import { i18next } from '@/i18n'
import type {
  AssistantStep,
  AssistantThread,
  StepDetail,
} from '@/types/assistant'
import { counted, formatList, formatNumber } from '@/lib/intl'

type ToolInput = Record<string, unknown> | undefined

/** Tools with a catalogue entry under `assistant.tool`. */
const SIMPLE_TOOLS = new Set([
  // A post and its adaptations (CON-642).
  'adaptPost',
  'createAdaptations',
  'getPieceStats',
  'carryOverEdits',
  'applyCarryOver',
  'listAssets',
  'getCurrentContent',
  'runContentPlan',
  'enrichBrief',
  'setCampaignDates',
  'redistributePosts',
  'checkBrief',
  'checkPostsConsistency',
  'getCampaignOverview',
  'listCampaignPosts',
  'getCampaignBrief',
  // The universal assistant's core and packs (CON-450–457).
  'findIdeas',
  'findDuplicateIdeas',
  'setIdeaVerdict',
  'setIdeaVerdicts',
  'compileIdeas',
  'draftIdeas',
  'moveIdeas',
  'deleteIdeas',
  'mergeIdeas',
  'findAssets',
  'askAssets',
  'analyseAsset',
  'readAnalysis',
  'compareAssets',
  'createCampaignFromAssets',
  'readAssetsState',
  'listSavedViews',
  'distillMoreIdeas',
  'importPage',
  'tagAssets',
  'attachAssets',
  'checkCalendar',
  'optimiseCalendar',
  'applyCalendarMoves',
  'reviewCampaign',
  'analyticsOverview',
  'topPosts',
  'analyticsLessons',
  'postStats',
  'moreLikeThese',
  'getBrand',
  'addVoice',
  'updateVoice',
  'removeVoice',
  'addAudience',
  'updateAudience',
  'removeAudience',
  'updateGuardrails',
  'renewFact',
  'editBrand',
  'startBrandDistill',
  'getBrandDistill',
  'answerDistillQuestions',
  'commitBrandDistill',
  'listSeries',
  'createSeries',
  'updateSeries',
  'removeSeries',
  'runSeries',
  'stopSeries',
  'checkBrand',
  'revisePost',
  'setPostVoice',
  'addFact',
  'updateFact',
  'removeFact',
  'activityReport',
  'workspaceSetup',
  'weeklyDigest',
  'emailWeeklyDigest',
  'postHistory',
  'setAutoPublish',
  'navigate',
  'setFilter',
  'select',
  'openSavedView',
  'getSelection',
  'getFocus',
  'loadPack',
  'confirmOffer',
  'dismissOffer',
  'updateCampaignPlatforms',
  'draftPost',
  'editPost',
  'clonePost',
  'restoreVersion',
  'createNote',
  'schedulePost',
  'askCampaignAssets',
])

export function describeTool(
  t: TFunction,
  name: string,
  input: ToolInput,
  status: 'running' | 'done',
): string {
  // The post flow reports this one under two names.
  const tool = name === 'getCurrentDescription' ? 'getCurrentContent' : name
  if (SIMPLE_TOOLS.has(tool)) {
    return t(
      `assistant.tool.${tool}.${status}` as 'assistant.tool.listAssets.done',
    )
  }
  switch (tool) {
    case 'getAssetChunks':
      return t(`assistant.tool.getAssetChunks.${status}`, {
        target: chunkTarget(t, input),
      })
    case 'searchAssetChunks':
      return t(`assistant.tool.searchAssetChunks.${status}`, {
        asset: asset(t, input?.assetId),
        query: query(t, input?.query),
      })
    case 'generatePosts': {
      const platform = input?.platformId ?? input?.platform
      return typeof platform === 'string' && platform
        ? t(`assistant.tool.generatePostsFor.${status}`, { platform })
        : t(`assistant.tool.generatePosts.${status}`)
    }
    default:
      // A tool this build has no words for yet still gets a row, with its
      // name spelled out — better than a gap, and better than `findIdeas`.
      return sentenceCase(humanizeStep(name))
  }
}

/** A step's label, in the active language. */
export function stepLabel(t: TFunction, step: AssistantStep): string {
  if (step.kind === 'plan') return t('assistant.step.plan')
  if (step.kind === 'compose') return t('assistant.step.compose')
  const detailed =
    step.endedAt !== null && !step.failed && step.detail
      ? describeDetail(t, step.tool ?? '', step.detail)
      : null
  if (detailed) return detailed
  // Drafts from ideas say how many they mean to write (CON-481).
  if (step.tool === 'draftIdeas' && step.planned && step.endedAt === null)
    return t('assistant.tool.draftIdeas.runningCount', counted(step.planned))
  return describeTool(
    t,
    step.tool ?? '',
    step.input,
    // A failed step keeps the tense of what it set out to do: "Deleted ideas"
    // with a check beside it would report a change that never happened.
    step.endedAt === null || step.failed ? 'running' : 'done',
  )
}

/**
 * A finished step that said what it read or made (`tool_result.step`,
 * CON-476): "Searched the brochure · 3 passages", "Read 2 analyses and 14
 * passages". Null for a tool or a detail this build has no words for, which
 * then falls back to the tool's own label.
 */
function describeDetail(
  t: TFunction,
  tool: string,
  detail: StepDetail,
): string | null {
  const passages =
    detail.passages !== undefined
      ? t('assistant.tool.count.passages', counted(detail.passages))
      : null
  switch (tool) {
    case 'askAssets':
    case 'askCampaignAssets':
      if (!passages) return null
      return detail.subject
        ? t('assistant.tool.askAssets.doneIn', {
            subject: detail.subject,
            passages,
          })
        : t('assistant.tool.askAssets.doneCount', { passages })
    case 'readAnalysis':
      if (detail.workspace)
        return t('assistant.tool.readAnalysis.doneWorkspace')
      return detail.subject
        ? t('assistant.tool.readAnalysis.doneCampaign', {
            campaign: detail.subject,
          })
        : null
    case 'compareAssets': {
      const read = [
        detail.analyses !== undefined &&
          t('assistant.tool.count.analyses', counted(detail.analyses)),
        passages,
      ].filter((part): part is string => !!part)
      return read.length > 0
        ? t('assistant.tool.compareAssets.doneRead', { what: formatList(read) })
        : null
    }
    case 'createCampaignFromAssets':
      if (!detail.subject) return null
      return detail.sources !== undefined
        ? t('assistant.tool.createCampaignFromAssets.doneSources', {
            campaign: detail.subject,
            ...counted(detail.sources),
          })
        : t('assistant.tool.createCampaignFromAssets.doneNamed', {
            campaign: detail.subject,
          })
    // The workspace pack's steps name what they read (CON-480): the days as
    // `from – to` or one day, a week by its Monday, a post by its title, a
    // platform by its label.
    case 'activityReport': {
      if (!detail.subject) return null
      const [from, to] = detail.subject.split(' – ')
      return t('assistant.tool.activityReport.doneFor', {
        period: to ? periodLabel(t, from, to) : windowDay(from),
      })
    }
    case 'weeklyDigest':
    case 'emailWeeklyDigest':
      return detail.subject
        ? t(`assistant.tool.${tool}.doneFor`, {
            week: windowDay(detail.subject),
          })
        : null
    case 'postHistory':
      return detail.subject
        ? t('assistant.tool.postHistory.doneFor', { post: detail.subject })
        : null
    case 'setAutoPublish':
      return detail.subject
        ? t('assistant.tool.setAutoPublish.doneFor', {
            platform: detail.subject,
          })
        : null
    // A post and its adaptations (CON-670): what the step wrote, made or
    // saved, counted — "Wrote 3 adaptations", "Saved 2 posts".
    case 'adaptPost':
    case 'createAdaptations':
      return detail.drafts
        ? t(`assistant.tool.${tool}.doneCount`, counted(detail.drafts))
        : null
    case 'carryOverEdits':
    case 'applyCarryOver':
      return detail.posts
        ? t(`assistant.tool.${tool}.doneCount`, counted(detail.posts))
        : null
    default:
      return null
  }
}

/**
 * The sub-flows' step keys this build words (`content_plan`, `draft_post`):
 * each names a stage that has just finished.
 */
const PROGRESS_KEYS = new Set([
  'validateInput',
  'resolveAssets',
  'resolvePlatforms',
  'resolveTargets',
  'generatePosts',
  'generate',
  'validateOutput',
  'persistIdeas',
  'buildContext',
])

/**
 * A step's live sub-flow note: a running count while posts land, else the
 * sub-flow's latest step. A known step key is translated; one the server
 * added since is humanised rather than hidden.
 */
export function stepDetail(
  t: TFunction,
  step: AssistantStep,
): string | undefined {
  if (step.failed) return t('assistant.step.failed')
  if (step.count)
    return t('assistant.step.of', {
      done: formatNumber(step.count.done),
      total: formatNumber(step.count.total),
    })
  if (step.generated && step.planned)
    return t('assistant.step.done', counted(step.generated))
  if (step.generated)
    return t('assistant.step.generated', counted(step.generated))
  if (!step.progress) return undefined
  return PROGRESS_KEYS.has(step.progress)
    ? t(`assistant.progress.${step.progress}` as 'assistant.progress.generate')
    : humanizeStep(step.progress)
}

function chunkTarget(t: TFunction, input: ToolInput): string {
  if (!input) return t('assistant.toolTarget.anAsset')
  const target = asset(t, input.assetId)
  const ids = Array.isArray(input.chunkIds) ? input.chunkIds : []
  if (ids.length === 0)
    return t('assistant.toolTarget.allOf', { asset: target })
  return t('assistant.toolTarget.chunks', {
    ...counted(ids.length),
    asset: target,
  })
}

function asset(t: TFunction, id: unknown): string {
  return typeof id === 'string' && id
    ? t('assistant.toolTarget.asset', { id })
    : t('assistant.toolTarget.anAsset')
}

function query(t: TFunction, q: unknown): string {
  if (typeof q !== 'string' || !q) return t('assistant.toolTarget.anyContent')
  return t('assistant.toolTarget.query', {
    query: q.length > 48 ? `${q.slice(0, 48)}…` : q,
  })
}

/**
 * What a thread is called: the subject it is attached to, never the thread
 * itself. Shared by the list and by the toast a finished turn raises, so the
 * notification names the row the user will go looking for.
 */
export function threadName(
  thread: Pick<AssistantThread, 'subject' | 'title' | 'campaignTitle'>,
): string {
  if (thread.subject.kind === 'workspace') {
    return i18next.t('assistant.workspaceThread')
  }
  if (thread.subject.kind === 'campaign') {
    return (
      thread.campaignTitle.trim() || i18next.t('assistant.untitledCampaign')
    )
  }
  return thread.title.trim() || i18next.t('assistant.untitledPost')
}

function sentenceCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Turns a sub-flow step key (`resolveTargets`, `build_context`) into a phrase. */
export function humanizeStep(step: string): string {
  return step
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .trim()
}

/**
 * Elapsed time at the precision the reader can act on. The audience is
 * marketers waiting for a turn to finish, not anyone profiling it: milliseconds
 * and tenths implied a meaning they never had, so a second is the floor and
 * everything rounds to whole units.
 */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return ''
  if (ms < 1000) return '<1s'
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  const mins = Math.floor(seconds / 60)
  const rest = seconds % 60
  return rest === 0 ? `${mins}m` : `${mins}m ${rest}s`
}
