import type { UkrainianTranslation } from '../uk'

export const help: UkrainianTranslation['help'] = {
  title: 'Довідка',
  back: 'Назад',
  related: 'Повʼязані статті',
  trigger: {
    label: 'Що це?',
  },
  empty: {
    failed: {
      title: 'Не вдалося завантажити довідку',
      body: 'Перевірте зʼєднання і спробуйте ще раз.',
      retry: 'Спробувати ще раз',
    },
    none: {
      title: 'Довідки для цієї сторінки ще немає',
      body: 'Ми ще працюємо над нею. А поки Ogen може пояснити будь-що на цьому екрані.',
    },
    notFound: {
      title: 'Цієї статті тут немає',
      body: 'Можливо, її перейменували або прибрали. Натомість Ogen може відповісти на ваше запитання.',
    },
    askOgen: 'Запитати Ogen',
  },
  embed: {
    open: 'Відкрити',
    openLabel: 'Відкрити «{{title}}» окремо',
  },
  untranslated: 'Ця стаття ще недоступна вашою мовою.',
  menu: {
    page: 'Довідка для цієї сторінки',
    whatsNew: 'Що нового',
    unread: 'Новий випуск',
  },
  release: {
    name: 'Ogen {{number}}',
    menuLine: 'Ogen {{number}} · {{title}}',
    availability: {
      rollingOut: 'Поступово стає доступним',
      beta: 'Бета',
    },
    openHelp: 'Відкрити довідку',
    openHelpOn: 'Відкрити довідку: {{title}}',
    readOnSite: 'Читати на getogen.com',
    untranslated: 'Цей випуск ще недоступний вашою мовою.',
    notFound: {
      title: 'Цього випуску тут немає',
      body: 'Можливо, його ще не опубліковано. Натомість Ogen може розповісти, що змінилося.',
    },
  },
}
