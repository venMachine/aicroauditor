// Кредиты, повторы и восстановление аудитов на настоящей MongoDB в памяти (набор реплик — нужен для транзакций).
// Внешних запросов нет: браузер, PageSpeed, проверка безопасности и ИИ подменены.
const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const jwt = require('jsonwebtoken')
const { MongoMemoryReplSet } = require('mongodb-memory-server-core')

process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123'
process.env.FRONTEND_URL = 'http://localhost:5173'
process.env.AUDIT_MODEL_MAIN = 'm-main'
process.env.AUDIT_MODEL_FALLBACK = 'm-fb'
delete process.env.AUDIT_MODEL_FREE
delete process.env.GOOGLE_CLIENT_ID

const User = require('../models/User')
const Audit = require('../models/Audit')
const { startAudit, failAndRefund } = require('../services/credits')
const runner = require('../services/auditRunner')
const crawler = require('../services/crawlerService')
const { generateReport } = require('../services/aiService')
const { assertPublicHost } = require('../utils/urlGuard')

let rs
test.before(async () => {
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } })
  await mongoose.connect(rs.getUri('credits_test'))
  await Promise.all([User.createCollection(), Audit.createCollection()])
})
test.after(async () => {
  await mongoose.disconnect()
  await rs.stop()
})
test.beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Audit.deleteMany({})])
  stubDeps()
})

let seq = 0
const makeUser = (credits, freeCreditsLeft = 0) => User.create({ email: `u${++seq}@test.local`, credits, freeCreditsLeft })
const { sampleRaw } = require('./sampleReport')

// Подмены по умолчанию: всё успешно, паузы мгновенные и записываются
let calls
function stubDeps({ ai = [], crawl = [] } = {}) {
  calls = { ai: [], crawl: 0, sleeps: [], messages: [] }
  Object.assign(runner.deps, {
    assertSafeUrl: async () => {},
    getPageSpeedMetrics: async (url, strategy) => ({ performance: strategy === 'mobile' ? 40 : 80 }),
    runSecurityAudit: async () => ({ summary: { overallScore: 63 } }),
    buildMessages: () => [{ role: 'user', content: 'x' }],
    sleep: async ms => { calls.sleeps.push(ms) },
    captureAndExtract: async () => {
      const r = crawl[calls.crawl++]
      if (r instanceof Error) throw r
      return { textData: {} }
    },
    generateReport: async (cfg, messages, client, signal, validate) => {
      calls.ai.push(cfg.model)
      calls.messages.push(messages)
      const r = ai[calls.ai.length - 1]
      if (r instanceof Error) throw r
      // Ответ модели с «выдуманным» блоком безопасности — он не должен попасть в отчёт
      return { report: validate({ ...sampleRaw(), security_audit: { summary: { overallScore: 99 } } }), usage: { role: cfg.role, model: cfg.model } }
    }
  })
}
const coded = (code, msg = code, extra = {}) => Object.assign(new Error(msg), { code, usage: { model: '?' } }, extra)

// ===== Списание =====

test('два запуска при одном кредите: проходит только один', async () => {
  const u = await makeUser(1)
  const results = await Promise.all([1, 2, 3].map(() => startAudit({ userId: u._id, url: 'https://a.test/', language: 'ru' })))
  assert.equal(results.filter(Boolean).length, 1)
  assert.equal((await User.findById(u._id)).credits, 0)
  assert.equal(await Audit.countDocuments(), 1)
})

test('списание и создание аудита — одна транзакция: аудит не создался, кредит не списан', async () => {
  const u = await makeUser(2)
  await assert.rejects(startAudit({ userId: u._id, url: undefined, language: 'ru' })) // url обязателен — ошибка внутри транзакции
  assert.equal((await User.findById(u._id)).credits, 2)
  assert.equal(await Audit.countDocuments(), 0)
})

test('бесплатный кредит тратится первым и при ошибке возвращается как бесплатный', async () => {
  const u = await makeUser(3, 1)
  const { audit, tier } = await startAudit({ userId: u._id, url: 'https://a.test/', language: 'ru' })
  assert.equal(tier, 'free')
  assert.deepEqual(await credits(u), { credits: 2, free: 0 })
  await failAndRefund(audit._id, 'ai_failed')
  assert.deepEqual(await credits(u), { credits: 3, free: 1 })
})

