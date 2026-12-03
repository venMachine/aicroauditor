// Проверки HTTP-слоя без базы данных: маршруты, авторизация, валидация.
const test = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')

process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123'
process.env.FRONTEND_URL = 'http://localhost:5173'
delete process.env.GOOGLE_CLIENT_ID

const { createApp } = require('../server')

let server
let base

test.before(async () => {
  server = createApp().listen(0)
  await new Promise(r => server.once('listening', r))
  base = `http://127.0.0.1:${server.address().port}`
})

test.after(() => server.close())

const token = jwt.sign({ userId: '64b000000000000000000001' }, process.env.JWT_SECRET)
const authHeaders = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

test('эндпоинта бесплатного начисления кредитов больше нет', async () => {
  const res = await fetch(`${base}/api/audit/add-credits`, { method: 'POST', headers: authHeaders, body: '{"amount":1000}' })
  assert.notEqual(res.status, 200)
})

test('защищённые маршруты требуют токен', async () => {
  for (const path of ['/api/audit', '/api/auth/profile', '/api/payment/history']) {
    const res = await fetch(base + path)
    assert.equal(res.status, 401, path)
  }
  const bad = await fetch(`${base}/api/audit`, { headers: { Authorization: 'Bearer garbage' } })
  assert.equal(bad.status, 401)
})

test('запуск аудита отклоняет внутренние адреса до списания кредита', async () => {
  for (const url of ['http://127.0.0.1/admin', 'http://169.254.169.254/latest/meta-data', 'file:///etc/passwd', 'http://localhost:5000']) {
    const res = await fetch(`${base}/api/audit/run`, { method: 'POST', headers: authHeaders, body: JSON.stringify({ url }) })
    assert.equal(res.status, 400, url)
  }
})

test('уведомление ЮKassa с некорректным телом отклоняется на обоих адресах', async () => {
  for (const path of ['/api/payment/webhook/yookassa', '/webhook/yookassa']) {
    const res = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"object":{"status":"succeeded","metadata":{"user_id":"x"}}}' })
    assert.equal(res.status, 400, path)
  }
})

test('регистрация валидирует ввод (в том числе объекты вместо строк)', async () => {
  const cases = [{ email: { $ne: null }, password: 'password123' }, { email: 'bad', password: 'password123' }, { email: 'a@b.ru', password: 'short' }]
  for (const body of cases) {
    const res = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    assert.equal(res.status, 400, JSON.stringify(body))
  }
})

test('битый JSON и неизвестный маршрут дают понятные ответы', async () => {
  const bad = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' })
  assert.equal(bad.status, 400)
  const missing = await fetch(`${base}/api/nope`)
  assert.equal(missing.status, 404)
})

test('health отвечает 503 без базы', async () => {
  const res = await fetch(`${base}/api/health`)
  assert.equal(res.status, 503)
})

test('публичный отчёт: неверный токен — 404 без обращения к базе, создание ссылки требует входа', async () => {
  for (const bad of ['short', 'x'.repeat(40), '../../etc']) {
    const res = await fetch(`${base}/api/audit/shared/${encodeURIComponent(bad)}`)
    assert.equal(res.status, 404, bad)
  }
  const res = await fetch(`${base}/api/audit/64b000000000000000000001/share`, { method: 'POST' })
  assert.equal(res.status, 401)
})
