const express = require('express')
const mongoose = require('mongoose')
const rateLimit = require('express-rate-limit')
const auth = require('../middleware/auth')
const Audit = require('../models/Audit')
const User = require('../models/User')
const { normalizeUrl, assertSafeUrl } = require('../utils/urlGuard')
const { runAuditJob } = require('../services/auditRunner')
const { buildAuditPdf } = require('../services/pdfService')
const { intEnv } = require('../config/env')
const logger = require('../utils/logger')

const router = express.Router()

const URL_ERRORS = {
  invalid_url: 'Некорректный адрес сайта',
  unsafe_url: 'Этот адрес нельзя проверить (внутренняя сеть или запрещённый порт)',
  unresolvable_url: 'Не удалось найти сайт по этому адресу — проверьте домен'
}

const runLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: intEnv('AUDIT_RUNS_PER_HOUR', 10),
  keyGenerator: req => req.userId,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Слишком много запусков. Попробуйте через час.', code: 'rate_limited' }
})

const validId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Not found', code: 'not_found' })
  next()
}

// ===== ЗАПУСК АУДИТА =====
// Отвечает сразу (202) — анализ идёт в фоне, клиент опрашивает GET /api/audit/:id
router.post('/run', auth, runLimiter, async (req, res) => {
  const language = req.body?.language === 'en' ? 'en' : 'ru'

  let url
  try {
    url = normalizeUrl(req.body?.url)
    await assertSafeUrl(url)
  } catch (error) {
    const code = URL_ERRORS[error.code] ? error.code : 'invalid_url'
    return res.status(400).json({ error: URL_ERRORS[code], code })
  }

  try {
    const inProgress = await Audit.countDocuments({ userId: req.userId, status: 'processing' })
    if (inProgress >= 3) {
      return res.status(429).json({ error: 'Дождитесь завершения текущих аудитов', code: 'too_many_in_progress' })
    }

    // Атомарное списание: два параллельных запроса не смогут потратить один кредит дважды.
    // Сначала тратится бесплатный кредит (аудит пойдёт через AUDIT_MODEL_FREE), потом платные.
    let tier = 'free'
    let user = await User.findOneAndUpdate(
      { _id: req.userId, credits: { $gte: 1 }, freeCreditsLeft: { $gte: 1 } },
      { $inc: { credits: -1, freeCreditsLeft: -1 } },
      { new: true }
    )
    if (!user) {
      tier = 'paid'
      user = await User.findOneAndUpdate(
        { _id: req.userId, credits: { $gte: 1 } },
        { $inc: { credits: -1 } },
        { new: true }
      )
    }
    if (!user) return res.status(403).json({ error: 'Недостаточно кредитов', code: 'no_credits' })

    let audit
    try {
      audit = await Audit.create({ userId: user._id, url, language, originalLanguage: language, status: 'processing', tier })
    } catch (error) {
      await User.updateOne({ _id: user._id }, { $inc: tier === 'free' ? { credits: 1, freeCreditsLeft: 1 } : { credits: 1 } })
      throw error
    }

    logger.info(`Аудит ${audit._id} запущен: ${url} (${language}, ${tier})`)
    setImmediate(() => runAuditJob(audit._id).catch(e => logger.error('runAuditJob:', e.message)))

    res.status(202).json({ _id: audit._id, status: audit.status, url, language, createdAt: audit.createdAt, credits: user.credits })
  } catch (error) {
    logger.error('Ошибка запуска аудита:', error.message)
    res.status(500).json({ error: 'Ошибка сервера', code: 'internal' })
  }
})

// ===== СПИСОК АУДИТОВ (без тяжёлого полного отчёта) =====
router.get('/', auth, async (req, res) => {
  try {
    const audits = await Audit.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(200)
      .select('url score status errorCode language createdAt finishedAt')
    res.json(audits)
  } catch (error) {
    logger.error('Ошибка списка аудитов:', error.message)
    res.status(500).json({ error: 'Ошибка сервера' })
  }
})

// ===== ОДИН АУДИТ =====
router.get('/:id', auth, validId, async (req, res) => {
  try {
    // Технические поля (модель, токены, стоимость) клиенту не отдаём
    const audit = await Audit.findOne({ _id: req.params.id, userId: req.userId }).select('-aiAttempts -model')
    if (!audit) return res.status(404).json({ error: 'Not found', code: 'not_found' })
    res.json(audit)
  } catch (error) {
    logger.error('Ошибка получения аудита:', error.message)
    res.status(500).json({ error: 'Ошибка сервера' })
  }
})

// ===== УДАЛЕНИЕ =====
router.delete('/:id', auth, validId, async (req, res) => {
  try {
    const result = await Audit.deleteOne({ _id: req.params.id, userId: req.userId, status: { $ne: 'processing' } })
    if (!result.deletedCount) return res.status(404).json({ error: 'Not found', code: 'not_found' })
    res.json({ success: true })
  } catch (error) {
    logger.error('Ошибка удаления аудита:', error.message)
    res.status(500).json({ error: 'Ошибка сервера' })
  }
})

// ===== PDF =====
router.post('/:id/pdf', auth, validId, async (req, res) => {
  try {
    const audit = await Audit.findOne({ _id: req.params.id, userId: req.userId })
    if (!audit) return res.status(404).json({ error: 'Audit not found', code: 'not_found' })
    if (audit.status === 'processing' || audit.status === 'failed') {
      return res.status(409).json({ error: 'Отчёт ещё не готов', code: 'not_ready' })
    }
    const lang = req.body?.lang === 'en' ? 'en' : (req.body?.lang === 'ru' ? 'ru' : audit.language)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="audit-report-${audit._id}.pdf"`)
    buildAuditPdf(audit, lang, res)
  } catch (error) {
    logger.error('Ошибка генерации PDF:', error.message)
    if (!res.headersSent) res.status(500).json({ error: 'Ошибка генерации PDF' })
    else res.end()
  }
})

module.exports = router