test('возврат идемпотентный: 5 одновременных вызовов возвращают кредит один раз', async () => {
  const u = await makeUser(1)
  const { audit } = await startAudit({ userId: u._id, url: 'https://a.test/', language: 'ru' })
  const done = await Promise.all([1, 2, 3, 4, 5].map(() => failAndRefund(audit._id, 'timeout')))
  assert.equal(done.filter(Boolean).length, 1)
  assert.equal((await User.findById(u._id)).credits, 1)
  const a = await Audit.findById(audit._id)
  assert.equal(a.status, 'failed')
  assert.equal(a.creditRefunded, true)
})

async function credits(u) {
  const x = await User.findById(u._id)
  return { credits: x.credits, free: x.freeCreditsLeft }
}

async function newAudit(credit = 1) {
  const u = await makeUser(credit)
  const { audit } = await startAudit({ userId: u._id, url: 'https://a.test/', language: 'ru' })
  return { u, audit }
}

// ===== Повторы ИИ =====

test('ИИ: основная, пауза 30 с, основная, пауза 90 с, запасная — не больше 3 вызовов, затем failed и возврат', async () => {
  stubDeps({ ai: [coded('ai_failed'), coded('ai_invalid'), coded('ai_failed'), coded('ai_failed')] })
  const { u, audit } = await newAudit()
  await runner.runAuditJob(audit._id)
  assert.deepEqual(calls.ai, ['m-main', 'm-main', 'm-fb'])
  assert.deepEqual(calls.sleeps, [30000, 90000])
  const a = await Audit.findById(audit._id)
  assert.equal(a.status, 'failed')
  assert.equal(a.errorCode, 'ai_failed')
  assert.equal(a.aiAttempts.length, 3)
  assert.equal((await User.findById(u._id)).credits, 1)
})

test('невалидный JSON — одна попытка из трёх, следующая попытка даёт отчёт', async () => {
  stubDeps({ ai: [coded('ai_invalid')] })
  const { audit } = await newAudit()
  await runner.runAuditJob(audit._id)
  const a = await Audit.findById(audit._id)
  assert.equal(a.status, 'done')
  assert.deepEqual(a.aiAttempts.map(x => x.ok), [false, true])
  assert.equal(a.model, 'm-main')
})

test('оценка безопасности берётся только из серверной проверки; без неё блок ИИ убирается', async () => {
  const { audit } = await newAudit()
  await runner.runAuditJob(audit._id)
  assert.equal((await Audit.findById(audit._id)).fullReport.security_audit.summary.overallScore, 63)

  stubDeps()
  runner.deps.runSecurityAudit = async () => { throw new Error('tls') }
  const second = await newAudit()
  await runner.runAuditJob(second.audit._id)
  assert.equal((await Audit.findById(second.audit._id)).fullReport.security_audit, undefined)
})

// ===== Отмена запроса =====

function hangingClient() {
  const client = { signal: null }
  client.chat = { completions: { create: (body, opts) => new Promise((_, reject) => {
    client.signal = opts.signal
    opts.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
  }) } }
  return client
}

test('таймаут вызова ИИ отменяет запрос через AbortController', async () => {
  const client = hangingClient()
  await assert.rejects(generateReport({ role: 'main', model: 'm', maxTokens: 10, timeoutMs: 30 }, [], client), err => {
    assert.equal(err.code, 'ai_failed')
    assert.equal(err.usage.timedOut, true)
    return true
  })
  assert.equal(client.signal.aborted, true)
})

test('таймаут аудита отменяет текущий запрос к ИИ', async () => {
  const client = hangingClient()
  const job = new AbortController()
  const p = generateReport({ role: 'main', model: 'm', maxTokens: 10, timeoutMs: 60000 }, [], client, job.signal)
  setTimeout(() => job.abort(), 20)
  await assert.rejects(p, { code: 'timeout' })
  assert.equal(client.signal.aborted, true)
})

test('невалидный JSON: один вызов модели, без внутреннего повтора', async () => {
  let n = 0
  const client = { chat: { completions: { create: async () => { n++; return { choices: [{ message: { content: 'не json' } }], usage: {} } } } } }
  await assert.rejects(generateReport({ role: 'main', model: 'm', maxTokens: 10 }, [], client), { code: 'ai_invalid' })
  assert.equal(n, 1)
})

// ===== Браузер и недоступный сайт =====

test('сбой запуска браузера — код crawler_failed', async () => {
  const launch = crawler.deps.launch
  crawler.deps.launch = async () => { throw new Error('Failed to launch the browser process') }
  try {
    await assert.rejects(crawler.captureAndExtract('https://a.test/'), { code: 'crawler_failed' })
  } finally {
    crawler.deps.launch = launch
  }
})

