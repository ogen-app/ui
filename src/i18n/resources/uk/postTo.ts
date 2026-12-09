import type { UkrainianTranslation } from '../uk'

export const postTo: UkrainianTranslation['postTo'] = {
  label: 'Куди',
  trigger: {
    label: 'Змінити, куди публікується допис',
    pick: 'Виберіть, куди публікувати',
    pickHint: 'Виберіть мережу й акаунт для публікації.',
    pickAccount: 'Виберіть акаунт {{platform}}',
    noAccount: '{{platform}} · немає підключеного акаунта',
    goneHint:
      'Акаунт, від імені якого мав вийти допис, більше не підключено. Виберіть інший.',
    withBoard: '{{account}} · {{board}}',
    network: '{{platform}} · @{{handle}}',
  },
  menu: {
    label: 'Мережі й акаунти',
    search: 'Знайти акаунт чи дошку',
    notConnected: 'Не підключено',
    connect: 'Підключити',
    connectLabel: 'Підключити {{platform}}',
    noMatch: 'Нічого не знайдено.',
    withBoard: '{{handle}} · {{board}}',
    reconnect: '{{handle}} · треба підключити знову',
    off: '{{platform}} вимкнено',
    boardsOf: 'Дошки {{account}}',
  },
}
