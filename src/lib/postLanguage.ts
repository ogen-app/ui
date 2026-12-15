/**
 * Whether content in `language` is worth tagging inside a campaign written in
 * `campaignLanguage` (CON-613): both are known and they differ. Content in
 * the campaign's own language says nothing by carrying a tag, so it carries
 * none.
 */
export function differsFromCampaign(
  language: string | null | undefined,
  campaignLanguage: string | null | undefined,
): boolean {
  return Boolean(language && campaignLanguage && language !== campaignLanguage)
}
