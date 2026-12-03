// Фоновое выполнение аудита.
// Кредит списывается при создании аудита (services/credits.js, транзакция), при ошибке возвращается ровно один раз.
//
// Попытки:
//   браузер (crawler_failed) — до CRAWL_TRIES раз с паузой; сайт недоступен (site_unreachable) — сразу failed;
//   ИИ — не больше 3 вызовов на аудит: основная, пауза 30 с, основная, пауза 90 с, запасная.
//   Каждая попытка ИИ сразу пишется в Audit.aiAttempts — после перезапуска сервера видно, сколько осталось.
// Метка «жив» (heartbeatAt) обновляется каждые 30 с. При старте сервера и раз в 5 минут аудиты со старой меткой
// подхватываются заново, если остались попытки ИИ, иначе — failed и возврат кредита.
const Audit = require('../models/Audit')
const { captureAndExtract } = require('./crawlerService')
const { getPageSpeedMetrics } = require('./metricsService')
const { generateReport, buildMessages } = require('./aiService')
const { runSecurityAudit } = require('./securityService')
const { NO_STATS_HINT } = require('./auditPrompt')
const { validateAuditJson, toStoredReport } = require('../utils/reportCheck')
const { failAndRefund } = require('./credits')
const { attemptPlan, MAX_AI_CALLS, RETRY_PAUSES_MS } = require('../config/ai')
const { assertSafeUrl } = require('../utils/urlGuard')
const { intEnv } = require('../config/env')
const logger = require('../utils/logger')

// Сайт ~2 мин + Sonnet 300 с + пауза 30 с + Sonnet 300 с + пауза 90 с + запасная 180 с ≈ 17 мин, плюс запас
const JOB_TIMEOUT_MS = intEnv('AUDIT_JOB_TIMEOUT_MS', 20 * 60 * 1000)
const HEARTBEAT_MS = 30 * 1000
const STALE_MS = 2 * 60 * 1000 // метка старше 2 минут — процесс, который вёл аудит, умер
const CRAWL_TRIES = 2
const CRAWL_PAUSE_MS = 10 * 1000
const MAX_RESUMES = 2

// Аудиты, которые выполняет этот процесс: id → AbortController
const running = new Map()

function abortableSleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (!ms) return resolve()
    if (signal?.aborted) return reject(timeoutError())
    const t = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve() }, ms)
    const onAbort = () => { clearTimeout(t); reject(timeoutError()) }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function timeoutError() {
  const err = new Error('Audit timed out')
  err.code = 'timeout'
  return err
}

// Зависимости подменяются в тестах
const deps = {
  captureAndExtract, getPageSpeedMetrics, runSecurityAudit, generateReport, buildMessages, assertSafeUrl,
  sleep: abortableSleep
}

async function failAudit(auditId, errorCode, extra = {}) {
  const audit = await failAndRefund(auditId, errorCode, extra)
  if (audit) logger.warn(`Аудит ${auditId} завершился ошибкой (${errorCode}), кредит возвращён`)
  return audit
}

async function crawlWithRetry(url, signal) {
  for (let i = 1; ; i++) {
    try {
      return await deps.captureAndExtract(url)
    } catch (error) {
      if (error.code !== 'crawler_failed' || i >= CRAWL_TRIES || signal.aborted) throw error
      logger.warn(`Сбой браузера (${url}), попытка ${i}/${CRAWL_TRIES}: ${error.message}`)
      await deps.sleep(CRAWL_PAUSE_MS, signal)
    }
  }
}

