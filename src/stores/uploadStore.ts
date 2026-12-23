import { useMemo } from 'react'
import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import {
  uploadAssetFile,
  uploadAudioFile,
  type UploadPurpose,
} from '@/services/api/uploads'
import {
  validateUploadFile,
  type UploadFailure,
  type UploadKind,
} from '@/lib/assetStatus'
import {
  getActiveWorkspaceId,
  useActiveWorkspaceId,
} from '@/lib/activeWorkspace'
import { addToCampaign } from '@/lib/campaignMembership'
import { attachToPost } from '@/lib/postSources'
import { queryClient } from '@/lib/queryClient'
import { useAuthStore } from '@/stores/authStore'
import type { AssetStatus } from '@/types/content'
import { invalidateEntitlements } from '@/hooks/useEntitlements'

/**
 * A tracked upload moves: uploading (HTTP transfer) → processing (async backend
 * work, watched by polling) → ready | partial | failed. Validation failures and
 * network errors land directly in `failed`.
 */
export type UploadPhase =
  'uploading' | 'processing' | 'ready' | 'partial' | 'failed'

/**
 * Where an upload is going, beyond the content bank it always joins.
 *
 * Both attachments happen in this store rather than on the page that started
 * the upload, so that walking away mid-upload cannot leave the asset belonging
 * to nothing — or, worse, belonging to the campaign but not to the post it was
 * dropped on.
 */
export type UploadTarget = {
  /** The campaign the file joins, or null for the workspace bank. */
  campaignId: string | null
  /** The post that should read from it, when it was added on one. */
  postId: string | null
  /** Why it is uploaded, when not simply to file it — see `UploadPurpose`. */
  purpose?: UploadPurpose
  /** Created with ideas turned off, so it is never analysed (CON-539). */
  ideasOff?: boolean
}

export type UploadItem = UploadTarget & {
  id: string
  /**
   * The workspace the tab was in when the file was added. The transfer can
   * outlive a switch, so every request it leads to names this one rather than
   * the tab's, and only this workspace lists it.
   */
  workspaceId?: string
  file: File
  filename: string
  sizeBytes: number
  kind: UploadKind | null
  phase: UploadPhase
  progress: number // 0–100, meaningful while `uploading`
  assetId?: string
  error?: UploadFailure
}

type UploadState = {
  items: UploadItem[]
  /** Validate and begin uploading each file; invalid files appear as failed. */
  enqueue: (files: File[] | FileList, target: UploadTarget) => void
  /** Re-run a failed upload from its original File. */
  retry: (id: string) => void
  /** Sync a polled backend asset status into the tracked item. */
  setStatus: (id: string, status: AssetStatus) => void
  /** Drop a single item from the tracker. */
  remove: (id: string) => void
  /** Drop this workspace's items that have reached a terminal phase. */
  clearFinished: () => void
}

const newId = () => crypto.randomUUID()

function statusToPhase(status: AssetStatus): UploadPhase {
  if (status === 'ready' || status === 'partial' || status === 'failed') {
    return status
  }
  return 'processing'
}

/** The workspace uploads go to: an unpinned tab rides the account's default. */
function workspaceHere(): string | undefined {
  return (
    getActiveWorkspaceId() ??
    useAuthStore.getState().user?.tenant?.id ??
    undefined
  )
}

