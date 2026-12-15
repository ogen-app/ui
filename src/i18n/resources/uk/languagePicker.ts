import type { UkrainianTranslation } from '../uk'

export const languagePicker: UkrainianTranslation['languagePicker'] = {
  label: 'Мова',
  placeholder: 'Оберіть мову',
  unsupported: 'Ця мова не підтримується',
  search_one: 'Пошук серед {{formatted}} мови',
  search_few: 'Пошук серед {{formatted}} мов',
  search_many: 'Пошук серед {{formatted}} мов',
  search_other: 'Пошук серед {{formatted}} мов',
  loading: 'Завантаження мов…',
  loadFailed: 'Не вдалося завантажити мови.',
  retry: 'Спробувати ще раз',
  usedInWorkspace: 'Використовуються в цьому робочому просторі',
  all: 'Усі мови',
  matches_one: '{{formatted}} збіг',
  matches_few: '{{formatted}} збіги',
  matches_many: '{{formatted}} збігів',
  matches_other: '{{formatted}} збігу',
  noMatch: 'Жодна мова не відповідає «{{query}}».',
  footer_one:
    'Не знайшли свою? Поки що Ogen пише {{formatted}} європейською мовою.',
  footer_few:
    'Не знайшли свою? Поки що Ogen пише цими {{formatted}} європейськими мовами.',
  footer_many:
    'Не знайшли свою? Поки що Ogen пише цими {{formatted}} європейськими мовами.',
  footer_other:
    'Не знайшли свою? Поки що Ogen пише цими {{formatted}} європейськими мовами.',
}
