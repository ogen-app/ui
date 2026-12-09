import { usePlatformCatalog } from '@/hooks/usePlatforms'

/**
 * Whether a platform shares no post numbers with apps (`analytics_supported`
 * false — Telegram, CON-592). Such a platform is in no figure, so it is no
 * filter either. Takes either id an analytics `PlatformOption` may carry: the
 * row's sqid or the wire slug.
 */
export function useSharesNoStats(): (id: string) => boolean {
  const { views } = usePlatformCatalog()
  return (id) =>
    views.some(
      (v) =>
        (v.platform.id === id || v.info.zernioId === id) &&
        v.platform.analytics_supported === false,
    )
}
