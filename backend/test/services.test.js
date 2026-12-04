const test = require('node:test')
const assert = require('node:assert/strict')
const { PassThrough } = require('stream')
const { checkPage } = require('../services/securityService')
const { buildAuditPdf } = require('../services/pdfService')

const t = {
  inlineScripts: n => `inline ${n}`, inlineNone: 'none', sqlNotChecked: 'n/a',
  headerMissing: h => `missing ${h}`, headersOk: 'ok',
  cookieSecure: 'secure', cookieHttpOnly: 'httponly', cookieSameSite: 'samesite', cookiesOk: 'cookies ok', noCookies: 'no cookies',
  headers: {
    'content-security-policy': '', 'x-frame-options': '', 'x-content-type-options': '', 'referrer-policy': '', 'strict-transport-security': ''
  }
}

test('checkPage: все заголовки на месте — 100 баллов, inline-скрипты не снижают оценку', () => {
  const res = checkPage({
    data: '<script>var a=1</script><script src="/x.js"></script><button onclick="go()">x</button>',
    headers: {
      'content-security-policy': "default-src 'self'", 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer', 'strict-transport-security': 'max-age=1',
      'set-cookie': ['a=1; Secure; HttpOnly; SameSite=Lax']
    },
    finalUrl: 'https://example.com/'
  }, 'https://example.com/', t)
  assert.equal(res.headersScore, 100)
  assert.equal(res.cookiesScore, 100)
  assert.equal(res.inlineTotal, 2)
})

test('checkPage: без заголовков оценка падает, HSTS не требуется для http', () => {
  const res = checkPage({ data: '', headers: {}, finalUrl: 'http://example.com/' }, 'http://example.com/', t)
  assert.equal(res.vulnerabilities.headers.issues.length, 4)
  assert.equal(res.headersScore, 20)
})

test('checkPage: полный список проверенных заголовков с отметкой есть/нет', () => {
  const res = checkPage({ data: '', headers: { 'x-content-type-options': 'nosniff', 'content-security-policy': "frame-ancestors 'self'" }, finalUrl: 'https://example.com/' }, 'https://example.com/', t)
  const byName = Object.fromEntries(res.vulnerabilities.headers.checked.map(h => [h.name, h.present]))
  assert.deepEqual(byName, {
    'content-security-policy': true,
    'x-frame-options': true, // заменяется frame-ancestors в CSP
    'x-content-type-options': true,
    'referrer-policy': false,
    'strict-transport-security': false
  })
})

test('PDF строится с кириллицей и без ошибок', async () => {
  const audit = {
    _id: 'abc', url: 'https://пример.рф', score: 64, createdAt: new Date(), language: 'ru',
    metrics: { performance: 80, accessibility: null, lcp: '2.1 с' },
    fullReport: {
      score: 64,
      executive_summary: {
        overall_assessment: 'Сайт работает, но конверсию снижают слабые призывы к действию.',
        top_5_critical_issues: [{ issue: 'Нет CTA на первом экране', priority: 'Critical', explanation: 'Пояснение', recommendation: 'Добавить кнопку' }]
      },
      seo_audit: { status: 'Хорошо', score: 70, issues: [] },
      security_audit: { summary: { overallScore: 80, status: 'Хорошо', recommendations: ['Включить HSTS'] }, ssl: { details: ['ok'] } },
      forecast: { traffic_growth: '+10%', conversion_growth: '+5%', timeline: '3 месяца' }
    }
  }
  const stream = new PassThrough()
  const chunks = []
  stream.on('data', c => chunks.push(c))
  const done = new Promise(resolve => stream.on('end', resolve))
  buildAuditPdf(audit, 'ru', stream)
  await done
  const pdf = Buffer.concat(chunks)
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF')
  assert.ok(pdf.length > 10000)
  assert.ok(pdf.includes('Unbounded') && pdf.includes('GolosText'), 'фирменные шрифты встроены')
})

test('PDF: обложка с подоценками строится и при отсутствии части данных', async () => {
  const { subscores } = require('../services/pdfService')
  const audit = { _id: 'x', url: 'https://example.com/', score: 72, createdAt: new Date(), language: 'ru', metrics: { performance: 81 }, fullReport: { score: 72, seo_audit: { score: 70, issues: [] } } }
  assert.deepEqual(subscores(audit).map(s => [s.key, s.value]), [['ux', null], ['seo', 70], ['speed', 81], ['security', null]])
  const stream = new PassThrough()
  const chunks = []
  stream.on('data', c => chunks.push(c))
  const done = new Promise(r => stream.on('end', r))
  buildAuditPdf(audit, 'en', stream)
  await done
  assert.equal(Buffer.concat(chunks).subarray(0, 4).toString(), '%PDF')
})

test('PDF: приоритет «urgent» (критичные проблемы безопасности) — «Срочно», как на сайте', () => {
  const { priorityKey } = require('../services/pdfService')
  assert.equal(priorityKey('urgent'), 'urgent')
  assert.equal(priorityKey('critical'), 'urgent')
  assert.equal(priorityKey('Срочно'), 'urgent')
  assert.equal(priorityKey('important'), 'important')
  assert.equal(priorityKey('Important'), 'important')
  assert.equal(priorityKey('Совет'), 'advice')
})

test('Метрики: единый формат и подписи, TTFB подписан по источнику', () => {
  const { formatMetric, metricName } = require('../utils/metricFormat')
  assert.equal(formatMetric('lcp', '0.3 s'), '0,3 с')
  assert.equal(formatMetric('fcp', '2,1 с'), '2,1 с')
  assert.equal(formatMetric('lcp', '850 мс'), '0,9 с')
  assert.equal(formatMetric('ttfb', '1 мс'), '1 мс')
  assert.equal(formatMetric('inp', '0.12 s'), '120 мс')
  assert.equal(formatMetric('lcp', '0.3 s', 'en'), '0.3 s')
  assert.equal(formatMetric('cls', '0.034'), '0,03')
  assert.equal(formatMetric('performance', 97), '97/100')
  assert.equal(formatMetric('inp', null), null)
  assert.equal(metricName('ttfb', 'ru', 'field'), 'Время до первого байта (TTFB)')
  assert.equal(metricName('ttfb', 'ru', 'lab'), 'Ответ сервера, без сетевой задержки')
  assert.equal(metricName('ttfb', 'ru', null), 'Ответ сервера, без сетевой задержки')
})

test('Заголовки безопасности: старые аудиты восстанавливаются из перечня отсутствующих', () => {
  const { headerRows } = require('../utils/securityHeaders')
  const old = { vulnerabilities: { headers: { issues: ['Нет заголовка content-security-policy (защита от внедрения скриптов)', 'Нет заголовка referrer-policy (контроль передачи Referer)'] } } }
  const rows = headerRows(old, 'https://a.ru/')
  assert.deepEqual(rows.map(r => [r.name, r.present]), [
    ['strict-transport-security', true], ['content-security-policy', false], ['x-frame-options', true], ['x-content-type-options', true], ['referrer-policy', false]
  ])
  assert.equal(headerRows(old, 'http://a.ru/').some(r => r.name === 'strict-transport-security'), false)
})
