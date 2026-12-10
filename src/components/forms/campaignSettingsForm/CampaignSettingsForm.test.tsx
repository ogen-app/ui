import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryWrapper } from '@/test/queryWrapper'
import {
  buildPlatformView,
  getPlatformByZernioId,
} from '@/lib/platformDictionary'
import { makePlatform } from '@/lib/platformFixtures'
import { flushPendingSave } from '@/lib/pendingSaves'
import type { Campaign } from '@/types/campaigns'
import { CampaignSettingsForm } from './CampaignSettingsForm'

/**
 * The campaign's settings page writes its Pinterest card with the record, in
 * the header's one Save (CON-591): a card that saved on its own was a second
 * whole-campaign writer racing the first.
 */

const update = vi.fn((_: unknown) => Promise.resolve({}))
let registered: { dirty: boolean; save: () => Promise<unknown> } | null = null

vi.mock('@/hooks/useCampaigns', () => ({
  useUpdateCampaign: () => ({ mutateAsync: update }),
}))
vi.mock('@/components/settings/settingsSave', () => ({
  useRegisterSettingsSave: (
    _id: string,
    dirty: boolean,
    save: () => Promise<unknown>,
  ) => {
    registered = { dirty, save }
  },
}))
vi.mock('@/components/ui/tags-input', () => ({ TagsInput: () => null }))
vi.mock('./CampaignDangerZone', () => ({ CampaignDangerZone: () => null }))
vi.mock('./WorkspaceSettingsDoor', () => ({
  WorkspaceSettingsDoor: () => null,
}))
vi.mock('@/hooks/usePinterest', () => ({
  usePinterestBoards: () => ({ data: { boards: [] } }),
  useRefreshBoards: () => () => {},
}))

const PIN = 'Pn4vK8mWz1Bc'
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformViews: () => {
    const info = getPlatformByZernioId('pinterest')!
    return [
      buildPlatformView(
        makePlatform({
          id: PIN,
          zernio_id: 'pinterest',
          publishers: [
            {
              id: 'zernio',
              name: 'Zernio',
              state: 'ok',
              connected: true,
              supported_post_types: ['image-post'],
              accounts: [
                {
                  id: 'k1',
                  username: 'ogenkitchen',
                  display_name: 'Ogen Kitchen',
                  avatar_url: '',
                  is_active: true,
                  connected_at: '2026-12-01T00:00:00Z',
                },
              ],
            },
          ],
        }),
        info,
      ),
    ]
  },
}))

const campaign = {
  id: 'c1',
  name: 'Spring recipes',
  tag_ids: [],
  target_platforms: [
    {
      id: PIN,
      post_types: ['image-post'],
      options: { default_boards: { k1: 'spring' } },
    },
    { id: 'Ig1', post_types: ['image-post'] },
  ],
} as unknown as Campaign

function linkField() {
  return screen.getByLabelText('Campaign link') as HTMLInputElement
}

beforeEach(() => {
  update.mockClear()
  registered = null
})

describe('CampaignSettingsForm', () => {
  it('saves the Pinterest card with the record, in one write', async () => {
    render(
      <QueryWrapper>
        <CampaignSettingsForm campaign={campaign} />
      </QueryWrapper>,
    )
    expect(registered?.dirty).toBe(false)

    fireEvent.change(linkField(), {
      target: { value: 'https://ogen.app/spring' },
    })
    expect(registered?.dirty).toBe(true)

    await act(() => registered!.save())
    expect(update).toHaveBeenCalledTimes(1)
    const { payload } = update.mock.calls[0][0] as {
      payload: Campaign
    }
    expect(payload.name).toBe('Spring recipes')
    expect(payload.target_platforms).toEqual([
      {
        id: PIN,
        post_types: ['image-post'],
        options: {
          default_boards: { k1: 'spring' },
          default_link: 'https://ogen.app/spring',
        },
      },
      { id: 'Ig1', post_types: ['image-post'] },
    ])
  })

  it('follows a newer campaign while nothing is unsaved, and never writes the older options back', async () => {
    const { rerender } = render(
      <QueryWrapper>
        <CampaignSettingsForm campaign={campaign} />
      </QueryWrapper>,
    )
    // The campaign moved on elsewhere: a new link and another board.
    const newer = {
      ...campaign,
      target_platforms: [
        {
          id: PIN,
          post_types: ['image-post'],
          options: {
            default_boards: { k1: 'recipes' },
            default_link: 'https://ogen.app/newer',
          },
        },
        campaign.target_platforms[1],
      ],
    } as Campaign
    rerender(
      <QueryWrapper>
        <CampaignSettingsForm campaign={newer} />
      </QueryWrapper>,
    )
    expect(linkField().value).toBe('https://ogen.app/newer')

    // Only the name changes here, so the Pinterest options go out as the
    // campaign holds them now.
    fireEvent.change(
      screen.getByPlaceholderText('e.g. Spring product launch'),
      {
        target: { value: 'Summer recipes' },
      },
    )
    await act(() => registered!.save())
    const { payload } = update.mock.calls[0][0] as { payload: Campaign }
    expect(payload.name).toBe('Summer recipes')
    expect(payload.target_platforms[0].options).toEqual({
      default_boards: { k1: 'recipes' },
      default_link: 'https://ogen.app/newer',
    })
  })

  it('makes an assistant turn wait for a save already on its way, without sending another', async () => {
    let land!: () => void
    update.mockImplementationOnce(
      () => new Promise((resolve) => (land = () => resolve({}))),
    )
    render(
      <QueryWrapper>
        <CampaignSettingsForm campaign={campaign} />
      </QueryWrapper>,
    )
    fireEvent.change(linkField(), {
      target: { value: 'https://ogen.app/spring' },
    })
    const saving = registered!.save()
    // What the assistant store does before a turn on this campaign.
    let flushed = false
    const flush = flushPendingSave('c1').then(() => (flushed = true))
    await Promise.resolve()
    expect(flushed).toBe(false)
    await act(async () => {
      land()
      await saving
      await flush
    })
    expect(flushed).toBe(true)
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('refuses a link the server would, before anything is sent', async () => {
    render(
      <QueryWrapper>
        <CampaignSettingsForm campaign={campaign} />
      </QueryWrapper>,
    )
    fireEvent.change(linkField(), { target: { value: 'http://ogen.app' } })
    await expect(registered!.save()).rejects.toThrow()
    expect(update).not.toHaveBeenCalled()
    expect(registered?.dirty).toBe(true)
  })
})
