import type { UkrainianTranslation } from '../uk'

export const calendar: UkrainianTranslation['calendar'] = {
  unscheduled: 'Незаплановані',
  unscheduledPosts: 'Незаплановані дописи',
  settings: 'Налаштування календаря',

  viewWeek: 'Тиждень',
  viewMonth: 'Місяць',

  previousWeek: 'Попередній тиждень',
  nextWeek: 'Наступний тиждень',
  previousMonth: 'Попередній місяць',
  nextMonth: 'Наступний місяць',

  preferences: 'НАЛАШТУВАННЯ',
  daysVisibility: 'ВИДИМІСТЬ ДНІВ',
  firstDayOfWeek: 'Перший день тижня',
  statusColourAlways:
    'Колір статусу вздовж лівого краю картки показано завжди.',
  notAPublishingDay: 'Не день публікацій',
  seriesDay: 'У цей день виходить серія',
  showDay: 'Показувати день: {{day}}',

  field: {
    status: 'Мітка статусу',
    time: 'Час',
    title: 'Назва',
    platform: 'Платформа',
    account: 'Акаунт',
  },
  fieldNoteStatus: 'Пише статус словами й виносить час в окремий рядок',
  showFieldOnWeek: 'Показувати «{{field}}» на картці тижня',
  showFieldOnMonth: 'Показувати «{{field}}» на картці місяця',

  untitledCampaign: 'Кампанія без назви',

  loadFailed:
    'Не вдалося завантажити ваші дописи — календар заповниться, щойно вони знову будуть доступні.',
  loadFailedCampaign:
    'Не вдалося завантажити дописи цієї кампанії — календар заповниться, щойно вони знову будуть доступні.',

  imagePreviews: 'Показувати картки як превʼю зображень',
  imagePreviewsNote:
    'Лише для дописів із зображенням, а в місяці — лише в дні, де для нього є місце',
  weekCard: 'КАРТКА ТИЖНЯ',
  monthCard: 'КАРТКА МІСЯЦЯ',

  addPostOn: 'Додати допис на {{date}}',
  addPostTo: 'Додати допис до кампанії',
  density_one: '{{date}}: {{count}} допис — відкрити тиждень',
  density_few: '{{date}}: {{count}} дописи — відкрити тиждень',
  density_many: '{{date}}: {{count}} дописів — відкрити тиждень',
  density_other: '{{date}}: {{count}} допису — відкрити тиждень',
  densityTicked_one: 'Позначено: {{formatted}}',
  densityTicked_few: 'Позначено: {{formatted}}',
  densityTicked_many: 'Позначено: {{formatted}}',
  densityTicked_other: 'Позначено: {{formatted}}',
  today: 'Сьогодні',

  notScheduled: 'Не заплановано',
  readyToSchedule: 'Готові до планування',
  noneReady: 'Немає нічого готового до планування',
  needsAccount: 'Потрібен акаунт',
  accountGap: {
    noPlatform: 'Оберіть платформу',
    noAccount: 'Підключіть акаунт',
    chooseAccount: 'Оберіть акаунт',
    accountGone: 'Акаунт відключено',
  },
  justWritten: 'ЩОЙНО НАПИСАНО',
  fromIdeas_one: 'з {{formatted}} ідеї',
  fromIdeas_few: 'з {{formatted}} ідей',
  fromIdeas_many: 'з {{formatted}} ідей',
  fromIdeas_other: 'з {{formatted}} ідеї',

  addPost: 'Додати допис',

  dateLocked: 'Дату цього допису заблоковано',

  empty: {
    calendarTitle: 'Ваш календар порожній',
    calendarSubtitle:
      'Додайте перший допис — він зʼявиться тут, готовий до планування.',
    listTitle: 'Дописів ще немає',
    listSubtitle: 'Додайте перший допис, щоб почати наповнювати цю кампанію.',
    panelTitle: 'Усе заплановано',
    panelSubtitle:
      'Дописи без дати чекають тут — перетягніть сюди допис із календаря або додайте новий.',
    workspaceTitle: 'Поки нічого не заплановано',
    workspaceSubtitle:
      'Дописи створюються всередині кампанії. Заплануйте допис — і він зʼявиться тут, хоч би до якої кампанії належав.',
    workspacePanelSubtitle:
      'Дописи без дати чекають тут — перетягніть допис у календар, щоб призначити йому дату.',
    workspaceListTitle: 'Дописів ще немає',
    workspaceListSubtitle:
      'Дописи створюються всередині кампанії. Додайте допис там — і він зʼявиться тут, хоч би до якої кампанії належав.',
  },
  adaptations: {
    ready: '{{ready}}/{{formatted}}',
    readyLong_one: 'Готово {{ready}} з {{formatted}}',
    readyLong_few: 'Готово {{ready}} з {{formatted}}',
    readyLong_many: 'Готово {{ready}} з {{formatted}}',
    readyLong_other: 'Готово {{ready}} з {{formatted}}',
    allPublished_one: 'Опубліковано',
    allPublished_few: 'Усі {{formatted}} опубліковано',
    allPublished_many: 'Усі {{formatted}} опубліковано',
    allPublished_other: 'Усі {{formatted}} опубліковано',
    readySr_one: 'Без подальших змін вийде {{ready}} з {{formatted}}',
    readySr_few: 'Без подальших змін вийде {{ready}} з {{formatted}}',
    readySr_many: 'Без подальших змін вийде {{ready}} з {{formatted}}',
    readySr_other: 'Без подальших змін вийде {{ready}} з {{formatted}}',
    platforms_one: 'На {{formatted}} платформі',
    platforms_few: 'На {{formatted}} платформах',
    platforms_many: 'На {{formatted}} платформах',
    platforms_other: 'На {{formatted}} платформах',
    moreStack: '+{{formatted}}',
    moreOnDay_one: 'Ще {{formatted}} цього дня',
    moreOnDay_few: 'Ще {{formatted}} цього дня',
    moreOnDay_many: 'Ще {{formatted}} цього дня',
    moreOnDay_other: 'Ще {{formatted}} цього дня',
    backRow: '{{platform}} · {{when}}',
    backRowLabel: 'Оригінал: {{platform}}, {{when}}',
    footerLabel_one: 'Переглянути допис, готово {{ready}} з {{formatted}}',
    footerLabel_few:
      'Переглянути всі {{formatted}} дописи, готово {{ready}} з {{formatted}}',
    footerLabel_many:
      'Переглянути всі {{formatted}} дописів, готово {{ready}} з {{formatted}}',
    footerLabel_other:
      'Переглянути всі {{formatted}} допису, готово {{ready}} з {{formatted}}',
    lineLabel: '{{platform}}, {{time}}, {{status}}: {{title}}',
    platformAccount: '{{platform}} · {{account}}',
    statusProblem: '{{status}}, {{problem}}',
    from: 'З <mark/>{{platform}} · {{when}}',
    original: 'Оригінал',
    notScheduled: 'Не заплановано',
    peekAll_one: 'Переглянути',
    peekAll_few: 'Переглянути всі {{formatted}}',
    peekAll_many: 'Переглянути всі {{formatted}}',
    peekAll_other: 'Переглянути всі {{formatted}}',
    open: 'Відкрити',
    peek: {
      crumb: 'Перегляд',
      summary: '{{readiness}} · {{range}}',
      openOriginal: 'Відкрити оригінал',
      close: 'Закрити',
      move: 'Перейти',
      textTile: 'Текст',
      rowLabel: '{{platform}}, {{type}}, {{status}}, {{when}}',
      originalSuffix: ', оригінал',
      loadFailed: 'Не вдалося завантажити ці дописи.',
    },
  },
  move: {
    ask_one:
      'Перенесено на {{day}}. Перенести і {{formatted}} адаптацію {{by}}?',
    ask_few:
      'Перенесено на {{day}}. Перенести і {{formatted}} адаптації {{by}}?',
    ask_many:
      'Перенесено на {{day}}. Перенести і {{formatted}} адаптацій {{by}}?',
    ask_other:
      'Перенесено на {{day}}. Перенести і {{formatted}} адаптації {{by}}?',
    later_one: 'на {{formatted}} день пізніше',
    later_few: 'на {{formatted}} дні пізніше',
    later_many: 'на {{formatted}} днів пізніше',
    later_other: 'на {{formatted}} дня пізніше',
    earlier_one: 'на {{formatted}} день раніше',
    earlier_few: 'на {{formatted}} дні раніше',
    earlier_many: 'на {{formatted}} днів раніше',
    earlier_other: 'на {{formatted}} дня раніше',
    /** Exactly one — no number (CON-672); `_one` also covers 21, 31… in uk. */
    ask_single: 'Перенесено на {{day}}. Перенести і адаптацію {{by}}?',
    laterSingle: 'на день пізніше',
    earlierSingle: 'на день раніше',
    keepsTime: 'Час кожної не зміниться.',
    previewHint: 'Пунктиром показано, куди вони потраплять.',
    onlyThis: 'Лише цей допис',
    moveAll_one: 'Перенести й її',
    moveAll_few: 'Перенести всі {{formatted}}',
    moveAll_many: 'Перенести всі {{formatted}}',
    moveAll_other: 'Перенести всі {{formatted}}',
    wouldLand: 'Опиниться тут',
    moreWouldLand_one: 'Ще {{formatted}} опиниться тут',
    moreWouldLand_few: 'Ще {{formatted}} опиняться тут',
    moreWouldLand_many: 'Ще {{formatted}} опиняться тут',
    moreWouldLand_other: 'Ще {{formatted}} опиняться тут',
    dialog: {
      title: 'Перенести й адаптації?',
      leadFailed:
        'Оригінал для {{platform}} не вдалося опублікувати {{from}}, і ви перенесли його на {{day}}.',
      lead: 'Ви перенесли оригінал для {{platform}} з {{from}} на {{day}}.',
      staysPublished_one:
        '{{published}} вже опубліковано, тому ці {{those}} допис лишаються на місці.',
      staysPublished_few:
        '{{published}} вже опубліковано, тому ці {{those}} дописи лишаються на місці.',
      staysPublished_many:
        '{{published}} вже опубліковано, тому ці {{those}} дописів лишаються на місці.',
      staysPublished_other:
        '{{published}} вже опубліковано, тому ці {{those}} дописи лишаються на місці.',
      staysScheduled_one:
        '{{scheduled}} заплановано, тому ці {{those}} допис лишаються на місці; скасуйте їх планування, щоб їх перенести.',
      staysScheduled_few:
        '{{scheduled}} заплановано, тому ці {{those}} дописи лишаються на місці; скасуйте планування, щоб їх перенести.',
      staysScheduled_many:
        '{{scheduled}} заплановано, тому ці {{those}} дописів лишаються на місці; скасуйте планування, щоб їх перенести.',
      staysScheduled_other:
        '{{scheduled}} заплановано, тому ці {{those}} дописи лишаються на місці; скасуйте планування, щоб їх перенести.',
      staysMixed_one:
        '{{publishedClause}}, а {{scheduledClause}}, тому ці {{those}} допис лишаються на місці; {{unschedule}}.',
      staysMixed_few:
        '{{publishedClause}}, а {{scheduledClause}}, тому ці {{those}} дописи лишаються на місці; {{unschedule}}.',
      staysMixed_many:
        '{{publishedClause}}, а {{scheduledClause}}, тому ці {{those}} дописів лишаються на місці; {{unschedule}}.',
      staysMixed_other:
        '{{publishedClause}}, а {{scheduledClause}}, тому ці {{those}} дописи лишаються на місці; {{unschedule}}.',
      publishedClause_one: '{{names}} вже опубліковано',
      publishedClause_few: '{{names}} вже опубліковано',
      publishedClause_many: '{{names}} вже опубліковано',
      publishedClause_other: '{{names}} вже опубліковано',
      scheduledClause_one: '{{names}} заплановано',
      scheduledClause_few: '{{names}} заплановано',
      scheduledClause_many: '{{names}} заплановано',
      scheduledClause_other: '{{names}} заплановано',
      unschedule_one: 'скасуйте їх планування, щоб їх перенести',
      unschedule_few: 'скасуйте їх планування, щоб їх перенести',
      unschedule_many: 'скасуйте їх планування, щоб їх перенести',
      unschedule_other: 'скасуйте їх планування, щоб їх перенести',
      staysPublishedSingle:
        '{{published}} вже опубліковано, тому цей допис лишається на місці.',
      staysScheduledSingle:
        '{{scheduled}} заплановано, тому цей допис лишається на місці; скасуйте планування, щоб його перенести.',
      unscheduleSingle: 'скасуйте планування для {{names}}, щоб його перенести',
      two: 'два',
      stays: 'Лишається',
      onlyOriginal: 'Лише оригінал',
      move_one: 'Перенести {{formatted}} адаптацію',
      move_few: 'Перенести {{formatted}} адаптації',
      move_many: 'Перенести {{formatted}} адаптацій',
      move_other: 'Перенести {{formatted}} адаптації',
      rowLabel: '{{platform}}, {{when}}, {{status}}, {{outcome}}',
    },
    moved_one: 'Перенесено адаптацій: {{formatted}}',
    moved_few: 'Перенесено адаптацій: {{formatted}}',
    moved_many: 'Перенесено адаптацій: {{formatted}}',
    moved_other: 'Перенесено адаптацій: {{formatted}}',
    allStay: 'Адаптації лишаються на місці',
    failed: 'Не вдалося перенести адаптації',
  },
  saveFailed: 'Не вдалося зберегти налаштування календаря',
}
