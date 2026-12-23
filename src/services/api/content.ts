import type {
  Asset,
  AssetChunkPage,
  AudioStatus,
  TranscriptEntry,
  BulkTagPayload,
  CreateAssetPayload,
  UpdateAssetPayload,
} from '@/types/content'
import type { AssetAnalysis, IdeaDistillRun } from '@/types/assetAnalysis'
import type {
  AssetListItem,
  AssetListPage,
  AssetQueryParams,
} from '@/types/assetList'
import { ApiError } from './errors'
import { apiJson, apiVoid } from './http'

const BASE = '/api/content-bank/assets'

/** The list row as it arrives: `undecided` rather than the client's `waiting`. */
type AssetListItemBody = Omit<
  AssetListItem,
  'idea_counts' | 'next_idea' | 'published_at'
> & {
  idea_counts?: { undecided: number; yes: number; later: number; no: number }
  next_idea?: AssetListItem['next_idea']
  published_at?: string | null
}

type AssetListPageBody = Omit<
  AssetListPage,
  'assets' | 'groups' | 'ideas_undecided_total'
> & {
  assets: AssetListItemBody[] | null
  groups?: AssetListPage['groups'] | null
  ideas_undecided_total?: number
}

function parseListItem(body: AssetListItemBody): AssetListItem {
  const counts = body.idea_counts
  return {
    ...body,
    tags: body.tags ?? [],
    campaign_ids: body.campaign_ids ?? [],
    next_idea: body.next_idea ?? null,
    published_at: body.published_at ?? null,
    idea_counts: {
      waiting: counts?.undecided ?? 0,
      yes: counts?.yes ?? 0,
      later: counts?.later ?? 0,
      no: counts?.no ?? 0,
    },
  }
}

function listUrl(params: AssetQueryParams): string {
  const query = new URLSearchParams(params).toString()
  return query ? `${BASE}?${query}` : BASE
}

/**
 * One page of the Assets query (CON-374): filters, counts and sort all
 * applied on the server. `params` is the query string as the endpoint takes
 * it — the same keys the Assets page keeps in its URL.
 */
export async function queryAssets(
  params: AssetQueryParams,
): Promise<AssetListPage> {
  const body = await apiJson<AssetListPageBody>(
    listUrl(params),
    'Unable to fetch assets',
  )
  return {
    ...body,
    assets: (body.assets ?? []).map(parseListItem),
    facets: body.facets ?? {},
    groups: body.groups ?? [],
    ideas_undecided_total: body.ideas_undecided_total ?? 0,
  }
}

/**
 * Every asset id the same filters match, unpaginated, in sort order — for
 * "select all N matching" and for pinning a whole-bank campaign.
 */
export async function queryAssetIds(
  params: AssetQueryParams,
  workspaceId?: string,
): Promise<string[]> {
  const rest = Object.fromEntries(
    Object.entries(params).filter(
      // A grouping only orders the rows, and a tag grouping would list an
      // asset once per tag — neither belongs in a set of ids.
      ([key]) =>
        key !== 'cursor' &&
        key !== 'limit' &&
        key !== 'facets' &&
        key !== 'group',
    ),
  )
  const body = await apiJson<{ ids: string[] | null }>(
    listUrl({ ...rest, ids_only: 'true' }),
    'Unable to fetch assets',
    { workspaceId },
  )
  return body.ids ?? []
}

/**
 * The assets whose file has one of these SHA-256 sums — what an upload of the
 * same image would resolve to, since the server dedupes images by checksum
 * within a workspace.
 */
export async function findAssetsByChecksum(
  sums: string[],
): Promise<AssetListItem[]> {
  if (sums.length === 0) return []
  const page = await queryAssets({ checksum: sums.join(','), limit: '200' })
  return page.assets
}

/**
 * The bank's state (CON-460): the counts the assistant reads on the Assets
 * screens, served so the screens' suggestions read the same thing. Scoped to
 * a campaign's sources with `campaignId`, else the workspace's bank.
 */
export type AssetsState = {
  total: number
  /** Still being read in, and those that couldn't be. */
  processing: number
  processingFailed: number
  /** The lens in scope's analyses, by status. */
  analysed: number
  waiting: number
  analysing: number
  analysisFailed: number
  skipped: number
  /** Undecided ideas, one entry per lens. */
  undecided: { campaignId?: string; campaignName?: string; ideas: number }[]
}

