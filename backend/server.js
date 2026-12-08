require('dotenv').config()
const express = require('express')
const mongoose = require('mongoose')
const cors = require('cors')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const passport = require('passport')
const { validateEnv, intEnv } = require('./config/env')
const logger = require('./utils/logger')

function createApp() {
  require('./config/passport')(passport)

  const app = express()
  // За nginx: доверяем одному прокси, чтобы req.ip был IP клиента (нужно для rate limit)
  app.set('trust proxy', intEnv('TRUST_PROXY', 1))
  app.disable('x-powered-by')

  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }))
  app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }))
  app.use(express.json({ limit: '200kb' }))
  app.use(passport.initialize())

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Слишком много попыток. Попробуйте через 15 минут.', code: 'rate_limited' }
  })
  const paymentLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false })

  app.get('/api/health', (req, res) => {
    const db = mongoose.connection.readyState === 1
    res.status(db ? 200 : 503).json({ ok: db, db: db ? 'connected' : 'disconnected', uptime: Math.round(process.uptime()) })
  })

  app.use('/api/auth/login', authLimiter)
  app.use('/api/auth/register', authLimiter)
  app.use('/api/auth', require('./routes/auth'))
  app.use('/api/audit', require('./routes/audit'))
  app.use('/api/payment/create', paymentLimiter)
  // Подбор промокодов перебором: не больше 30 проверок за 15 минут с одного IP
  app.use('/api/payment/promo/check', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Слишком много попыток. Попробуйте через 15 минут.', code: 'rate_limited' } }))
  app.use('/api/payment', require('./routes/payment'))
  app.use('/webhook', require('./routes/webhook'))
  app.use('/api/admin', require('./routes/admin'))
  app.use('/api/mail/unsubscribe', rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false }))
  app.use('/api/mail', require('./routes/mail'))

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found', code: 'not_found' }))

  // Единый обработчик ошибок: наружу — без внутренних деталей
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Некорректный JSON', code: 'bad_json' })
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Слишком большой запрос', code: 'too_large' })
    logger.error('Необработанная ошибка:', err.stack || err.message)
    if (res.headersSent) return next(err)
    res.status(500).json({ error: 'Ошибка сервера', code: 'internal' })
  })

  return app
}

async function start() {
  validateEnv(logger)
  require('./config/ai').validateAiConfig(logger)
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 })
  logger.info('MongoDB подключена')

  const { recoverStuckAudits } = require('./services/auditRunner')
  // После старта: аудиты, оставшиеся в processing, продолжаются (если остались попытки) или завершаются с возвратом
  await recoverStuckAudits({ onStartup: true }).catch(e => logger.error('recoverStuckAudits:', e.message))
  setInterval(() => recoverStuckAudits().catch(e => logger.error('recoverStuckAudits:', e.message)), 5 * 60 * 1000).unref()
  // Очередь рассылки (письма лежат в базе, после перезапуска отправка продолжается)
  await require('./services/mailQueue').start()

  const port = process.env.PORT || 5000
  const server = createApp().listen(port, () => logger.info(`Сервер запущен на порту ${port}`))

  const shutdown = signal => {
    logger.info(`Получен ${signal}, останавливаюсь...`)
    server.close(() => mongoose.disconnect().finally(() => process.exit(0)))
    setTimeout(() => process.exit(1), 10000).unref()
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}

process.on('unhandledRejection', err => logger.error('unhandledRejection:', err?.stack || err))

if (require.main === module) {
  start().catch(err => {
    logger.error('Не удалось запустить сервер:', err.message)
    process.exit(1)
  })
}

module.exports = { createApp }
