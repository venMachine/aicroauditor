// Проверка обязательных переменных окружения при старте.
const REQUIRED = ['MONGODB_URI', 'JWT_SECRET', 'FRONTEND_URL', 'AITUNNEL_API_KEY']
const RECOMMENDED = ['YOKASSA_SHOP_ID', 'YOKASSA_SECRET_KEY', 'GOOGLE_PAGESPEED_API_KEY', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']

function intEnv(name, fallback) {
  const raw = process.env[name]
  if (raw === undefined || raw === '') return fallback
  const n = Number.parseInt(raw, 10)
  return Number.isFinite(n) ? n : fallback
}

function validateEnv(logger = console) {
  const missing = REQUIRED.filter(k => !process.env[k])
  if (missing.length) {
    throw new Error(`Не заданы обязательные переменные окружения: ${missing.join(', ')}`)
  }
  if (process.env.JWT_SECRET.length < 32) {
    logger.warn('JWT_SECRET короче 32 символов — рекомендуется длинный случайный секрет')
  }
  const missingRec = RECOMMENDED.filter(k => !process.env[k])
  if (missingRec.length) {
    logger.warn(`Не заданы переменные (часть функций будет недоступна): ${missingRec.join(', ')}`)
  }
}

module.exports = { validateEnv, intEnv }
