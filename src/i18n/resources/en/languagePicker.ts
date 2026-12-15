/**
 * The campaign language picker (CON-613): the field on Strategy and in the
 * New campaign dialog, and its searchable list. Language names themselves
 * come from the API's catalog, not from here.
 */
export const languagePicker = {
  label: 'Language',
  placeholder: 'Choose a language',
  unsupported: 'Not a supported language',
  search_one: 'Search {{count}} language',
  search_other: 'Search {{count}} languages',
  loading: 'Loading languages…',
  usedInWorkspace: 'Used in this workspace',
  all: 'All languages',
  matches_one: '{{count}} match',
  matches_other: '{{count}} matches',
  noMatch: 'No language matches “{{query}}”.',
  footer_one:
    'Can’t find yours? Ogen writes in this {{count}} European language for now.',
  footer_other:
    'Can’t find yours? Ogen writes in these {{count}} European languages for now.',
}
