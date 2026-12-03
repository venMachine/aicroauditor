const OpenAI = require('openai')
const { extractJson } = require('../utils/aiJson')
const { validateAuditJson } = require('../utils/reportCheck')
const { buildMessages, RESPONSE_FORMAT } = require('./auditPrompt')
const { intEnv } = require('../config/env')
const logger = require('../utils/logger')

// Модели, лимиты и таймауты задаются в config/ai.js через env (по ролям). Промпт — services/auditPrompt.js.
const DEFAULT_TIMEOUT_MS = intEnv('AI_TIMEOUT_MS', 300000)

let client = null
function getClient() {
  if (!client) {
    client = new OpenAI({
      apiKey: process.env.AITUNNEL_API_KEY,
      baseURL: process.env.AITUNNEL_BASE_URL || 'https://api.aitunnel.ru/v1/',
      // Повторы делает auditRunner по плану (не больше 3 вызовов на аудит), SDK сам не повторяет
      maxRetries: 0
    })
  }
  return client
}

const usageOf = (cfg, response, ms) => {
  const u = response?.usage || {}
  return {
    role: cfg.role,
    model: cfg.model,
    promptTokens: u.prompt_tokens ?? null,
    completionTokens: u.completion_tokens ?? null,
    reasoningTokens: u.completion_tokens_details?.reasoning_tokens ?? null,
    costRub: typeof u.cost_rub === 'number' ? u.cost_rub : null,
    finishReason: response?.choices?.[0]?.finish_reason ?? null,
    ms
  }
}

// Один запрос к одной модели. Ответ — строгий JSON по схеме (response_format: json_schema), затем наша проверка.
// Возвращает { report, usage } или бросает ошибку с полями code, usage и (если есть) retryHint.
// Запрос отменяется через AbortController: по таймауту вызова или по сигналу аудита (signal).
async function generateReport(cfg, messages, client = getClient(), signal, validate = validateAuditJson) {
  const started = Date.now()
  const body = { model: cfg.model, messages, max_tokens: cfg.maxTokens, temperature: 0.3, response_format: RESPONSE_FORMAT }
  if (cfg.reasoningEffort) body.reasoning = { effort: cfg.reasoningEffort }

  const timeoutMs = cfg.timeoutMs || DEFAULT_TIMEOUT_MS
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, timeoutMs)
  const onAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', onAbort, { once: true })
  }

  let response
  try {
    response = await client.chat.completions.create(body, { signal: controller.signal, timeout: timeoutMs + 5000 })
  } catch (error) {
    const reason = signal?.aborted ? 'отменён (таймаут аудита)' : timedOut ? `таймаут ${Math.round(timeoutMs / 1000)} с` : `${error.status || ''} ${error.message}`
    const err = new Error(`AI request failed (${cfg.model}): ${reason}`)
    err.code = signal?.aborted ? 'timeout' : 'ai_failed'
    err.usage = { ...usageOf(cfg, null, Date.now() - started), timedOut }
    throw err
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }

  const usage = usageOf(cfg, response, Date.now() - started)
  logger.info(`ИИ [${cfg.role}] ${cfg.model}: ${Math.round(usage.ms / 1000)} с, вход ${usage.promptTokens ?? '?'}, выход ${usage.completionTokens ?? '?'} (размышления ${usage.reasoningTokens ?? 0}), ${usage.costRub ?? '?'} ₽`)
  if (usage.finishReason === 'length') logger.warn(`Ответ ${cfg.model} обрезан по max_tokens=${cfg.maxTokens}`)

  // Невалидный JSON или несоответствие схеме — неудачная попытка; повтор решает auditRunner
  try {
    const report = validate(extractJson(response.choices?.[0]?.message?.content || ''))
    return { report, usage }
  } catch (error) {
    const err = new Error(`AI returned invalid report (${cfg.model}): ${error.message}`)
    err.code = 'ai_invalid'
    err.usage = { ...usage, invalid: error.message }
    if (error.retryHint) err.retryHint = error.retryHint
    throw err
  }
}

module.exports = { generateReport, buildMessages }
