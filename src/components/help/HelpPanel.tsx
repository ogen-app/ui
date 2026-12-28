import { useEffect, useRef } from 'react'
import { ArrowLeftIcon } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import {
  useHelpArticle,
  useHelpIndex,
  usePageHelpArticle,
} from '@/hooks/useHelp'
import { useLocale } from '@/hooks/useLocale'
import { Spinner } from '@/components/ui/spinner'
import { RailPanel } from '@/components/page-primitives/RailPanel'
import { HelpArticleBody } from '@/components/help/HelpArticleBody'
import { HelpEmptyState } from '@/components/help/HelpEmptyState'
import { HelpRelease } from '@/components/help/HelpRelease'
import {
  releaseOf,
  selectCurrentEntry,
  selectPreviousEntry,
  useHelpStore,
} from '@/stores/helpStore'
import { selectActivePanel, useSettingsStore } from '@/stores/settingsStore'
import { awaiting } from '@/lib/fetched'
import type { HelpBlock, HelpEmbeddedArticle } from '@/types/help'
import { SmallHeading } from '@/components/page-primitives/SmallHeading'
import { TextButton } from '@/components/ui/text-button'

/**
 * The help centre (CON-173): a right-rail panel, opened from Help in the bar
 * over the page (`TopBar`), which takes the assistant's place while it shows
 * and gives it back when closed (`settingsStore.helpOpen`).
 *
 * - **It reads the screen you are on.** Each route names its page article
 *   (`staticData: { help }`), and the panel follows the page for as long as
 *   the reader has not gone anywhere of their own — reading "Posts" over the
 *   calendar would be help for a place you have left. A screen with nothing
 *   written for it says so rather than keeping the last screen's article.
 * - **Its own history.** Following a cross-link is not navigating the app, so
 *   the panel keeps its own trail and the browser's Back button never lands
 *   the reader somewhere unrelated.
 * - **What's new reads here too** (CON-652). A release opened from the Help
 *   menu is an entry on the same trail (`releaseEntry`), so its highlights'
 *   help articles open beside it and Back returns to the release.
 * - **Deep-linked through the hash.** Every route declares a strict
 *   `validateSearch`, so a global `?help=` would have to be added to all of
 *   them; the hash belongs to no route and is ignored by the router.
 *
 * Mounted only while the `help-center` flag is on (`RightSidebar`).
 */

/**
 * `#help/<key>`, or `#help/whats-new/ogen-8` for a release — shareable, and
 * free of the router's search validation.
 */
const HASH_PREFIX = '#help/'

/** Each part escaped on its own, so a release's `/` stays readable. */
const toHash = (entry: string) =>
  `${HASH_PREFIX}${entry.split('/').map(encodeURIComponent).join('/')}`

const readHash = (): string | null => {
  const hash = window.location.hash
  if (!hash.startsWith(HASH_PREFIX)) return null
  try {
    return decodeURIComponent(hash.slice(HASH_PREFIX.length))
  } catch {
    // A link cut off inside an escape (`#help/campaign%E`) names no article.
    return null
  }
}

