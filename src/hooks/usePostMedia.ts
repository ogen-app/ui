import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useCampaignPostTypes } from '@/hooks/useCampaignPostTypes'
import { usePlatformCatalog, usePlatforms } from '@/hooks/usePlatforms'
import { usePostAttachments } from '@/hooks/usePostAttachments'
import { findRule, usePostTypeRules } from '@/hooks/usePostTypeRules'
import { resolveCharLimit, titleLimitFor } from '@/lib/platformLimits'
import { mediaPolicy, widestPolicy, type MediaPolicy } from '@/lib/postMedia'
import {
  autoRungs,
  demotedFrom,
  effectivePostType,
  isAutoPostType,
  resolveAutoPostType,
  type AutoResolution,
} from '@/lib/postTypeAuto'
import { evaluatePost, type PostCheck } from '@/lib/postValidation'
import {
  hasThreadBreaks,
  planThread,
  publishesAsChain,
  SEQUENCE_SLUG,
} from '@/lib/threadSequence'
import { splitOffer } from '@/lib/threadSplit'
import { isSubmitted } from '@/lib/postStatusMachine'
import { publishedLength as measurePublished } from '@/lib/telegramText'
import { useThreadPreview } from '@/hooks/useThreadPreview'
import type { Post } from '@/types/posts'
import { awaiting } from '@/lib/fetched'

/**
 * One place that joins the post, its attachments and the platform's
 * post-type rules: the media card and the validations section are two views
 * of the same state, and the upload progress lives in here, so they have to
 * share a single instance (called once, in the post route).
 *
 * It is also where the post's **effective** type is decided. An automatic post
 * carries no slug (`lib/postTypeAuto`), and the format it publishes as is
 * derived from the very things this hook already holds — the body, the
 * attachments and the platform's rules. Resolving it anywhere else would mean a
 * second `usePostAttachments`, and that hook owns the upload progress: two
 * instances share the fetched rows and not the in-flight uploads, so the media
 * card would draw a progress bar the validations never saw.
 *
 * Everything downstream reads `postType` rather than `post.platform_post_type`,
 * and gets a concrete slug whether the author picked one or not.
 */