export async function getAssetsState(
  campaignId?: string | null,
): Promise<AssetsState> {
  const query = campaignId
    ? `?campaign_id=${encodeURIComponent(campaignId)}`
    : ''
  const raw = await apiJson<Record<string, unknown>>(
    `/api/content-bank/assets-state${query}`,
    'Unable to load the state of the assets',
  )
  return parseAssetsState(raw)
}

/**
 * The state's counts from the server's snake_case — the REST endpoint's
 * body, and the assistant's `readAssetsState` result, which is the same.
 */
export function parseAssetsState(raw: Record<string, unknown>): AssetsState {
  const n = (v: unknown) => (typeof v === 'number' ? v : 0)
  const undecided = Array.isArray(raw.undecided) ? raw.undecided : []
  return {
    total: n(raw.total),
    processing: n(raw.processing),
    processingFailed: n(raw.processing_failed),
    analysed: n(raw.analysed),
    waiting: n(raw.waiting),
    analysing: n(raw.analysing),
    analysisFailed: n(raw.analysis_failed),
    skipped: n(raw.skipped),
    undecided: undecided
      .filter((u): u is Record<string, unknown> => !!u && typeof u === 'object')
      .map((u) => ({
        campaignId:
          typeof u.campaign_id === 'string' ? u.campaign_id : undefined,
        campaignName:
          typeof u.campaign_name === 'string' ? u.campaign_name : undefined,
        ideas: n(u.ideas),
      })),
  }
}

export function getAsset(id: string): Promise<Asset> {
  return apiJson<Asset>(`${BASE}/${id}`, 'Unable to fetch asset')
}

/**
 * One page of an asset's chunks, in order, without their embeddings
 * (CON-312). The server caps a page at 500 and defaults to 100.
 */
export function listAssetChunks(
  id: string,
  offset = 0,
  limit = 100,
): Promise<AssetChunkPage> {
  return apiJson<AssetChunkPage>(
    `${BASE}/${id}/chunks?offset=${offset}&limit=${limit}`,
    'Unable to read this document',
  )
}

/**
 * Every analysis of an asset (CON-364): the workspace lens first, then one per
 * live campaign the asset is attached to, each with the ideas it distilled.
 * An asset nothing has analysed yet answers an empty list, not a 404.
 */
export async function listAssetAnalyses(id: string): Promise<AssetAnalysis[]> {
  const body = await apiJson<{ analyses: AssetAnalysis[] | null }>(
    `${BASE}/${id}/analyses`,
    'Unable to read this analysis',
  )
  return body.analyses ?? []
}

/**
 * Queues a failed or skipped lens again — the workspace lens without a
 * campaign, that campaign's otherwise. A 409 means the lens is neither, which
 * the caller answers by refetching rather than by telling anyone.
 */
export function retryAssetAnalysis(
  id: string,
  campaignId: string | null,
): Promise<void> {
  return apiVoid(
    `${BASE}/${id}/analysis/retry${lensQuery(campaignId)}`,
    'Unable to analyse this again',
    { method: 'POST' },
  )
}

/** `?campaign_id=` for a campaign lens, nothing for the workspace's. */
function lensQuery(campaignId: string | null): string {
  return campaignId ? `?campaign_id=${encodeURIComponent(campaignId)}` : ''
}

/**
 * Asks for more ideas from one lens (CON-397). Both fields are optional: an
 * empty focus is left out, and so is the count when it is the server's own
 * default. Answers 202 with the run, which then reports through
 * `asset.ideas.distill.updated`.
 */
export async function requestIdeaDistill(
  id: string,
  campaignId: string | null,
  request: { focus: string; count: number },
): Promise<IdeaDistillRun> {
  const focus = request.focus.trim()
  const body = await apiJson<{ run: IdeaDistillRun }>(
    `${BASE}/${id}/ideas/distill${lensQuery(campaignId)}`,
    'Unable to ask for more ideas',
    {
      method: 'POST',
      body: { ...(focus ? { focus } : {}), count: request.count },
    },
  )
  return body.run
}

