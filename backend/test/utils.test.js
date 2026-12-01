const test = require('node:test')
const assert = require('node:assert/strict')
const { normalizeUrl, isPrivateIP, assertPublicHost } = require('../utils/urlGuard')
const { extractJson, validateReport } = require('../utils/aiJson')
const { createLimiter } = require('../utils/limiter')
const { emailQuery } = require('../utils/email')

test('normalizeUrl добавляет https и отбрасывает фрагмент', () => {
  assert.equal(normalizeUrl('example.com'), 'https://example.com/')
  assert.equal(normalizeUrl('  http://example.com/path#x '), 'http://example.com/path')
})

test('normalizeUrl отклоняет опасные и некорректные адреса', () => {
  for (const bad of ['', 'javascript:alert(1)', 'file:///etc/passwd', 'ftp://example.com', 'http://localhost:5000', 'http://user:pass@example.com', 'http://example.com:22', 'intranet', 123, null]) {
    assert.throws(() => normalizeUrl(bad), err => ['invalid_url', 'unsafe_url'].includes(err.code), String(bad))
  }
})

test('isPrivateIP распознаёт внутренние адреса', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '0.0.0.0', '::1', '::ffff:127.0.0.1', 'fd00::1', '100.64.0.1']) {
    assert.equal(isPrivateIP(ip), true, ip)
  }
  for (const ip of ['8.8.8.8', '93.184.216.34', '2606:4700::1111']) assert.equal(isPrivateIP(ip), false, ip)
})

test('assertPublicHost блокирует домен, который резолвится во внутренний IP', async () => {
  const lookup = async () => [{ address: '127.0.0.1', family: 4 }]
  await assert.rejects(assertPublicHost('evil-rebind.test', lookup), { code: 'unsafe_url' })
  const okLookup = async () => [{ address: '93.184.216.34', family: 4 }]
  await assertPublicHost('good-site.test', okLookup)
})

test('extractJson снимает обёртку и чинит висячие запятые', () => {
  assert.deepEqual(extractJson('Вот ответ:\n```json\n{"score": 50, "a": [1,2,],}\n```'), { score: 50, a: [1, 2] })
  assert.throws(() => extractJson('нет json'))
  assert.throws(() => extractJson(''))
})

test('validateReport ограничивает оценки и требует обязательные поля', () => {
  const r = validateReport({ score: '140', executive_summary: {}, seo_audit: { score: -5 } })
  assert.equal(r.score, 100)
  assert.equal(r.seo_audit.score, 0)
  assert.deepEqual(r.seo_audit.issues, [])
  assert.deepEqual(r.executive_summary.top_5_critical_issues, [])
  assert.throws(() => validateReport({ executive_summary: {} }))
  assert.throws(() => validateReport({ score: 50 }))
})

test('createLimiter не запускает больше N задач одновременно', async () => {
  const run = createLimiter(2)
  let active = 0
  let peak = 0
  const task = () => run(async () => {
    active++
    peak = Math.max(peak, active)
    await new Promise(r => setTimeout(r, 10))
    active--
  })
  await Promise.all([task(), task(), task(), task(), task()])
  assert.equal(peak, 2)
})

test('emailQuery экранирует спецсимволы и не учитывает регистр', () => {
  const { email } = emailQuery('a.b+c@x.ru')
  assert.ok(email.test('A.B+C@X.RU'))
  assert.ok(!email.test('aXb+c@x.ru'))
})
