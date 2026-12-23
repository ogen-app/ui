import type { UkrainianTranslation } from '../uk'

export const campaigns: UkrainianTranslation['campaigns'] = {
  accounts: {
    groups: {
      available_one: 'Доступний акаунт',
      available_few: 'Доступні акаунти',
      available_many: 'Доступні акаунти',
      available_other: 'Доступні акаунти',
      inactive: 'Неактивні',
      active: 'Активні',
    },
    use: 'Використати',
    activate: 'Активувати',
  },
  platforms: {
    deactivateAll: 'Вимкнути всі',
  },
  create: {
    title: 'Нова кампанія',
    name: 'Назва кампанії',
    namePlaceholder: 'напр., Весняний запуск продукту',
    type: 'Тип кампанії',
    typeExplainer:
      'Тип задає фази, за якими планується й пишеться ваш контент, тож він визначає кожен допис кампанії. Оберіть результат, якого прагнете, — згодом змінити його непросто.',
    submit: 'Створити кампанію',
    language: {
      workspace:
        'Та сама, що й в інших кампаніях вашого робочого простору. Ogen пише нею ідеї, чернетки й дописи цієї кампанії.',
      mixed:
        'Та сама, що й у більшості ваших кампаній. Ogen пише нею ідеї, чернетки й дописи цієї кампанії.',
      other:
        'Ogen пише ідеї, чернетки й дописи цієї кампанії мовою {{language}}. Оберіть іншу, якщо ваша аудиторія читає іншою мовою.',
    },
  },
  bulk: {
    selected_one: 'Вибрано: {{formatted}}',
    selected_few: 'Вибрано: {{formatted}}',
    selected_many: 'Вибрано: {{formatted}}',
    selected_other: 'Вибрано: {{formatted}}',
    allMatching_one: 'Вибрано всі відповідні дописи: {{formatted}}',
    allMatching_few: 'Вибрано всі відповідні дописи: {{formatted}}',
    allMatching_many: 'Вибрано всі відповідні дописи: {{formatted}}',
    allMatching_other: 'Вибрано всі відповідні дописи: {{formatted}}',
    changeDate: 'Змінити дату',
    changeTime: 'Змінити час',
    unschedule: 'Скасувати планування',
    delete: 'Видалити',
    clear: 'Зняти вибір',
    deleted_one: 'Видалено {{formatted}} допис',
    deleted_few: 'Видалено {{formatted}} дописи',
    deleted_many: 'Видалено {{formatted}} дописів',
    deleted_other: 'Видалено {{formatted}} допису',
  },
  add: 'Додати кампанію',
  error: 'Не вдалося завантажити кампанії',
  list: {
    group: {
      live: 'Тривають',
      planning: 'Плануються',
      new: 'Нові',
      ended: 'Завершені',
    },
    open: 'Відкрити {{name}}',
    actions: 'Дії з {{name}}',
    noChannels: 'Каналів ще немає',
    goodShape: 'Усе гаразд',
    line: {
      published_one:
        'Опубліковано {{formatted}} допис за останні {{days}} днів',
      published_few:
        'Опубліковано {{formatted}} дописи за останні {{days}} днів',
      published_many:
        'Опубліковано {{formatted}} дописів за останні {{days}} днів',
      published_other:
        'Опубліковано {{formatted}} допису за останні {{days}} днів',
      publishedTotal_one: 'Опубліковано {{formatted}} допис',
      publishedTotal_few: 'Опубліковано {{formatted}} дописи',
      publishedTotal_many: 'Опубліковано {{formatted}} дописів',
      publishedTotal_other: 'Опубліковано {{formatted}} допису',
      publishedOf_one: 'Опубліковано {{formatted}} з {{goal}}',
      publishedOf_few: 'Опубліковано {{formatted}} з {{goal}}',
      publishedOf_many: 'Опубліковано {{formatted}} з {{goal}}',
      publishedOf_other: 'Опубліковано {{formatted}} з {{goal}}',
      publishedOfWeek_one: 'Опубліковано {{formatted}} з {{goal}} цього тижня',
      publishedOfWeek_few: 'Опубліковано {{formatted}} з {{goal}} цього тижня',
      publishedOfWeek_many: 'Опубліковано {{formatted}} з {{goal}} цього тижня',
      publishedOfWeek_other:
        'Опубліковано {{formatted}} з {{goal}} цього тижня',
      publishedOfMonth_one:
        'Опубліковано {{formatted}} з {{goal}} цього місяця',
      publishedOfMonth_few:
        'Опубліковано {{formatted}} з {{goal}} цього місяця',
      publishedOfMonth_many:
        'Опубліковано {{formatted}} з {{goal}} цього місяця',
      publishedOfMonth_other:
        'Опубліковано {{formatted}} з {{goal}} цього місяця',
      publishedOfFirstWeek_one:
        'Опубліковано {{formatted}} з {{goal}} за 1-й тиждень',
      publishedOfFirstWeek_few:
        'Опубліковано {{formatted}} з {{goal}} за 1-й тиждень',
      publishedOfFirstWeek_many:
        'Опубліковано {{formatted}} з {{goal}} за 1-й тиждень',
      publishedOfFirstWeek_other:
        'Опубліковано {{formatted}} з {{goal}} за 1-й тиждень',
      publishedOfFirstMonth_one:
        'Опубліковано {{formatted}} з {{goal}} за перший місяць',
      publishedOfFirstMonth_few:
        'Опубліковано {{formatted}} з {{goal}} за перший місяць',
      publishedOfFirstMonth_many:
        'Опубліковано {{formatted}} з {{goal}} за перший місяць',
      publishedOfFirstMonth_other:
        'Опубліковано {{formatted}} з {{goal}} за перший місяць',
      publishedSinceLaunch_one: 'Від старту опубліковано {{formatted}} допис',
      publishedSinceLaunch_few: 'Від старту опубліковано {{formatted}} дописи',
      publishedSinceLaunch_many:
        'Від старту опубліковано {{formatted}} дописів',
      publishedSinceLaunch_other:
        'Від старту опубліковано {{formatted}} допису',
      scheduledNext_one:
        'Заплановано {{formatted}} допис на наступні {{days}} днів',
      scheduledNext_few:
        'Заплановано {{formatted}} дописи на наступні {{days}} днів',
      scheduledNext_many:
        'Заплановано {{formatted}} дописів на наступні {{days}} днів',
      scheduledNext_other:
        'Заплановано {{formatted}} допису на наступні {{days}} днів',
      scheduled_one: 'Заплановано {{formatted}} допис',
      scheduled_few: 'Заплановано {{formatted}} дописи',
      scheduled_many: 'Заплановано {{formatted}} дописів',
      scheduled_other: 'Заплановано {{formatted}} допису',
      pace_one: 'Темп: {{formatted}} допис на тиждень',
      pace_few: 'Темп: {{formatted}} дописи на тиждень',
      pace_many: 'Темп: {{formatted}} дописів на тиждень',
      pace_other: 'Темп: {{formatted}} допису на тиждень',
      pacePlanned_one: 'Запланований темп: {{formatted}} допис на тиждень',
      pacePlanned_few: 'Запланований темп: {{formatted}} дописи на тиждень',
      pacePlanned_many: 'Запланований темп: {{formatted}} дописів на тиждень',
      pacePlanned_other: 'Запланований темп: {{formatted}} допису на тиждень',
      nothingYet: 'Ще нічого не опубліковано й не заплановано',
      failed_one: 'Не вдалося опублікувати {{formatted}} допис',
      failed_few: 'Не вдалося опублікувати {{formatted}} дописи',
      failed_many: 'Не вдалося опублікувати {{formatted}} дописів',
      failed_other: 'Не вдалося опублікувати {{formatted}} допису',
      neverPublished_one: 'Так і не вийшов {{formatted}} допис',
      neverPublished_few: 'Так і не вийшли {{formatted}} дописи',
      neverPublished_many: 'Так і не вийшло {{formatted}} дописів',
      neverPublished_other: 'Так і не вийшло {{formatted}} допису',
      reach: 'Охоплення: {{formatted}}',
      interactions_one: '{{formatted}} взаємодія',
      interactions_few: '{{formatted}} взаємодії',
      interactions_many: '{{formatted}} взаємодій',
      interactions_other: '{{formatted}} взаємодії',
    },
    setUp: 'Налаштувати',
    notDated: 'Дат ще немає',
    loadFailed:
      'Не вдалося завантажити дописи. Цифри зʼявляться, щойно вони знову будуть доступні.',
  },
  untitled: 'цю кампанію',
  empty: {
    title: 'Кампаній ще немає',
    subtitle: 'Створіть першу кампанію, щоб почати',
  },
  archivedSection: 'Архівовані кампанії',
  archivedError: 'Не вдалося завантажити архівовані кампанії',
  archivedOn: 'Архівовано {{archivedOn}}',
  unarchive: 'Повернути з архіву',
  archivedEmpty:
    'В архіві порожньо. Архівування прибирає кампанію зі списку, нічого не видаляючи: її дописи, розклад і контент лишаються такими, як були.',
  language: {
    title: 'Мова кампанії',
    hint: 'Ogen пише мовою {{language}} підсумки матеріалів, ідеї, бриф, чернетки й дописи цієї кампанії. Щоб отримати окремий текст іншою мовою, назвіть її в запиті, наприклад «напиши це англійською». Зміниться лише цей текст.',
    unset:
      'Оберіть мову, якою має писати Ogen. Доки ви її не оберете, він пише англійською.',
    previewLoading: 'З’ясовуємо, що зміниться…',
    previewAssets_one:
      'Після збереження Ogen перечитає {{formatted}} матеріал цієї кампанії мовою {{language}} і перепише його підсумок.',
    previewAssets_few:
      'Після збереження Ogen перечитає {{formatted}} матеріали цієї кампанії мовою {{language}} і перепише їхні підсумки.',
    previewAssets_many:
      'Після збереження Ogen перечитає {{formatted}} матеріалів цієї кампанії мовою {{language}} і перепише їхні підсумки.',
    previewAssets_other:
      'Після збереження Ogen перечитає {{formatted}} матеріалу цієї кампанії мовою {{language}} і перепише їхні підсумки.',
    previewIdeas_one:
      '{{formatted}} ідею, щодо якої ще ніхто не вирішив, буде замінено новою.',
    previewIdeas_few:
      '{{formatted}} ідеї, щодо яких ще ніхто не вирішив, буде замінено новими.',
    previewIdeas_many:
      '{{formatted}} ідей, щодо яких ще ніхто не вирішив, буде замінено новими.',
    previewIdeas_other:
      '{{formatted}} ідеї, щодо яких ще ніхто не вирішив, буде замінено новими.',
    previewStays:
      'Залишаються мовою {{old}}: збережені ідеї {{kept}} · чернетки {{drafts}} · заплановані чи опубліковані дописи {{scheduled}}.',
    previewNothing:
      'Нічого переробляти: у цієї кампанії ще немає підсумків матеріалів чи відкритих ідей. Усе, що Ogen писатиме далі, буде мовою {{language}}.',
    previewFailed: 'Не вдалося з’ясувати, що зміниться.',
    previewRetry: 'Спробувати ще раз',
    previewFailedTitle: 'Мову ще не збережено',
    previewFailedBody:
      'Ogen не зміг з’ясувати, що переробить зміна мови, тож нічого не змінено. Спробуйте зберегти ще раз за хвилину.',
    dialog: {
      title: 'Писати цю кампанію мовою {{language}}?',
      body: 'Відтепер Ogen писатиме мовою {{language}} ідеї, бриф, плани, чернетки та правки Асистента для кампанії {{campaign}}.',
      assets_one: 'Буде переписано {{formatted}} підсумок матеріалу.',
      assets_few: 'Буде переписано {{formatted}} підсумки матеріалів.',
      assets_many: 'Буде переписано {{formatted}} підсумків матеріалів.',
      assets_other: 'Буде переписано {{formatted}} підсумку матеріалів.',
      allowance_one:
        'Це використає {{formatted}} з {{left}} аналізів матеріалів, що залишилися цього місяця.',
      allowance_few:
        'Це використає {{formatted}} з {{left}} аналізів матеріалів, що залишилися цього місяця.',
      allowance_many:
        'Це використає {{formatted}} з {{left}} аналізів матеріалів, що залишилися цього місяця.',
      allowance_other:
        'Це використає {{formatted}} з {{left}} аналізів матеріалів, що залишилися цього місяця.',
      ideas_one:
        '{{formatted}} ідею, щодо якої ще ніхто не вирішив, буде замінено новою мовою {{language}}.',
      ideas_few:
        '{{formatted}} ідеї, щодо яких ще ніхто не вирішив, буде замінено новими мовою {{language}}.',
      ideas_many:
        '{{formatted}} ідей, щодо яких ще ніхто не вирішив, буде замінено новими мовою {{language}}.',
      ideas_other:
        '{{formatted}} ідеї, щодо яких ще ніхто не вирішив, буде замінено новими мовою {{language}}.',
      stays:
        'Збережені ідеї ({{kept}}), чернетки ({{drafts}}) і заплановані чи опубліковані дописи ({{scheduled}}) залишаються мовою {{old}}.',
      cancel: 'Скасувати',
      confirm: 'Перейти на {{language}}',
    },
    unsupportedTitle: 'Ogen не пише цією мовою',
    unsupportedBody: 'Кампанія залишається мовою {{language}}.',
    reread_one:
      'Перечитуємо матеріали мовою {{language}} · готово {{done}} з {{formatted}}',
    reread_few:
      'Перечитуємо матеріали мовою {{language}} · готово {{done}} з {{formatted}}',
    reread_many:
      'Перечитуємо матеріали мовою {{language}} · готово {{done}} з {{formatted}}',
    reread_other:
      'Перечитуємо матеріали мовою {{language}} · готово {{done}} з {{formatted}}',
    rereadFailed:
      'Не вдалося перевірити, як просувається перечитування мовою {{language}}.',
    rereadRetry: 'Спробувати ще раз',
  },
  strategy: {
    commitment: 'Зобовʼязання',
    startDate: 'Дата початку',
    endDate: 'Дата завершення',
    noEndDate: 'Без дати завершення',
    runsOn: 'Триває без дати завершення',
    horizonWeek: 'Ogen планує на 4 тижні наперед.',
    horizonMonth: 'Ogen планує на місяць наперед.',
    endDateNeeded_one:
      'Цей тип має {{formatted}} етап, і йому потрібна дата завершення, щоб його розподілити.',
    endDateNeeded_few:
      'Цей тип має {{formatted}} етапи, і їм потрібна дата завершення, щоб їх розподілити.',
    endDateNeeded_many:
      'Цей тип має {{formatted}} етапів, і їм потрібна дата завершення, щоб їх розподілити.',
    endDateNeeded_other:
      'Цей тип має {{formatted}} етапу, і їм потрібна дата завершення, щоб їх розподілити.',
    removedByAssistant: 'Асистент прибрав: {{what}}',
    undoInThread: 'Скасувати можна в розмові',
    goals: {
      switchOn: 'Увімкнути',
      switchOff: 'Вимкнути',
      total: {
        needsCount: 'Тут зʼявиться загальна кількість дописів.',
        sum_one: 'усього {{formatted}} допис',
        sum_few: 'усього {{formatted}} дописи',
        sum_many: 'усього {{formatted}} дописів',
        sum_other: 'усього {{formatted}} допису',
        weeks_one: '{{formatted}} тиждень',
        weeks_few: '{{formatted}} тижні',
        weeks_many: '{{formatted}} тижнів',
        weeks_other: '{{formatted}} тижня',
        months_one: '{{formatted}} місяць',
        months_few: '{{formatted}} місяці',
        months_many: '{{formatted}} місяців',
        months_other: '{{formatted}} місяця',
        formula: '{{rate}} × {{periods}} = {{sum}}.',
        undated:
          '{{rate}}. Задайте дати кампанії — без них ціль рахується один раз: {{sum}}.',
        openEndedWeek_one:
          '{{rate}}. Без дати завершення Ogen планує по чотири тижні: {{formatted}} допис.',
        openEndedWeek_few:
          '{{rate}}. Без дати завершення Ogen планує по чотири тижні: {{formatted}} дописи.',
        openEndedWeek_many:
          '{{rate}}. Без дати завершення Ogen планує по чотири тижні: {{formatted}} дописів.',
        openEndedWeek_other:
          '{{rate}}. Без дати завершення Ogen планує по чотири тижні: {{formatted}} допису.',
        openEndedMonth_one:
          '{{rate}}. Без дати завершення Ogen планує по місяцю: {{formatted}} допис.',
        openEndedMonth_few:
          '{{rate}}. Без дати завершення Ogen планує по місяцю: {{formatted}} дописи.',
        openEndedMonth_many:
          '{{rate}}. Без дати завершення Ogen планує по місяцю: {{formatted}} дописів.',
        openEndedMonth_other:
          '{{rate}}. Без дати завершення Ogen планує по місяцю: {{formatted}} допису.',
      },
    },
    messaging: {
      generateBrief: 'Створити бриф',
      improveBrief: 'Покращити бриф',
    },
    campaigns: {
      title: 'Кампанії',
      empty: 'Кампаній ще немає.',
      windowAndRate: '{{window}} · {{rate}}',
      perWeek_one: '{{formatted}} допис на тиждень',
      perWeek_few: '{{formatted}} дописи на тиждень',
      perWeek_many: '{{formatted}} дописів на тиждень',
      perWeek_other: '{{formatted}} допису на тиждень',
      perMonth_one: '{{formatted}} допис на місяць',
      perMonth_few: '{{formatted}} дописи на місяць',
      perMonth_many: '{{formatted}} дописів на місяць',
      perMonth_other: '{{formatted}} допису на місяць',
      noRate: 'Без цілі за дописами',
      noPlatforms: 'Без платформ',
      noVoice: 'Без голосу',
      defaultVoice: '{{voice}} (типовий)',
    },
  },
  type: {
    label: 'Тип кампанії',
    change: 'Змінити',
    cancel: 'Скасувати',
    locked_one:
      'Заблоковано — {{count}} допис уже заплановано на етапи цього типу.',
    locked_few:
      'Заблоковано — {{count}} дописи вже заплановано на етапи цього типу.',
    locked_many:
      'Заблоковано — {{count}} дописів уже заплановано на етапи цього типу.',
    locked_other:
      'Заблоковано — {{count}} допису вже заплановано на етапи цього типу.',
    lockedUncounted:
      'Заблоковано — на етапи цього типу вже заплановано дописи.',
    lockedToastTitle: 'Тип кампанії більше не можна змінити',
    lockedToastBody:
      'На його етапи вже заплановано дописи, тож тип повернуто. Інші ваші зміни ще не збережено.',
  },
  phases: {
    title: 'Етапи',
    derived: 'Рівномірно розподілено між датами кампанії.',
    manual: 'Дати задано вручну.',
    reset: 'Знову розподілити рівномірно',
    unscheduled:
      'Задайте дати початку й завершення, щоб побачити, коли триває кожен етап.',
    openEnded:
      'Кампанія не має дати завершення, тож її єдиний етап триває від дати початку.',
    needsEndDate:
      'Задайте дату завершення, щоб побачити, коли триває кожен етап: їх розподіляють між двома датами.',
    tooShort_one:
      'Кампанія коротша за {{count}} етап, тому її не можна розподілити.',
    tooShort_few:
      'Кампанія коротша за {{count}} етапи, тому їх не можна розподілити.',
    tooShort_many:
      'Кампанія коротша за {{count}} етапів, тому їх не можна розподілити.',
    tooShort_other:
      'Кампанія коротша за {{count}} етапу, тому їх не можна розподілити.',
    pendingDates: 'Збережіть нові дати, щоб перепланувати етапи.',
    pendingType: 'Збережіть новий тип, щоб побачити його етапи.',
    empty: 'У цього типу кампанії немає етапів.',
    loadError: 'Не вдалося завантажити етапи.',
    meta: '{{range}} · {{days}} · {{posts}}',
    explainer:
      'Кампанія проходить етапи по черзі, і Ogen пише кожен допис для того етапу, на який припадає його дата, — тож допис першого етапу працює на завдання саме цього етапу. Дати визначають, коли кампанія переходить далі.',
    howToMove:
      'Змініть дату завершення етапу, щоб дати йому більше або менше часу; наступний почнеться наступного дня.',
    timeline: 'Коли триває кожен етап',
    now: 'Зараз',
    done: 'Завершено',
    days_one: '{{count}} день',
    days_few: '{{count}} дні',
    days_many: '{{count}} днів',
    days_other: '{{count}} дня',
    ends: 'Завершується',
    endsWithCampaign: 'Завершується разом із кампанією, {{date}}',
    posts_one: '{{count}} допис',
    posts_few: '{{count}} дописи',
    posts_many: '{{count}} дописів',
    posts_other: '{{count}} допису',
    endsLabel: 'Коли завершується «{{phase}}»',
    saveError: 'Не вдалося зберегти дати етапів',
    resetError: 'Не вдалося знову розподілити етапи рівномірно',
    resetBySave:
      'Дати етапів знову розподілено рівномірно, бо змінилися дати або тип кампанії.',
  },
  settings: {
    record: 'Основні дані',
    workspace: {
      title: 'Налаштування простору',
      body: 'Підключені акаунти, люди, інтеграції й тариф належать робочому простору, і всі кампанії користуються ними спільно.',
      open: 'Відкрити налаштування простору',
    },
  },
  dangerZone: {
    title: 'Небезпечна зона',
    body: 'Є два способи зупинити цю кампанію. Архівування зберігає все, і його можна скасувати; видалення прибирає кампанію та її дописи назавжди.',
    archive: {
      action: 'Архівувати кампанію',
      confirmTitle: 'Архівувати {{name}}?',
      confirmBody:
        'Кампанія зникне зі списку кампаній і більше не пропонуватиметься там, де розподіляють нову роботу. Нічого не видаляється. Її дописи, розклад, бриф і контент лишаються такими, як були, і ви будь-коли можете повернути її з архіву.',
      keep: 'Залишити активною',
      confirm: 'Архівувати кампанію',
    },
    delete: {
      action: 'Видалити кампанію',
      confirmTitle: 'Видалити {{name}}?',
      confirmBody:
        'Кампанію, її дописи й розклад буде видалено, і в застосунку їх уже не повернути. Дописи, які вже опубліковано, лишаться в соцмережах. Якщо ви просто хочете прибрати кампанію зі списку, архівуйте її.',
      keep: 'Залишити кампанію',
      confirm: 'Видалити кампанію',
    },
  },
  accountsSaveFailed: 'Не вдалося зберегти акаунти кампанії',
  createFailed: 'Не вдалося створити кампанію',
  attachFailed: {
    title: 'Не вдалося додати до цієї кампанії',
    body: 'Документ збережено, але до кампанії його не додано.',
  },
}
