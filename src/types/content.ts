import type { AssetAnalysisStatus } from './assetAnalysis'

export type Tag = {
  id: string
  name: string
  color: string
}

export type AssetStatus =
  'pending' | 'processing' | 'ready' | 'partial' | 'failed'

/**
 * What kind of thing the document is, as the backend labels it.
 *
 * `null` is an asset written in the app — the type column predates in-app
 * notes and was never backfilled. `"URL"` is a web page the backend scraped to
 * Markdown on our behalf (CON-222); it reads like any other document from here,
 * and only differs in having somewhere it came from.
 *
 * `"IMG"` is an image (CON-246). Its `content` is a description of the
 * picture rather than the thing itself, which is why `assetScreen` exists
 * and why an image gets a screen of its own rather than the editor.
 *
 * `"DOC"` is an office or text file — Word, Excel, PowerPoint, OpenDocument,
 * EPUB, CSV, HTML, email, RTF, plain text — parsed by document-service into
 * source-anchored chunks (CON-280). `"AUDIO"` is a recording, whose `content`
 * is the transcript audio-service wrote once the run finished (CON-282). Both
 * are ingestion output, like a PDF's text, and the server refuses an edit to
 * any of the three (`content_locked`, CON-312).
 */
export type AssetType = 'MD' | 'PDF' | 'URL' | 'IMG' | 'DOC' | 'AUDIO' | null

/**
 * One image from a scraped page, copied into our own storage (CON-222).
 *
 * The scrape rewrites the Markdown's image links to `url`, so rendering the
 * content shows our copies and the page can rot without taking the document
 * with it. `source_url` is kept for provenance only — SVGs are deliberately
 * not mirrored, so an occasional link in the content still points outward.
 */
export type AssetImage = {
  id: string
  /** Position in the page, and the key the backend stores it under. */
  idx: number
  /** Where it was on the page. */
  source_url: string
  /** Our copy. The one to render. */
  url: string
  mime_type: string
  size_bytes: number
  alt?: string | null
}

/**
 * The stored file behind an uploaded asset — a PDF (CON-103) or an image
 * (CON-246).
 *
 * The two URLs are different things and only one of them is the file. `url` is
 * the original bytes, which is what an image viewer renders; `thumbnail_url` is
 * a picture *of* the file, in practice a PDF's first page rendered to PNG
 * during ingestion. Both are minted per response from a storage key — a URL to
 * draw right now, not an id worth keeping — and either can be absent, which is
 * why nothing may assume a file implies a picture.
 *
 * They also arrive on opposite kinds. A PDF has the thumbnail and no use for
 * the original; an image has no thumbnail at all, because the job that would
 * make one isn't written yet, so the list draws the full-size `url` scaled
 * down.
 *
 * The image metadata is zero on a PDF. It carries the names `post_attachments`
 * already uses, so attaching a bank image to a post is a field copy on the day
 * that bridge is built rather than a translation.
 */
export type AssetFile = {
  id: string
  original_name: string
  mime_type: string
  size_bytes: number
  page_count?: number | null
  /** The file itself. Absent when storage is unconfigured. */
  url?: string | null
  /** A picture of the file: a PDF's first page. Absent when the render failed. */
  thumbnail_url?: string | null
  /**
   * The browser-safe copy image-service writes of every image (CON-299) — a
   * PNG, so a HEIC or TIFF original that no browser draws still has something
   * to show. Absent until the ingest has finished, and on anything that isn't
   * an image.
   */
  normalized_url?: string | null
  /** Pixel dimensions of an image, `0` for anything else. */
  width: number
  height: number
  /** A GIF with more than one frame. Nothing extracts them. */
  is_animated: boolean
  /**
   * A recording's length, when the list payload carries it (CON-370) — the
   * row leads with it. Not sent yet; until it is, a recording shows words.
   */
  duration_ms?: number | null
  /** What the server dedupes uploads by, within a workspace. */
  checksum_sha256?: string
}

export type Asset = {
  id: string
  title: string
  content: string
  status: AssetStatus
  type: AssetType
  /** The page this was scraped from, normalised by the backend. URL assets only. */
  source_url?: string | null
  /**
   * An image's accessibility text — what someone who cannot see it is told the
   * picture is (CON-246). Separate from `content`, which is the longer
   * description the embeddings are built from, and empty on everything else.
   */
  alt_text: string
  /**
   * Whether a person wrote the alt text, rather than image-service (CON-281).
   * Re-processing never overwrites one a person wrote. The server flips it on
   * any PUT whose `alt_text` differs from the stored value, which is why a
   * screen sends `alt_text` only once someone has typed in it.
   */
  alt_text_edited_by_user?: boolean
  /**
   * Why ingestion failed, when it did (CON-312). `failure_code` is one of the
   * upload codes (`lib/uploadError`); `failure_reason` is the server's prose,
   * kept for a code this build predates.
   */
  failure_code?: string | null
  failure_reason?: string | null
  /** Mirrored page images. Absent until a scrape has stored some. */
  images?: AssetImage[]
  /** The upload behind this document. Absent for notes and scraped pages. */
  file?: AssetFile | null
  tag_ids: string[]
  tags: Tag[]
  /**
   * Where the asset came from beyond a plain upload (CON-338): `''` for an
   * upload or anything older than the column, `'figma'` for a frame the Figma
   * plugin sent. A checksum-dedupe hit keeps the first sender's provenance.
   */
  origin?: AssetOrigin
  /** The origin's pointer back at its source — for Figma, the frame. */
  origin_ref?: FigmaOriginRef | null
  /**
   * Where the asset's workspace analysis stands (CON-364), or null for a kind
   * that is never analysed (images) or one not queued yet.
   */
  analysis_status?: AssetAnalysisStatus | null
  /**
   * The owner turned ideas off for this asset (CON-539): it is never
   * analysed, so it gets no new ideas, and the ideas it already made stay.
   * Absent from a server that predates it, which means on.
   */
  ideas_off?: boolean
  created_by: string
  created_at: string
  updated_at: string
}

