import { describe, expect, it } from 'vitest'
import { i18next } from '@/i18n'
import { stepDetail, stepLabel } from './assistantTools'
import type { AssistantStep } from '@/types/assistant'

const t = i18next.t

const step = (changes: Partial<AssistantStep>): AssistantStep => ({
  id: 's1',
  kind: 'tool',
  tool: 'deleteIdeas',
  startedAt: 0,
  endedAt: 10,
  ...changes,
})

describe('a failed tool step', () => {
  it('keeps the tense of what it tried, and says it didn’t go through', () => {
    const done = step({})
    const failed = step({ failed: true })
    expect(stepLabel(t, failed)).not.toBe(stepLabel(t, done))
    expect(stepLabel(t, failed)).toBe(stepLabel(t, step({ endedAt: null })))
    expect(stepDetail(t, failed)).toBe('didn’t go through')
  })
})

describe('a step that said what it read (CON-476)', () => {
  it('words the detail once the step is done', () => {
    expect(
      stepLabel(
        t,
        step({
          tool: 'askAssets',
          detail: { subject: 'Villa Aurora brochure', passages: 3 },
        }),
      ),
    ).toBe('Searched Villa Aurora brochure · 3 passages')
    expect(
      stepLabel(t, step({ tool: 'readAnalysis', detail: { workspace: true } })),
    ).toBe('Read the analysis · workspace lens')
    expect(
      stepLabel(
        t,
        step({ tool: 'readAnalysis', detail: { subject: 'Spring reopening' } }),
      ),
    ).toBe('Read the analysis · Spring reopening’s lens')
    expect(
      stepLabel(
        t,
        step({ tool: 'compareAssets', detail: { analyses: 2, passages: 14 } }),
      ),
    ).toBe('Read 2 analyses and 14 passages')
    expect(
      stepLabel(
        t,
        step({
          tool: 'createCampaignFromAssets',
          detail: { subject: 'Spring reopening', sources: 4 },
        }),
      ),
    ).toBe('Created Spring reopening · attached 4 sources')
  })

  it('keeps the tool’s own label while running, failed, or without words for it', () => {
    const detail = { subject: 'Brochure', passages: 3 }
    expect(
      stepLabel(t, step({ tool: 'askAssets', detail, endedAt: null })),
    ).toBe('Reading the assets')
    expect(
      stepLabel(t, step({ tool: 'askAssets', detail, failed: true })),
    ).toBe('Reading the assets')
    expect(stepLabel(t, step({ tool: 'findIdeas', detail }))).toBe(
      stepLabel(t, step({ tool: 'findIdeas' })),
    )
    expect(stepLabel(t, step({ tool: 'readAssetsState' }))).toBe(
      'Read the bank’s state',
    )
  })
})

describe('the workspace pack’s steps (CON-480)', () => {
  it('name what they read', () => {
    expect(
      stepLabel(
        t,
        step({
          tool: 'activityReport',
          detail: { subject: '2026-04-13 – 2026-04-19' },
        }),
      ),
    ).toBe('Read the activity for Apr 13 – Apr 19')
    expect(
      stepLabel(
        t,
        step({ tool: 'weeklyDigest', detail: { subject: '2026-04-13' } }),
      ),
    ).toBe('Read the week of Apr 13')
    expect(
      stepLabel(
        t,
        step({ tool: 'postHistory', detail: { subject: 'Easter brunch' } }),
      ),
    ).toBe('Read the history of Easter brunch')
    expect(stepLabel(t, step({ tool: 'setAutoPublish', endedAt: null }))).toBe(
      'Changing auto-publish',
    )
  })
})

describe('drafts from ideas (CON-481)', () => {
  it('say how many they mean to write, and how many are done', () => {
    const running = step({
      tool: 'draftIdeas',
      endedAt: null,
      planned: 4,
      generated: 2,
    })
    expect(stepLabel(t, running)).toBe('Writing 4 drafts')
    expect(stepDetail(t, running)).toBe('2 done')
  })
})

describe('a post and its adaptations (CON-642)', () => {
  it('labels the five tools, and counts the adaptations as they come', () => {
    expect(stepLabel(t, step({ tool: 'adaptPost', endedAt: null }))).toBe(
      'Writing the adaptations',
    )
    expect(stepLabel(t, step({ tool: 'createAdaptations' }))).toBe(
      'Created the drafts',
    )
    expect(stepLabel(t, step({ tool: 'getPieceStats', endedAt: null }))).toBe(
      'Reading every platform’s numbers',
    )
    expect(stepLabel(t, step({ tool: 'carryOverEdits' }))).toBe(
      'Rewrote the changed lines',
    )
    expect(stepLabel(t, step({ tool: 'applyCarryOver', endedAt: null }))).toBe(
      'Saving the changes',
    )
    expect(
      stepDetail(
        t,
        step({
          tool: 'adaptPost',
          endedAt: null,
          count: { done: 2, total: 4 },
        }),
      ),
    ).toBe('2 of 4')
  })
})

describe('a post and its adaptations’ steps, counted (CON-670)', () => {
  it('says how many each wrote, made, rewrote or saved', () => {
    const label = (tool: string, detail: AssistantStep['detail']) =>
      stepLabel(t, step({ tool, detail }))
    expect(label('adaptPost', { drafts: 3 })).toBe('Wrote 3 adaptations')
    expect(label('createAdaptations', { drafts: 3 })).toBe('Created 3 drafts')
    expect(label('carryOverEdits', { posts: 2 })).toBe(
      'Rewrote lines in 2 posts',
    )
    expect(label('applyCarryOver', { posts: 1 })).toBe('Saved 1 post')
  })

  it('keeps the plain label with no count, and says "Creating drafts" while it runs', () => {
    expect(stepLabel(t, step({ tool: 'adaptPost' }))).toBe(
      'Wrote the adaptations',
    )
    expect(
      stepLabel(t, step({ tool: 'createAdaptations', endedAt: null })),
    ).toBe('Creating drafts')
    expect(
      stepDetail(
        t,
        step({
          tool: 'createAdaptations',
          endedAt: null,
          count: { done: 1, total: 3 },
        }),
      ),
    ).toBe('1 of 3')
  })
})
