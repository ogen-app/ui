import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type MutableRefObject,
} from 'react'
import { useCreateBlockNote } from '@blocknote/react'
import type { EditorState } from 'prosemirror-state'
import { BlockNoteView } from '@blocknote/mantine'
import {
  BlockNoteSchema,
  createExtension,
  defaultBlockSpecs,
} from '@blocknote/core'
import '@blocknote/mantine/style.css'
import '@/blocknote-theme.css'
import { uploadImage } from '@/services/api/images'
import { cn } from '@/lib'
import type { SpanStatus } from '@/lib/qualityHighlights.ts'
import {
  chooseHighlight,
  HIGHLIGHT_CHOOSE_EVENT,
  HIGHLIGHT_STATUS_EVENT,
  qualityHighlightPlugin,
  setHighlights,
  type HighlightChooseDetail,
  type HighlightSpan,
  type HighlightStatusDetail,
} from './quality/highlightPlugin.ts'
import {
  focusThreadPost,
  setThreadLine,
  THREAD_ACTION_EVENT,
  THREAD_CURRENT_EVENT,
  THREAD_DROP_EVENT,
  THREAD_DROP_REFUSED_EVENT,
  THREAD_MOVE_EVENT,
  postEnd,
  threadLayout,
  threadLinePlugin,
  type ThreadActionDetail,
  type ThreadCurrentDetail,
  type ThreadDropDetail,
  type ThreadLineInput,
  type ThreadMoveDetail,
} from './editor/threadLinePlugin.ts'
import { runThreadAction } from './editor/threadEdits.ts'
import { TelegramToolbar } from './editor/TelegramToolbar.tsx'

// Image block is intentionally disabled here — posts are per-platform and
// the image affordance will be re-enabled conditionally per post type.
const { image: _image, ...postBlockSpecs } = defaultBlockSpecs
const postSchema = BlockNoteSchema.create({ blockSpecs: postBlockSpecs })

type PostContentEditorProps = {
  content: string
  onContentChange: (content: string) => void
  /**
   * Locked for good: a copy of this post exists outside Ogen, so these words
   * are the record of what went out rather than a draft (CON-251).
   *
   * Rendered at full strength, unlike `busy` below. Dimming it would make the
   * one authoritative copy of what was published the hardest thing on the page
   * to read — and there is nothing in flight to wait for, which is what dimming
   * means everywhere else in the app.
   */
  readOnly?: boolean
  /**
   * Frozen while the assistant rewrites this post server-side.
   * Editing during a run would be lost — the assistant's write wins.
   */
  busy?: boolean
  /**
   * The quality panel's suggestions to find and paint in the body (CON-441),
   * or `null` while the panel is closed. Re-read only when the object
   * changes, so it is a value per panel session rather than per render.
   */
  highlights?: HighlightSpan[] | null
  /** The suggestion chosen in the panel, by its index in the list. */
  chosenHighlight?: number | null
  /** The author clicked inside a marked span. */
  onChooseHighlight?: (index: number) => void
  /** What became of each asked-for span: found, the whole post, or edited. */
  onHighlightStatus?: (statuses: Record<number, SpanStatus>) => void
  /**
   * The thread's line, when the post is one (CON-584), or `null`. Re-located
   * only when the object changes — the page builds it per server answer.
   */
  thread?: ThreadLineInput | null
  /**
   * Put the caret in this post. `at` makes a repeat of the same post a new
   * request — clicking post 3 in the preview twice moves the caret twice.
   */
  focusPost?: { index: number; at: number } | null
  /** The caret moved into another post of the thread. */
  onCurrentPost?: (index: number | null) => void
  /** Files dropped on, or added to, a post of the thread (the server's index). */
  onDropOnPost?: (files: File[], index: number) => void | Promise<void>
  /**
   * Files were dropped on a post the server has not counted yet — one just
   * added — so there is no post to upload them onto.
   */
  onDropRefused?: () => void
  /** A post's picture was dragged onto another post (the server's index). */
  onMoveToPost?: (attachmentId: string, index: number) => void
  /** What the file picker behind a post's "Add media" accepts. */
  mediaAccept?: string
  /**
   * A Telegram post: the toolbar offers what Telegram shows, and a spoiler
   * (CON-592).
   */
  telegram?: boolean
  /**
   * The network shows the text plain (Pinterest, CON-591): no formatting
   * toolbar, so nothing offers bold the pin would drop.
   */
  plain?: boolean
  /**
   * Set to a function that hands over the text on screen now, past the
   * debounce — for a write that must not miss the last keystrokes (a live
   * edit's Update). It also reports that text through `onContentChange`.
   */
  flushRef?: MutableRefObject<(() => string) | null>
  /**
   * Set to a function that hands over the keystrokes the debounce is still
   * holding, and does nothing when there are none — so a save can call it
   * without turning an untouched body into an edit. `usePost` calls it ahead
   * of everything it writes, and leaving the editor hands over the same way.
   *
   * Not given for a live edit, whose words belong to no document until Update:
   * handing them over on the way out would undo its Cancel.
   */
  draftRef?: MutableRefObject<(() => void) | null>
}

