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
  messages: { ru, en }
})

export default i18n