export const useUploadStore = create<UploadState>()(
  devtools(
    (set, get) => {
      const patch = (id: string, changes: Partial<UploadItem>) =>
        set((state) => ({
          items: state.items.map((it) =>
            it.id === id ? { ...it, ...changes } : it,
          ),
        }))

      const start = (
        id: string,
        file: File,
        kind: UploadKind,
        target: UploadTarget & Pick<UploadItem, 'workspaceId'>,
      ) => {
        const { workspaceId } = target
        patch(id, { phase: 'uploading', progress: 0, error: undefined })
        // A recording goes presign → storage → finalize rather than through
        // the multipart endpoint, which refuses it; both answer in one shape.
        const upload = kind === 'audio' ? uploadAudioFile : uploadAssetFile
        upload(file, {
          onProgress: (p) => patch(id, { progress: p }),
          purpose: target.purpose,
          ideasOff: target.ideasOff,
          workspaceId,
        })
          .then((result) => {
            if (result.status === 'failed') {
              patch(id, {
                phase: 'failed',
                error: {
                  code: result.code,
                  message: result.error ?? 'Upload failed',
                },
              })
              return
            }
            patch(id, {
              assetId: result.asset_id,
              progress: 100,
              phase: result.asset
                ? statusToPhase(result.asset.status)
                : 'processing',
            })
            // The asset exists now, so whatever it was dropped on gets it and
            // the list it belongs in refetches. Deliberately not conditional on
            // anyone still looking at that page. A file dropped on the
            // workspace bank has neither target — it is already where it was
            // put; one dropped on a post has both, because a post reading from
            // a document its campaign has never heard of is a disagreement
            // between the two, and the campaign writes the next post.
            if (result.asset_id) {
              if (target.campaignId)
                void addToCampaign(
                  target.campaignId,
                  [result.asset_id],
                  workspaceId,
                )
              if (target.postId)
                void attachToPost(target.postId, [result.asset_id], workspaceId)
              queryClient.invalidateQueries({ queryKey: ['assets'] })
              // One more row against `content_bank_assets` (CON-295).
              invalidateEntitlements(queryClient)
            }
          })
          .catch((err: unknown) => {
            patch(id, {
              phase: 'failed',
              error: {
                message: err instanceof Error ? err.message : 'Upload failed',
              },
            })
          })
      }

      return {
        items: [],

        enqueue: (files, target) => {
          // Named now, or it would follow a later switch.
          const workspaceId = workspaceHere()
          const items: UploadItem[] = Array.from(files).map((file) => {
            const validation = validateUploadFile(file)
            const base = {
              id: newId(),
              workspaceId,
              campaignId: target.campaignId,
              postId: target.postId,
              purpose: target.purpose,
              ideasOff: target.ideasOff,
              file,
              filename: file.name,
              sizeBytes: file.size,
              progress: 0,
            }
            return validation.ok
              ? { ...base, kind: validation.kind, phase: 'uploading' as const }
              : {
                  ...base,
                  kind: null,
                  phase: 'failed' as const,
                  error: validation.failure,
                }
          })
          if (items.length === 0) return

          set((state) => ({ items: [...state.items, ...items] }))
          for (const item of items) {
            if (item.phase === 'uploading' && item.kind)
              start(item.id, item.file, item.kind, {
                campaignId: item.campaignId,
                postId: item.postId,
                purpose: item.purpose,
                ideasOff: item.ideasOff,
                workspaceId: item.workspaceId,
              })
          }
        },

        retry: (id) => {
          const item = get().items.find((it) => it.id === id)
          if (!item) return
          const validation = validateUploadFile(item.file)
          if (!validation.ok) {
            patch(id, { phase: 'failed', error: validation.failure })
            return
          }
          patch(id, { kind: validation.kind })
          start(id, item.file, validation.kind, {
            campaignId: item.campaignId,
            postId: item.postId,
            purpose: item.purpose,
            ideasOff: item.ideasOff,
            workspaceId: item.workspaceId,
          })
        },

        setStatus: (id, status) => patch(id, { phase: statusToPhase(status) }),

        remove: (id) =>
          set((state) => ({ items: state.items.filter((it) => it.id !== id) })),

        clearFinished: () =>
          set((state) => ({
            items: state.items.filter(
              (it) =>
                it.phase === 'uploading' ||
                it.phase === 'processing' ||
                (it.workspaceId !== undefined &&
                  it.workspaceId !== workspaceHere()),
            ),
          })),
      }
    },
    { name: 'upload-store' },
  ),
)

/**
 * The uploads that belong to the workspace on screen. A switch leaves the
 * others running, to be found again on the way back, because one client's
 * files have no place in another's lists.
 */
export function useWorkspaceUploads(): UploadItem[] {
  const items = useUploadStore((s) => s.items)
  const pinned = useActiveWorkspaceId()
  const home = useAuthStore((s) => s.user?.tenant?.id)
  const active = pinned ?? home
  return useMemo(
    () =>
      items.filter(
        (it) => it.workspaceId === undefined || it.workspaceId === active,
      ),
    [items, active],
  )
}
