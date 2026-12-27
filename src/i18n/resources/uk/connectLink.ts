import type { UkrainianTranslation } from '../uk'

export const connectLink: UkrainianTranslation['connectLink'] = {
  eyebrow: 'Запит на підключення',
  loading: 'Відкриваємо посилання…',
  someone: 'Хтось',
  closePage: 'Можете закрити цю сторінку.',
  landing: {
    title: 'Підключіть {{platform}} до {{workspace}}',
    reconnectTitle: 'Знову підключіть {{account}}',
    subtitle:
      '{{sender}} просить вас підключити акаунт {{platform}}, яким ви керуєте, щоб {{workspace}} міг публікувати в ньому з Ogen.',
    reconnectSubtitle:
      '{{sender}} просить вас оновити підключення {{workspace}} до цієї сторінки {{platform}}. {{platform}} час від часу цього вимагає.',
    waitingPosts_one: '{{formatted}} запланований допис чекає',
    waitingPosts_few: '{{formatted}} заплановані дописи чекають',
    waitingPosts_many: '{{formatted}} запланованих дописів чекають',
    waitingPosts_other: '{{formatted}} запланованого допису чекає',
    sameAccount:
      'Увійдіть з акаунтом {{platform}}, який керує {{account}}. Ваші дописи й налаштування в {{workspace}} лишаться як є.',
    ableTo: '{{workspace}} зможе',
    canPublish: 'Публікувати дописи на сторінці чи в профілі, які ви виберете',
    canMeasure: 'Бачити, як ці дописи працюють',
    noPassword: 'Ніколи не бачити ваш пароль і не читати ваші повідомлення',
    noteBy: '{{sender}} · {{workspace}}',
    continue: 'Продовжити з {{platform}}',
    footnote:
      'Акаунт Ogen не потрібен. Посилання спрацює один раз, до {{date}}.',
    notExpecting: 'Не чекали на це? Закрийте сторінку, і нічого не станеться.',
    previewNote:
      'Так ваше посилання бачитимуть вони. Відкриття тут не рахується як їхній візит.',
  },
  choose: {
    title: 'Виберіть, що підключити',
    subtitle:
      'Ваш акаунт {{platform}} керує кількома профілями. Виберіть той, у якому публікуватиме {{workspace}}.',
    subtitleNoWorkspace:
      'Ваш акаунт {{platform}} керує кількома профілями. Виберіть той, який треба підключити.',
    legend: 'Ваші сторінки {{platform}}',
    alreadyIn: 'Уже підключено до {{workspace}}',
    already: 'Уже підключено',
    submit: 'Підключити {{name}}',
    submitNone: 'Підключити',
    signedInAs:
      'Ви увійшли в {{platform}} як {{name}}. Вибір лишається відкритим 15 хвилин.',
    staysOpen: 'Вибір лишається відкритим 15 хвилин.',
    wrongAccount: 'Не той акаунт {{platform}}? <start>Почніть знову</start>',
    expiredTitle: 'Час на вибір минув',
    expiredSubtitle:
      'Список сторінок відкритий 15 хвилин. Почніть знову з посилання, щоб увійти ще раз.',
    startAgainButton: 'Почати знову',
    alreadyError: 'Ця сторінка вже підключена до {{workspace}}. Виберіть іншу.',
    alreadyErrorNoWorkspace: 'Ця сторінка вже підключена. Виберіть іншу.',
    limitError:
      'Робочий простір зараз не може додати ще один акаунт. Повідомте людину, яка надіслала посилання.',
    invalidTarget: 'Ця сторінка більше недоступна. Почніть знову з посилання.',
  },
  done: {
    title: '{{account}} підключено',
    subtitle:
      '{{workspace}} тепер може публікувати на цій сторінці {{platform}}. Можете закрити цю вкладку.',
    alreadyTitle: '{{account}} уже підключено',
    alreadySubtitle: '{{account}} уже підключено до {{workspace}}.',
    nothingMore: 'Більше нічого робити не треба. Можете закрити цю вкладку.',
    yourAccount: 'Ваш акаунт {{platform}}',
    takeAway:
      'Щоб згодом забрати доступ в Ogen, приберіть його в налаштуваннях {{platform}} або попросіть {{workspace}} відключити акаунт.',
  },
  failure: {
    noPageTitle: '{{platform}} не надав доступу до сторінки',
    noPageSubtitle:
      'Ви увійшли, але {{platform}} не дав Ogen доступу до сторінки, якою ви керуєте. Спробуйте знову й на екрані {{platform}} дозвольте доступ до сторінки.',
    upstreamTitle: 'Не вдалося зв’язатися з {{platform}}',
    upstreamSubtitle: 'Вхід не завершився. Спробуйте ще раз за мить.',
    cancelledSubtitle:
      'Вхід скасовано, перш ніж він завершився. Спробуйте знову, коли будете готові.',
    wrongAccountTitle: 'Це інший акаунт {{platform}}',
    wrongAccountSubtitle:
      'Ви увійшли з акаунтом, який не керує {{account}}. Вийдіть з {{platform}} і спробуйте знову з акаунтом, який керує сторінкою.',
    limitTitle: 'Зараз підключити не вийде',
    stillWorksTold: 'Посилання працює до {{date}}. {{sender}} уже знає про це.',
    stillWorks: 'Посилання працює до {{date}}.',
    unchanged: '{{account}} не змінено.',
  },
  errors: {
    limitReached:
      '{{workspace}} зараз не може додати ще один акаунт. Повідомте {{sender}}.',
    busy: 'Хтось саме входить за цим посиланням. Спробуйте ще раз за мить.',
    rateLimited: 'Забагато спроб. Зачекайте хвилину і спробуйте знову.',
    upstream: 'Не вдалося зв’язатися з {{platform}}. Спробуйте ще раз за мить.',
  },
  dead: {
    title: 'Це посилання більше не працює',
    subtitle:
      'Посилання для підключення спрацьовують один раз і лише обмежений час. Попросіть нове в того, хто його надіслав.',
    footnote: 'Якщо ви вже підключили акаунт, більше нічого робити не треба.',
  },
  loadFailed: {
    title: 'Не вдалося відкрити посилання',
    subtitle: 'Перевірте з’єднання і спробуйте знову.',
  },
}