/** A lens's latest distill runs, newest first — at most 20. */
export async function listIdeaDistills(
  id: string,
  campaignId: string | null,
): Promise<IdeaDistillRun[]> {
  const body = await apiJson<{ runs: IdeaDistillRun[] | null }>(
    `${BASE}/${id}/ideas/distills${lensQuery(campaignId)}`,
    'Unable to read the requests for more ideas',
  )
  return body.runs ?? []
}

export function createAsset(payload: CreateAssetPayload): Promise<Asset> {
  return apiJson<Asset>(BASE, 'Unable to create asset', {
    method: 'POST',
    body: payload,
  })
}

/**
 * Submits a web page to be scraped into an asset (CON-222).
 *
 * Ingestion is asynchronous: what comes back is an asset with no content yet,
 * whose `status` walks `pending → processing → ready | partial | failed` while
 * a worker reads the page. The reply is 201 for a URL this workspace hasn't
 * saved and 200 for one it has — in which case that asset is re-scraped in
 * place rather than duplicated. Both answers are the asset to follow, so the
 * distinction stops here.
 *
 * A 409 means this deployment has no scraping key configured, which is a state
 * to explain rather than an error the user caused.
 */
export function createUrlAsset(url: string): Promise<Asset> {
  return apiJson<Asset>(`${BASE}/url`, 'Unable to read that page', {
    method: 'POST',
    body: { url },
  })
}

export function updateAsset(
  id: string,
  payload: UpdateAssetPayload,
): Promise<Asset> {
  return apiJson<Asset>(`${BASE}/${id}`, 'Unable to update asset', {
    method: 'PUT',
    body: payload,
  })
}

/**
 * Files tags across a selection in one request (CON-279).
 *
 * Returns the assets it touched, hydrated — assets outside this workspace are
 * skipped rather than refused, so the reply is also the answer to "which of
 * these did anything happen to".
 */
export function bulkTagAssets(payload: BulkTagPayload): Promise<Asset[]> {
  return apiJson<Asset[]>(`${BASE}/tags`, 'Unable to tag those documents', {
    method: 'POST',
    body: payload,
  })
}

export function deleteAsset(id: string, workspaceId?: string): Promise<void> {
  return apiVoid(`${BASE}/${id}`, 'Unable to delete asset', {
    method: 'DELETE',
    workspaceId,
  })
}

/**
 * How far a recording's transcription has got (CON-282), or null before a run
 * exists — the server answers 404 for that, which is a state and not an error.
 */
export async function getAudioStatus(id: string): Promise<AudioStatus | null> {
  try {
    return await apiJson<AudioStatus>(
      `${BASE}/${id}/audio`,
      'Unable to read this recording',
    )
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null
    throw err
  }
}

export async function getAudioTranscript(
  id: string,
): Promise<TranscriptEntry[]> {
  const body = await apiJson<{ transcript: TranscriptEntry[] | null }>(
    `${BASE}/${id}/audio/transcript`,
    'Unable to read this transcript',
  )
  return body.transcript ?? []
}

/**
 * Re-drives only the parts of the recording that failed. A 409 means there
 * were none — or that audio isn't configured on this deployment.
 */
export function retryAudio(id: string): Promise<void> {
  return apiVoid(`${BASE}/${id}/audio/retry`, 'Unable to retry', {
    method: 'POST',
  })
}

/** Transcribes the whole recording again, replacing the transcript. */
export function reextractAudio(id: string): Promise<void> {
  return apiVoid(
    `${BASE}/${id}/audio/reextract`,
    'Unable to transcribe again',
    {
      method: 'POST',
      body: {},
    },
  )
}

/**
 * Writes a new alt text for an image, synchronously (CON-281). It **saves**,
 * and it replaces one a person wrote — it is an explicit request for a fresh
 * one — without touching `alt_text_edited_by_user`.
 */
export async function regenerateAltText(id: string): Promise<string> {
  const body = await apiJson<{ alt_text: string }>(
    `${BASE}/${id}/image/alt-text`,
    'Unable to write a new alt text',
    { method: 'POST' },
  )
  return body.alt_text
}

/** Reads an image again from scratch; a person's alt text is kept. */
export function reextractImage(id: string): Promise<void> {
  return apiVoid(
    `${BASE}/${id}/image/reextract`,
    'Unable to read this image again',
    {
      method: 'POST',
      body: {},
    },
  )
}
