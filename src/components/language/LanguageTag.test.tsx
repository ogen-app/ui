import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

/**
 * The language tag (CON-613): only where the content's language and its
 * campaign's are both known and differ.
 */

import { LanguageTag } from './LanguageTag'
import { differsFromCampaign } from '@/lib/postLanguage'

describe('LanguageTag', () => {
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
})

describe('differsFromCampaign', () => {
  it('needs both languages, and a difference', () => {
    expect(differsFromCampaign('en', 'de')).toBe(true)
    expect(differsFromCampaign('de', 'de')).toBe(false)
    expect(differsFromCampaign(undefined, 'de')).toBe(false)
    expect(differsFromCampaign('en', '')).toBe(false)
  })
})
