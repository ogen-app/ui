import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/renderWithProviders'

/**
 * The post's bar carries the language tag (CON-613) beside its status when
 * the post isn't in its campaign's language.
 */

vi.mock('@/config/featureFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/featureFlags')>()
  return { ...actual, useFeatureFlag: vi.fn(() => true) }
})

const { PostBar } = await import('./PostBar')

const bar = (language?: string, campaignLanguage?: string) => (
  <PostBar
    campaignId="c1"
    postId="p1"
    title="Why customers come back"
    status="draft"
    saving={false}
    buttons={[]}
    back={null}
    duplicate={null}
    publishStatus={null}
    pending={false}
    onBlocked={() => {}}
    onDownloadMarkdown={() => {}}
    onDeletePost={() => {}}
    language={language}
    campaignLanguage={campaignLanguage}
  />
)

describe('PostBar language tag', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]', { status: 200 })),
    )
  })

  it('shows the post language when it differs from the campaign', async () => {
    await renderWithProviders(bar('en', 'de'))
    expect(
      screen.getByRole('img', {
        name: 'Written in English; the campaign writes in German',
      }),
    ).toBeTruthy()
  })

  it('shows nothing for a post in the campaign language', async () => {
    await renderWithProviders(bar('de', 'de'))
    expect(screen.queryByRole('img', { name: /Written in/ })).toBeNull()
  })
})
