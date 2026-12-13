import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  uploadFeedbackFile,
  type FeedbackAttachmentKind,
  type FeedbackConfig,
} from '@/services/api/feedback'
import { ApiError } from '@/services/api/errors'
import type { FeedbackDraft } from '@/stores/feedbackStore'

/** Why a tile is red: refused before upload, or failed during it. */
export type TileProblem = 'tooBig' | 'notSupported' | 'processing' | 'failed'

export type UploadTile = {
  key: string
  name: string
  size: number
  kind: FeedbackAttachmentKind
  state: 'uploading' | 'done' | 'failed'
  progress: number
  problem?: TileProblem
  /** A local object URL for an image being sent, or the server's preview. */
  previewUrl?: string
  attachmentId?: string
  uploadedAt?: number
  /** Kept for a retry; absent on a tile restored from a draft. */
  file?: File
}

type DraftAttachment = FeedbackDraft['attachments'][number]

export function kindOf(type: string): FeedbackAttachmentKind {
  if (type.startsWith('image/')) return 'image'
  if (type.startsWith('video/')) return 'video'
  return 'file'
}

/**
 * Whether a file can go, by the server's own limits. A folder dropped from
 * the desktop arrives as a typeless file, which no limit accepts.
 */
export function checkFile(
  file: File,
  config: Pick<FeedbackConfig, 'acceptedTypes' | 'maxFileBytes'>,
): TileProblem | null {
  if (!file.type || !config.acceptedTypes.includes(file.type)) {
    return 'notSupported'
  }
  if (config.maxFileBytes > 0 && file.size > config.maxFileBytes) {
    return 'tooBig'
  }
  return null
}

let nextKey = 0

/**
 * The upload area's files: each one presigned, stored and finalized as soon
 * as it is added, so Send only binds ids. A file the limits refuse stays as a
 * red tile and is never uploaded; the others still send.
 */
export function useFeedbackUploads(
  config: FeedbackConfig | undefined,
  initial: DraftAttachment[],
) {
  const [tiles, setTiles] = useState<UploadTile[]>(() =>
    initial.map((a) => ({
      key: a.id,
      name: a.name,
      size: a.size,
      kind: a.kind,
      state: 'done',
      progress: 100,
      previewUrl: a.previewUrl,
      attachmentId: a.id,
      uploadedAt: a.uploadedAt,
    })),
  )
  const [full, setFull] = useState(false)
  const controllers = useRef(new Map<string, AbortController>())
  const objectUrls = useRef(new Set<string>())

  useEffect(() => {
    const running = controllers.current
    const urls = objectUrls.current
    return () => {
      for (const c of running.values()) c.abort()
      for (const url of urls) URL.revokeObjectURL(url)
    }
  }, [])

  const patch = useCallback((key: string, next: Partial<UploadTile>) => {
    setTiles((all) => all.map((t) => (t.key === key ? { ...t, ...next } : t)))
  }, [])

  const start = useCallback(
    (key: string, file: File) => {
      const controller = new AbortController()
      controllers.current.set(key, controller)
      patch(key, { state: 'uploading', progress: 0, problem: undefined })
      uploadFeedbackFile(file, {
        signal: controller.signal,
        onProgress: (progress) => patch(key, { progress }),
      })
        .then((uploaded) =>
          patch(key, {
            state: 'done',
            progress: 100,
            attachmentId: uploaded.id,
            kind: uploaded.kind,
            uploadedAt: Date.now(),
          }),
        )
        .catch((err: unknown) => {
          if (controller.signal.aborted) return
          const processing = err instanceof ApiError && err.status === 503
          patch(key, {
            state: 'failed',
            problem: processing ? 'processing' : 'failed',
          })
        })
        .finally(() => controllers.current.delete(key))
    },
    [patch],
  )

  const add = useCallback(
    (files: File[]) => {
      if (!config) return
      const room =
        config.maxFiles -
        tiles.filter(
          (t) => t.problem !== 'tooBig' && t.problem !== 'notSupported',
        ).length
      setFull(files.length > room)
      for (const file of files.slice(0, Math.max(0, room))) {
        const key = `upload-${++nextKey}`
        const problem = checkFile(file, config)
        let previewUrl: string | undefined
        if (!problem && file.type.startsWith('image/')) {
          previewUrl = URL.createObjectURL(file)
          objectUrls.current.add(previewUrl)
        }
        setTiles((all) => [
          ...all,
          {
            key,
            name: file.name,
            size: file.size,
            kind: kindOf(file.type),
            state: problem ? 'failed' : 'uploading',
            progress: 0,
            problem: problem ?? undefined,
            previewUrl,
            file,
          },
        ])
        if (!problem) start(key, file)
      }
    },
    [config, start, tiles],
  )

  const remove = useCallback((key: string) => {
    controllers.current.get(key)?.abort()
    setFull(false)
    setTiles((all) => all.filter((t) => t.key !== key))
  }, [])

  const retry = useCallback(
    (key: string) => {
      const tile = tiles.find((t) => t.key === key)
      if (tile?.file) start(key, tile.file)
    },
    [start, tiles],
  )

  // The ids Send binds, and what a draft keeps: finished uploads only.
  const attachments = useMemo<DraftAttachment[]>(
    () =>
      tiles
        .filter((t) => t.state === 'done' && t.attachmentId)
        .map((t) => ({
          id: t.attachmentId!,
          kind: t.kind,
          name: t.name,
          size: t.size,
          uploadedAt: t.uploadedAt ?? 0,
        })),
    [tiles],
  )

  return {
    tiles,
    attachments,
    uploading: tiles.some((t) => t.state === 'uploading'),
    full,
    add,
    remove,
    retry,
  }
}
