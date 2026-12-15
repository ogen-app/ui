import { describe, expect, it } from 'vitest'
import { parseHistoryResult } from './assistant'

/**
 * The plan's language (CON-612) has to survive the result parser, which every
 * live reply and every reloaded turn goes through, or the plan card's tag never
 * shows.
 */
describe('resultDetails keeps the plan language', () => {
  const turn = (campaign: Record<string, unknown>) =>
    parseHistoryResult(
      JSON.stringify({ explanation: 'Done.', results: { campaign } }),
      'campaign',
    )

  it('on a content plan', () => {
    const result = turn({
      action: 'content_plan_generated',
      contentPlan: { ideaCount: 3, warnings: [], language: 'fr' },
    })
    expect(result.details.contentPlan?.language).toBe('fr')
  })

  it('on generated posts', () => {
    const result = turn({
      action: 'posts_generated',
      generatedPosts: { ideaCount: 2, warnings: [], language: 'de' },
    })
    expect(result.details.generatedPosts?.language).toBe('de')
  })

  it('leaves it out when the API sends none', () => {
    const result = turn({
      action: 'content_plan_generated',
      contentPlan: { ideaCount: 3, warnings: [] },
    })
    expect(result.details.contentPlan?.language).toBeUndefined()
  })
})
