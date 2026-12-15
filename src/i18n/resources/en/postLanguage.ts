/**
 * A post's language against its campaign's (CON-613): the small language tag
 * on posts, ideas and plans, and Post quality's mismatch notice with
 * Translate and Keep. Language names come from `Intl.DisplayNames` in the
 * reader's language.
 */
export const postLanguage = {
  /** The tag's hover text and screen-reader name. */
  tag: 'Written in {{language}}; the campaign writes in {{campaign}}',
  mismatch: {
    title: 'This post is in {{post}}; the campaign writes in {{campaign}}',
    body: 'If that’s on purpose, keep it. Otherwise Ogen can translate it as a new version.',
    translate: 'Translate to {{campaign}}',
    keep: 'Keep {{post}}',
  },
  translated: 'Translated to {{language}}. The earlier text is in History.',
  errors: {
    translate: 'Couldn’t translate the post',
    keep: 'Couldn’t keep the language',
    unsupported: 'Ogen doesn’t write in that language.',
    limit:
      'Your workspace has reached its AI spending limit, so Ogen can’t translate right now.',
  },
}
