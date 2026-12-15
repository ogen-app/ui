/**
 * The campaign language picker (CON-613): the field on Strategy and in the
 * New campaign dialog, and its searchable list. Language names themselves
 * come from the API's catalog, not from here.
 */
export const languagePicker = {
  label: 'Language',
  placeholder: 'Choose a language',
  unsupported: 'Not a supported language',
  search_one: 'Search {{formatted}} language',
  search_other: 'Search {{formatted}} languages',
  loading: 'Loading languages…',
  loadFailed: 'Couldn’t load the languages.',
  retry: 'Try again',
  usedInWorkspace: 'Used in this workspace',
  all: 'All languages',
  matches_one: '{{formatted}} match',
  matches_other: '{{formatted}} matches',
  noMatch: 'No language matches “{{query}}”.',
  footer_one:
    'Can’t find yours? Ogen writes in this {{formatted}} European language for now.',
  footer_other:
    'Can’t find yours? Ogen writes in these {{formatted}} European languages for now.',
}
