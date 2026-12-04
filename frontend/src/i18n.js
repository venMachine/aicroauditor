import { createI18n } from 'vue-i18n'
import ru from './locales/ru.json'
import en from './locales/en.json'

// localStorage нет при серверном рендере и может быть недоступен в приватном режиме
let savedLang = 'ru'
try { savedLang = localStorage.getItem('lang') || 'ru' } catch { /* по умолчанию ru */ }

const i18n = createI18n({
  legacy: false,
  locale: savedLang,
  fallbackLocale: 'ru',
  // Русское множественное число: «{n} кредитов | {n} кредит | {n} кредита | {n} кредитов» (0 | 1 | 2–4 | 5+)
  pluralRules: {
    ru(choice, choicesLength) {
      if (choice === 0) return 0
      const teen = choice % 100 > 10 && choice % 100 < 20
      const last = choice % 10
      if (choicesLength < 4) return !teen && last === 1 ? 0 : !teen && last >= 2 && last <= 4 ? 1 : 2
      if (!teen && last === 1) return 1
      if (!teen && last >= 2 && last <= 4) return 2
      return 3
    }
  },
  messages: { ru, en }
})

export default i18n