async function executeAudit(audit, signal) {
  const { url, language } = audit
  const started = Date.now()

  // Хост мог перестать резолвиться с момента запуска (DNS, таймаут 5 с) — сразу failed, без повторов
  try {
    await deps.assertSafeUrl(url)
  } catch (error) {
    const err = new Error(`Сайт недоступен: ${error.code || error.message}`)
    err.code = 'site_unreachable'
    throw err
  }

  // Сайт, метрики и безопасность собираем параллельно
  // PageSpeed: десктоп (показывается в отчёте) и телефон (уходит в промпт)
  const [crawl, metrics, metricsMobile, security] = await Promise.all([
    crawlWithRetry(url, signal),
    deps.getPageSpeedMetrics(url, 'desktop'),
    deps.getPageSpeedMetrics(url, 'mobile'),
    deps.runSecurityAudit(url, language).catch(e => {
      logger.warn('Проверка безопасности не удалась:', e.message)
      return null
    })
  ])
  if (signal.aborted) throw timeoutError()

  const plan = attemptPlan(audit.tier)
  if (!plan.length) {
    const err = new Error('Не настроена модель ИИ (AUDIT_MODEL_MAIN)')
    err.code = 'ai_failed'
    throw err
  }
  const messages = deps.buildMessages(url, crawl.textData, { desktop: metrics, mobile: metricsMobile }, language)
  // Оценка скорости в отчёте — только из замера PageSpeed (та же, что показывается в блоке «Скорость»)
  const validate = raw => validateAuditJson(raw, { speedScore: metrics?.performance ?? null })
  let lastError
  // Попытки, сделанные до перезапуска сервера, уже записаны в базе и засчитываются
  for (let i = audit.aiAttempts.length; i < MAX_AI_CALLS; i++) {
    const cfg = plan[i]
    if (i > 0) await deps.sleep(RETRY_PAUSES_MS[i], signal)
    try {
      // Прошлый ответ отклонён за цифры без источника — повтор с припиской
      const msgs = lastError?.retryHint === 'no_stats' ? [...messages, { role: 'user', content: NO_STATS_HINT }] : messages
      const { report: checked, usage } = await deps.generateReport(cfg, msgs, undefined, signal, validate)
      const report = toStoredReport(checked, language)
      if (security) report.security_audit = security
      else delete report.security_audit // оценку безопасности даёт только серверная проверка
      const updated = await Audit.findOneAndUpdate(
        { _id: audit._id, status: 'processing' },
        {
          $set: { status: 'done', score: report.score, metrics, metricsMobile, fullReport: report, model: cfg.model, finishedAt: new Date() },
          $push: { aiAttempts: { ...usage, ok: true } }
        },
        { new: true }
      )
      if (updated) logger.info(`Аудит ${audit._id} готов за ${Math.round((Date.now() - started) / 1000)} с, модель ${cfg.model}, попытка ${i + 1}, оценка ${report.score}`)
      return
    } catch (error) {
      if (error.code === 'timeout' || signal.aborted) throw timeoutError()
      lastError = error
      await Audit.updateOne({ _id: audit._id }, { $push: { aiAttempts: { ...(error.usage || { role: cfg.role, model: cfg.model }), ok: false, error: error.code } } })
      logger.warn(`Аудит ${audit._id}: попытка ИИ ${i + 1}/${MAX_AI_CALLS} (${cfg.model}) не удалась: ${error.message}`)
    }
  }
  throw lastError || Object.assign(new Error('Попытки ИИ исчерпаны'), { code: 'ai_failed' })
}

async function runAuditJob(auditId) {
  const id = String(auditId)
  if (running.has(id)) return
  const controller = new AbortController()
  running.set(id, controller)

  const beat = () => Audit.updateOne({ _id: auditId, status: 'processing' }, { $set: { heartbeatAt: new Date() } })
    .catch(e => logger.warn('heartbeat:', e.message))
  const heartbeat = setInterval(beat, HEARTBEAT_MS)
  heartbeat.unref?.()
  const timer = setTimeout(() => controller.abort(), JOB_TIMEOUT_MS)
  timer.unref?.()

  let audit
  try {
    audit = await Audit.findOneAndUpdate({ _id: auditId, status: 'processing' }, { $set: { heartbeatAt: new Date() } }, { new: true })
    if (!audit) return
    await executeAudit(audit, controller.signal)
  } catch (error) {
    const code = controller.signal.aborted ? 'timeout' : (error.code || 'internal')
    logger.error(`Аудит ${auditId} (${audit?.url}): ${error.message}`)
    await failAudit(auditId, code).catch(e => logger.error('Не удалось пометить аудит как failed:', e.message))
  } finally {
    clearInterval(heartbeat)
    clearTimeout(timer)
    running.delete(id)
  }
}

// Аудиты в processing, которые никто не ведёт (сервер перезапустился или процесс упал).
// onStartup: после старта процесса этим процессом не ведётся ни один аудит, поэтому подхватываются все.
async function recoverStuckAudits({ onStartup = false } = {}) {
  const stale = new Date(Date.now() - STALE_MS)
  const query = { status: 'processing' }
  if (!onStartup) query.$or = [{ heartbeatAt: { $lt: stale } }, { heartbeatAt: null, createdAt: { $lt: stale } }]
  const stuck = await Audit.find(query).select('_id heartbeatAt aiAttempts resumes')
  let resumed = 0
  let failed = 0
  for (const a of stuck) {
    if (running.has(String(a._id))) continue
    if (a.aiAttempts.length >= MAX_AI_CALLS || a.resumes >= MAX_RESUMES) {
      if (await failAudit(a._id, 'timeout')) failed++
      continue
    }
    // Захват: только один процесс (или один проход) подхватит аудит — условие по старой метке
    const claimed = await Audit.findOneAndUpdate(
      { _id: a._id, status: 'processing', heartbeatAt: a.heartbeatAt },
      { $set: { heartbeatAt: new Date() }, $inc: { resumes: 1 } }
    )
    if (!claimed) continue
    resumed++
    setImmediate(() => runAuditJob(a._id).catch(e => logger.error('runAuditJob:', e.message)))
  }
  if (resumed || failed) logger.warn(`Зависшие аудиты: продолжено ${resumed}, завершено с возвратом ${failed}`)
  return { resumed, failed }
}

module.exports = { runAuditJob, recoverStuckAudits, failAudit, deps, running, JOB_TIMEOUT_MS }
