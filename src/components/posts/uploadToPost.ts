import type { TFunction } from 'i18next'
import { toast } from '@/stores/toastStore'
import { counted } from '@/lib/intl'
import { checkFile, type MediaPolicy } from '@/lib/postMedia'
import type { UploadResult } from '@/hooks/usePostAttachments'

/**
 * Files on their way onto a post: checked against what the post takes, cut to
 * the room left, uploaded, and every refusal said as a toast.
 *
 * One path for every way a file arrives — the media card's picker and its
 * drop zone, and a file dropped on a thread's post in the editor (CON-557) —
 * so the same file is refused for the same reason wherever it lands.
 */
export async function uploadToPost(
  t: TFunction,
  files: File[],
  {
    policy,
    room,
    upload,
  }: {
    policy: MediaPolicy
    /** Files that still fit, or `null` for no cap (a thread's is per post). */
    room: number | null
    upload: (files: File[]) => Promise<UploadResult>
  },
) {
  const accepted: File[] = []
  for (const file of files) {
    const verdict = checkFile(t, file, policy)
    if (verdict.ok) {
      accepted.push(file)
    } else {
      toast.error(t('posts.media.skipped'), { description: verdict.reason })
    }
  }
  if (accepted.length === 0) return
  const within = accepted.slice(0, room ?? accepted.length)
  if (within.length < accepted.length) {
    toast.warning(t('posts.media.overCap', counted(policy.max ?? 0)), {
      description: t(
        'posts.media.notUploaded',
        counted(accepted.length - within.length),
      ),
    })
  }
  if (within.length === 0) return
  const result = await upload(within)
  for (const error of result.errors) {
    toast.error(t('uploads.failed'), { description: error })
  }
  return result
}
