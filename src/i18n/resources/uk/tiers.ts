import type { UkrainianTranslation } from '../uk'

export const tiers: UkrainianTranslation['tiers'] = {
  ledger: {
    title: 'Оберіть тариф',
    gatedLead:
      'Щоб продовжити роботу в {{workspace}}, потрібен тариф. Усе, що ви створили, залишиться без змін.',
    waitingTitle: 'Чекаємо на власника',
    waitingBody:
      'Обрати тариф може лише власник {{workspace}}. Щойно тариф буде обрано, ця сторінка відкриє простір.',
    switchWorkspace: 'Змінити простір',
    signOut: 'Вийти',
    save: 'ЗНИЖКА {{percent}}%',
    mostPopular: 'НАЙПОПУЛЯРНІШИЙ',
    chargedToday: 'СПИШЕМО СЬОГОДНІ',
    freeMonthThen: 'МІСЯЦЬ БЕЗКОШТОВНО, ПОТІМ',
    currentLabel: 'ВАШ ТАРИФ',
    perMonth: '/ міс.',
    billedMonthly: 'Оплата щомісяця · без ПДВ',
    billedYearly: '{{total}} на рік · без ПДВ',
    allowances: 'ЩО ВХОДИТЬ',
    chooseNamed: 'Обрати {{name}}',
    startFreeMonth: 'Почати безкоштовний місяць',
    currentPlan: 'Поточний тариф',
    scheduled: 'Заплановано',
    unavailable: 'Поки недоступно',
    noneOnSale: 'Зараз жоден тариф не продається.',
    vatNote:
      'Ціни вказано без ПДВ. Polar продає Ogen як офіційний продавець і додає податок під час оплати.',
    compTitle: 'Оберіть тариф, який вам до вподоби',
    compLead: '{{workspace}} має безкоштовний бета-доступ.',
    compTryAny:
      'Пробуйте будь-який тариф скільки завгодно — ми нічого не списуємо.',
    freeWhileTesting: 'БЕЗКОШТОВНО НА ЧАС ТЕСТУВАННЯ',
    switchNamed: 'Перейти на {{name}}',
    compNote:
      'Бета-доступ безкоштовний, поки ви тестуєте. Якщо він завершиться, Ogen попередить вас заздалегідь, а все, що ви створили, залишиться без змін.',
    hiddenTierTitle:
      'Ваш тариф — {{name}}, його налаштувала команда Ogen для вашого тестування',
    hiddenTierBody:
      'Його немає серед тарифів нижче. Перехід на будь-який із них безкоштовний і діє одразу, але повернути цей простір на {{name}} зможе лише команда Ogen.',
    compEndedTitle: 'Ваш безкоштовний бета-доступ завершився',
    compEndedBodyFreeMonth:
      'Дякуємо, що тестували Ogen. Оберіть тариф, щоб продовжити, — перший місяць на {{name}} безкоштовний, бо в цього облікового запису ще не було тарифу.',
    compEndedBody:
      'Дякуємо, що тестували Ogen. Оберіть тариф, щоб продовжити, — усе, що ви створили, залишилося без змін.',
  },
  checkout: {
    confirmingTitle: 'Підтверджуємо вашу підписку',
    confirmingBody:
      'Polar отримав ваші дані. {{workspace}} відкриється, щойно оплату підтвердять, — зазвичай за кілька секунд.',
    stepCheckout: 'Оплату оформлено',
    stepConfirm: 'Чекаємо на підтвердження від Polar',
    stepOpen: 'Відкриваємо {{workspace}}',
    openedTitle: 'Завершіть оплату в новій вкладці',
    openedTrial: 'Перший місяць безкоштовний — сьогодні нічого не спишемо.',
    openedCharged: 'Кошти спишуться, коли ви завершите оплату.',
    openedBody:
      'Щойно Polar підтвердить оплату, ця сторінка продовжить сама й відкриє {{workspace}}.',
    reopen: 'Відкрити оплату знову',
    back: 'Обрати інший тариф',
    slowTitle: 'Це триває довше, ніж зазвичай',
    slowBody:
      'Залиште сторінку відкритою або поверніться пізніше — двічі кошти не спишуться. Номер замовлення є в квитанції від Polar.',
    subscribed: 'Ваш тариф — {{name}}.',
  },
  changeDialog: {
    title: 'Перейти на {{name}}?',
    body: 'Різницю розрахує Polar: перехід на вищий тариф діє від сьогодні, на нижчий — з кінця оплаченого періоду.',
    trialBody:
      'Безкоштовний місяць на {{name}} завершиться сьогодні, а {{target}} буде оплачено одразу.',
    cancel: 'Скасувати',
    confirm: 'Перейти на {{name}}',
    blockedTitle: 'Не під час безкоштовного місяця',
    blockedBody:
      '{{name}} не можна змінити, доки безкоштовний місяць не завершиться {{when}}. Оберіть тариф тоді або завершіть безкоштовний місяць у Polar і поверніться.',
    blockedBodyBare:
      '{{name}} не можна змінити, доки не завершиться безкоштовний місяць. Завершіть його в Polar або оберіть тариф знову, коли він закінчиться.',
    nothingCharged: 'Нічого не списано, ваш тариф і далі {{name}}.',
    ok: 'Гаразд',
  },
  planError: {
    stale:
      'Цей тариф більше не можна обрати. Оновіть сторінку, щоб побачити актуальні пропозиції.',
    notAvailable: 'Цей тариф зараз не продається.',
    notChangeable: 'Цю підписку не можна змінити тут. Керуйте нею в Polar.',
    duringTrial: 'Під час безкоштовного місяця тариф змінити не можна.',
    provider: 'Polar не відповів. Спробуйте ще раз за мить.',
    unavailable: 'Оплата зараз недоступна.',
  },
  freeUntil: 'Безкоштовно до {{when}}, далі {{price}}.',
  freeUntilBare: 'Безкоштовно до {{when}}.',
  statusOnTrial: 'Безкоштовний місяць',
  billingUnavailable:
    'Дані про оплату зараз недоступні, тож тут нічим керувати.',
  sandbox: 'Пісочниця',
  noPortal: 'У Polar поки нічим керувати.',
  priceExclVat: '{{price}} без ПДВ',
  perMonth: '{{price}} / міс.',
  perYear: '{{price}} / рік',
  keepPlan: 'Залишити {{name}}',
  notInPlan: 'Немає у вашому тарифі',
  notInPlanBody:
    'Цього немає в тарифі вашого простору. Перехід на вищий тариф увімкне це для всіх тут.',

  limitReached: 'Ви досягли ліміту',
  resets: 'Ліміт поновиться {{when}}.',

  deniedTier: 'Цього немає у вашому тарифі.',
  deniedLimit_one: 'Ви вже використали весь ліміт вашого тарифу: {{count}}.',
  deniedLimit_few: 'Ви вже використали весь ліміт вашого тарифу: {{count}}.',
  deniedLimit_many: 'Ви вже використали весь ліміт вашого тарифу: {{count}}.',
  deniedLimit_other: 'Ви вже використали весь ліміт вашого тарифу: {{count}}.',
  deniedLimitFlat: 'Ви вже використали все, що тут дозволяє ваш тариф.',

  usage: '{{used}} з {{limit}}',
  usageMonth: '{{used}} з {{limit}} цього місяця',
  usageTotal: 'Використано {{used}} з {{limit}}',
  usagePost: '{{used}} з {{limit}} для цього допису',
  limitOnly: 'Включено: {{limit}}',
  unlimited: 'Без обмежень',

  upgrade: 'Підвищити тариф',
  paywall: {
    label: 'Підвищіть тариф',
    title: 'Більше можливостей з тарифом Ogen {{plan}}',
    titleTop: '{{plan}} — найвищий тариф',
    reasonTier: '{{feature}} не входить у тариф {{plan}}.',
    reasonTierOther: 'Це не входить у тариф {{plan}}.',
    reasonLimit: {
      team_seats: 'Ви зайняли всі місця в команді на тарифі {{plan}}.',
      workspaces: 'Ви використали всі робочі простори на тарифі {{plan}}.',
      connected_accounts:
        'Ви підключили всі акаунти, які дозволяє тариф {{plan}}.',
      active_campaigns:
        'Ви використали всі активні кампанії на тарифі {{plan}}.',
      plan_runs_per_month:
        'Ви використали цьогомісячні запуски контент-плану на тарифі {{plan}}.',
      quality_reviews_per_post:
        'Ви використали перевірки якості для цього допису на тарифі {{plan}}.',
      posts_total: 'Ви використали всі дописи на тарифі {{plan}}.',
      content_bank_assets: 'Ваш банк контенту заповнений на тарифі {{plan}}.',
      web_page_imports:
        'Ви використали всі імпорти вебсторінок на тарифі {{plan}}.',
      media_storage_bytes:
        'Ви використали все сховище для медіа на тарифі {{plan}}.',
      assistant_multiplier:
        'Ви використали ліміт асистента на тарифі {{plan}}.',
    },
    reasonLimitOther: 'Ви досягли ліміту на тарифі {{plan}}.',
    bodyTier: 'Перехід на вищий тариф увімкне це для всіх у цьому просторі.',
    bodyLimit: 'Усе, що ви створили, залишиться як є.',
    bodyResets:
      'Ліміт поновиться {{when}}, або підвищте тариф зараз, щоб продовжити.',
    noOffer:
      'Жоден тариф у продажу не дає більше цього, ніж ваш. Порівняйте тарифи, щоб побачити все, що входить у кожен.',
    billing: 'Період оплати',
    monthly: 'Щомісяця',
    yearly: 'Щороку',
    perMonth: '<price>{{price}}</price> / міс.',
    billedYearly: '{{total}} при оплаті за рік',
    billedYearlySaving: '{{total}} при оплаті за рік, економія {{saving}}',
    upgradeTo: 'Перейти на {{plan}}',
    planName: 'Ogen {{plan}}',
    comparePlans: 'Порівняти всі тарифи',
    seeAllFeatures: 'Усі можливості',
    benefit: {
      team_seats: {
        limit_one: '{{count}} учасник команди',
        limit_few: '{{count}} учасники команди',
        limit_many: '{{count}} учасників команди',
        limit_other: '{{count}} учасника команди',
        unlimited: 'Необмежена кількість учасників',
        description: 'Запрошуйте колег планувати й публікувати разом.',
      },
      workspaces: {
        limit_one: '{{count}} робочий простір',
        limit_few: '{{count}} робочі простори',
        limit_many: '{{count}} робочих просторів',
        limit_other: '{{count}} робочого простору',
        unlimited: 'Необмежена кількість просторів',
        description: 'Тримайте різні бренди чи клієнтів окремо.',
      },
      connected_accounts: {
        limit_one: '{{count}} підключений акаунт',
        limit_few: '{{count}} підключені акаунти',
        limit_many: '{{count}} підключених акаунтів',
        limit_other: '{{count}} підключеного акаунта',
        unlimited: 'Необмежена кількість акаунтів',
        description: 'Публікуйте в більшу кількість соцмереж.',
      },
      active_campaigns: {
        limit_one: '{{count}} активна кампанія',
        limit_few: '{{count}} активні кампанії',
        limit_many: '{{count}} активних кампаній',
        limit_other: '{{count}} активної кампанії',
        unlimited: 'Необмежена кількість активних кампаній',
        description: 'Ведіть більше кампаній одночасно.',
      },
      plan_runs_per_month: {
        limit_one: '{{count}} запуск контент-плану на місяць',
        limit_few: '{{count}} запуски контент-плану на місяць',
        limit_many: '{{count}} запусків контент-плану на місяць',
        limit_other: '{{count}} запуску контент-плану на місяць',
        unlimited: 'Необмежені запуски контент-плану',
        description: 'Ogen напише чернетки дописів кампанії за вас.',
      },
      quality_reviews_per_post: {
        limit_one: '{{count}} перевірка якості на допис',
        limit_few: '{{count}} перевірки якості на допис',
        limit_many: '{{count}} перевірок якості на допис',
        limit_other: '{{count}} перевірки якості на допис',
        unlimited: 'Необмежені перевірки якості',
        description: 'Перевіряйте кожен допис перед публікацією.',
      },
      posts_total: {
        limit_one: '{{count}} допис',
        limit_few: '{{count}} дописи',
        limit_many: '{{count}} дописів',
        limit_other: '{{count}} допису',
        unlimited: 'Необмежена кількість дописів',
        description: 'Пишіть, не рахуючи, скільки лишилося.',
      },
      content_bank_assets: {
        limit_one: '{{count}} документ у банку контенту',
        limit_few: '{{count}} документи в банку контенту',
        limit_many: '{{count}} документів у банку контенту',
        limit_other: '{{count}} документа в банку контенту',
        unlimited: 'Необмежена кількість документів у банку контенту',
        description:
          'Зберігайте нотатки, файли й сторінки, на які спираються дописи.',
      },
      web_page_imports: {
        limit_one: '{{count}} імпорт вебсторінки',
        limit_few: '{{count}} імпорти вебсторінок',
        limit_many: '{{count}} імпортів вебсторінок',
        limit_other: '{{count}} імпорту вебсторінок',
        unlimited: 'Необмежені імпорти вебсторінок',
        description: 'Перетворюйте будь-яку вебсторінку на джерело.',
      },
      media_storage_bytes: {
        limit: '{{value}} сховища для медіа',
        unlimited: 'Необмежене сховище для медіа',
        description: 'Місце для зображень і відео у ваших дописах.',
      },
      multiple_accounts_per_platform: {
        included: 'Кілька акаунтів на одній платформі',
        description: 'Підключайте два профілі в одній соцмережі.',
      },
      all_campaign_types: {
        included: 'Усі типи кампаній',
        description: 'Усі формати кампаній, а не лише вічнозелені.',
      },
      custom_campaign_types: {
        included: 'Власні типи кампаній',
        description: 'Створюйте власні типи кампаній.',
      },
    },
    planPitch: 'Усе, що є в {{current}}, і більше простору для зростання.',
    unpriced: 'Ціни ще не опубліковано.',
  },
  seePlans: 'Переглянути тарифи',
  ownersOnlyPlan: 'Лише власник простору може змінити тариф для всіх тут.',

  suspended: 'Лише перегляд',
  suspendedBody:
    'Ваш тариф змінився, тож поки це доступно лише для перегляду. Нічого не видалено — усе на місці, а перехід на вищий тариф знову дасть змогу редагувати.',
  suspendedSince: 'Лише перегляд з {{when}}.',

  planLoadFailed: 'Не вдалося завантажити тарифи.',
  plansClose: 'Закрити тарифи',
  changePlan: 'Змінити',

  billingTitle: 'Тариф і оплата',
  paymentMethod: 'Спосіб оплати й дані',
  cardEnding: 'із закінченням {{last4}}',
  cardWithProvider: 'Вашим способом оплати опікується Polar.',
  noSubscription: 'За цей простір нічого не списується.',
  accessEnds: 'Доступ завершиться {{when}}.',
  accessEnded: 'Доступ завершився {{when}}.',
  ownersOnly: 'Дані про оплату бачать лише власники простору.',

  providerHolds:
    'Способом оплати, платіжною адресою, податковим номером, рахунками й скасуванням підписки опікується Polar — офіційний продавець Ogen.',
  managePortal: 'Керувати',
  portalFailed: 'Не вдалося відкрити портал оплати.',

  statusPastDue: 'Платіж не пройшов',
  statusCancelled: 'Скасовано',
  statusPaused: 'Призупинено',
  statusExpired: 'Завершено',
  statusUnpaid: 'Не оплачено',

  paymentRetrying: 'Останній платіж не пройшов, Polar спробує ще раз.',
  paymentStopped:
    'Останній платіж не пройшов, і повторної спроби не буде — оновіть спосіб оплати в Polar, щоб зберегти цей тариф.',

  currentPlan: 'Поточний тариф',
  currentBadge: 'Поточний',
  retired: 'Більше не пропонується',
  since: 'На цьому тарифі з {{when}}.',

  onPlan: 'Ваш тариф — {{name}}.',
  onPlanMonthly: 'Ваш тариф — {{name}}, оплата щомісяця.',
  onPlanYearly: 'Ваш тариф — {{name}}, оплата щороку.',

  autoRenews: 'Автоматично поновиться {{when}}.',
  autoRenewsIn: 'Автоматично поновиться {{relative}}, {{when}}.',

  chooseNamed: 'Обрати {{name}}',
  cancelChange: 'Скасувати зміну',

  changeScheduled: 'Ви перейдете на {{name}} {{when}}.',
  changeScheduledUp: '{{name}} почне діяти {{when}}.',
  changeScheduledIn: 'Ви перейдете на {{name}} {{relative}}, {{when}}.',
  changeScheduledUpIn: '{{name}} почне діяти {{relative}}, {{when}}.',
  changeScheduledBody:
    'Нічого не буде видалено. Якщо ви перевищуєте ліміти нового тарифу, частина даних стане доступною лише для перегляду, доки ви не повернетеся на вищий.',
  changeFailed: 'Не вдалося змінити тариф.',
  changedNow: 'Тепер ваш тариф — {{name}}.',
  switched: 'Ви перейшли на {{name}}',
  switchedBody: 'Нові ліміти діють одразу.',
  switchNamed: 'Перейти на {{name}}',
  leaveHidden: {
    title: 'Залишити {{name}}?',
    body: 'Перехід на {{target}} безкоштовний і діє одразу. Повернути цей простір на {{name}} зможе лише команда Ogen.',
    cancel: 'Скасувати',
  },
  comp: {
    tag: 'Бета-доступ',
    sentence: 'Безкоштовно — платити нічого не потрібно.',
    payment:
      'Картку не додано, і вона не потрібна, поки в цього простору є безкоштовний бета-доступ. Якщо він завершиться, вас попросять обрати тариф, і тоді Polar прийме ваші платіжні дані.',
  },
  changeCancelled: 'Цю зміну скасовано.',

  limitFlat: '{{value}}',
  limitMonth: '{{value}} на місяць',
  limitTotal: '{{value}} загалом',
  limitPost: '{{value}} на допис',
  included: 'Включено',
  excluded: 'Не включено',

  price: '<price>{{price}}</price> / міс.',
  priceYear: '<price>{{price}}</price> / рік',
  priceFree: 'Безкоштовно',

  features: {
    team_seats: 'Учасники команди',
    workspaces: 'Робочі простори',
    connected_accounts: 'Підключені акаунти',
    multiple_accounts_per_platform: 'Кілька акаунтів на одній платформі',
    active_campaigns: 'Кампанії',
    all_campaign_types: 'Усі типи кампаній',
    custom_campaign_types: 'Власні типи кампаній',
    plan_runs_per_month: 'Запуски контент-плану',
    quality_reviews_per_post: 'Перевірки якості дописів',
    posts_total: 'Дописи',
    content_bank_assets: 'Документи в банку контенту',
    web_page_imports: 'Імпорти вебсторінок',
    media_storage_bytes: 'Сховище для медіа',
  },
}
