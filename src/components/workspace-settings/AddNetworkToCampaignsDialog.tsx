import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ModalContainer } from '@/components/ui/modal'
import { useCampaigns, useUpdateCampaign } from '@/hooks/useCampaigns'
import { usePlatformViews } from '@/hooks/usePlatforms'
import { campaignToPayload } from '@/lib/campaignPayload'
import { counted } from '@/lib/intl'
import { toast } from '@/stores/toastStore'
import type { Campaign } from '@/types/campaigns'

/**
 * Asked once a network the workspace had no account on is connected: should
 * the campaigns publish on it too?
 *
 * A connection is the workspace's, but where a campaign publishes is the
 * campaign's own choice (`target_platforms`), so a new network reaches no
 * campaign until someone opens each one's Strategy and switches it on — a
 * step nobody connecting an account expects to be left with. This asks
 * instead, naming the active campaigns that don't publish there yet, every
 * one ticked; Not now leaves them all as they were. Nothing is asked when
 * there are none, and nothing on a reconnect (`lib/connectReturn`'s `fresh`).
 *
 * Added the way the Strategy's own switch adds one (`PlatformsControl`):
 * every post type the network can publish, switched on. Each campaign is its
 * own whole-resource PUT (`campaignToPayload`) from the list just read, so a
 * failure is one campaign's and says so. With `campaign-accounts` on, a
 * campaign's stored account choice is not widened with it — that store is
 * re-seeded only when missing, which is the flag's own open question.
 */
export function AddNetworkToCampaignsDialog({
  zernioId,
  onClose,
}: {
  zernioId: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const views = usePlatformViews()
  const { data: campaigns } = useCampaigns()
  const view = views.find((v) => v.info.zernioId === zernioId)
  const platform = view?.info.name ?? zernioId
  const update = useUpdateCampaign({
    errorTitle: t('workspaceSettings.addToCampaigns.failed', { platform }),
  })
  // Who was unticked, rather than who is ticked, so every campaign starts in.
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set())
  const [saving, setSaving] = useState(false)

  if (!view || !campaigns) return null
  const missing = campaigns.filter(
    (c) => !c.target_platforms.some((p) => p.id === view.platform.id),
  )
  if (missing.length === 0) return null

  const chosen = missing.filter((c) => !left.has(c.id))
  const toggle = (id: string) =>
    setLeft((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const add = async () => {
    setSaving(true)
    const entry = {
      id: view.platform.id,
      post_types: view.allowed.map((pt) => pt.slug),
    }
    const results = await Promise.allSettled(
      chosen.map((c: Campaign) =>
        update.mutateAsync({
          id: c.id,
          payload: campaignToPayload(c, {
            target_platforms: [...c.target_platforms, entry],
          }),
        }),
      ),
    )
    const added = results.filter((r) => r.status === 'fulfilled').length
    if (added > 0) {
      toast.success(
        t('workspaceSettings.addToCampaigns.added', {
          ...counted(added),
          platform,
        }),
      )
    }
    setSaving(false)
    onClose()
  }

  return (
    <ModalContainer
      isOpen
      onClose={saving ? () => {} : onClose}
      title={t('workspaceSettings.addToCampaigns.title', { platform })}
      size="small"
      closeOnBackdropClick={!saving}
      closeOnEscape={!saving}
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-foreground">
          {t('workspaceSettings.addToCampaigns.body', { platform })}
        </p>
        <ul className="flex flex-col gap-2">
          {missing.map((c) => (
            <li key={c.id}>
              <label className="flex cursor-pointer items-center gap-3 text-sm text-foreground">
                <Checkbox
                  checked={!left.has(c.id)}
                  onCheckedChange={() => toggle(c.id)}
                  disabled={saving}
                />
                <span className="truncate">
                  {c.name.trim() || t('nav.untitledCampaign')}
                </span>
              </label>
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={saving}
          >
            {t('workspaceSettings.addToCampaigns.notNow')}
          </Button>
          <Button
            type="button"
            variant="defaultInverted"
            onClick={() => void add()}
            loading={saving}
            disabled={chosen.length === 0}
          >
            {t(
              'workspaceSettings.addToCampaigns.confirm',
              counted(chosen.length),
            )}
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}
