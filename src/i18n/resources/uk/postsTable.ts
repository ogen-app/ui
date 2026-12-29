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

  fold: {
    switch: 'Адаптації під оригіналом',
    saveFailed: 'Не вдалося зберегти, чи показувати адаптації під оригіналом',
    posts_one: '{{formatted}} допис',
    posts_few: '{{formatted}} дописи',
    posts_many: '{{formatted}} дописів',
    posts_other: '{{formatted}} допису',
    rows_one: '{{formatted}} рядок',
    rows_few: '{{formatted}} рядки',
    rows_many: '{{formatted}} рядків',
    rows_other: '{{formatted}} рядка',
    count: '{{posts}} · {{rows}}',
    rowsSuffix: ' · {{rows}}',
    ofSize: '{{shown}} з {{size}}',
    status: {
      planned_one: '{{formatted}} у плані',
      planned_few: '{{formatted}} у плані',
      planned_many: '{{formatted}} у плані',
      planned_other: '{{formatted}} у плані',
      draft_one: '{{formatted}} чернетка',
      draft_few: '{{formatted}} чернетки',
      draft_many: '{{formatted}} чернеток',
      draft_other: '{{formatted}} чернетки',
      ready_for_publish_one: '{{formatted}} готовий до публікації',
      ready_for_publish_few: '{{formatted}} готові до публікації',
      ready_for_publish_many: '{{formatted}} готових до публікації',
      ready_for_publish_other: '{{formatted}} готового до публікації',
      scheduled_one: '{{formatted}} з автопублікацією',
      scheduled_few: '{{formatted}} з автопублікацією',
      scheduled_many: '{{formatted}} з автопублікацією',
      scheduled_other: '{{formatted}} з автопублікацією',
      scheduled_for_manual_publishing_one: '{{formatted}} з ручною публікацією',
      scheduled_for_manual_publishing_few: '{{formatted}} з ручною публікацією',
      scheduled_for_manual_publishing_many:
        '{{formatted}} з ручною публікацією',
      scheduled_for_manual_publishing_other:
        '{{formatted}} з ручною публікацією',
      published_one: '{{formatted}} опублікований',
      published_few: '{{formatted}} опубліковані',
      published_many: '{{formatted}} опублікованих',
      published_other: '{{formatted}} опублікованого',
      failed_one: '{{formatted}} з помилкою',
      failed_few: '{{formatted}} з помилкою',
      failed_many: '{{formatted}} з помилкою',
      failed_other: '{{formatted}} з помилкою',
      not_published_one: '{{formatted}} не опублікований',
      not_published_few: '{{formatted}} не опубліковані',
      not_published_many: '{{formatted}} не опублікованих',
      not_published_other: '{{formatted}} не опублікованого',
    },
    hidden_one: 'Ще {{formatted}} приховано фільтром',
    hidden_few: 'Ще {{formatted}} приховано фільтром',
    hidden_many: 'Ще {{formatted}} приховано фільтром',
    hidden_other: 'Ще {{formatted}} приховано фільтром',
    expand_one: 'Показати адаптації «{{title}}» ({{formatted}})',
    expand_few: 'Показати адаптації «{{title}}» ({{formatted}})',
    expand_many: 'Показати адаптації «{{title}}» ({{formatted}})',
    expand_other: 'Показати адаптації «{{title}}» ({{formatted}})',
    collapse: 'Сховати адаптації «{{title}}»',
    select: 'Вибрати «{{title}}» і його адаптації',
    rowLabel: '«{{title}}», {{members}}, {{statuses}}',
    withOriginal_one: 'оригінал і {{formatted}} адаптація',
    withOriginal_few: 'оригінал і {{formatted}} адаптації',
    withOriginal_many: 'оригінал і {{formatted}} адаптацій',
    withOriginal_other: 'оригінал і {{formatted}} адаптації',
    adaptationsOnly_one: '{{formatted}} адаптація',
    adaptationsOnly_few: '{{formatted}} адаптації',
    adaptationsOnly_many: '{{formatted}} адаптацій',
    adaptationsOnly_other: '{{formatted}} адаптації',
    memberLink: {
      original: '{{platform}}, оригінал',
      adaptation: '{{platform}}, адаптація «{{title}}»',
    },
    originalOn_one: 'Оригінал · на {{formatted}} платформі',
    originalOn_few: 'Оригінал · на {{formatted}} платформах',
    originalOn_many: 'Оригінал · на {{formatted}} платформах',
    originalOn_other: 'Оригінал · на {{formatted}} платформах',
    adaptedFrom: 'Адаптовано з оригіналу для {{platform}}',
    formatsMixed: 'Різні формати',
    warnings_one: '{{formatted}} допис тут має попередження',
    warnings_few: '{{formatted}} дописи тут мають попередження',
    warnings_many: '{{formatted}} дописів тут мають попередження',
    warnings_other: '{{formatted}} допису тут мають попередження',
  },

  chooseCampaign: {
    title: 'До якої кампанії додати допис?',
    description: 'Допис належить одній кампанії. Оберіть, куди додати цей.',
  },
}
