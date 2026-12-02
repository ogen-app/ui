import type { UkrainianTranslation } from '../uk'

export const postsTable: UkrainianTranslation['postsTable'] = {
  sortSaveFailed: 'Не вдалося зберегти порядок сортування',
  view: {
    groupBy: 'Групувати',
    groupByHeading: 'Групувати за',
    group: {
      status: 'Статус',
      campaign: 'Кампанія',
      none: 'Без групування',
    },
    fold: 'Згорнути «{{group}}»',
    unfold: 'Розгорнути «{{group}}»',
  },

  columnTitle: 'Назва',
  columnStatus: 'Статус',
  columnWarnings: 'Попередження',
  columnPlatform: 'Платформа',
  columnAccount: 'Акаунт',
  columnFormat: 'Формат',
  columnCampaign: 'Кампанія',
  columnSeries: 'Серія',
  columnPublishDate: 'Дата публікації',
  columnWhen: 'Коли',

  notSet: 'Не заплановано',
  dateNotRecorded: 'Дату не записано',

  noPosts: 'Немає дописів',

  selectAll: 'Вибрати всі дописи',
  selectAllCount_one: 'Вибрати {{formatted}} допис',
  selectAllCount_few: 'Вибрати всі {{formatted}} дописи',
  selectAllCount_many: 'Вибрати всі {{formatted}} дописів',
  selectAllCount_other: 'Вибрати всі {{formatted}} допису',
  selectAllMatching_one: 'Вибрати {{formatted}} відповідний допис',
  selectAllMatching_few: 'Вибрати всі {{formatted}} відповідні дописи',
  selectAllMatching_many: 'Вибрати всі {{formatted}} відповідних дописів',
  selectAllMatching_other: 'Вибрати всі {{formatted}} відповідного допису',
  clearSelection: 'Зняти вибір',

  selectPost: 'Вибрати «{{title}}»',

  today: 'Сьогодні',
  tomorrow: 'Завтра',
  yesterday: 'Учора',
  inDays_one: 'Через {{count}} день',
  inDays_few: 'Через {{count}} дні',
  inDays_many: 'Через {{count}} днів',
  inDays_other: 'Через {{count}} дня',
  daysAgo_one: '{{count}} день тому',
  daysAgo_few: '{{count}} дні тому',
  daysAgo_many: '{{count}} днів тому',
  daysAgo_other: '{{count}} дня тому',

  warnings: {
    open_one: '{{formatted}} попередження для «{{title}}»',
    open_few: '{{formatted}} попередження для «{{title}}»',
    open_many: '{{formatted}} попереджень для «{{title}}»',
    open_other: '{{formatted}} попередження для «{{title}}»',
    panelTitle: 'Попередження',
    openPost: 'Відкрити допис',
    none: 'У цьому дописі більше нічого виправляти.',
    kind: {
      failed: {
        title: 'Не вдалося опублікувати',
        detail:
          'Платформа відхилила допис. Відкрийте його, щоб дізнатися причину, і спробуйте ще раз.',
      },
      missed: {
        title: 'Дату пропущено',
        detail:
          'Час публікації минув, а допис так і не вийшов. Призначте йому нову дату.',
      },
      noPlatform: {
        title: 'Немає платформи',
        detail:
          'Оберіть, де публікувати допис, щоб його можна було запланувати.',
      },
      noAccount: {
        title: 'Немає підключеного акаунта',
        detail:
          'Для цієї платформи нічого не підключено. Підключіть акаунт у налаштуваннях простору.',
      },
      chooseAccount: {
        title: 'Оберіть акаунт',
        detail:
          'Для цієї платформи підключено кілька акаунтів. Оберіть, від імені якого публікувати.',
      },
      accountGone: {
        title: 'Акаунт відключено',
        detail:
          'Акаунт, від імені якого мав вийти допис, більше не підключено. Оберіть інший.',
      },
      outsidePlatform: {
        title: 'Платформи немає в цій кампанії',
        detail:
          'Кампанія більше не охоплює цю платформу. Перенесіть допис або знову додайте платформу до кампанії.',
      },
      outsidePostType: {
        title: 'Типу допису немає в цій кампанії',
        detail:
          'Кампанія більше не використовує цей тип допису на цій платформі. Оберіть інший тип.',
      },
      notGrounded: {
        title: 'Написано без джерел',
        detail:
          'Допис створено на основі загальних знань, а не власних матеріалів кампанії.',
      },
    },
  },

  chooseCampaign: {
    title: 'До якої кампанії додати допис?',
    description: 'Допис належить одній кампанії. Оберіть, куди додати цей.',
  },
}
