const express = require('express')
const auth = require('../middleware/auth')
const User = require('../models/User')
const Payment = require('../models/Payment')
const yookassa = require('../services/yookassaService')
const { processYookassaNotification } = require('../services/paymentService')
const { PLANS } = require('../config/plans')
const logger = require('../utils/logger')

const router = express.Router()

// ===== СОЗДАНИЕ ПЛАТЕЖА =====
router.post('/create', auth, async (req, res) => {
  const planKey = req.body?.plan
  const plan = typeof planKey === 'string' ? PLANS[planKey] : null
  if (!plan) return res.status(400).json({ error: 'Неверный тариф', code: 'invalid_plan' })

  try {
    const user = await User.findById(req.userId)
    if (!user) return res.status(401).json({ error: 'Unauthorized' })

    const result = await yookassa.createPayment({
      amount: plan.amount,
      description: plan.label,
      userId: user._id,
      plan: planKey,
      receiptEmail: user.email
    })

    await Payment.create({
      userId: user._id,
      externalId: result.paymentId,
      amount: plan.amount,
      plan: planKey,
      credits: plan.credits,
      status: 'pending'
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
