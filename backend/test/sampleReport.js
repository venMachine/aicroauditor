// Ответ модели по новой схеме (services/auditPrompt.js) для тестов
const issue = (priority, title, extra = {}) => ({
  priority, title, why: 'Посетитель не понимает, что делать дальше.', fix: 'Добавить кнопку «Оставить заявку» в первый экран.',
  evidence: 'firstScreen.hasCta = false', checkManually: false, effort: 'дизайнер, 2 часа', ...extra
})
const short = (priority, title, extra = {}) => ({ priority, title, fix: 'Сократить title до 60 символов.', evidence: 'titleLength = 87', checkManually: false, ...extra })

function sampleRaw() {
  return {
    scores: { overall: 99, conversion: 60, ux: 70, seo: 80, speed: 12, accessibility: null },
    summary: 'Страница не показывает действие в первом экране. Начать с кнопки заявки.',
    topIssues: [issue('critical', 'Нет CTA в первом экране'), issue('important', 'Нет цен'), issue('important', 'Нет отзывов'), issue('advice', 'Длинная форма'), issue('advice', 'Нет телефона')],
    seo: [short('important', 'Длинный title')],
    ux: [short('advice', 'Мелкий текст')],
    technical: [short('advice', 'Тяжёлая картинка')],
    plan: [{ week: 1, tasks: ['Кнопка в первом экране', 'Цены'] }, { week: 2, tasks: ['Отзывы'] }],
    forecast: { isEstimate: true, text: 'Больше заявок с первого экрана.', range: 'умеренный рост заявок' }
  }
}

module.exports = { sampleRaw, issue, short }
