import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * The language tag (CON-613): only where the content's language and its
 * campaign's are both known and differ, and only with `campaign-language` on.
 */

vi.mock('@/config/featureFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/featureFlags')>()
  return { ...actual, useFeatureFlag: vi.fn(() => true) }
})

const { useFeatureFlag } = await import('@/config/featureFlags')
const { LanguageTag } = await import('./LanguageTag')
const { differsFromCampaign } = await import('@/lib/postLanguage')

describe('LanguageTag', () => {
  beforeEach(() => vi.mocked(useFeatureFlag).mockReturnValue(true))

  it('marks content in another language, naming both', () => {
    render(<LanguageTag language="en" campaignLanguage="de" />)
    const tag = screen.getByRole('img', {
      name: 'Written in English; the campaign writes in German',
    })
    expect(tag.textContent).toBe('en')
  })

  it('stays away when the languages match or one is unknown', () => {
    const { container } = render(
      <>
        <LanguageTag language="de" campaignLanguage="de" />
        <LanguageTag language="" campaignLanguage="de" />
        <LanguageTag language="en" campaignLanguage={undefined} />
      </>,
    )
    expect(container.textContent).toBe('')
  })

  it('stays away while the flag is off', () => {
    vi.mocked(useFeatureFlag).mockReturnValue(false)
    const { container } = render(
      <LanguageTag language="en" campaignLanguage="de" />,
    )
    expect(container.textContent).toBe('')
  })
})

describe('differsFromCampaign', () => {
  it('needs both languages, and a difference', () => {
    expect(differsFromCampaign('en', 'de')).toBe(true)
    expect(differsFromCampaign('de', 'de')).toBe(false)
    expect(differsFromCampaign(undefined, 'de')).toBe(false)
    expect(differsFromCampaign('en', '')).toBe(false)
  })
})
