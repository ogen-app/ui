import type {
  LanguageChangePreview,
  LanguagesResponse,
} from '@/types/languages'
import type { Post } from '@/types/posts'
import { apiJson } from './http'

export function getLanguages(): Promise<LanguagesResponse> {
  return apiJson<LanguagesResponse>(
    '/api/languages',
    'Unable to load languages',
  )
}

export function getLanguageChangePreview(
  campaignId: string,
  language: string,
): Promise<LanguageChangePreview> {
  return apiJson<LanguageChangePreview>(
    `/api/campaigns/${campaignId}/language-change?language=${encodeURIComponent(language)}`,
    'Unable to preview the language change',
  )
}

/** Rewrites the post in another language and saves it as a new version. */
export function translatePost(postId: string, language: string): Promise<Post> {
  return apiJson<Post>(
    `/api/posts/${postId}/translate`,
    'Unable to translate the post',
    {
      method: 'POST',
      body: { language },
    },
  )
}

/** Keeps (or stops keeping) a post's language although it isn't the campaign's. */
export function keepPostLanguage(postId: string, keep: boolean): Promise<Post> {
  return apiJson<Post>(
    `/api/posts/${postId}/language`,
    'Unable to save the language',
    {
      method: 'PUT',
      body: { keep },
    },
  )
}