test('crawler_failed повторяется, затем аудит проходит', async () => {
  stubDeps({ crawl: [coded('crawler_failed')] })
  const { audit } = await newAudit()
  await runner.runAuditJob(audit._id)
  assert.equal(calls.crawl, 2)
  assert.equal((await Audit.findById(audit._id)).status, 'done')
})

test('сайт недоступен (4xx/5xx, DNS) — сразу failed и возврат, без повторов и без ИИ', async () => {
  stubDeps({ crawl: [coded('site_unreachable', 'Сайт ответил кодом 503')] })
  const { u, audit } = await newAudit()
  await runner.runAuditJob(audit._id)
  assert.equal(calls.crawl, 1)
  assert.equal(calls.ai.length, 0)
  const a = await Audit.findById(audit._id)
  assert.equal(a.errorCode, 'site_unreachable')
  assert.equal((await User.findById(u._id)).credits, 1)

  stubDeps()
  runner.deps.assertSafeUrl = async () => { throw Object.assign(new Error('dns'), { code: 'unresolvable_url' }) }
  const second = await newAudit()
  await runner.runAuditJob(second.audit._id)
  assert.equal((await Audit.findById(second.audit._id)).errorCode, 'site_unreachable')
  assert.equal(calls.crawl, 0)
})

test('DNS не отвечает 5 с — адрес считается неразрешимым', async () => {
  const never = () => new Promise(() => {})
  const started = Date.now()
  await assert.rejects(assertPublicHost('slow-dns.test', never, 50), { code: 'unresolvable_url' })
  assert.ok(Date.now() - started < 1000)
})

// ===== Метка «жив» и восстановление =====

test('после перезапуска: аудит со старой меткой и оставшимися попытками продолжается с того же места', async () => {
  stubDeps({ ai: [coded('ai_failed')] })
  const { audit } = await newAudit()
  // До «падения» сервера была сделана одна попытка
  await Audit.updateOne({ _id: audit._id }, { $set: { heartbeatAt: new Date(Date.now() - 10 * 60 * 1000), aiAttempts: [{ model: 'm-main', ok: false }] } })
  const r = await runner.recoverStuckAudits()
  assert.equal(r.resumed, 1)
  await waitFor(async () => (await Audit.findById(audit._id)).status !== 'processing')
  const a = await Audit.findById(audit._id)
  // Осталось 2 попытки: вторая (основная, после паузы 30 с) не удалась, третья — запасная
  assert.deepEqual(calls.ai, ['m-main', 'm-fb'])
  assert.equal(a.status, 'done')
  assert.equal(a.aiAttempts.length, 3)
})

test('после перезапуска: попытки исчерпаны — failed и возврат; свежая метка не трогается', async () => {
  const { u, audit } = await newAudit(2)
  const old = new Date(Date.now() - 10 * 60 * 1000)
  await Audit.updateOne({ _id: audit._id }, { $set: { heartbeatAt: old, aiAttempts: [{}, {}, {}] } })
  const fresh = (await startAudit({ userId: u._id, url: 'https://b.test/', language: 'ru' })).audit
  const r = await runner.recoverStuckAudits()
  assert.deepEqual(r, { resumed: 0, failed: 1 })
  assert.equal((await Audit.findById(audit._id)).status, 'failed')
  assert.equal((await Audit.findById(fresh._id)).status, 'processing')
  assert.equal((await User.findById(u._id)).credits, 1)
})

async function waitFor(fn, ms = 5000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (await fn()) return
    await new Promise(r => setTimeout(r, 20))
  }
  throw new Error('waitFor: не дождались')
}

// ===== Кнопка «Повторить» =====

test('«Повторить» у failed-аудита: новый запуск списывает вернувшийся кредит; без кредитов — 403', async () => {
  const { createApp } = require('../server')
  const server = createApp().listen(0)
  await new Promise(r => server.once('listening', r))
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    stubDeps({ crawl: [coded('site_unreachable'), coded('site_unreachable')] })
    const u = await makeUser(1)
    const headers = { Authorization: `Bearer ${jwt.sign({ userId: String(u._id) }, process.env.JWT_SECRET)}`, 'Content-Type': 'application/json' }
    // IP-адрес вместо домена: маршрут проверяет адрес без DNS
    const { audit } = await startAudit({ userId: u._id, url: 'https://93.184.215.14/', language: 'ru' })
    await runner.runAuditJob(audit._id)
    assert.equal((await User.findById(u._id)).credits, 1)

    const res = await fetch(`${base}/api/audit/${audit._id}/retry`, { method: 'POST', headers })
    assert.equal(res.status, 202)
    const body = await res.json()
    assert.equal(body.credits, 0)
    assert.equal(String((await Audit.findById(body._id)).retryOf), String(audit._id))
    await waitFor(async () => (await Audit.findById(body._id)).status === 'failed')

    await User.updateOne({ _id: u._id }, { $set: { credits: 0 } })
    const again = await fetch(`${base}/api/audit/${audit._id}/retry`, { method: 'POST', headers })
    assert.equal(again.status, 403)
    assert.equal((await again.json()).code, 'no_credits')
  } finally {
    server.close()
  }
})

