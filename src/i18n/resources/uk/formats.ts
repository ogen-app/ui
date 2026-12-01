import type { UkrainianTranslation } from '../uk'

export const formats: UkrainianTranslation['formats'] = {
  none: 'Без формату',
  'how-to': {
    label: 'Інструкція',
    hint: 'Кроки, виконавши які, можна отримати результат.',
  },
  explainer: {
    label: 'Пояснення',
    hint: 'Чому щось працює саме так.',
  },
  listicle: {
    label: 'Список',
    hint: 'Нумерований перелік, кожен пункт якого самодостатній.',
  },
  story: {
    label: 'Історія',
    hint: 'Одна подія, розказана по порядку.',
  },
  digest: {
    label: 'Дайджест',
    hint: 'Кілька новин, зібраних за певний період.',
  },
  opinion: {
    label: 'Думка',
    hint: 'Позиція з аргументами.',
  },
  question: {
    label: 'Питання й відповіді',
    hint: 'Відповідь на запитання або запитання до аудиторії.',
  },
  announcement: {
    label: 'Анонс',
    hint: 'Новина про нас — один раз і просто.',
  },
}