const DEFAULT_CONTENT = [{ type: 'paragraph' as const }]

export function PostContentEditor({
  content,
  onContentChange,
  readOnly = false,
  busy = false,
  highlights = null,
  chosenHighlight = null,
  onChooseHighlight,
  onHighlightStatus,
  thread = null,
  focusPost = null,
  onCurrentPost,
  onDropOnPost,
  onDropRefused,
  onMoveToPost,
  mediaAccept = 'image/*,video/*',
  telegram = false,
  plain = false,
  flushRef,
  draftRef,
}: PostContentEditorProps) {
  const frozen = readOnly || busy
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const readyRef = useRef(false)
  // The Markdown this editor last put on screen. Guards the sync effect below
  // from reacting to the round-trip of the user's own typing.
  const appliedRef = useRef<string | null>(null)
  const editor = useCreateBlockNote({
    schema: postSchema,
    initialContent: DEFAULT_CONTENT,
    uploadFile: uploadImage,
    extensions: [
      createExtension({
        key: 'qualityHighlights',
        prosemirrorPlugins: [qualityHighlightPlugin()],
      }),
      createExtension({
        key: 'threadLine',
        prosemirrorPlugins: [threadLinePlugin()],
      }),
    ],
  })

  // While the assistant rewrites the post the editor is frozen and nothing it
  // shows is saved, so the line offers nothing to press then either: a divider
  // put in now would sit on screen unsaved until the assistant's answer
  // replaced it.
  const lineInput = useMemo(
    () =>
      thread && frozen && !thread.locked ? { ...thread, locked: true } : thread,
    [thread, frozen],
  )

  // "Add media" on a post: a file picker, then the same upload a drop makes.
  const fileRef = useRef<HTMLInputElement>(null)
  // The post "Add media" was pressed on: where it was drawn, and its opening
  // words. The dialog can stay open while the posts are renumbered, so it is
  // checked again when the files arrive rather than trusted by number.
  const mediaFor = useRef<{ index: number; opening: string } | null>(null)
  const act = useCallback(
    ({ action, index }: ThreadActionDetail) => {
      if (frozen) return
      const view = editor.prosemirrorView
      if (action === 'media') {
        const layout = lineInput && threadLayout(view.state)
        const post = layout?.posts[index]
        if (!layout || post?.server == null) return
        mediaFor.current = {
          index,
          opening: openingOf(
            view.state.doc,
            post.start,
            postEnd(layout, index),
          ),
        }
        fileRef.current?.click()
        return
      }
      runThreadAction(view, action, index)
      view.focus()
    },
    [editor, frozen, lineInput],
  )

  // The plugin reports on the editor's DOM; declared before the effects that
  // hand it spans, so the first report has someone listening.
  useEffect(() => {
    const dom = editor.prosemirrorView.dom
    const choose = (e: Event) =>
      onChooseHighlight?.((e as CustomEvent<HighlightChooseDetail>).detail)
    const status = (e: Event) =>
      onHighlightStatus?.((e as CustomEvent<HighlightStatusDetail>).detail)
    const current = (e: Event) =>
      onCurrentPost?.((e as CustomEvent<ThreadCurrentDetail>).detail)
    const drop = (e: Event) => {
      const { files, index } = (e as CustomEvent<ThreadDropDetail>).detail
      void onDropOnPost?.(files, index)
    }
    const action = (e: Event) =>
      act((e as CustomEvent<ThreadActionDetail>).detail)
    const refused = () => onDropRefused?.()
    const move = (e: Event) => {
      const { attachmentId, index } = (e as CustomEvent<ThreadMoveDetail>)
        .detail
      onMoveToPost?.(attachmentId, index)
    }
    dom.addEventListener(HIGHLIGHT_CHOOSE_EVENT, choose)
    dom.addEventListener(HIGHLIGHT_STATUS_EVENT, status)
    dom.addEventListener(THREAD_CURRENT_EVENT, current)
    dom.addEventListener(THREAD_DROP_EVENT, drop)
    dom.addEventListener(THREAD_ACTION_EVENT, action)
    dom.addEventListener(THREAD_DROP_REFUSED_EVENT, refused)
    dom.addEventListener(THREAD_MOVE_EVENT, move)
    return () => {
      dom.removeEventListener(HIGHLIGHT_CHOOSE_EVENT, choose)
      dom.removeEventListener(HIGHLIGHT_STATUS_EVENT, status)
      dom.removeEventListener(THREAD_CURRENT_EVENT, current)
      dom.removeEventListener(THREAD_DROP_EVENT, drop)
      dom.removeEventListener(THREAD_ACTION_EVENT, action)
      dom.removeEventListener(THREAD_DROP_REFUSED_EVENT, refused)
      dom.removeEventListener(THREAD_MOVE_EVENT, move)
    }
  }, [
    editor,
    onChooseHighlight,
    onHighlightStatus,
    onCurrentPost,
    onDropOnPost,
    onDropRefused,
    onMoveToPost,
    act,
  ])

  // Load on mount, and re-load whenever `content` changes from the outside —
  // the assistant edits the post on the server, so new content arrives through
  // the query cache rather than through this editor.
  useEffect(() => {
    if (appliedRef.current === content) return
    const next = editor.tryParseMarkdownToBlocks(content ?? '')
    appliedRef.current = content
    editor.replaceBlocks(
      editor.document,
      next.length > 0 ? next : DEFAULT_CONTENT,
    )
    // A body replaced from outside — the assistant's rewrite — is a new text,
    // not an edit of the old one: look the spans up again rather than map
    // every mark through the replacement and call them all edited.
    if (highlights) setHighlights(editor.prosemirrorView, highlights)
    // The same for the thread's posts: found again in the new words.
    if (lineInput) {
      setThreadLine(editor.prosemirrorView, lineInput, { relocate: true })
    }
    readyRef.current = true
  }, [editor, content, highlights, lineInput])

  // After the load above, like the highlights: the posts are looked for in
  // the body on screen. `thread` is a new object only when the server
  // answered or the answer went stale.
  useEffect(() => {
    setThreadLine(editor.prosemirrorView, lineInput)
  }, [editor, lineInput])

  useEffect(() => {
    if (focusPost) focusThreadPost(editor.prosemirrorView, focusPost.index)
  }, [editor, focusPost])

  // After the load above, so a session's spans are looked for in the post that
  // is actually on screen.
  useEffect(() => {
    setHighlights(editor.prosemirrorView, highlights)
  }, [editor, highlights])

  useEffect(() => {
    const view = editor.prosemirrorView
    chooseHighlight(view, chosenHighlight)
    if (chosenHighlight === null) return
    const reduce = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches
    // `nearest`: a span already on screen — the one just clicked, say —
    // doesn't move.
    view.dom.querySelector('[data-quality-chosen]')?.scrollIntoView({
      block: 'nearest',
      behavior: reduce ? 'auto' : 'smooth',
    })
  }, [editor, chosenHighlight])

  const handleChange = useCallback(() => {
    if (!readyRef.current || frozen) return
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      const markdown = editor.blocksToMarkdownLossy()
      appliedRef.current = markdown
      onContentChange(markdown)
    }, 500)
  }, [editor, onContentChange, frozen])

  const handOver = useCallback(() => {
    if (!timerRef.current) return
    clearTimeout(timerRef.current)
    timerRef.current = null
    const markdown = editor.blocksToMarkdownLossy()
    appliedRef.current = markdown
    onContentChange(markdown)
  }, [editor, onContentChange])

  // The latest one, for the unmount below to call.
  const leaveRef = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    leaveRef.current = draftRef ? handOver : null
    if (!draftRef) return
    draftRef.current = handOver
    return () => {
      if (draftRef.current === handOver) draftRef.current = null
    }
  }, [draftRef, handOver])

  // Leaving hands over what is held rather than dropping it. A layout effect,
  // so it runs before `usePost` flushes the post being left. With nobody to
  // hand it to, as when a live edit is cancelled, it is dropped, timer and all.
  useLayoutEffect(
    () => () => {
      leaveRef.current?.()
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = null
    },
    [],
  )

  useEffect(() => {
    if (!flushRef) return
    flushRef.current = () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = null
      const markdown = editor.blocksToMarkdownLossy()
      appliedRef.current = markdown
      onContentChange(markdown)
      return markdown
    }
    return () => {
      flushRef.current = null
    }
  }, [flushRef, editor, onContentChange])

  return (
    <div
      // Only the assistant's run dims the page — see `readOnly`'s note.
      className={cn(busy && 'opacity-60 transition-opacity')}
      aria-busy={busy}
      aria-readonly={readOnly || undefined}
    >
      <BlockNoteView
        editor={editor}
        editable={!frozen}
        onChange={handleChange}
        theme="light"
        // On a thread the gutter is the thread line's: its numbers sit where
        // BlockNote's drag handle would, and its own controls add and move
        // posts.
        sideMenu={!thread}
        formattingToolbar={!telegram && !plain}
        className={cn(thread && 'thread-editor')}
      >
        {telegram && <TelegramToolbar />}
      </BlockNoteView>
      {thread && (
        <input
          ref={fileRef}
          type="file"
          multiple
          accept={mediaAccept}
          hidden
          onChange={(e) => {
            const files = Array.from(e.currentTarget.files ?? [])
            e.currentTarget.value = ''
            const chosen = mediaFor.current
            mediaFor.current = null
            if (files.length === 0 || chosen === null) return
            const view = editor.prosemirrorView
            const layout = threadLayout(view.state)
            const opens = (k: number) =>
              !!layout &&
              layout.posts[k]?.server != null &&
              openingOf(
                view.state.doc,
                layout.posts[k].start,
                postEnd(layout, k),
              ) === chosen.opening
            // Still where it was: that post, even if another opens alike.
            // Moved: the one post that opens with its words.
            const at = opens(chosen.index)
              ? [chosen.index]
              : (layout?.posts ?? []).flatMap((_, k) => (opens(k) ? [k] : []))
            // Gone, or one of several: nowhere certain to put them.
            if (at.length !== 1) {
              onDropRefused?.()
              return
            }
            void onDropOnPost?.(files, layout!.posts[at[0]].server!)
          }}
        />
      )}
    </div>
  )
}

/** A post's opening words as the editor holds them: how a post is found again. */
function openingOf(doc: EditorState['doc'], from: number, to: number): string {
  return doc.textBetween(from, Math.min(to, from + 48), ' ').trim()
}