export function HelpPanel({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()

  const showing = useSettingsStore(selectActivePanel) === 'help'
  const entry = useHelpStore(selectCurrentEntry)
  const previousEntry = useHelpStore(selectPreviousEntry)
  const { open, back } = useHelpStore.getState()
  // A release opened from What's new (CON-652); an article otherwise.
  const release = releaseOf(entry)
  const articleKey = release === null ? entry : null

  const locale = useLocale()
  const query = useHelpArticle(showing ? articleKey : null)
  const article = query.data
  // `awaiting`, not `isLoading` — see `lib/fetched`. It answers false for the
  // hidden panel's disabled query too, which is what `isLoading` was doing
  // right and `isPending` would get wrong.
  const loadingArticle = awaiting(query)

  // Open from the address bar — on first paint, and again whenever the hash
  // changes under us. The listener is not optional: pasting a help link into
  // a tab that already has the app open changes only the fragment, so the
  // browser never reloads and a mount-only read would silently do nothing.
  //
  // Our own writes below use `replaceState`, which by definition does not fire
  // `hashchange`, so this cannot feed back into itself.
  useEffect(() => {
    const sync = () => {
      const fromHash = readHash()
      if (!fromHash) return
      // The entry already on the trail: show the panel again if it was
      // closed, but keep the trail — re-opening would throw away the links
      // the reader followed to get there.
      if (selectCurrentEntry(useHelpStore.getState()) === fromHash) {
        const settings = useSettingsStore.getState()
        if (selectActivePanel(settings) !== 'help')
          settings.openRightPanel('help')
        return
      }
      open(fromHash)
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [open])

  // Page help follows the page — while the trail is still the one the page
  // gave it (nothing, or the last screen's article), never once the reader
  // has followed a link. It also catches up with an index that lands after
  // Help was pressed: the trail was empty, and now this screen has an answer.
  const pageArticle = usePageHelpArticle({ enabled: true })
  // The same shared query the line above reads: an empty trail is "nothing
  // written for this screen" only once the index has answered, and "couldn't
  // load help" when it failed — never the first while it is the second.
  const indexQuery = useHelpIndex()
  const lastPageArticle = useRef(pageArticle)
  useEffect(() => {
    const previous = lastPageArticle.current
    lastPageArticle.current = pageArticle
    if (pageArticle === previous) return
    const { history, follow } = useHelpStore.getState()
    const untouched =
      history.length === 0 || (history.length === 1 && history[0] === previous)
    if (untouched) follow(pageArticle)
  }, [pageArticle])

  // Keep the address bar in step, without adding history entries — `replace`
  // rather than `push`, so the browser's Back button still means "the previous
  // screen" and not "the previous paragraph".
  useEffect(() => {
    const next = showing && entry ? toHash(entry) : ''
    const current = window.location.hash
    if (current === next) return
    if (!next && !current.startsWith(HASH_PREFIX)) return
    const url = `${window.location.pathname}${window.location.search}${next}`
    window.history.replaceState(window.history.state, '', url)
  }, [showing, entry])

  return (
    <RailPanel
      title={
        release !== null
          ? t('help.release.name', { number: release })
          : (article?.title ?? t('help.title'))
      }
      onClose={onClose}
      className="h-full"
      // The body fills the rail, so an empty state centres in it the way the
      // assistant's does; an article is taller than the rail anyway.
      bodyClassName="grow"
    >
      <Trail
        previousEntry={previousEntry}
        // A page article is the screen's own, and its category is usually
        // its own title ("Campaigns" over "Campaigns"), so it gets no line.
        category={
          article?.kind === 'page' ? undefined : article?.category.title
        }
        onBack={back}
      />
      {release !== null ? (
        <HelpRelease number={release} showing={showing} />
      ) : loadingArticle || (!articleKey && awaiting(indexQuery)) ? (
        <div className="flex justify-center py-8">
          <Spinner tone="onSurface" />
        </div>
      ) : query.isError || (!articleKey && indexQuery.isError) ? (
        <HelpEmptyState
          title={t('help.empty.failed.title')}
          body={t('help.empty.failed.body')}
          action={t('help.empty.failed.retry')}
          onAction={() => {
            if (query.isError) void query.refetch()
            if (indexQuery.isError) void indexQuery.refetch()
          }}
        />
      ) : article ? (
        <>
          {/* The article's one-line answer, set apart by its surface
              rather than by fading it: a reader who opened "What is
              this?" often needs only this line, and the thing they came
              for should not be the palest text on the panel. `tertiary`
              is the app's own canvas colour, so the block reads as
              recessed into the white panel rather than stuck onto it. */}
          <p className="bg-tertiary text-foreground rounded-md p-3 text-sm">
            {article.summary}
          </p>
          {/* Per-article fallback: an untranslated article arrives in
              English, and says so rather than leaving the reader to
              wonder why the app changed language. */}
          {article.language !== locale && (
            <p className="text-tertiary-foreground text-xs">
              {t('help.untranslated')}
            </p>
          )}
          <HelpArticleBody body={article.body} />
          <RelatedArticles
            keys={article.related.filter(
              (key) => !embeddedKeys(article.body).includes(key),
            )}
          />
        </>
      ) : (
        // Nothing to show, though nothing failed: a screen nobody has written
        // for yet, or a key (an old link, a renamed article) that answers
        // nothing. Either way the reader came with a question, so the way on
        // is the assistant, which knows the screen — not a dead end.
        <HelpEmptyState
          title={
            articleKey
              ? t('help.empty.notFound.title')
              : t('help.empty.none.title')
          }
          body={
            articleKey
              ? t('help.empty.notFound.body')
              : t('help.empty.none.body')
          }
          action={t('help.empty.askOgen')}
          onAction={() =>
            useSettingsStore.getState().openRightPanel('assistant')
          }
        />
      )}
    </RailPanel>
  )
}

/**
 * The line above the article: where you came from, or which category a
 * concept is filed under. Nothing for the screen's own article.
 *
 * Back names the article it returns to instead of showing a bare arrow — in a
 * panel with no page transition, an unlabelled arrow gives the reader nothing
 * to predict.
 */
function Trail({
  previousEntry,
  category,
  onBack,
}: {
  previousEntry: string | null
  category?: string
  onBack: () => void
}) {
  const { t } = useTranslation()
  if (previousEntry) {
    return (
      <TextButton
        tone="quiet"
        className="-ml-1 flex min-w-0 items-center gap-1 px-1 py-0.5 text-xs"
        onClick={onBack}
      >
        <ArrowLeftIcon className="size-3.5 shrink-0" />
        <span className="truncate">
          <EntryTitle entry={previousEntry} fallback={t('help.back')} />
        </span>
      </TextButton>
    )
  }
  if (!category) return null
  return (
    <span className="text-tertiary-foreground truncate text-xs">
      {category}
    </span>
  )
}

/**
 * The concepts an article already shows in full. Offering one again under
 * Related would send the reader to text they have just scrolled past.
 */
const embeddedKeys = (body: HelpBlock[]): string[] =>
  body.flatMap((block) => {
    const key = (block.article as HelpEmbeddedArticle | null | undefined)?.key
    return block._type === 'helpEmbed' && key ? [key] : []
  })

/** The cards at the foot of an article. */
function RelatedArticles({ keys }: { keys: string[] }) {
  const { t } = useTranslation()
  const push = useHelpStore((s) => s.push)
  if (!keys.length) return null
  return (
    <nav className="border-border mt-4 border-t pt-4">
      <SmallHeading as="h2" className="mb-2">
        {t('help.related')}
      </SmallHeading>
      <ul className="flex flex-col">
        {keys.map((key) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => push(key)}
              className="hover:bg-secondary -mx-2 w-[calc(100%+1rem)] cursor-pointer px-2 py-2 text-left text-sm"
            >
              <ArticleTitle articleKey={key} fallback={key} />
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/**
 * An article's own title, from its key.
 *
 * Links and related lists carry keys rather than titles — the price of an
 * identity that survives translation — so each one asks for its own article.
 * They are all cached by the time anyone clicks, which is the other half of
 * that trade.
 */
function ArticleTitle({
  articleKey,
  fallback,
}: {
  articleKey: string
  fallback: string
}) {
  const { data } = useHelpArticle(articleKey)
  return <>{data?.title ?? fallback}</>
}

/** What Back names: an article's title, or "Ogen N" for a release. */
function EntryTitle({ entry, fallback }: { entry: string; fallback: string }) {
  const { t } = useTranslation()
  const release = releaseOf(entry)
  if (release !== null)
    return <>{t('help.release.name', { number: release })}</>
  return <ArticleTitle articleKey={entry} fallback={fallback} />
}
