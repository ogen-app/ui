import type { UkrainianTranslation } from '../uk'

export const workspaces: UkrainianTranslation['workspaces'] = {
  title: 'Ваші робочі простори',
  loadFailed: 'Не вдалося завантажити ваші робочі простори.',
  create: 'Новий робочий простір',
  createHint: 'Окремі кампанії, контент і акаунти соцмереж.',
  current: 'Поточний',
  memberCount_one: '{{count}} учасник',
  memberCount_few: '{{count}} учасники',
  memberCount_many: '{{count}} учасників',
  memberCount_other: '{{count}} учасника',
  loggedInAs: 'Ви увійшли як',
  wrongAccount: 'Не той обліковий запис?',
  logOut: 'Вийти',
  switchFailed: 'Не вдалося перейти до робочого простору',
  createDialog: {
    title: 'Новий робочий простір',
    body: 'Робочий простір має власні кампанії, контент і підключені акаунти — зокрема свій набір акаунтів соцмереж. Тож другий простір — це спосіб вести ще одну сторінку LinkedIn чи Facebook поряд із цією.',
    nameLabel: 'Назва',
    namePlaceholder: 'Клієнт Northwind',
    cancel: 'Скасувати',
    createOnly: 'Лише створити',
    createAndSwitch: 'Створити й перейти',
    created: '{{name}} створено',
    createdNote: 'Перейти до нього можна з меню простору, коли знадобиться.',
    createFailed: 'Не вдалося створити робочий простір',
    workspaceLimit:
      'Ви досягли кількості робочих просторів, доступних під час бета-тестування.',
  },
}