export type AssetOrigin = '' | 'figma'

/**
 * The frame a Figma plugin sent. A public plugin cannot read the file key, so
 * `file_key` only ever arrives from a private org build — which is why the
 * frame is named rather than linked.
 */
export type FigmaOriginRef = {
  node_id: string
  node_name: string
  file_name?: string
  file_key?: string
}

export type CreateAssetPayload = {
  title: string
  content: string
  tag_ids?: string[]
}

/**
 * A presence-aware write (CON-279): `alt_text` and `tag_ids` are optional, and
 * leaving one out leaves the stored value alone. Sending it — including `""`
 * or `[]` — replaces it.
 *
 * That is the opposite of the campaign PUT, and the difference is deliberate
 * rather than an inconsistency to iron out. Both fields belong to screens the
 * document editor cannot see: tags are now filed in bulk over a selection, and
 * `alt_text` is only ever written on the image screen. A whole-resource write
 * would have every save carry the copy of those the editor last read, so
 * saving a title would undo a re-tag done in another tab a second earlier.
 *
 * `title` stays required — the server has no way to say "no title". `content`
 * is optional since CON-312: an empty or unchanged one keeps what is stored, so
 * a rename of an ingested asset (PDF, DOC, AUDIO) sends only the title and can
 * never trip `content_locked`, which a *different* value on those types does.
 */
export type UpdateAssetPayload = {
  title: string
  content?: string
  alt_text?: string
  tag_ids?: string[]
  /** Presence-aware too: sent only by the switch that changes it. */
  ideas_off?: boolean
}

/**
 * Adds and/or removes tags across many assets at once (CON-279).
 *
 * Each asset keeps the tags it has, minus `remove`, plus `add` — so this is a
 * filing operation over a selection, not a whole-set replacement, and it never
 * has to be told what an asset already carries. The server rejects a tag named
 * in both lists rather than picking a silent winner, and it requires at least
 * one of them to be non-empty.
 */
export type BulkTagPayload = {
  asset_ids: string[]
  add?: string[]
  remove?: string[]
}

/**
 * Where a chunk came from in its file (CON-280/282/281) — the structured form
 * of `source_label`. Which fields are set depends on `kind`.
 */
export type SourceAnchor = {
  kind: 'page' | 'slide' | 'sheet' | 'section' | 'email' | 'time' | 'image'
  page?: number
  slide?: number
  sheet?: string
  cell_range?: string
  heading_path?: string[]
  /** On the recording's own timeline, for `time`. */
  start_ms?: number
  end_ms?: number
}

/**
 * One searchable piece of an asset: what the assistant retrieves and cites
 * (`GET /api/content-bank/assets/:id/chunks`, CON-312).
 *
 * For a PDF or an office document this is also the only place its text lives:
 * those assets' `content` is a placeholder, and the chunks are what the
 * extraction produced.
 */
export type AssetChunk = {
  id: string
  asset_id: string
  chunk_index: number
  /** 1-based pages a PDF chunk spans; 0 on everything else. */
  page_start: number
  page_end: number
  /** A citation: "Slide 4", "Sheet 'Q3' rows 10–24", "1:05–1:40". */
  source_label?: string | null
  source_anchor?: SourceAnchor | null
  content: string
  token_count: number
}

export type AssetChunkPage = {
  chunks: AssetChunk[]
  total: number
  offset: number
  limit: number
}

/**
 * A recording's transcription run (`GET /:id/audio`, CON-282). One per
 * attempt; `status` walks `pending → normalizing → transcribing → complete |
 * partial | failed`. The asset's own `status` settles with it, but only this
 * says how far along it is.
 */
export type AudioExtraction = {
  id: string
  asset_id: string
  status:
    | 'pending'
    | 'normalizing'
    | 'transcribing'
    | 'complete'
    | 'partial'
    | 'failed'
  source_duration_ms: number
  segment_count: number
  detected_language?: string | null
  failure_code?: string | null
  failure_reason?: string | null
}

/** One slice of the recording, transcribed on its own and retried alone. */
export type AudioSegment = {
  id: string
  index: number
  start_ms: number
  end_ms: number
  status: 'pending' | 'done' | 'failed'
  retry_count: number
  failure_reason?: string | null
}

export type AudioStatus = {
  extraction: AudioExtraction
  segments: AudioSegment[]
}

/**
 * One line of a transcript (`GET /:id/audio/transcript`). `label` is the
 * server's "M:SS–M:SS" for the span; `is_speech` is false for a stretch of
 * music or silence the transcriber marked rather than wrote out.
 */
export type TranscriptEntry = {
  start_ms: number
  end_ms: number
  label: string
  text: string
  confidence: number
  language: string
  is_speech: boolean
}
