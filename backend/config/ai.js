// Модели ИИ задаются только через env — в коде нет id моделей.
//   AUDIT_MODEL_MAIN      — платные аудиты (обязательная)
//   AUDIT_MODEL_FREE      — бесплатный первый аудит (по умолчанию = MAIN)
//   AUDIT_MODEL_FALLBACK  — повтор, если основная модель вернула ошибку или невалидный JSON (по умолчанию — без повтора)
// Для каждой роли: AUDIT_REASONING_<ROLE> (none|minimal|low|medium|high, пусто — не передавать)
//                  AUDIT_MAX_TOKENS_<ROLE> (по умолчанию AI_MAX_TOKENS или 8000: замер нового промпта, макс. ответ 3019, запас на размышления)
//                  AUDIT_TIMEOUT_MS_<ROLE> (таймаут запроса; по умолчанию AI_TIMEOUT_MS или 300000)
const { intEnv } = require('./env')

const ROLES = ['MAIN', 'FREE', 'FALLBACK']
const EFFORTS = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']

function roleConfig(role) {
  const env = process.env
  let model = env[`AUDIT_MODEL_${role}`]
  // Совместимость со старой переменной AI_MODEL
  if (!model && role === 'MAIN') model = env.AI_MODEL
  if (!model && role === 'FREE') return roleConfig('MAIN')
  if (!model) return null

  const effort = (env[`AUDIT_REASONING_${role}`] || '').trim()
  return {
    role: role.toLowerCase(),
    model: model.trim(),
    reasoningEffort: EFFORTS.includes(effort) ? effort : null,
    maxTokens: intEnv(`AUDIT_MAX_TOKENS_${role}`, intEnv('AI_MAX_TOKENS', 8000)),
    timeoutMs: intEnv(`AUDIT_TIMEOUT_MS_${role}`, intEnv('AI_TIMEOUT_MS', 300000))
  }
}

function getModelConfig(role) {
  const r = String(role).toUpperCase()
  if (!ROLES.includes(r)) throw new Error(`Неизвестная роль модели: ${role}`)
  return roleConfig(r)
}

// Цепочка моделей для аудита: основная (платная или бесплатная) и, если задана, запасная
function modelChain(tier) {
  const primary = getModelConfig(tier === 'free' ? 'FREE' : 'MAIN')
  const fallback = getModelConfig('FALLBACK')
  const chain = [primary]
  if (fallback && fallback.model !== primary?.model) chain.push(fallback)
  return chain.filter(Boolean)
}

function validateAiConfig(logger = console) {
  if (!getModelConfig('MAIN')) throw new Error('Не задана переменная AUDIT_MODEL_MAIN (модель для платных аудитов)')
  if (!process.env.AUDIT_MODEL_MAIN && process.env.AI_MODEL) logger.warn('AI_MODEL устарела — переименуйте в AUDIT_MODEL_MAIN')
  if (!process.env.AUDIT_MODEL_FREE) logger.warn('AUDIT_MODEL_FREE не задана — бесплатный аудит пойдёт через AUDIT_MODEL_MAIN')
  if (!process.env.AUDIT_MODEL_FALLBACK) logger.warn('AUDIT_MODEL_FALLBACK не задана — при ошибке модели повтора не будет')
  for (const r of ROLES) {
    const raw = process.env[`AUDIT_REASONING_${r}`]
    if (raw && !EFFORTS.includes(raw.trim())) logger.warn(`AUDIT_REASONING_${r}=${raw} — неизвестное значение, параметр не передаётся`)
  }
}

// План вызовов ИИ на один аудит (не больше 3): основная, пауза 30 с, основная, пауза 90 с, запасная.
// Если запасная не задана, третьей попыткой снова идёт основная.
const MAX_AI_CALLS = 3
const RETRY_PAUSES_MS = [0, 30000, 90000]

function attemptPlan(tier) {
  const primary = getModelConfig(tier === 'free' ? 'FREE' : 'MAIN')
  if (!primary) return []
  const fallback = getModelConfig('FALLBACK')
  return [primary, primary, fallback || primary]
}

module.exports = { getModelConfig, modelChain, attemptPlan, validateAiConfig, MAX_AI_CALLS, RETRY_PAUSES_MS }
