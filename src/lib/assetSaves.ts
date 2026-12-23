/**
 * The saves out for each document, in order.
 *
 * Kept outside the page, because the page is mounted afresh for every
 * document: left and come back to, it must queue behind the save its earlier
 * self sent, and a read must not bring back the text from before that save.
 */
const out = new Map<string, Promise<unknown>>()

/** Runs `save` once every earlier save of the document has settled. */
export function queueAssetSave(
  assetId: string,
  save: () => Promise<unknown>,
): Promise<unknown> {
  const queued = assetSavesSettled(assetId)
    .then(save)
    // Reported by the mutation; the queue goes on, so the next edit saves.
    .catch(() => {})
  out.set(assetId, queued)
  void queued.then(() => {
    if (out.get(assetId) === queued) out.delete(assetId)
  })
  return queued
}

/** Resolves once no save sent so far for the document is still out. */
export function assetSavesSettled(assetId: string): Promise<unknown> {
  return out.get(assetId) ?? Promise.resolve()
}
