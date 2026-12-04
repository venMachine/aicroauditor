// Единый вид метрик скорости в PDF (та же логика — во frontend/src/utils/metricFormat.js).
// Значения в базе — строки из разных источников («0.3 s» от Lighthouse, «1 мс», «2,1 с»), поэтому
// сначала разбираем в миллисекунды, потом выводим: LCP и FCP — в секундах, INP и TTFB — в миллисекундах.
const SECONDS = new Set(['lcp', 'fcp'])
const MILLIS = new Set(['inp', 'ttfb'])
const SCORES = new Set(['performance', 'accessibility', 'bestPractices', 'seo'])

function toMs(v) {
  if (v == null || v === '') return null
  if (typeof v === 'number') return v
  const s = String(v).replace(',', '.').replace(/[\s ]/g, '')
  const n = parseFloat(s)
  if (!Number.isFinite(n)) return null
  if (/мс|ms/i.test(s)) return n
  if (/с|s|сек/i.test(s)) return n * 1000
  return n
}

const num = (n, digits, lang) => {
  const k = 10 ** digits
  const s = (Math.round((n + Number.EPSILON) * k) / k).toFixed(digits) // 0.85 → 0.9, а не 0.8
  return lang === 'en' ? s : s.replace('.', ',')
}

function formatMetric(key, raw, lang = 'ru') {
  if (raw == null || raw === '' || raw === 'нет данных') return null
  if (SCORES.has(key)) return Number.isFinite(Number(raw)) ? `${Number(raw)}/100` : null
  if (key === 'cls') {
    const n = parseFloat(String(raw).replace(',', '.'))
    return Number.isFinite(n) ? num(n, n === 0 ? 0 : n < 0.01 ? 3 : 2, lang) : null
  }
  const ms = toMs(raw)
  if (ms == null) return null
  if (SECONDS.has(key)) return `${num(ms / 1000, 1, lang)} ${lang === 'en' ? 's' : 'с'}`
  if (MILLIS.has(key)) return `${Math.round(ms).toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU')} ${lang === 'en' ? 'ms' : 'мс'}`
  return String(raw)
}

const NAMES = {
  ru: {
    performance: 'Производительность', accessibility: 'Доступность', bestPractices: 'Рекомендации', seo: 'SEO',
    lcp: 'Загрузка основного контента (LCP)', cls: 'Сдвиг макета (CLS)', inp: 'Отклик на действия (INP)', fcp: 'Первая отрисовка (FCP)',
    ttfbField: 'Время до первого байта (TTFB)', ttfbLab: 'Ответ сервера, без сетевой задержки'
  },
  en: {
    performance: 'Performance', accessibility: 'Accessibility', bestPractices: 'Best practices', seo: 'SEO',
    lcp: 'Largest Contentful Paint (LCP)', cls: 'Cumulative Layout Shift (CLS)', inp: 'Interaction to Next Paint (INP)', fcp: 'First Contentful Paint (FCP)',
    ttfbField: 'Time to First Byte (TTFB)', ttfbLab: 'Server response, without network latency'
  }
}

// TTFB: настоящий (field, CrUX) или лабораторный ответ сервера (lab или старый аудит без источника)
function metricName(key, lang = 'ru', ttfbSource = null) {
  const n = NAMES[lang] || NAMES.ru
  if (key === 'ttfb') return ttfbSource === 'field' ? n.ttfbField : n.ttfbLab
  return n[key] || key
}

const METRIC_KEYS = ['performance', 'accessibility', 'bestPractices', 'seo', 'lcp', 'cls', 'inp', 'ttfb', 'fcp']

module.exports = { toMs, formatMetric, metricName, METRIC_KEYS }
