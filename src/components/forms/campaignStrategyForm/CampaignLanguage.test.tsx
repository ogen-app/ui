import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useFormContext } from 'react-hook-form'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryWrapper } from '@/test/queryWrapper'
import type { Campaign } from '@/types/campaigns'
import type { LanguageChangePreview } from '@/types/languages'

/**
 * The Campaign language card on Strategy (CON-613) and what Save does with a
 * new language: the confirm step, the pre-turn flush that keeps the language
 * pending, and the budget and currency the PUT keeps restating. The cards
 * around it are stubs — they are not what this is about — and the picker is a
 * plain select, which its own suite covers.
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

const updateCampaign = vi.fn()
vi.mock('@/hooks/useCampaigns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useCampaigns')>()
  return {
    ...actual,
    useCampaignTypes: () => ({ data: [], isPending: false, isFetching: false }),
    useCampaignPhases: () => ({ data: { phases: [] } }),
    useUpdateCampaign: () => ({
      mutateAsync: updateCampaign,
      mutate: vi.fn(),
    }),
  }
})

const LANGS = [
  { code: 'de', name: 'German', native_name: 'Deutsch' },
  { code: 'en', name: 'English', native_name: 'English' },
  { code: 'fr', name: 'French', native_name: 'Français' },
]
let preview: LanguageChangePreview
vi.mock('@/hooks/useLanguages', () => ({
  LANGUAGES_KEY: ['languages'],
  useLanguages: () => ({
    data: { languages: LANGS, used_in_workspace: ['de'] },
    isPending: false,
  }),
  useLanguageChangePreview: () => ({ data: preview }),
}))
vi.mock('@/services/api/languages', () => ({
  getLanguageChangePreview: vi.fn(async () => preview),
}))

vi.mock('@/components/language/LanguagePicker', () => ({
  LanguagePicker: ({
    value,
    onChange,
  }: {
    value: string
    onChange: (code: string) => void
  }) => (
    <select
      aria-label="Language"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {LANGS.map((l) => (
        <option key={l.code} value={l.code}>
          {l.native_name}
        </option>
      ))}
    </select>
  ),
}))

let save: () => Promise<unknown>
vi.mock('@/components/settings/settingsSave', () => ({
  useRegisterSettingsSave: (_id: string, _dirty: boolean, fn: typeof save) => {
    save = fn
  },
}))
let flush: () => Promise<void>
vi.mock('@/lib/pendingSaves.ts', () => ({
  registerPendingSave: (_key: string, fn: typeof flush) => {
    flush = fn
    return () => {}
  },
}))

// Stand-ins for the cards around the language one. Messaging edits a field,
// so a flush has something besides the language to land.
vi.mock('./MessagingCard', () => ({
  MessagingCard: () => {
    const form = useFormContext()
    return <input aria-label="Description" {...form.register('description')} />
  },
}))
vi.mock('./PostGoalCard', () => ({ PostGoalCard: () => null }))
vi.mock('./SchedulingCard', () => ({ SchedulingCard: () => null }))
vi.mock('./EndDateField', () => ({ EndDateField: () => null }))
vi.mock('./PlatformsControl', () => ({ PlatformsControl: () => null }))
vi.mock('./AccountsControl', () => ({ AccountsControl: () => null }))
vi.mock('@/components/campaigns/CampaignPhasesCard', () => ({
  CampaignPhasesCard: () => null,
}))
vi.mock('@/components/brand/CampaignBrandCard', () => ({
  CampaignBrandCard: () => null,
}))
vi.mock('@/components/series/CampaignSeriesCard', () => ({
  CampaignSeriesCard: () => null,
}))
vi.mock('@/components/campaigns/CampaignTypePicker', () => ({
  CampaignTypeCard: () => null,
  CampaignTypePicker: () => null,
}))

const { CampaignStrategyForm } = await import('./CampaignStrategyForm')
const { useReread } = await import('@/lib/campaignReread')

const campaign = {
  id: 'c1',
  name: 'Spring launch',
  description: 'About spring',
  target_persona: '',
  key_messages: '',
  tone_guidelines: '',
  campaign_type_id: 't1',
  campaign_type: null,
  type_locked: false,
  start_date: null,
  end_date: null,
  estimated_post_count: null,
  goal_cadence: 'month',
  publishing_time: '09:00',
  timezone: 'Europe/Berlin',
  publishing_days: ['mon'],
  spread_minutes: 15,
  language: 'de',
  budget: 5000,
  currency: 'EUR',
  tag_ids: [],
  target_platforms: [],
} as unknown as Campaign

function renderForm() {
  return render(
    <QueryWrapper>
      <CampaignStrategyForm campaign={campaign} />
    </QueryWrapper>,
  )
}

beforeEach(() => {
  languageFlag = true
  updateCampaign.mockReset()
  updateCampaign.mockResolvedValue({ ...campaign })
  preview = {
    language: 'fr',
    assets_to_reread: 12,
    ideas_to_replace: 31,
    ideas_kept: 9,
    drafts: 14,
    scheduled_or_published: 6,
    analyses_left_this_month: 40,
  }
})

describe('Campaign language card', () => {
  it('replaces Spend & language when the flag is on', () => {
    renderForm()
    expect(screen.getByText('Campaign language')).toBeInTheDocument()
    expect(screen.queryByText('Spend & language')).not.toBeInTheDocument()
    expect(screen.queryByText('Budget')).not.toBeInTheDocument()
    expect(
      screen.getByText(/in Deutsch\. To get one piece/),
    ).toBeInTheDocument()
  })

  it('leaves the page as it was when the flag is off', () => {
    languageFlag = false
    renderForm()
    expect(screen.getByText('Spend & language')).toBeInTheDocument()
    expect(screen.getByText('Budget')).toBeInTheDocument()
    expect(screen.queryByText('Campaign language')).not.toBeInTheDocument()
  })

  it('keeps restating the stored budget and currency on Save', async () => {
    renderForm()
    await act(() => save())
    expect(updateCampaign).toHaveBeenCalledWith({
      id: 'c1',
      payload: expect.objectContaining({
        budget: 5000,
        currency: 'EUR',
        language: 'de',
      }),
    })
  })

  it('previews what a new language redoes before Save', async () => {
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    expect(
      screen.getByText(/re-reads this campaign’s 12 assets in Français/),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/31 ideas nobody has decided on/),
    ).toBeInTheDocument()
  })
})

describe('Saving a new language', () => {
  it('asks first; Cancel sends nothing and keeps the change pending', async () => {
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    let done = false
    act(() => {
      void save().then(() => (done = true))
    })
    expect(
      await screen.findByText('Write this campaign in Français?'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/uses 12 of the 40 asset analyses/),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(done).toBe(true))
    expect(updateCampaign).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Language')).toHaveValue('fr')
  })

  it('saves the language once confirmed and starts the re-read', async () => {
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    act(() => {
      void save()
    })
    await userEvent.click(
      await screen.findByRole('button', { name: 'Switch to Français' }),
    )
    await waitFor(() =>
      expect(updateCampaign).toHaveBeenCalledWith({
        id: 'c1',
        payload: expect.objectContaining({ language: 'fr' }),
      }),
    )
    let reread: string | null = null
    function Probe() {
      reread = useReread('c1')
      return null
    }
    render(<Probe />)
    expect(reread).toBe('fr')
  })

  it('saves without asking when there is nothing to redo', async () => {
    preview = { ...preview, assets_to_reread: 0, ideas_to_replace: 0 }
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    await act(() => save())
    expect(screen.queryByText('Write this campaign in Français?')).toBeNull()
    expect(updateCampaign).toHaveBeenCalledWith({
      id: 'c1',
      payload: expect.objectContaining({ language: 'fr' }),
    })
  })
})

describe('The assistant’s pre-turn flush', () => {
  it('lands other edits and holds a new language for Save', async () => {
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    await userEvent.type(screen.getByLabelText('Description'), ' and summer')
    await act(() => flush())
    expect(screen.queryByText('Write this campaign in Français?')).toBeNull()
    expect(updateCampaign).toHaveBeenCalledWith({
      id: 'c1',
      payload: expect.objectContaining({
        language: 'de',
        description: 'About spring and summer',
      }),
    })
    expect(screen.getByLabelText('Language')).toHaveValue('fr')
  })

  it('sends nothing when the language is the only change', async () => {
    renderForm()
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'fr')
    await act(() => flush())
    expect(updateCampaign).not.toHaveBeenCalled()
  })
})
