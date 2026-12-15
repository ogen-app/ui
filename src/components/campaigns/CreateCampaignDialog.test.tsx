import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryWrapper } from '@/test/queryWrapper'

/**
 * The New campaign dialog's language (CON-613, board 5): beside the name,
 * filled in from the workspace and said where from, and sent with the create.
 */

let languageFlag = true
vi.mock('@/config/featureFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/featureFlags')>()
  return {
    ...actual,
    useFeatureFlag: vi.fn((flag: string) =>
      flag === 'campaign-language' ? languageFlag : false,
    ),
  }
})

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return { ...actual, useNavigate: () => vi.fn() }
})

const create = vi.fn()
vi.mock('@/hooks/useCampaigns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useCampaigns')>()
  return {
    ...actual,
    useCampaignTypes: () => ({
      data: [{ id: 't1', name: 'evergreen' }],
      isPending: false,
      isFetching: false,
    }),
    useCreateCampaign: () => ({ mutate: create, isPending: false }),
  }
})

vi.mock('@/components/campaigns/CampaignTypePicker', () => ({
  CampaignTypePicker: () => null,
  defaultCampaignTypeId: () => 't1',
}))

const LANGS = [
  { code: 'de', name: 'German', native_name: 'Deutsch' },
  { code: 'en', name: 'English', native_name: 'English' },
  { code: 'fr', name: 'French', native_name: 'Français' },
]
let used: string[] = []
vi.mock('@/hooks/useLanguages', () => ({
  LANGUAGES_KEY: ['languages'],
  useLanguages: () => ({
    data: { languages: LANGS, used_in_workspace: used },
    isPending: false,
  }),
}))

const { CreateCampaignDialog } = await import('./CreateCampaignDialog')

function renderDialog() {
  return render(
    <QueryWrapper>
      <CreateCampaignDialog open onClose={() => {}} />
    </QueryWrapper>,
  )
}

beforeEach(() => {
  languageFlag = true
  used = []
  create.mockReset()
})

describe('CreateCampaignDialog language', () => {
  it('takes the workspace’s language and says so', () => {
    used = ['de']
    renderDialog()
    expect(screen.getByLabelText('Language')).toHaveTextContent('Deutsch')
    expect(
      screen.getByText(/Same as your workspace’s other campaigns/),
    ).toBeInTheDocument()
  })

  it('says “most of your campaigns” when they differ', () => {
    used = ['de', 'fr']
    renderDialog()
    expect(screen.getByLabelText('Language')).toHaveTextContent('Deutsch')
    expect(
      screen.getByText(/Same as most of your campaigns/),
    ).toBeInTheDocument()
  })

  it('starts a first campaign in the interface language', () => {
    renderDialog()
    expect(screen.getByLabelText('Language')).toHaveTextContent('English')
    expect(
      screen.getByText(/posts in English\. Pick another/),
    ).toBeInTheDocument()
  })

  it('sends the language with the create', async () => {
    used = ['fr']
    renderDialog()
    await userEvent.type(screen.getByLabelText('Campaign name'), 'Autumn')
    await userEvent.click(
      screen.getByRole('button', { name: 'Create campaign' }),
    )
    expect(create).toHaveBeenCalledWith(
      { name: 'Autumn', campaign_type_id: 't1', language: 'fr' },
      expect.anything(),
    )
  })

  it('is as before with the flag off', async () => {
    languageFlag = false
    used = ['fr']
    renderDialog()
    expect(screen.queryByLabelText('Language')).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Campaign name'), 'Autumn')
    await userEvent.click(
      screen.getByRole('button', { name: 'Create campaign' }),
    )
    expect(create).toHaveBeenCalledWith(
      { name: 'Autumn', campaign_type_id: 't1' },
      expect.anything(),
    )
  })
})
