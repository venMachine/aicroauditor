// Метрики PageSpeed Insights (Lighthouse) + CrUX.
// Если данные получить не удалось — возвращаем null, а не выдуманные значения.
const axios = require('axios')
const logger = require('../utils/logger')

const EMPTY = {
  performance: null, accessibility: null, bestPractices: null, seo: null,
  lcp: null, cls: null, ttfb: null, ttfbSource: null, inp: null, fcp: null
}

const fmtMs = v => (v < 1000 ? `${Math.round(v)} мс` : `${(v / 1000).toFixed(1)} с`)

function auditValue(audits, id) {
  const a = audits[id]
  if (!a) return null
  if (a.displayValue) return String(a.displayValue).replace(/ /g, ' ')
  if (typeof a.numericValue === 'number') {
    return id === 'cumulative-layout-shift' ? a.numericValue.toFixed(3) : fmtMs(a.numericValue)
  }
  return null
}

const categoryScore = c => (typeof c?.score === 'number' ? Math.round(c.score * 100) : null)

async function getCrUXMetrics(url, apiKey) {
  const query = formFactor => axios.post(
    `https://chromeuxreport.googleapis.com/v1/records:queryRecord?key=${apiKey}`,
    {
      origin: new URL(url).origin,
      metrics: ['interaction_to_next_paint', 'experimental_time_to_first_byte'],
      formFactor
    },
    { timeout: 10000 }
  )

  for (const formFactor of ['PHONE', 'DESKTOP']) {
    try {
      const { data } = await query(formFactor)
      const m = data?.record?.metrics || {}
      const ttfb = m.experimental_time_to_first_byte?.percentiles?.p75
      const inp = m.interaction_to_next_paint?.percentiles?.p75
      if (ttfb != null || inp != null) {
        return { ttfb: ttfb != null ? fmtMs(Number(ttfb)) : null, inp: inp != null ? fmtMs(Number(inp)) : null }
      }
    } catch (error) {
      // 404 — у сайта нет данных CrUX (мало трафика), это нормально
      if (error.response?.status !== 404) logger.warn('CrUX недоступен:', error.response?.status || error.message)
      if (error.response?.status === 404) break
    }
  }
  return { ttfb: null, inp: null }
}

async function getPageSpeedMetrics(url, strategy = 'desktop') {
  const apiKey = process.env.GOOGLE_PAGESPEED_API_KEY
  if (!apiKey) {
    logger.warn('GOOGLE_PAGESPEED_API_KEY не задан — метрики PageSpeed недоступны')
    return { ...EMPTY }
  }

  try {
    const params = new URLSearchParams({ url, key: apiKey, strategy: strategy === 'mobile' ? 'mobile' : 'desktop' })
    for (const c of ['performance', 'accessibility', 'best-practices', 'seo']) params.append('category', c)

    const { data } = await axios.get(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${params}`, {
      timeout: 120000
    })
    const lighthouse = data?.lighthouseResult
    if (!lighthouse) throw new Error('Нет данных Lighthouse')

    const categories = lighthouse.categories || {}
    const audits = lighthouse.audits || {}

    const metrics = {
      performance: categoryScore(categories.performance),
      accessibility: categoryScore(categories.accessibility),
      bestPractices: categoryScore(categories['best-practices']),
      seo: categoryScore(categories.seo),
      lcp: auditValue(audits, 'largest-contentful-paint'),
      cls: auditValue(audits, 'cumulative-layout-shift'),
      // Lighthouse server-response-time — ответ сервера БЕЗ сетевой задержки (для статики бывает 1 мс)
      ttfb: typeof audits['server-response-time']?.numericValue === 'number'
        ? fmtMs(audits['server-response-time'].numericValue)
        : null,
      ttfbSource: null,
      inp: null,
      fcp: auditValue(audits, 'first-contentful-paint')
    }

    // INP и TTFB — реальные данные пользователей из CrUX. Настоящий TTFB (с сетью) важнее
    // лабораторного ответа сервера; откуда взято значение — в ttfbSource (field | lab)
    const crux = await getCrUXMetrics(url, apiKey)
    if (crux.ttfb) { metrics.ttfb = crux.ttfb; metrics.ttfbSource = 'field' } else if (metrics.ttfb) metrics.ttfbSource = 'lab'
    metrics.inp = crux.inp

    return metrics
  } catch (error) {
    logger.warn('PageSpeed недоступен:', error.response?.status || error.message)
    return { ...EMPTY }
  }
}

module.exports = { getPageSpeedMetrics }
