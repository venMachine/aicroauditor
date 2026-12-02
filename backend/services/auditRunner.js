// Фоновое выполнение аудита.
// Кредит списывается при создании аудита (атомарно), а при любой ошибке возвращается ровно один раз.
const Audit = require('../models/Audit')
const User = require('../models/User')
const { captureAndExtract } = require('./crawlerService')
const { getPageSpeedMetrics } = require('./metricsService')
const { auditWebsite } = require('./aiService')
const { runSecurityAudit } = require('./securityService')
const { modelChain } = require('../config/ai')
const { intEnv } = require('../config/env')
const logger = require('../utils/logger')

// Сайт и PageSpeed параллельно (до ~2 мин) + Sonnet (таймаут 300 с) + запасная Terra (180 с) ≈ 10 мин, плюс запас
const JOB_TIMEOUT_MS = intEnv('AUDIT_JOB_TIMEOUT_MS', 11 * 60 * 1000)

async function failAudit(auditId, errorCode, extra = {}) {
  const audit = await Audit.findOneAndUpdate(
    { _id: auditId, status: 'processing', creditRefunded: false },
    { $set: { status: 'failed', errorCode, creditRefunded: true, finishedAt: new Date(), ...extra } },
    { new: true }
  )
  if (audit) {
    // Кредит возвращается в тот же «карман»: бесплатный остаётся бесплатным
    const inc = audit.tier === 'free' ? { credits: 1, freeCreditsLeft: 1 } : { credits: 1 }
    await User.updateOne({ _id: audit.userId }, { $inc: inc })
    logger.warn(`Аудит ${auditId} завершился ошибкой (${errorCode}), кредит возвращён`)
  }
}

function withTimeout(promise, ms) {
  let timer
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        const err = new Error('Audit timed out')
        err.code = 'timeout'
        reject(err)
      }, ms)
    })
  ])
}

async function executeAudit(audit) {
  const { url, language } = audit
  const started = Date.now()

  // Сайт, метрики и безопасность собираем параллельно
  const [crawl, metrics, security] = await Promise.all([
    captureAndExtract(url),
    getPageSpeedMetrics(url),
    runSecurityAudit(url, language).catch(e => {
      logger.warn('Проверка безопасности не удалась:', e.message)
      return null
    })
  ])

  const { report, attempts, model } = await auditWebsite(url, crawl.textData, metrics, language, modelChain(audit.tier))
  if (security) report.security_audit = security

  const updated = await Audit.findOneAndUpdate(
    { _id: audit._id, status: 'processing' },
    { $set: { status: 'done', score: report.score, metrics, fullReport: report, model, aiAttempts: attempts, finishedAt: new Date() } },
    { new: true }
  )
  if (updated) logger.info(`Аудит ${audit._id} готов за ${Math.round((Date.now() - started) / 1000)} с, модель ${model}, оценка ${report.score}`)
}

async function runAuditJob(auditId) {
  const audit = await Audit.findById(auditId)
  if (!audit || audit.status !== 'processing') return
  try {
    await withTimeout(executeAudit(audit), JOB_TIMEOUT_MS)
  } catch (error) {
    logger.error(`Аудит ${auditId} (${audit.url}):`, error.message)
    const extra = Array.isArray(error.attempts) ? { aiAttempts: error.attempts } : {}
    await failAudit(auditId, error.code || 'internal', extra).catch(e => logger.error('Не удалось пометить аудит как failed:', e.message))
  }
}

// После перезапуска сервера «зависшие» аудиты уже никто не выполняет — завершаем их с возвратом кредита
async function recoverStuckAudits() {
  const threshold = new Date(Date.now() - JOB_TIMEOUT_MS - 60 * 1000)
  const stuck = await Audit.find({ status: 'processing', createdAt: { $lt: threshold } }).select('_id')
  for (const a of stuck) await failAudit(a._id, 'timeout')
  if (stuck.length) logger.warn(`Завершено зависших аудитов: ${stuck.length}`)
}

module.exports = { runAuditJob, recoverStuckAudits, failAudit }
