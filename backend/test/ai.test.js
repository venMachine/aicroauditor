const test = require('node:test')
const assert = require('node:assert/strict')
const { modelChain, getModelConfig, attemptPlan } = require('../config/ai')
const { generateReport } = require('../services/aiService')

const ENV_KEYS = ['AUDIT_MODEL_MAIN', 'AUDIT_MODEL_FREE', 'AUDIT_MODEL_FALLBACK', 'AUDIT_REASONING_MAIN', 'AUDIT_REASONING_FREE', 'AUDIT_REASONING_FALLBACK', 'AUDIT_MAX_TOKENS_MAIN', 'AUDIT_TIMEOUT_MS_MAIN', 'AUDIT_TIMEOUT_MS_FALLBACK', 'AI_MODEL', 'AI_MAX_TOKENS', 'AI_TIMEOUT_MS']
function withEnv(env, fn) {
  const saved = Object.fromEntries(ENV_KEYS.map(k => [k, process.env[k]]))
  for (const k of ENV_KEYS) delete process.env[k]
  Object.assign(process.env, env)
  try { return fn() } finally {
    for (const k of ENV_KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k] }
  }
}

const { sampleRaw } = require('./sampleReport')
const validReport = JSON.stringify(sampleRaw())

// Поддельный клиент OpenAI: отвечает по очереди заданными результатами и запоминает запросы
function fakeClient(answers) {
  const calls = []
  return {
    calls,
    chat: { completions: { create: async (body) => {
      calls.push(body)
      const a = answers.shift()
      if (a instanceof Error) throw a
      return { choices: [{ message: { content: a }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 50, cost_rub: 0.5 } }
    } } }
  }
}

test('цепочка моделей: платный аудит — MAIN, затем FALLBACK; бесплатный — FREE, затем FALLBACK', () => {
  withEnv({ AUDIT_MODEL_MAIN: 'm-main', AUDIT_MODEL_FREE: 'm-free', AUDIT_MODEL_FALLBACK: 'm-fb', AUDIT_REASONING_MAIN: 'low', AUDIT_REASONING_FALLBACK: 'none', AUDIT_MAX_TOKENS_MAIN: '30000' }, () => {
    assert.deepEqual(modelChain('paid').map(c => c.model), ['m-main', 'm-fb'])
    assert.deepEqual(modelChain('free').map(c => c.model), ['m-free', 'm-fb'])
    const main = getModelConfig('MAIN')
    assert.equal(main.reasoningEffort, 'low')
    assert.equal(main.maxTokens, 30000)
    assert.equal(getModelConfig('FREE').reasoningEffort, null)
  })
})

test('без FREE бесплатный аудит идёт через MAIN; без FALLBACK повтора нет; в коде нет модели по умолчанию', () => {
  withEnv({ AUDIT_MODEL_MAIN: 'm-main' }, () => {
    assert.deepEqual(modelChain('free').map(c => c.model), ['m-main'])
  })
  withEnv({}, () => {
    assert.equal(getModelConfig('MAIN'), null)
    assert.deepEqual(modelChain('paid'), [])
  })
})

const cfg = { role: 'main', model: 'm-main', reasoningEffort: 'low', maxTokens: 1000 }

test('вызов модели: параметр reasoning передан, стоимость записана', async () => {
  const client = fakeClient([validReport])
  const res = await generateReport(cfg, [], client)
  assert.equal(client.calls.length, 1)
  assert.deepEqual(client.calls[0].reasoning, { effort: 'low' })
  // Строгий JSON: схема уходит в response_format
  assert.equal(client.calls[0].response_format.type, 'json_schema')
  assert.equal(client.calls[0].response_format.json_schema.strict, true)
  assert.equal(res.usage.costRub, 0.5)
})

test('план попыток: основная, основная, запасная; без запасной — трижды основная; без модели — пусто', () => {
  withEnv({ AUDIT_MODEL_MAIN: 'sonnet', AUDIT_MODEL_FALLBACK: 'terra' }, () => {
    assert.deepEqual(attemptPlan('paid').map(c => c.model), ['sonnet', 'sonnet', 'terra'])
    assert.deepEqual(attemptPlan('free').map(c => c.model), ['sonnet', 'sonnet', 'terra'])
  })
  withEnv({ AUDIT_MODEL_MAIN: 'sonnet' }, () => {
    assert.deepEqual(attemptPlan('paid').map(c => c.model), ['sonnet', 'sonnet', 'sonnet'])
  })
  withEnv({}, () => assert.deepEqual(attemptPlan('paid'), []))
})

test('таймаут запроса задаётся по ролям, по умолчанию 300 с', () => {
  withEnv({ AUDIT_MODEL_MAIN: 'm-main', AUDIT_MODEL_FALLBACK: 'm-fb', AUDIT_TIMEOUT_MS_FALLBACK: '180000' }, () => {
    assert.equal(getModelConfig('MAIN').timeoutMs, 300000)
    assert.equal(getModelConfig('FALLBACK').timeoutMs, 180000)
  })
})

test('одинаковые модели для бесплатного и платного аудита: запасная остаётся в цепочке', () => {
  withEnv({ AUDIT_MODEL_MAIN: 'sonnet', AUDIT_MODEL_FREE: 'sonnet', AUDIT_MODEL_FALLBACK: 'terra' }, () => {
    assert.deepEqual(modelChain('free').map(c => c.model), ['sonnet', 'terra'])
    assert.deepEqual(modelChain('paid').map(c => c.model), ['sonnet', 'terra'])
  })
})
