import type { UkrainianTranslation } from '../uk'

export const postLanguage: UkrainianTranslation['postLanguage'] = {
  tag: 'Мова: {{language}}; кампанія пише мовою: {{campaign}}',
  mismatch: {
    title: 'Мова допису: {{post}}; кампанія пише мовою: {{campaign}}',
    body: 'Якщо так і задумано, залиште її. Інакше Ogen може перекласти допис як нову версію.',
    translate: 'Перекласти: {{campaign}}',
    keep: 'Залишити: {{post}}',
  },
  translated: 'Перекладено ({{language}}). Попередній текст є в Історії.',
  errors: {
    translate: 'Не вдалося перекласти допис',
    keep: 'Не вдалося залишити мову',
    unsupported: 'Ogen не пише цією мовою.',
    limit:
      'Робочий простір досяг ліміту витрат на ШІ, тож Ogen зараз не може перекласти.',
  },
}
