// Промокоды: проверка и расчёт цены. Цену считает только сервер — по тарифу из config/plans.js и коду.
// Использование засчитывается в вебхуке после успешной оплаты (recordRedemption), а не при вводе кода.
const mongoose = require('mongoose')
const PromoCode = require('../models/PromoCode')
const PromoRedemption = require('../models/PromoRedemption')
const { PLANS } = require('../config/plans')

const ALLOWED_PERCENTS = [10, 20, 30]
const CODE_RE = /^[A-Z0-9_-]{3,32}$/

class PromoError extends Error {
  constructor(code) {
    super(code)
    this.code = code
  }
}

const normalizeCode = code => (typeof code === 'string' ? code.trim().toUpperCase() : '')

// Цена со скидкой: целые рубли, округление вниз. Та же сумма уходит в ЮKassa, в чек и в Payment.
function discountedAmount(amount, percent) {
  if (!ALLOWED_PERCENTS.includes(percent)) throw new PromoError('promo_invalid')
  return Math.floor((amount * (100 - percent)) / 100)
}

// Проверка кода для тарифа. userId необязателен (гость видит цену, личный лимит проверяется при оплате).
// Возвращает { promo, percent, amount, originalAmount } или бросает PromoError с кодом причины.
async function evaluatePromo({ code, planKey, userId = null, now = new Date() }) {
  const plan = PLANS[planKey]
  if (!plan) throw new PromoError('invalid_plan')
  const normalized = normalizeCode(code)
  if (!CODE_RE.test(normalized)) throw new PromoError('promo_invalid')

  const promo = await PromoCode.findOne({ code: normalized }).lean()
  if (!promo) throw new PromoError('promo_invalid')
  if (!promo.active) throw new PromoError('promo_disabled')
  if (promo.startsAt && now < promo.startsAt) throw new PromoError('promo_not_started')
  if (promo.endsAt && now > promo.endsAt) throw new PromoError('promo_expired')

  if (promo.maxUses != null) {
    const used = await PromoRedemption.countDocuments({ promoId: promo._id })
    if (used >= promo.maxUses) throw new PromoError('promo_limit')
  }
  if (userId && promo.maxUsesPerUser != null) {
    const usedByUser = await PromoRedemption.countDocuments({ promoId: promo._id, userId })
    if (usedByUser >= promo.maxUsesPerUser) throw new PromoError('promo_user_limit')
  }

  return {
    promo,
    percent: promo.percent,
    amount: discountedAmount(plan.amount, promo.percent),
    originalAmount: plan.amount
  }
}

// Засчитать использование после успешной оплаты. Один раз на платёж (уникальный paymentId).
// Лимиты здесь не блокируют: человек уже заплатил. Превышение возвращается, чтобы записать в лог.
async function recordRedemption(payment) {
  if (!payment?.promoCode) return { recorded: false }
  const promo = await PromoCode.findOne({ code: payment.promoCode }).lean()
  if (!promo) return { recorded: false, reason: 'promo_missing' }
  try {
    await PromoRedemption.create({
      promoId: promo._id,
      code: promo.code,
      userId: payment.userId,
      paymentId: payment.externalId,
      amount: payment.amount,
      originalAmount: payment.originalAmount ?? payment.amount
    })
  } catch (err) {
    if (err.code === 11000) return { recorded: false, reason: 'duplicate' }
    throw err
  }
  const [used, usedByUser] = await Promise.all([
    PromoRedemption.countDocuments({ promoId: promo._id }),
    PromoRedemption.countDocuments({ promoId: promo._id, userId: payment.userId })
  ])
  const overLimit = (promo.maxUses != null && used > promo.maxUses) || (promo.maxUsesPerUser != null && usedByUser > promo.maxUsesPerUser)
  return { recorded: true, overLimit }
}

// Данные для формы создания (админка). Бросает PromoError('promo_bad_input') при неверных полях.
function parsePromoInput(body) {
  const code = normalizeCode(body?.code)
  const percent = Number(body?.percent)
  const toDate = v => (v ? new Date(v) : null)
  const startsAt = toDate(body?.startsAt)
  const endsAt = toDate(body?.endsAt)
  const toLimit = v => (v === null || v === undefined || v === '' ? null : Number(v))
  const maxUses = toLimit(body?.maxUses)
  const maxUsesPerUser = toLimit(body?.maxUsesPerUser) ?? 1
  const badDate = d => d && Number.isNaN(d.getTime())
  const badLimit = n => n !== null && (!Number.isInteger(n) || n < 1 || n > 1_000_000)
  if (!CODE_RE.test(code) || !ALLOWED_PERCENTS.includes(percent) || badDate(startsAt) || badDate(endsAt) ||
      (startsAt && endsAt && endsAt <= startsAt) || badLimit(maxUses) || badLimit(maxUsesPerUser)) {
    throw new PromoError('promo_bad_input')
  }
  return { code, percent, startsAt, endsAt, maxUses, maxUsesPerUser, active: body?.active !== false }
}

// Список для админки со статистикой: использований, сумма оплат, в ожидании оплаты
async function promoStats() {
  const Payment = mongoose.model('Payment')
  const [promos, redemptions, pending] = await Promise.all([
    PromoCode.find().sort({ createdAt: -1 }).lean(),
    PromoRedemption.aggregate([{ $group: { _id: '$promoId', used: { $sum: 1 }, revenue: { $sum: '$amount' }, discount: { $sum: { $subtract: ['$originalAmount', '$amount'] } } } }]),
    Payment.aggregate([{ $match: { status: 'pending', promoCode: { $ne: null } } }, { $group: { _id: '$promoCode', n: { $sum: 1 } } }])
  ])
  const byId = new Map(redemptions.map(r => [String(r._id), r]))
  const pendingByCode = new Map(pending.map(p => [p._id, p.n]))
  return promos.map(p => {
    const r = byId.get(String(p._id)) || {}
    return {
      id: p._id, code: p.code, percent: p.percent, startsAt: p.startsAt, endsAt: p.endsAt,
      maxUses: p.maxUses, maxUsesPerUser: p.maxUsesPerUser, active: p.active, createdAt: p.createdAt,
      used: r.used || 0, revenue: r.revenue || 0, discountGiven: r.discount || 0, pending: pendingByCode.get(p.code) || 0
    }
  })
}

module.exports = { PromoError, normalizeCode, discountedAmount, evaluatePromo, recordRedemption, parsePromoInput, promoStats, ALLOWED_PERCENTS }
