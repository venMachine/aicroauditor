// Админка, промокоды и рассылка на настоящей MongoDB в памяти. Внешних запросов нет:
// ЮKassa и SMTP подменены.
const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const jwt = require('jsonwebtoken')
const { MongoMemoryReplSet } = require('mongodb-memory-server-core')

process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123'
process.env.FRONTEND_URL = 'http://localhost:5173'
process.env.ADMIN_EMAILS = 'Boss@Example.com, second@example.com'
process.env.MAIL_DAILY_LIMIT = '3'
delete process.env.GOOGLE_CLIENT_ID

const User = require('../models/User')
const Payment = require('../models/Payment')
const PromoCode = require('../models/PromoCode')
const PromoRedemption = require('../models/PromoRedemption')
const EmailCampaign = require('../models/EmailCampaign')
const EmailLog = require('../models/EmailLog')
require('../models/Audit')
const yookassa = require('../services/yookassaService')
const mailer = require('../services/mailer')
const mailQueue = require('../services/mailQueue')
const { discountedAmount } = require('../services/promo')
const { processYookassaNotification } = require('../services/paymentService')
const { createApp } = require('../server')

let rs, server, base
const sentMail = []
const createdPayments = []

test.before(async () => {
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } })
  await mongoose.connect(rs.getUri('admin_test'))
  await Promise.all([User, Payment, PromoCode, PromoRedemption, EmailCampaign, EmailLog].map(m => m.createIndexes()))
  server = createApp().listen(0)
  await new Promise(r => server.once('listening', r))
  base = `http://127.0.0.1:${server.address().port}`
  mailer.setTransport({ sendMail: async msg => { sentMail.push(msg); return { messageId: 'x' } } })
  // ЮKassa: запоминаем, что ушло, и отдаём фиктивный платёж
  yookassa.createPayment = async args => {
    createdPayments.push(args)
    return { paymentId: `pay-${createdPayments.length}-0000000000`, paymentUrl: 'https://yookassa.test/pay', status: 'pending' }
  }
})
test.after(async () => {
  server.close()
  await mongoose.disconnect()
  await rs.stop()
})
test.beforeEach(async () => {
  await Promise.all([User, Payment, PromoCode, PromoRedemption, EmailCampaign, EmailLog].map(m => m.deleteMany({})))
  sentMail.length = 0
  createdPayments.length = 0
})

