import type { UkrainianTranslation } from '../uk'

export const errors: UkrainianTranslation['errors'] = {
  notFound: {
    code: '404',
    title: 'Сторінку не знайдено',
    message: 'Сторінки, яку ви шукаєте, не існує або її переміщено.',
    type: 'НЕ ЗНАЙДЕНО',
    home: 'На головну',
  },
  serverUnavailable: {
    code: '503',
    title: 'Сервер недоступний',
    message: 'Застосунок зараз не може зʼєднатися із сервером.',
    messageSecondLine: 'Можливо, він перезапускається або тимчасово не працює.',
    type: 'ОФЛАЙН',
  },
  crash: {
    code: '500',
    title: 'Щось пішло не так',
    message:
      'У застосунку сталася неочікувана помилка. Зазвичай допомагає перезавантаження.',
    type: 'ПОМИЛКА',
    reload: 'Перезавантажити',
  },
}