export function usePostMedia(post: Post) {
  const { t } = useTranslation()
  const media = usePostAttachments(post.id)
  const rulesQuery = usePostTypeRules(post.platform_id)
  const rules = rulesQuery.data
  // `awaiting`, not `isLoading`, throughout — see `lib/fetched`.
  const rulesLoading = awaiting(rulesQuery)
  // Reference data behind `staleTime: Infinity` — shared with every other
  // reader of the platforms query, so this costs no extra fetch. The catalog
  // reads the same query; `usePlatforms` is here only for the loading flag,
  // which several checks below hold themselves pending on.
  const platformsQuery = usePlatforms()
  const platformsLoading = awaiting(platformsQuery)
  const catalog = usePlatformCatalog()

  // The same list the picker offers, so the format Auto lands on is always one
  // the author could have chosen themselves.
  const candidates = useCampaignPostTypes(post.campaign_id, post.platform_id)
  const info = catalog.resolve(post.platform_id)
  const zernioId = info?.zernioId

  const auto: AutoResolution | null = useMemo(() => {
    if (!isAutoPostType(post.platform_post_type)) return null
    return resolveAutoPostType({
      content: post.content,
      attachments: media.attachments,
      candidates: candidates.map((pt) => pt.slug),
      rules,
      zernioId,
    })
  }, [
    post.platform_post_type,
    post.content,
    media.attachments,
    candidates,
    rules,
    zernioId,
  ])

  const postType = effectivePostType(post.platform_post_type, auto)

  const ruleView = findRule(rules, postType)
  const rule = ruleView?.rule ?? null
  const platform = catalog.row(post.platform_id)

  // Thread sequences (CON-196 / CON-284) — a post that publishes as a chain
  // rather than one post. Two facts, and they arrive from different places:
  // the *type* is the effective one, so an automatic post that resolved to
  // `thread` renders as the chain it will publish as; and whether that type is
  // a chain at all is the server's `segmented`, read off the very rule that
  // carries the per-message character limit below.
  const sequence = publishesAsChain(rule)

  const policy: MediaPolicy = useMemo(
    () => mediaPolicy(zernioId, rule, platform),
    [zernioId, rule, platform],
  )

  // What the media card lets the author add. A pinned post takes what its type
  // takes; an automatic one takes what *any* format it could land on takes,
  // because adding a file is how it gets there (CON-538). A chain keeps its
  // own per-message policy, and the chain rung stays out of the union for the
  // same reason: its cap is per message, not per post.
  const attachPolicy: MediaPolicy = useMemo(() => {
    if (!auto || sequence || !rules) return policy
    const rungs = autoRungs(
      candidates.map((pt) => pt.slug),
      rules,
      { excludeChain: true },
    )
    return (
      widestPolicy(rungs.map((r) => mediaPolicy(zernioId, r.rule, platform))) ??
      policy
    )
  }, [auto, sequence, rules, candidates, zernioId, platform, policy])

  const ready = !media.loading && !rulesLoading && !platformsLoading

  // The pure core of `useCharLimit`, fed the (platform, rule) pair resolved
  // above rather than re-running the hook's own copies of the same lookups.
  const limitsReady = !platformsLoading && !rulesLoading
  const maxContentChars = limitsReady
    ? resolveCharLimit(platform, rule, postType)
    : undefined
  const maxTitleChars = limitsReady
    ? titleLimitFor(platform?.text_constraints)
    : undefined
  // Off the same rule as the body's limit, for the *effective* type — an
  // automatic post is measured against the format it will publish as.
  // `undefined` until there is a rule to read it from (CON-360).
  const maxFirstCommentChars = limitsReady
    ? ruleView?.max_first_comment_chars
    : undefined

  // Handed the *effective* type rather than the stored one, so every check that
  // names a format names the one this post will publish as. When Auto has no
  // answer this is `''` again, and the post-type check fails exactly as it does
  // for a post nobody has chosen for — the route replaces that row with the
  // reason, which only `lib/postTypeAuto` knows.
  const evaluated = useMemo(
    () => ({ ...post, platform_post_type: postType }),
    [post, postType],
  )

  const checks: PostCheck[] = useMemo(
    () =>
      evaluatePost(t, {
        post: evaluated,
        platform: info,
        policy,
        attachments: media.attachments,
        ready,
        postValidation: media.postValidation,
        requiresContent: rule?.requires_content ?? false,
        maxContentChars,
        maxTitleChars,
        sequence,
      }),
    [
      t,
      evaluated,
      info,
      policy,
      media.attachments,
      media.postValidation,
      ready,
      rule,
      maxContentChars,
      maxTitleChars,
      sequence,
    ],
  )

  // A post on a platform that takes threads, too long for a single post: the
  // editor offers to split it (CON-558). Asked here, before the preview,
  // because the offer is the one other reader of the split — the count it
  // promises is the server's, from the same endpoint the thread reads.
  const threadAvailable = !!rules?.some((r) => publishesAsChain(r.rule))
  // Telegram counts what subscribers see once it has parsed the HTML; every
  // other network the flattened copy (`lib/telegramText`).
  const publishedLength = useMemo(
    () => measurePublished(post.content ?? '', info?.zernioId),
    [post.content, info?.zernioId],
  )
  const splittable =
    splitOffer({
      locked: isSubmitted(post.status),
      sequence,
      storedType: post.platform_post_type,
      threadAvailable,
      length: publishedLength,
      limit: maxContentChars,
      preview: undefined,
      refusedMax: null,
    }) !== null

  // Where the body breaks is the server's answer, asked of the body in the
  // editor rather than the one on the row (CON-284 R2). `enabled` is what keeps
  // every other post type off the endpoint entirely — a thread, and a post
  // offered the split.
  const {
    preview,
    stale: previewStale,
    failed: previewFailed,
    idle: previewIdle,
    retry: retryPreview,
  } = useThreadPreview({
    content: post.content,
    platformId: post.platform_id,
    enabled: sequence || splittable,
  })

  // The chain — here rather than in the route because every input it takes is
  // already joined in this hook: the server's messages, the attachments and the
  // platform's media caps. The route reads it for the editor's thread line,
  // the summary beside the title, the preview's cards and the Checks row. Nothing writes it back: `thread_segments` is derived
  // server-side and ignored on a write.
  const plan = useMemo(
    () =>
      planThread({
        chain: sequence,
        content: post.content,
        preview,
        failed: previewFailed,
        idle: previewIdle,
        maxPosts: rule?.max_segments,
        attachments: media.attachments,
        imageCap: policy.image?.maxPerPost,
        videoCap: policy.video?.maxPerPost,
      }),
    [
      sequence,
      post.content,
      preview,
      previewFailed,
      previewIdle,
      rule,
      media.attachments,
      policy,
    ],
  )

  // Divider lines in a post that is not a thread, on a platform that takes
  // threads: the breaks the author meant are dropped when it publishes as one
  // post, and the server's ready gate refuses it for exactly that
  // (`thread_breaks_in_single_post`, CON-553). The same test the gate runs.
  const strayBreaks = useMemo(
    () =>
      !sequence &&
      !!rules?.some((r) => r.slug === SEQUENCE_SLUG) &&
      hasThreadBreaks(post.content),
    [sequence, rules, post.content],
  )

  /**
   * The ordinary slug a one-message thread has to leave as, or `null`.
   *
   * Only ever answers for a post *pinned* to `thread` — an automatic one never
   * reaches the chain rung with a body that fits in a single post. `null` while
   * the plan is pending *or stale*, so a resolution is never pinned off a chain
   * that has not been split yet — nor off one split from a body the editor has
   * already moved past, whose `singular` may describe a post this one no longer
   * is.
   */
  const demotedType = useMemo(
    () =>
      sequence && !plan.pending && !plan.outdated && !previewStale
        ? demotedFrom({
            content: post.content,
            attachments: media.attachments,
            candidates: candidates.map((pt) => pt.slug),
            rules,
            storedType: post.platform_post_type,
            singular: plan.singular,
          })
        : null,
    [
      sequence,
      plan.pending,
      plan.outdated,
      previewStale,
      plan.singular,
      post.content,
      post.platform_post_type,
      media.attachments,
      candidates,
      rules,
    ],
  )

  return {
    ...media,
    policy,
    attachPolicy,
    checks,
    ready,
    maxContentChars,
    maxTitleChars,
    /**
     * The first-comment ceiling for the effective type; `0` takes none,
     * `undefined` is not known (yet).
     */
    maxFirstCommentChars,
    /** The slug this post publishes as, chosen or derived. `''` if neither. */
    postType,
    /** The resolution, or `null` when the author pinned a type themselves. */
    auto,
    /** This post publishes as a chain rather than as one post. */
    sequence,
    /** The chain this post's body comes to. Empty when it is not one. */
    plan,
    /** The plan describes an older body than the editor holds. */
    previewStale,
    /** Asks the server for the split again, after a failed request. */
    retryPreview,
    /**
     * The body has breaks between posts but the post is not a thread, so they
     * would be dropped — and the ready gate refuses it.
     */
    strayBreaks,
    /** What a thread of one message publishes as instead — see `demotedFrom`. */
    demotedType,
    /** The platform has a type that publishes as a chain. */
    threadAvailable,
    /** The body's length as a platform receives it. */
    publishedLength,
    /**
     * What the server would split this body into, for a post offered the
     * split; `undefined` until it answers about the body in the editor — an
     * older body's count is no promise about this one — or when asking failed.
     */
    splitPreview:
      splittable && preview && !previewFailed && !previewStale
        ? { posts: preview.segments.length, max: preview.max_segments }
        : undefined,
  }
}