// ===== Новый формат отчёта =====

test('отчёт сохраняется в формате страницы и PDF; скорость — из PageSpeed, общая оценка — по весам', async () => {
  const { audit } = await newAudit()
  await runner.runAuditJob(audit._id)
  const a = await Audit.findById(audit._id)
  const r = a.fullReport
  assert.equal(r.schemaVersion, 2)
  assert.equal(r.scores.speed, 80) // замер PageSpeed (десктоп), а не 12 из ответа модели
  assert.equal(r.scores.conversion, 60)
  // (60*.35 + 70*.25 + 80*.2 + 80*.15) / .95 = 66.5 / .95 = 70
  assert.equal(a.score, 70)
  assert.equal(r.executive_summary.top_5_critical_issues.length, 5)
  assert.equal(r.executive_summary.top_5_critical_issues[0].priority, 'Срочно')
  assert.equal(r.executive_summary.top_5_critical_issues[0].evidence, 'firstScreen.hasCta = false')
  assert.equal(r.seo_audit.score, 80)
  assert.equal(r.forecast.isEstimate, true)
  assert.equal(a.metricsMobile.performance, 40)
})

test('цифры без источника: повтор с припиской «убери цифры», это одна из трёх попыток', async () => {
  stubDeps({ ai: [coded('ai_invalid', 'stats', { retryHint: 'no_stats' })] })
  const { audit } = await newAudit()
  await runner.runAuditJob(audit._id)
  assert.equal(calls.ai.length, 2)
  assert.equal(calls.messages[0].length, 1)
  assert.match(calls.messages[1].at(-1).content, /Убери цифры без источника/)
  assert.equal((await Audit.findById(audit._id)).status, 'done')
})

// ===== Подоценки: один источник для страницы и PDF =====

test('подоценки в API (/:id и /shared/:token) совпадают с подоценками PDF; конверсия — из нового отчёта', async () => {
  const { createApp } = require('../server')
  const { subscores } = require('../services/pdfService')
  const server = createApp().listen(0)
  await new Promise(r => server.once('listening', r))
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    const { audit } = await newAudit()
    await runner.runAuditJob(audit._id)
    await Audit.updateOne({ _id: audit._id }, { $set: { shareToken: 'Abcdefghijklmnopqrstuv' } })
    const doc = await Audit.findById(audit._id)
    const headers = { Authorization: `Bearer ${jwt.sign({ userId: String(doc.userId) }, process.env.JWT_SECRET)}` }

    const own = await (await fetch(`${base}/api/audit/${audit._id}`, { headers })).json()
    const shared = await (await fetch(`${base}/api/audit/shared/Abcdefghijklmnopqrstuv`)).json()
    const pdf = subscores(doc)
    assert.deepEqual(own.subscores, pdf)
    assert.deepEqual(shared.subscores, pdf)
    assert.deepEqual(pdf.map(s => s.key), ['conversion', 'ux', 'seo', 'speed', 'security'])
    assert.equal(pdf.find(s => s.key === 'security').value, 63) // серверная проверка, а не 99 из ответа модели
    assert.equal(pdf.find(s => s.key === 'conversion').value, 60)
  } finally {
    server.close()
  }
})

test('ссылка «Поделиться» строится от PUBLIC_URL, а не от FRONTEND_URL', async () => {
  const { createApp } = require('../server')
  const server = createApp().listen(0)
  await new Promise(r => server.once('listening', r))
  const base = `http://127.0.0.1:${server.address().port}`
  process.env.PUBLIC_URL = 'https://aicroauditor.com/'
  try {
    const { audit } = await newAudit()
    await runner.runAuditJob(audit._id)
    const headers = { Authorization: `Bearer ${jwt.sign({ userId: String(audit.userId) }, process.env.JWT_SECRET)}` }
    const body = await (await fetch(`${base}/api/audit/${audit._id}/share`, { method: 'POST', headers })).json()
    assert.match(body.url, /^https:\/\/aicroauditor\.com\/r\/[A-Za-z0-9_-]{22}$/)
  } finally {
    delete process.env.PUBLIC_URL
    server.close()
  }
})
