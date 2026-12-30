import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AdaptationStrip } from '@/components/posts/editor/AdaptationStrip'
import { AdaptedFrom } from '@/components/posts/editor/AdaptedFrom'
import { AdaptationsSection } from '@/components/posts/adaptations/AdaptationsSection'
import {
  AdaptMenu,
  type AdaptRow,
} from '@/components/posts/adaptations/AdaptMenu'
import { AdaptDialog } from '@/components/posts/adaptations/AdaptDialog'
import { BehindOriginalNotice } from '@/components/posts/adaptations/BehindOriginalNotice'
import { LinkPostDialog } from '@/components/posts/adaptations/LinkPostDialog'
import { UnlinkDialog } from '@/components/posts/adaptations/UnlinkDialog'
import { useMessageActions } from '@/components/posts/adaptations/useMessageActions'
import type { Post } from '@/types/posts'
import { BY_ID, CAMPAIGN_ID, SOLO, X_SCHEDULED, seed } from './-fixtures'

function seededClient() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  seed(qc)
  return qc
}

function Frame({ children }: { children: ReactNode }) {
  const [client] = useState(seededClient)
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

const noop = () => {}

const ROWS: AdaptRow[] = [
  {
    key: 'li-mk',
    label: 'LinkedIn · Marta Kovalenko',
    already: false,
    run: noop,
  },
  { key: 'fb', label: 'Facebook', already: true, run: noop },
  { key: 'th', label: 'Threads', detail: 'Thread', already: true, run: noop },
  { key: 'x', label: 'X', detail: 'Thread', already: true, run: noop },
  { key: 'ig', label: 'Instagram', already: true, run: noop },
  { key: 'pin', label: 'Pinterest', already: false, run: noop },
]
const UNLINKED = [
  { key: 'li', label: 'LinkedIn · as it is', run: noop },
  { key: 'x', label: 'X · split into a thread', run: noop },
]

/** The post screen's two columns, drawn from the real parts. */
function PostScreen({
  post,
  notice,
}: {
  post: Post
  notice?: (post: Post) => ReactNode
}) {
  const actions = useMessageActions(post, CAMPAIGN_ID)
  return (
    <div className="flex min-h-[560px] overflow-hidden border border-border bg-primary">
      <div className="flex min-w-0 flex-1 flex-col border-r border-border">
        <div className="flex h-12 shrink-0 items-center border-b border-border px-6 text-sm font-medium">
          {post.title}
        </div>
        {post.piece && (
          <AdaptationStrip
            post={post}
            campaignId={CAMPAIGN_ID}
            adapt={
              <AdaptMenu
                rows={ROWS}
                running={false}
                variant="strip"
                onSeveral={actions.adaptMany}
              />
            }
          />
        )}
        <div className="flex flex-col gap-3 px-6 pt-4">
          {notice?.(post)}
          <div className="rounded-md border border-border bg-primary p-6">
            <p className="text-4xl font-bold tracking-tight">{post.title}</p>
            <AdaptedFrom post={post} campaignId={CAMPAIGN_ID} />
            <p className="mt-6 text-sm/6">{post.content}</p>
          </div>
        </div>
      </div>
      <div className="w-[420px] shrink-0 px-6 pb-6">
        <AdaptationsSection
          post={post}
          campaignId={CAMPAIGN_ID}
          actions={actions}
          onAdapt={actions.adaptMany}
          onLink={actions.linkPosts}
        />
      </div>
      {actions.dialogs}
    </div>
  )
}

function Behind({ post }: { post: Post }) {
  return (
    <BehindOriginalNotice
      post={post}
      campaignId={CAMPAIGN_ID}
      changeDoc={noop}
      saveNow={async () => true}
      catchUpOnNextSave={noop}
    />
  )
}

function Opener({
  label,
  children,
}: {
  label: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-8 border border-border bg-primary px-3 text-sm"
      >
        {label}
      </button>
      {open && children(() => setOpen(false))}
    </>
  )
}

function Section({
  n,
  title,
  note,
  children,
}: {
  n: string
  title: string
  note: string
  children: ReactNode
}) {
  return (
    <section data-section={n} className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="flex items-center gap-3 text-lg font-medium text-foreground">
          <span className="flex size-7 items-center justify-center border border-foreground text-sm">
            {n}
          </span>
          {title}
        </h2>
        <p className="max-w-3xl text-sm text-secondary-foreground">{note}</p>
      </header>
      {children}
    </section>
  )
}

export function PostAdaptationsHarness() {
  return (
    <div className="flex min-h-screen flex-col gap-12 bg-secondary p-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-medium text-foreground">
          CON-639 · The post screen moves between a message&apos;s posts
        </h1>
        <p className="text-sm text-secondary-foreground">
          The real components on fixtures: the strip, On N platforms, Adapt, the
          dialogs and the behind notice.
        </p>
      </header>

      <Section
        n="1"
        title="The original"
        note="The strip reads 3/5, then a tab per post; On 5 platforms lists them, the LinkedIn original tagged Original and This post."
      >
        <Frame>
          <PostScreen post={BY_ID.li} />
        </Frame>
      </Section>

      <Section
        n="2"
        title="An adaptation behind its original"
        note="The X adaptation: the notice offers Carry the change over, Show what changed and Keep as it is; under the title, Adapted from the LinkedIn original."
      >
        <Frame>
          <PostScreen post={BY_ID.x} notice={(p) => <Behind post={p} />} />
        </Frame>
      </Section>

      <Section
        n="3"
        title="Scheduled, and so locked"
        note="Only Show what changed."
      >
        <Frame>
          <div className="max-w-3xl">
            <Behind post={X_SCHEDULED} />
          </div>
        </Frame>
      </Section>

      <Section
        n="4"
        title="Adapt, in Duplicate into draft's place"
        note="One row per account, the message's own greyed; Several platforms…, then Duplicate without linking."
      >
        <Frame>
          <div className="flex justify-end bg-primary p-4">
            <AdaptMenu
              rows={ROWS}
              unlinked={UNLINKED}
              running={false}
              variant="bar"
              onSeveral={noop}
            />
          </div>
        </Frame>
      </Section>

      <Section
        n="5"
        title="The dialogs"
        note="Adapt to other platforms, Link a post, and Unlink."
      >
        <Frame>
          <div className="flex gap-2">
            <Opener label="Adapt to other platforms">
              {(close) => (
                <AdaptDialog
                  originalPostId="li"
                  campaignId={CAMPAIGN_ID}
                  onClose={close}
                />
              )}
            </Opener>
            <Opener label="Link a post">
              {(close) => (
                <LinkPostDialog
                  post={BY_ID.li}
                  campaignId={CAMPAIGN_ID}
                  onClose={close}
                />
              )}
            </Opener>
            <Opener label="Unlink the original">
              {(close) => (
                <UnlinkDialog
                  piece={BY_ID.li.piece!}
                  postId="li"
                  busy={false}
                  onConfirm={close}
                  onClose={close}
                />
              )}
            </Opener>
          </div>
        </Frame>
      </Section>

      <Section
        n="6"
        title="A post in no message"
        note="On 1 platform, with Adapt and Link; no strip."
      >
        <Frame>
          <PostScreen post={SOLO} />
        </Frame>
      </Section>
    </div>
  )
}
