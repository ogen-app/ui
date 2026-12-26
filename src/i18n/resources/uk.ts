/**
 * Ukrainian. Lazy-loaded like Spanish — one chunk, never in the main one.
 *
 * Typed against English like every locale, with one difference: Ukrainian
 * has four plural forms where English has two, so each section is annotated
 * `UkrainianTranslation['<section>']`, which requires a `_few` and a `_many`
 * beside every `_one` (see `pluralForms.ts`). A `_one` here is also not "1":
 * it is 1, 21, 31…, so it prints the count rather than spelling it.
 *
 * Addressed as «ви», lower case, as Ukrainian software does. Button labels
 * are sentence case, as in every language.
 */
import type { Translation } from './en'
import type { WithPluralForms } from './pluralForms'

import { common } from './uk/common'
import { locale } from './uk/locale'
import { validation } from './uk/validation'
import { auth } from './uk/auth'
import { nav } from './uk/nav'
import { assetInsights } from './uk/assetInsights'
import { shortcuts } from './uk/shortcuts'
import { sentence } from './uk/sentence'
import { savedViews } from './uk/savedViews'
import { postsFilter } from './uk/postsFilter'
import { grounding } from './uk/grounding'
import { ideas } from './uk/ideas'
import { series } from './uk/series'
import { formats } from './uk/formats'
import { tasks } from './uk/tasks'
import { activity } from './uk/activity'
import { campaignOverview } from './uk/campaignOverview'
import { calendar } from './uk/calendar'
import { assistant } from './uk/assistant'
import { workspace } from './uk/workspace'
import { workspaces } from './uk/workspaces'
import { profile } from './uk/profile'
import { workspaceSettings } from './uk/workspaceSettings'
import { integration } from './uk/integration'
import { integrations } from './uk/integrations'
import { postsTable } from './uk/postsTable'
import { analytics } from './uk/analytics'
import { posts } from './uk/posts'
import { tiers } from './uk/tiers'
import { brand } from './uk/brand'
import { campaigns } from './uk/campaigns'
import { content } from './uk/content'
import { uploads } from './uk/uploads'
import { help } from './uk/help'
import { announcements } from './uk/announcements'
import { errors } from './uk/errors'
import { onboarding } from './uk/onboarding'
import { tables } from './uk/tables'
import { telegram } from './uk/telegram'
import { pinterest } from './uk/pinterest'
import { postTo } from './uk/postTo'
import { feedback } from './uk/feedback'
import { languagePicker } from './uk/languagePicker'
import { postLanguage } from './uk/postLanguage'
import { connectLink } from './uk/connectLink'

export const uk: UkrainianTranslation = {
  common,
  locale,
  validation,
  auth,
  nav,
  assetInsights,
  shortcuts,
  sentence,
  savedViews,
  postsFilter,
  grounding,
  ideas,
  series,
  formats,
  tasks,
  activity,
  campaignOverview,
  calendar,
  assistant,
  workspace,
  workspaces,
  profile,
  workspaceSettings,
  integration,
  integrations,
  postsTable,
  analytics,
  posts,
  tiers,
  brand,
  campaigns,
  content,
  uploads,
  help,
  announcements,
  errors,
  onboarding,
  tables,
  telegram,
  pinterest,
  postTo,
  feedback,
  languagePicker,
  postLanguage,
  connectLink,
}

export type UkrainianTranslation = WithPluralForms<Translation, 'few' | 'many'>