let seq = 0
const makeUser = (fields = {}) => User.create({ email: `u${++seq}@test.local`, password: '$2a$10$hashhashhashhashhashhashhashhashhashhashhashhashhashh', registrationIp: '1.2.3.4', credits: 0, ...fields })
const headers = user => ({ Authorization: `Bearer ${jwt.sign({ userId: String(user._id) }, process.env.JWT_SECRET)}`, 'Content-Type': 'application/json' })
const api = (path, { user, method = 'GET', body } = {}) =>
  fetch(base + path, { method, headers: user ? headers(user) : { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })

// ===== Доступ к админке =====
test('админка: без токена 401, обычный пользователь 403 на всех адресах', async () => {
  const user = await makeUser()
  const paths = [['GET', '/api/admin/users'], ['GET', '/api/admin/users.csv'], ['GET', '/api/admin/promos'], ['POST', '/api/admin/promos'],
    ['GET', '/api/admin/mail/campaigns'], ['POST', '/api/admin/mail/campaigns'], ['POST', '/api/admin/mail/test'], ['POST', '/api/admin/mail/preview']]
  for (const [method, path] of paths) {
    const body = method === 'GET' ? undefined : {}
    assert.equal((await api(path, { method, body })).status, 401, `${method} ${path} без токена`)
    assert.equal((await api(path, { method, user, body })).status, 403, `${method} ${path} не админ`)
  }
})

test('админка: почта из ADMIN_EMAILS без учёта регистра получает доступ, в ответе нет пароля, IP и googleId', async () => {
  const admin = await makeUser({ email: 'boss@example.com' })
  await makeUser({ googleId: 'g-123', name: 'Гость' })
  const res = await api('/api/admin/users', { user: admin })
  assert.equal(res.status, 200)
  const text = await res.text()
  for (const secret of ['password', '$2a$', 'registrationIp', '1.2.3.4', 'g-123', 'googleId']) assert.ok(!text.includes(secret), `в ответе есть ${secret}`)
  const data = JSON.parse(text)
  assert.equal(data.total, 2)
  assert.equal(data.items[0].via, 'google') // от новых к старым
  const csv = await (await api('/api/admin/users.csv', { user: admin })).text()
  assert.ok(!csv.includes('$2a$') && !csv.includes('1.2.3.4'))
})

test('профиль: isAdmin только у админа, пароль не отдаётся', async () => {
  const admin = await makeUser({ email: 'second@example.com' })
  const user = await makeUser()
  const a = await (await api('/api/auth/profile', { user: admin })).json()
  const u = await (await api('/api/auth/profile', { user })).json()
  assert.equal(a.isAdmin, true)
  assert.equal(u.isAdmin, false)
  assert.equal(u.password, undefined)
  assert.equal(u.registrationIp, undefined)
})

// ===== Промокоды =====
test('скидка: округление до рубля вниз, допустимы только 10/20/30 %', () => {
  assert.equal(discountedAmount(999, 10), 899)
  assert.equal(discountedAmount(2990, 30), 2093)
  assert.equal(discountedAmount(6990, 30), 4893)
  assert.equal(discountedAmount(999, 20), 799)
  assert.throws(() => discountedAmount(999, 50))
})

test('промокод: проверка показывает цену, срок и выключение действуют', async () => {
  const now = Date.now()
  await PromoCode.create([
    { code: 'OK10', percent: 10 },
    { code: 'OLD', percent: 20, endsAt: new Date(now - 1000) },
    { code: 'SOON', percent: 20, startsAt: new Date(now + 3600e3) },
    { code: 'OFF', percent: 30, active: false }
  ])
  const ok = await api('/api/payment/promo/check', { method: 'POST', body: { plan: 'single', code: ' ok10 ' } })
  assert.equal(ok.status, 200)
  assert.deepEqual(await ok.json(), { code: 'OK10', percent: 10, amount: 899, originalAmount: 999 })
  for (const [code, reason] of [['OLD', 'promo_expired'], ['SOON', 'promo_not_started'], ['OFF', 'promo_disabled'], ['NOPE', 'promo_invalid']]) {
    const r = await api('/api/payment/promo/check', { method: 'POST', body: { plan: 'single', code } })
    assert.equal(r.status, 400, code)
    assert.equal((await r.json()).code, reason, code)
  }
})

test('платёж: сумма с фронта игнорируется, сервер считает цену по тарифу и промокоду', async () => {
  const user = await makeUser()
  await PromoCode.create({ code: 'SAVE30', percent: 30 })
  const res = await api('/api/payment/create', { user, method: 'POST', body: { plan: 'pack15', promo: 'save30', amount: 1, price: 1, discountPercent: 99, credits: 1000 } })
  assert.equal(res.status, 200)
  assert.equal(createdPayments[0].amount, 4893)
  const p = await Payment.findOne({ userId: user._id }).lean()
  assert.equal(p.amount, 4893)
  assert.equal(p.originalAmount, 6990)
  assert.equal(p.credits, 15)
  assert.equal(p.promoCode, 'SAVE30')
  // без промокода — полная цена, что бы ни пришло в теле
  await api('/api/payment/create', { user, method: 'POST', body: { plan: 'single', amount: 1 } })
  assert.equal(createdPayments[1].amount, 999)
})

test('платёж: неверный промокод не создаёт платёж', async () => {
  const user = await makeUser()
  const res = await api('/api/payment/create', { user, method: 'POST', body: { plan: 'single', promo: 'FAKE' } })
  assert.equal(res.status, 400)
  assert.equal((await res.json()).code, 'promo_invalid')
  assert.equal(createdPayments.length, 0)
  assert.equal(await Payment.countDocuments(), 0)
})

// Вебхук с «удалённым» платежом ЮKassa, собранным из записи Payment
const notify = async (externalId, overrides = {}) => {
  const p = await Payment.findOne({ externalId }).lean()
  const remote = { id: externalId, status: 'succeeded', paid: true, amount: { value: p.amount.toFixed(2), currency: 'RUB' }, metadata: { user_id: String(p.userId), plan: p.plan }, ...overrides }
  return processYookassaNotification({ object: { id: externalId } }, { getPayment: async () => remote, Payment, User, logger: { info() {}, warn() {}, error() {} } })
}

test('промокод засчитывается только после успешной оплаты, повтор уведомления не задваивает', async () => {
  const user = await makeUser()
  await PromoCode.create({ code: 'ONCE', percent: 20, maxUsesPerUser: 1 })
  await api('/api/payment/create', { user, method: 'POST', body: { plan: 'single', promo: 'ONCE' } })
  assert.equal(await PromoRedemption.countDocuments(), 0, 'при вводе и создании платежа не засчитывается')
  // пока не оплачен — можно ввести снова
  assert.equal((await api('/api/payment/promo/check', { user, method: 'POST', body: { plan: 'single', code: 'ONCE' } })).status, 200)
  const id = createdPayments.length && (await Payment.findOne().lean()).externalId
  assert.equal((await notify(id, { status: 'pending', paid: false })).status, 'pending')
  assert.equal(await PromoRedemption.countDocuments(), 0)
  assert.equal((await notify(id)).status, 'credited')
  assert.equal((await notify(id)).status, 'already_credited')
  assert.equal(await PromoRedemption.countDocuments(), 1)
  assert.equal((await User.findById(user._id)).credits, 1)
  // личный лимит исчерпан
  const again = await api('/api/payment/create', { user, method: 'POST', body: { plan: 'single', promo: 'ONCE' } })
  assert.equal((await again.json()).code, 'promo_user_limit')
})

test('промокод: общий лимит использований', async () => {
  await PromoCode.create({ code: 'TWO', percent: 10, maxUses: 2, maxUsesPerUser: 5 })
  for (let i = 0; i < 2; i++) {
    const u = await makeUser()
    await api('/api/payment/create', { user: u, method: 'POST', body: { plan: 'single', promo: 'TWO' } })
    await notify((await Payment.findOne({ userId: u._id }).lean()).externalId)
  }
  const third = await makeUser()
  const r = await api('/api/payment/create', { user: third, method: 'POST', body: { plan: 'single', promo: 'TWO' } })
  assert.equal((await r.json()).code, 'promo_limit')
})

test('вебхук: оплата полной цены вместо скидочной и наоборот не начисляет кредиты', async () => {
  const user = await makeUser()
  await PromoCode.create({ code: 'HALF', percent: 30 })
  await api('/api/payment/create', { user, method: 'POST', body: { plan: 'single', promo: 'HALF' } })
  const id = (await Payment.findOne().lean()).externalId
  const r = await notify(id, { amount: { value: '1.00', currency: 'RUB' } })
  assert.equal(r.ignored, 'amount_mismatch')
  assert.equal((await User.findById(user._id)).credits, 0)
  // скидочная сумма — начисляет
  assert.equal((await notify(id)).status, 'credited')
})

test('админ: создаёт промокод, неверные данные отклоняются, статистика использований', async () => {
  const admin = await makeUser({ email: 'boss@example.com' })
  const bad = [{ code: 'X', percent: 10 }, { code: 'GOOD', percent: 50 }, { code: 'GOOD', percent: 10, maxUses: 0 }, { code: 'GOOD', percent: 10, startsAt: '2027-01-02', endsAt: '2027-01-01' }]
  for (const body of bad) assert.equal((await api('/api/admin/promos', { user: admin, method: 'POST', body })).status, 400, JSON.stringify(body))
  assert.equal((await api('/api/admin/promos', { user: admin, method: 'POST', body: { code: 'winter', percent: 20, maxUses: 10 } })).status, 201)
  assert.equal((await api('/api/admin/promos', { user: admin, method: 'POST', body: { code: 'WINTER', percent: 10 } })).status, 400)
  const u = await makeUser()
  await api('/api/payment/create', { user: u, method: 'POST', body: { plan: 'monthly', promo: 'WINTER' } })
  await notify((await Payment.findOne({ userId: u._id }).lean()).externalId)
  const [stat] = await (await api('/api/admin/promos', { user: admin })).json()
  assert.equal(stat.code, 'WINTER')
  assert.equal(stat.used, 1)
  assert.equal(stat.revenue, 2392)
  assert.equal(stat.discountGiven, 598)
})

// ===== Рассылка =====
test('рассылка: рекламная только с согласием и без отписки, служебная — всем', async () => {
  const admin = await makeUser({ email: 'boss@example.com' })
  await makeUser({ marketingConsent: true })
  await makeUser({ marketingConsent: true, unsubscribedAt: new Date() })
  await makeUser()
  const m = await (await api('/api/admin/mail/campaigns', { user: admin, method: 'POST', body: { subject: 'Новое', body: 'Текст', kind: 'marketing', audience: 'all' } })).json()
  assert.equal(m.total, 1)
  assert.equal(m.skipped, 3)
  const s = await (await api('/api/admin/mail/campaigns', { user: admin, method: 'POST', body: { subject: 'Сайт снова работает', body: 'Ваш аудит ждёт', kind: 'service', audience: 'all' } })).json()
  assert.equal(s.total, 4)
})

test('рассылка: служебное письмо со скидкой или промокодом отклоняется', async () => {
  const admin = await makeUser({ email: 'boss@example.com' })
  for (const body of ['Промокод WINTER на скидку', 'Скидка 20 % до пятницы', 'Купите пакет']) {
    const r = await api('/api/admin/mail/campaigns', { user: admin, method: 'POST', body: { subject: 'Новости', body, kind: 'service', audience: 'all' } })
    assert.equal((await r.json()).code, 'service_has_marketing', body)
  }
})

test('очередь: согласие проверяется в момент отправки, лимит в сутки, ссылка отписки в каждом письме', async () => {
  const users = []
  for (let i = 0; i < 5; i++) users.push(await makeUser({ marketingConsent: true }))
  await mailQueue.createCampaign({ subject: 'Тема', body: 'Привет https://aicroauditor.com/pricing', kind: 'marketing', audience: 'all' })
  // один отозвал согласие уже после постановки в очередь
  await User.updateOne({ _id: users[0]._id }, { $set: { marketingConsent: false } })
  const results = []
  for (let i = 0; i < 6; i++) results.push(await mailQueue.processNext())
  assert.deepEqual(results.filter(r => r === 'sent').length, 3) // MAIL_DAILY_LIMIT=3
  assert.ok(results.includes('skipped'))
  assert.equal(results.at(-1), 'limit')
  assert.ok(!sentMail.some(m => m.to === users[0].email))
  for (const m of sentMail) {
    assert.match(m.text, /unsubscribe\?t=/)
    assert.match(m.headers['List-Unsubscribe'], /api\/mail\/unsubscribe\?t=/)
  }
})

test('отписка по ссылке: подделанный токен отклоняется, настоящий выключает рекламу', async () => {
  const u = await makeUser({ marketingConsent: true })
  const bad = await api('/api/mail/unsubscribe', { method: 'POST', body: { t: `${u._id}.forged` } })
  assert.equal(bad.status, 400)
  const ok = await api('/api/mail/unsubscribe', { method: 'POST', body: { t: mailer.unsubscribeToken(u._id) } })
  assert.equal(ok.status, 200)
  const after = await User.findById(u._id).lean()
  assert.equal(after.marketingConsent, false)
  assert.ok(after.unsubscribedAt)
  // включить снова можно только самому в кабинете
  const on = await (await api('/api/auth/consent', { user: u, method: 'PATCH', body: { marketingConsent: true } })).json()
  assert.equal(on.marketingConsent, true)
})

test('регистрация: согласие только при явном true', async () => {
  const r1 = await api('/api/auth/register', { method: 'POST', body: { email: 'c1@test.local', password: 'password123', marketingConsent: 'yes' } })
  const r2 = await api('/api/auth/register', { method: 'POST', body: { email: 'c2@test.local', password: 'password123', marketingConsent: true } })
  assert.equal(r1.status, 200)
  assert.equal(r2.status, 200)
  assert.equal((await User.findOne({ email: 'c1@test.local' })).marketingConsent, false)
  assert.equal((await User.findOne({ email: 'c2@test.local' })).marketingConsent, true)
})
