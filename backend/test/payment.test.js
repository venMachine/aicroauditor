const test = require('node:test')
const assert = require('node:assert/strict')
const { processYookassaNotification } = require('../services/paymentService')

// Простые in-memory заглушки моделей
function makeDeps(remotePayment) {
  const payments = new Map()
  const users = new Map([['u1', { _id: 'u1', credits: 0 }]])
  const matches = (doc, filter) => Object.entries(filter).every(([k, v]) => doc[k] === v)
  const Payment = {
    async findOne(filter) { return payments.get(filter.externalId) || null },
    async updateOne(filter, update, opts = {}) {
      const doc = payments.get(filter.externalId)
      if (!doc) {
        if (opts.upsert && update.$setOnInsert) payments.set(filter.externalId, { creditedAt: null, ...update.$setOnInsert })
        return
      }
      if (matches(doc, filter) && update.$set) Object.assign(doc, update.$set)
    },
    async findOneAndUpdate(filter, update) {
      const doc = payments.get(filter.externalId)
      if (!doc || !matches(doc, filter)) return null
      Object.assign(doc, update.$set)
      return doc
    }
  }
  const User = {
    async findByIdAndUpdate(id, update) {
      const u = users.get(String(id))
      if (!u) return null
      u.credits += update.$inc.credits
      return u
    }
  }
  const logger = { info() {}, warn() {}, error() {} }
  return { deps: { getPayment: async () => remotePayment, Payment, User, logger }, users, payments }
}

const succeeded = (overrides = {}) => ({
  id: '2d1f9a7c-000f-5000-8000-1a2b3c4d5e6f',
  status: 'succeeded',
  paid: true,
  amount: { value: '2990.00', currency: 'RUB' },
  metadata: { user_id: 'u1', plan: 'monthly' },
  ...overrides
})

const event = { object: { id: '2d1f9a7c-000f-5000-8000-1a2b3c4d5e6f', status: 'succeeded' } }

test('успешный платёж начисляет кредиты ровно один раз', async () => {
  const { deps, users } = makeDeps(succeeded())
  const first = await processYookassaNotification(event, deps)
  const second = await processYookassaNotification(event, deps)
  assert.equal(first.status, 'credited')
  assert.equal(second.status, 'already_credited')
  assert.equal(users.get('u1').credits, 5)
})

test('поддельное уведомление не начисляет кредиты: статус берётся из API, а не из тела', async () => {
  const { deps, users } = makeDeps(succeeded({ status: 'pending', paid: false }))
  const res = await processYookassaNotification({ object: { ...event.object, status: 'succeeded' } }, deps)
  assert.equal(res.status, 'pending')
  assert.equal(users.get('u1').credits, 0)
})

test('несовпадение суммы с тарифом — кредиты не начисляются', async () => {
  const { deps, users } = makeDeps(succeeded({ amount: { value: '1.00', currency: 'RUB' } }))
  const res = await processYookassaNotification(event, deps)
  assert.equal(res.ignored, 'amount_mismatch')
  assert.equal(users.get('u1').credits, 0)
})

test('некорректное тело уведомления отклоняется', async () => {
  const { deps } = makeDeps(succeeded())
  assert.equal((await processYookassaNotification({}, deps)).ok, false)
  assert.equal((await processYookassaNotification({ object: { id: '../../x' } }, deps)).ok, false)
})

test('отменённый платёж помечается canceled', async () => {
  const { deps, payments, users } = makeDeps(succeeded({ status: 'canceled', paid: false }))
  await processYookassaNotification(event, deps)
  assert.equal(payments.get(event.object.id).status, 'canceled')
  assert.equal(users.get('u1').credits, 0)
})

test('пакет 15 аудитов: 6 990 ₽ → 15 кредитов', async () => {
  const { deps, users } = makeDeps(succeeded({ amount: { value: '6990.00', currency: 'RUB' }, metadata: { user_id: 'u1', plan: 'pack15' } }))
  const res = await processYookassaNotification(event, deps)
  assert.equal(res.credits, 15)
  assert.equal(users.get('u1').credits, 15)
})

test('пакет 15 по цене пакета 5 — не начисляется', async () => {
  const { deps, users } = makeDeps(succeeded({ amount: { value: '2990.00', currency: 'RUB' }, metadata: { user_id: 'u1', plan: 'pack15' } }))
  const res = await processYookassaNotification(event, deps)
  assert.equal(res.ignored, 'amount_mismatch')
  assert.equal(users.get('u1').credits, 0)
})
