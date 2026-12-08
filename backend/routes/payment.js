const express = require('express')
const auth = require('../middleware/auth')
const User = require('../models/User')
const Payment = require('../models/Payment')
const yookassa = require('../services/yookassaService')
const { processYookassaNotification } = require('../services/paymentService')
const { PLANS } = require('../config/plans')
const logger = require('../utils/logger')
const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')
const { evaluatePromo, normalizeCode, PromoError } = require('../services/promo')

const router = express.Router()

// Необязательный вход: гость тоже видит цену по промокоду, личный лимит проверяется, если есть токен
function optionalUserId(req) {
  const [scheme, token] = (req.headers.authorization || '').split(' ')
  if (scheme !== 'Bearer' || !token) return null
  try {
    const { userId } = jwt.verify(token, process.env.JWT_SECRET)
    return mongoose.isValidObjectId(userId) ? userId : null
  } catch { return null }
}

const promoErrorResponse = (res, err) => res.status(400).json({ error: err.code, code: err.code })

// ===== ПРОВЕРКА ПРОМОКОДА (показ цены до оплаты, ничего не записывает) =====
router.post('/promo/check', async (req, res) => {
  const planKey = req.body?.plan
  if (typeof planKey !== 'string' || !PLANS[planKey]) return res.status(400).json({ error: 'Неверный тариф', code: 'invalid_plan' })
  try {
    const r = await evaluatePromo({ code: req.body?.code, planKey, userId: optionalUserId(req) })
    res.json({ code: r.promo.code, percent: r.percent, amount: r.amount, originalAmount: r.originalAmount })
  } catch (err) {
    if (err instanceof PromoError) return promoErrorResponse(res, err)
    logger.error('Ошибка проверки промокода:', err.message)
    res.status(500).json({ error: 'Ошибка сервера' })
  }
})

// ===== СОЗДАНИЕ ПЛАТЕЖА =====
// Сумму считает только сервер: тариф из config/plans.js и промокод. Сумма и скидка из тела запроса игнорируются.
router.post('/create', auth, async (req, res) => {
  const planKey = req.body?.plan
  const plan = typeof planKey === 'string' ? PLANS[planKey] : null
  if (!plan) return res.status(400).json({ error: 'Неверный тариф', code: 'invalid_plan' })

  try {
    const user = await User.findById(req.userId)
    if (!user) return res.status(401).json({ error: 'Unauthorized' })

    let amount = plan.amount
    let promo = null
    if (normalizeCode(req.body?.promo)) {
      try {
        promo = await evaluatePromo({ code: req.body.promo, planKey, userId: user._id })
        amount = promo.amount
      } catch (err) {
        if (err instanceof PromoError) return promoErrorResponse(res, err)
        throw err
      }
    }

    const result = await yookassa.createPayment({
      amount,
      description: promo ? `${plan.label} (промокод ${promo.promo.code}, −${promo.percent}%)` : plan.label,
      userId: user._id,
      plan: planKey,
      promo: promo?.promo.code,
      receiptEmail: user.email
    })

    await Payment.create({
      userId: user._id,
      externalId: result.paymentId,
      amount,
      plan: planKey,
      credits: plan.credits,
      status: 'pending',
      promoCode: promo?.promo.code || null,
      discountPercent: promo?.percent || 0,
      originalAmount: plan.amount
    })

    res.json({ paymentUrl: result.paymentUrl, paymentId: result.paymentId, provider: 'yookassa' })
  } catch (error) {
    logger.error('Ошибка создания платежа:', error.response?.data || error.message)
    res.status(502).json({ error: 'Не удалось создать платёж. Попробуйте ещё раз через минуту.', code: 'payment_create_failed' })
  }
})

// ===== УВЕДОМЛЕНИЕ ЮKASSA =====
// Используется и по адресу /api/payment/webhook/yookassa, и по /webhook/yookassa (см. routes/webhook.js)
async function yookassaWebhook(req, res) {
  try {
    const result = await processYookassaNotification(req.body, {
      getPayment: yookassa.getPayment,
      Payment,
      User,
      logger
    })
    if (!result.ok) return res.status(400).json({ error: result.reason })
    res.status(200).json({ success: true })
  } catch (error) {
    // 500 — ЮKassa повторит уведомление позже
    logger.error('Ошибка обработки уведомления ЮKassa:', error.response?.data || error.message)
    res.status(500).json({ error: 'Internal error' })
  }
}

router.post('/webhook/yookassa', yookassaWebhook)

// ===== ИСТОРИЯ ПЛАТЕЖЕЙ ПОЛЬЗОВАТЕЛЯ =====
router.get('/history', auth, async (req, res) => {
  try {
    const payments = await Payment.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .select('amount currency plan credits status createdAt')
    res.json(payments)
  } catch (error) {
    logger.error('Ошибка истории платежей:', error.message)
    res.status(500).json({ error: 'Ошибка сервера' })
  }
})

module.exports = router
module.exports.yookassaWebhook = yookassaWebhook
